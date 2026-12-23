import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {cloudSpeech,localClip,recognize,synthesize,speechCredentials} from '../google.ts'
import {timeWords,poseAt,estimate} from '../packages/lip-sync/index.ts'
import {parseClip} from '../apps/demo/src/clip.ts'

const wav=readFileSync(new URL('../apps/demo/src/sample/sample.wav',import.meta.url))
const text='Bob made five blue paper boats.'
const word=(word:string,start:number,end:number)=>({word,startTime:start+'s',endTime:end+'s'})
const result=(...words:ReturnType<typeof word>[])=>({alternatives:[{words}]})

test('Gemini WAV passes through Cloud Speech into the character player (mock services)',async()=>{
 const audio=await synthesize(text,'en','test-key',async(url,options)=>{
   assert.equal(url,'https://generativelanguage.googleapis.com/v1beta/interactions')
   assert.equal(new Headers(options?.headers).get('x-goog-api-key'),'test-key')
   const body=JSON.parse(String(options?.body))
   assert.equal(body.input[0].content[0].text,text)
   assert.equal(body.store,false)
   return Response.json({steps:[{type:'model_output',content:[{type:'audio',data:wav.toString('base64')}]}]})
 })
 assert.deepEqual(audio,wav)
 const clip=await recognize(audio,text,'en','my-project','test-token',async(url,options)=>{
   assert.equal(url,'https://speech.googleapis.com/v1/speech:recognize')
   const headers=new Headers(options?.headers)
   assert.equal(headers.get('authorization'),'Bearer test-token')
   assert.equal(headers.get('x-goog-user-project'),'my-project')
   assert.equal(headers.has('x-goog-api-key'),false)
   const body=JSON.parse(String(options?.body))
   assert.deepEqual(body.config,{languageCode:'en-US',enableWordTimeOffsets:true})
   assert.equal(body.audio.content,wav.toString('base64'))
   return Response.json({results:[
     result(word('bob',0,.3),word('made',.4,.7),word('five',.7,1)),
     result(word('blue',1.2,1.4),word('paper',1.4,1.8),word('boats.',1.8,2.4))
   ]})
 })
 const loaded=parseClip(JSON.parse(JSON.stringify(clip)))
 assert.deepEqual(Buffer.from(await loaded.audio.arrayBuffer()),wav)
 assert.equal(loaded.transcript,text)
 assert.equal(poseAt(loaded.cues,.35),'rest')
 assert.equal(poseAt(loaded.cues,1.2),'closed')
 assert.equal(poseAt(loaded.cues,2.4),'rest')
 assert.throws(()=>parseClip({...clip,cues:[{start:0,end:3,pose:'closed'}]}))
})

test('Swedish offsets retain estimated sounds and word gaps',async()=>{
 const clip=await recognize(wav,'Blå bil!','sv','project','token',async(_,options)=>{
   assert.equal(JSON.parse(String(options?.body)).config.languageCode,'sv-SE')
   return Response.json({results:[result(word('blå',.1,.5),word('bil',1,1.6))]})
 })
 assert.deepEqual(clip.cues.map(c=>c.pose),estimate('Blå bil!','sv').cues.map(c=>c.pose))
 assert.equal(clip.cues[0].start,.1)
 assert.equal(poseAt(clip.cues,.75),'rest')
 assert.equal(poseAt(clip.cues,1),'closed')
 assert.equal(clip.cues.at(-1)?.end,1.6)
})

test('reject missing words, offsets, bad transcript, zero-length and overlapping spans',async()=>{
 const times=[{word:'blå',start:0,end:.5},{word:'bil',start:.6,end:1}]
 const timed=(words:typeof times)=>timeWords('Blå bil','sv',words,1)
 assert.throws(()=>timed(times.slice(1)))
 for(const change of [{word:'bad'},{start:.49},{end:.6},{end:1.2},{start:NaN}]){
   assert.throws(()=>timed([times[0],{...times[1],...change}]))
 }
 assert.equal(timed([times[0],{...times[1],end:1.05}]).at(-1)?.end,1)
 await assert.rejects(recognize(wav,'bil','sv','project','token',async()=>
   Response.json({results:[result({...word('bil',0,.5),endTime:'?'})]})),/offset/)
})

