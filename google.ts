import {execFileSync} from 'node:child_process'
import {existsSync} from 'node:fs'
import {readFile,mkdtemp,writeFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {align,estimate,wavInfo,duration,timeWords,type Language} from './packages/lip-sync/index.ts'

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
export async function synthesize(text:string,lang:Language,key:string,request=fetch){
 if(!key)throw Error('Set GEMINI_TTS_API_KEY')
 const style=lang==='sv'?'Natural conversational Swedish from Sweden':'Natural conversational American English'
 const result=await post('Gemini TTS','https://generativelanguage.googleapis.com/v1beta/interactions',
   {'x-goog-api-key':key},{
     model:process.env.GEMINI_TTS_MODEL||'gemini-3.8-flash-lite-tts',
     store:false,
     input:[{type:'user_input',content:[{type:'text',text,annotations:[{type:'speech_metadata',style}]}]}],
     response_format:{type:'audio',mime_type:'audio/wav'},
     generation_config:{speech_config:[{voice:'Kore'}]}
   },request)
 const steps:Step[]=result.steps??[]
 const data=steps.filter(s=>s.type==='model_output').flatMap(s=>s.content??[]).findLast(c=>c.type==='audio')?.data
 if(!data)throw Error('Gemini returned no audio')
 const wav=Buffer.from(data,'base64')
 duration(wav)
 return wav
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

export function localClip(wav:Buffer,text:string,lang:Language){
 const {data,sampleRate,channels,bits,byteRate,seconds}=wavInfo(wav)
 if(bits!==16||channels!==1||byteRate!==sampleRate*2||data.length%2||seconds>60||wav.length>7000000)
   throw Error('Use mono 16-bit PCM WAV up to 60 seconds and 7 MB')
 const samples=new DataView(data.buffer,data.byteOffset,data.length)
 const pcm=new Float32Array(data.length/2)
 for(let i=0;i<pcm.length;i++)pcm[i]=samples.getInt16(2*i,true)/32768
 const cues=align(pcm,sampleRate,estimate(text,lang).cues)
 return {transcript:text,mimeType:'audio/wav',language:lang,cues,audioBase64:wav.toString('base64')}
}

function accessToken(){
 if(process.env.GOOGLE_CLOUD_ACCESS_TOKEN)return process.env.GOOGLE_CLOUD_ACCESS_TOKEN
 try{
   return execFileSync('gcloud',['auth','application-default','print-access-token'],{
     encoding:'utf8',stdio:['ignore','pipe','ignore'],timeout:15000
   }).trim()
 }catch{throw Error('Set GOOGLE_CLOUD_ACCESS_TOKEN or sign in with gcloud auth application-default login')}
}

async function main(){
 if(existsSync('.env'))process.loadEnvFile('.env')
 const local=process.argv[2]==='--local'
 const [lang='sv',input,file,...extra]=process.argv.slice(local?3:2)
 const text=(input??(lang==='sv'?'Jag vill köpa en blå bil.':'Bob made five blue paper boats.')).trim()
 if((lang!=='sv'&&lang!=='en')||!text||text.length>300||extra.length)
   throw Error('Usage: npm run google -- [--local] sv|en "short sentence" [existing.wav]')
 const wav=file?await readFile(file):await synthesize(text,lang,process.env.GEMINI_TTS_API_KEY??'')
 duration(wav)
 let dir:string|undefined
 if(!file){
   dir=await mkdtemp(join(tmpdir(),'Talkie-'))
   await writeFile(join(dir,'speech.wav'),wav)
   console.log('Saved',join(dir,'speech.wav'))
 }
 const project=process.env.GOOGLE_CLOUD_PROJECT
 if(!local&&!project)throw Error('Set GOOGLE_CLOUD_PROJECT to enable Cloud Speech-to-Text or retry with --local')
 const clip=local?localClip(wav,text,lang):await recognize(wav,text,lang,project!,accessToken())
 dir??=await mkdtemp(join(tmpdir(),'Talkie-'))
 const output=join(dir,'speech.talkie.json')
 await writeFile(output,JSON.stringify(clip,null,2))
 if('words' in clip)console.table(clip.words)
 else console.log('Used local audio alignment without Cloud Speech.')
 console.log(clip.cues.length,'mouth cues. Open in Talkie under Recordings:',output)
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 main().catch(e=>{console.error(e.message);process.exitCode=1})
}
