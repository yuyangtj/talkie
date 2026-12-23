import {execFileSync} from 'node:child_process'
import {existsSync} from 'node:fs'
import {readFile,mkdtemp,writeFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {estimate,alignTranscript,wavInfo,duration,timeWords,type Language} from './packages/lip-sync/index.ts'

async function post(service:string,url:string,headers:Record<string,string>,body:unknown,request:typeof fetch){
 const response=await request(url,{
   method:'POST',headers:{...headers,'Content-Type':'application/json'},
   body:JSON.stringify(body),redirect:'error',signal:AbortSignal.timeout(60000)
 }).catch((e)=>{
   const code=e.cause?.code
   throw Error(service+' request failed'+(typeof code==='string'&&/^[A-Z_]+$/.test(code)?' ('+code+')':''))
 })
 if(!response.ok)throw Error(service+' returned HTTP '+response.status)
 return response.json()
}

type Step={type:string,content?:{type:string,data?:string}[]}
const interactions='https://generativelanguage.googleapis.com/v1beta/interactions'
function geminiBody(text:string,lang:Language){
 const style=lang==='sv'?'Natural conversational Swedish from Sweden':'Natural conversational American English'
 return {
   model:process.env.GEMINI_TTS_MODEL||'gemini-3.8-flash-lite-tts',
   store:false,
   input:[{type:'user_input',content:[{type:'text',text,annotations:[{type:'speech_metadata',style}]}]}],
   generation_config:{speech_config:[{voice:'Kore'}]}
 }
}

// Consume the upstream SSE stream here. Only decoded mono PCM leaves the server.
export async function* geminiAudio(text:string,lang:Language,key:string,signal:AbortSignal,request=fetch){
 if(!key)throw Error('Set GEMINI_TTS_API_KEY')
 const response=await request(interactions,{
   method:'POST',headers:{'x-goog-api-key':key,'Content-Type':'application/json'},
   body:JSON.stringify({...geminiBody(text,lang),stream:true,response_format:{type:'audio'}}),
   signal,redirect:'error'
 })
 if(!response.ok||!response.body)throw Error('Gemini TTS returned HTTP '+response.status)
 let pending='',total=0
 const reader=response.body.pipeThrough(new TextDecoderStream()).getReader()
 try{
   while(true){
     const {done,value}=await reader.read()
     pending+=value??''
     if(pending.length>4000000)throw Error('Oversized speech event')
     const events=pending.split(/\r?\n\r?\n/)
     pending=done?'':events.pop()!
     for(const event of events){
       const data=event.split(/\r?\n/).filter(l=>l.startsWith('data:')).map(l=>l.slice(5).trimStart()).join('\n')
       if(!data||data==='[DONE]')continue
       const item=JSON.parse(data)
       if(item.event_type==='interaction.completed'&&item.interaction?.status==='completed'&&total)return
       if(item.error||item.event_type==='error'||item.event_type==='interaction.failed')throw Error('Speech generation failed')
       if(item.event_type!=='step.delta'||item.delta?.type!=='audio')continue
       const {mime_type,data:encoded}=item.delta
       if(mime_type!=='audio/l16'||typeof encoded!=='string'||!/^[A-Za-z0-9+/]+={0,2}$/.test(encoded))
         throw Error('Unsupported speech stream')
       const pcm=Buffer.from(encoded,'base64')
       total+=pcm.length
       if(!pcm.length||pcm.length%2||total>24000*2*60)throw Error('Invalid PCM size')
       yield pcm
     }
     if(done)throw Error('Incomplete speech stream')
   }
 }finally{await reader.cancel().catch(()=>{})}
}

export async function synthesize(text:string,lang:Language,key:string,request=fetch){
 if(!key)throw Error('Set GEMINI_TTS_API_KEY')
 const result=await post('Gemini TTS',interactions,{'x-goog-api-key':key},
   {...geminiBody(text,lang),response_format:{type:'audio',mime_type:'audio/wav'}},request)
 const steps:Step[]=result.steps??[]
 const data=steps.filter(s=>s.type==='model_output').flatMap(s=>s.content??[]).findLast(c=>c.type==='audio')?.data
 if(!data)throw Error('Gemini returned no audio')
 const wav=Buffer.from(data,'base64')
 duration(wav)
 return wav
}

function escapeXml(text:string){
 return text.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
}

export async function cloudSpeech(text:string,lang:Language,project:string,token:string,request=fetch){
 text=text.normalize('NFC')
 const {words}=estimate(text,lang)
 if(!words.length||text.length>300||/\p{N}/u.test(text))throw Error('Use up to 300 characters and spell out numbers')
 const languageCode=lang==='sv'?'sv-SE':'en-US'
 let ssml='<speak>',cursor=0
 for(const [i,{index}] of words.entries()){
   ssml+=escapeXml(text.slice(cursor,index))+'<mark name="w'+i+'"/>'
   cursor=index
 }
 ssml+=escapeXml(text.slice(cursor))+'</speak>'
 const result=await post('Cloud Text-to-Speech','https://texttospeech.googleapis.com/v1beta1/text:synthesize',
   {Authorization:'Bearer '+token,'x-goog-user-project':project},{
     input:{ssml},voice:{languageCode,name:languageCode+'-Standard-A'},
     audioConfig:{audioEncoding:'LINEAR16'},enableTimePointing:['SSML_MARK']
   },request)
 if(!result.audioContent)throw Error('Cloud Text-to-Speech returned no audio')
 const wav=Buffer.from(result.audioContent,'base64')
 const points=result.timepoints
 if(!Array.isArray(points)||points.length!==words.length)throw Error('Expected one synthesis mark per word')
 const marks=points.map((point,i)=>{
   if(point?.markName!=='w'+i)throw Error('Unexpected synthesis mark at word '+(i+1))
   return point.timeSeconds as number
 })
 return {wav,clip:{...localClip(wav,text,lang,marks),marks}}
}

type WordInfo={word:string,startTime:string,endTime:string}
type Recognition={alternatives?:{words?:WordInfo[]}[]}
function seconds(offset:string){
 if(!/^\d+(?:\.\d{1,9})?s$/.test(offset))throw Error('Missing or invalid word offset')
 return Number(offset.slice(0,-1))
}

export async function recognize(wav:Buffer,text:string,lang:Language,project:string,token:string,request=fetch){
 const length=duration(wav)
 if(length>60||wav.length>7000000)throw Error('Choose a WAV under 60 seconds and 7 MB')
 if(!project||!token)throw Error('Cloud Speech requires GOOGLE_CLOUD_PROJECT and an access token')
 const audioBase64=wav.toString('base64')
 // Speech-to-Text reads encoding and sample rate from the WAV header.
 const result=await post('Cloud Speech-to-Text','https://speech.googleapis.com/v1/speech:recognize',
   {Authorization:'Bearer '+token,'x-goog-user-project':project},{
     config:{languageCode:lang==='sv'?'sv-SE':'en-US',enableWordTimeOffsets:true},
     audio:{content:audioBase64}
   },request)
 const results:Recognition[]=result.results??[]
 if(!results.length||results.some(r=>!r.alternatives?.[0]?.words?.length))throw Error('Cloud Speech returned no word times')
 const words=results.flatMap(r=>r.alternatives![0].words!).map(w=>({
   word:w.word,start:seconds(w.startTime),end:seconds(w.endTime)
 }))
 const cues=timeWords(text,lang,words,length)
 return {transcript:text,mimeType:'audio/wav',language:lang,words,cues,audioBase64}
}

export function localClip(wav:Buffer,text:string,lang:Language,marks?:readonly number[]){
 const {data,sampleRate,channels,bits,byteRate,seconds}=wavInfo(wav)
 if(bits!==16||channels!==1||byteRate!==sampleRate*2||data.length%2||seconds>60||wav.length>7000000)
   throw Error('Use mono 16-bit PCM WAV up to 60 seconds and 7 MB')
 const samples=new DataView(data.buffer,data.byteOffset,data.length)
 const pcm=new Float32Array(data.length/2)
 for(let i=0;i<pcm.length;i++)pcm[i]=samples.getInt16(2*i,true)/32768
 const {words,cues}=alignTranscript(pcm,sampleRate,text,lang,marks)
 return {transcript:text,mimeType:'audio/wav',language:lang,words,cues,audioBase64:wav.toString('base64')}
}

export async function speechCredentials(env:NodeJS.ProcessEnv=process.env){
 const project=env.GOOGLE_CLOUD_PROJECT
 const file=env.GOOGLE_APPLICATION_CREDENTIALS
 if(file&&!env.GOOGLE_CLOUD_ACCESS_TOKEN){
   try{
     const key=JSON.parse(await readFile(file,'utf8'))
     if(key.type!=='service_account'||!key.client_email||!key.private_key||!(project||key.project_id))
       throw Error()
     const {JWT}=await import('google-auth-library')
     const client=new JWT({email:key.client_email,key:key.private_key,
       scopes:['https://www.googleapis.com/auth/cloud-platform']})
     const {token}=await client.getAccessToken()
     if(!token)throw Error()
     return {project:project||key.project_id as string,token}
   }catch{throw Error('Google Cloud service account authentication failed. Check GOOGLE_APPLICATION_CREDENTIALS and key status.')}
 }
 if(!project)throw Error('Set GOOGLE_CLOUD_PROJECT or provide a service account file for Google Cloud')
 if(env.GOOGLE_CLOUD_ACCESS_TOKEN)return {project,token:env.GOOGLE_CLOUD_ACCESS_TOKEN}
 try{
   const token=execFileSync('gcloud',['auth','application-default','print-access-token'],{
     encoding:'utf8',stdio:['ignore','pipe','ignore'],timeout:15000
   }).trim()
   return {project,token}
 }catch{throw Error('Set GOOGLE_CLOUD_ACCESS_TOKEN or sign in with gcloud auth application-default login')}
}

async function main(){
 if(existsSync('.env'))process.loadEnvFile('.env')
 const args=process.argv.slice(2)
 const flag=args[0]?.startsWith('--')?args.shift():undefined
 const [lang='sv',input,file,...extra]=args
 const text=(input??(lang==='sv'?'Jag vill köpa en blå bil.':'Bob made five blue paper boats.')).trim()
 if((lang!=='sv'&&lang!=='en')||!text||text.length>300||extra.length||
    (flag&&flag!=='--local'&&flag!=='--recognize'))
   throw Error('Usage: npm run google -- [--local|--recognize] sv|en "short sentence" [existing.wav]')
 const dir=await mkdtemp(join(tmpdir(),'Talkie-'))
 async function saveAudio(wav:Buffer){
   await writeFile(join(dir,'speech.wav'),wav)
   console.log('Saved',join(dir,'speech.wav'))
 }
 let clip
 if(!flag&&!file){
   const {project,token}=await speechCredentials()
   const result=await cloudSpeech(text,lang,project,token)
   await saveAudio(result.wav)
   clip=result.clip
   console.log('Cloud TTS marks with local acoustic timing (seconds)')
 }else{
   const wav=file?await readFile(file):await synthesize(text,lang,process.env.GEMINI_TTS_API_KEY??'')
   if(!file)await saveAudio(wav)
   if(flag==='--local'){
     clip=localClip(wav,text,lang)
     console.log('Estimated local word times (seconds)')
   }else{
     const {project,token}=await speechCredentials()
     clip=await recognize(wav,text,lang,project,token)
     console.log('Cloud Speech word times (seconds)')
   }
 }
 const output=join(dir,'speech.talkie.json')
 await writeFile(output,JSON.stringify(clip,null,2))
 console.table(clip.words)
 console.log(clip.cues.length,'mouth cues. Open in Talkie under Recordings:',output)
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 main().catch(e=>{console.error(e.message);process.exitCode=1})
}