test('reject malformed audio and do not echo service error bodies',async()=>{
 await assert.rejects(synthesize('bil','sv','key',async()=>Response.json({steps:[]})),/no audio/)
 await assert.rejects(synthesize('bil','sv','key',async()=>new Response('private',{status:403})),
   {message:'Gemini TTS returned HTTP 403'})
})

test('local alignment works on a recording without either Google service',()=>{
 const clip=parseClip(localClip(wav,text,'en'))
 assert.equal(clip.audio.size,wav.length)
 assert.ok(clip.cues.some(c=>c.pose==='closed'))
 assert.equal(poseAt(clip.cues,2.7),'rest')
})

test('explicit tokens take precedence and credential errors stay private',async()=>{
 const env={GOOGLE_CLOUD_PROJECT:'project',GOOGLE_APPLICATION_CREDENTIALS:'private-path.json'}
 assert.deepEqual(await speechCredentials({...env,GOOGLE_CLOUD_ACCESS_TOKEN:'test-token'}),
   {project:'project',token:'test-token'})
 await assert.rejects(speechCredentials(env),{
   message:'Google Cloud service account authentication failed. Check GOOGLE_APPLICATION_CREDENTIALS and key status.'
 })
})

test('Cloud TTS returns playable audio and soft word anchors in one request',async()=>{
 const offsets=[.12,.55,.81,1.19,1.53,2.01]
 let calls=0
 const {clip}=await cloudSpeech(text,'en','project','token',async(url,options)=>{
   calls++
   assert.equal(url,'https://texttospeech.googleapis.com/v1beta1/text:synthesize')
   const body=JSON.parse(String(options?.body))
   assert.equal(body.voice.languageCode,'en-US')
   assert.equal(body.audioConfig.audioEncoding,'LINEAR16')
   assert.deepEqual(body.enableTimePointing,['SSML_MARK'])
   assert.equal(body.input.ssml,'<speak><mark name="w0"/>Bob <mark name="w1"/>made <mark name="w2"/>five <mark name="w3"/>blue <mark name="w4"/>paper <mark name="w5"/>boats.</speak>')
   assert.equal(new Headers(options?.headers).get('authorization'),'Bearer token')
   assert.equal(new Headers(options?.headers).has('x-goog-api-key'),false)
   return Response.json({audioContent:wav.toString('base64'),
     timepoints:offsets.map((timeSeconds,i)=>({markName:'w'+i,timeSeconds}))})
 })
 assert.equal(calls,1)
 assert.deepEqual(clip.marks,offsets)
 assert.deepEqual(Buffer.from(await parseClip(clip).audio.arrayBuffer()),wav)
 const error=(c:ReturnType<typeof localClip>)=>c.words.reduce((sum,w,i)=>sum+Math.abs(w.start-offsets[i]),0)
 assert.ok(error(clip)<error(localClip(wav,text,'en')))
 assert.ok(error(clip)>0)
})

test('Swedish SSML escapes text and rejects missing, reordered or invalid marks',async()=>{
 for(const [name,time] of [['w1',.8],['w2',.8],['w1',.1],['w1',3],['w1',null],['w1','1'],['',0]]){
   const run=()=>cloudSpeech('Blå & <bil>!','sv','project','token',async(_,options)=>{
     const body=JSON.parse(String(options?.body))
     if(body.voice.languageCode!=='sv-SE'||body.input.ssml!=='<speak><mark name="w0"/>Blå &amp; &lt;<mark name="w1"/>bil&gt;!</speak>')
       return new Response('',{status:400})
     const timepoints=[{markName:'w0',timeSeconds:.1}]
     return Response.json({audioContent:wav.toString('base64'),
       timepoints:name?[...timepoints,{markName:name,timeSeconds:time}]:timepoints})
   })
   if(time===.8&&name==='w1')assert.equal((await run()).clip.words.length,2)
   else await assert.rejects(run,/mark/)
 }
})
