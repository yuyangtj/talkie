import test from 'node:test'
import assert from 'node:assert/strict'
import {geminiAudio,localClip} from '../google.ts'
import {estimate,streamingCues,validate,wavInfo} from '../packages/lip-sync/index.ts'
import {readFileSync} from 'node:fs'

const delta='data: '+JSON.stringify({event_type:'step.delta',delta:{type:'audio',mime_type:'audio/l16',data:'AAABAA=='}})+'\r\n\r\n'
const end='data: '+JSON.stringify({event_type:'interaction.completed',interaction:{status:'completed'}})+'\n\n'

test('SSE fragments emit PCM before the terminal event and never forward metadata',async()=>{
 const controller=new AbortController()
 const stream=new TransformStream<Uint8Array,Uint8Array>()
 const writer=stream.writable.getWriter()
 const audio=geminiAudio('Blå bil.','sv','fake',controller.signal,async(_,options)=>{
   assert.equal(options?.signal,controller.signal)
   const body=JSON.parse(String(options?.body))
   assert.equal(body.stream,true)
   assert.equal(body.store,false)
   assert.equal(body.response_format.mime_type,undefined)
   assert.equal(body.generation_config.speech_config[0].voice,'Kore')
   return new Response(stream.readable)
 })
 const first=audio.next()
 for(const s of ['event: start\ndata: {"event_type":"step.start"}\n\n',delta.slice(0,22),delta.slice(22)])
   await writer.write(Buffer.from(s))
 assert.deepEqual((await first).value,Buffer.from([0,0,1,0]))
 const second=audio.next()
 await writer.write(Buffer.from(delta+end+'data: [DONE]\n\n'))
 assert.deepEqual((await second).value,Buffer.from([0,0,1,0]))
 assert.ok((await audio.next()).done)
})

test('incomplete, wrong format, odd-length or failed streams cannot finish successfully',async()=>{
 for(const data of [delta,end,delta.replace('audio/l16','audio/wav')+end,
   delta.replace('AAABAA==','AA==')+end,'data: {"event_type":"error"}\n\n']){
   await assert.rejects(async()=>{
     const audio=geminiAudio('Hello','en','fake',new AbortController().signal,async()=>new Response(data))
     for await(const _ of audio){ /* drain */ }
   },/speech|PCM/i)
 }
})

test('cancelling the server iterator releases the upstream reader',async()=>{
 let cancelled=false
 const stream=new ReadableStream({start(c){c.enqueue(Buffer.from(delta))},cancel(){cancelled=true}})
 const audio=geminiAudio('Hello','en','fake',new AbortController().signal,async()=>new Response(stream))
 await audio.next()
 await audio.return(undefined)
 assert.ok(cancelled)
})

test('streamed prefix cues stay ordered and converge to local alignment',()=>{
 const wav=readFileSync('apps/demo/src/sample/sample.wav')
 const {data,sampleRate}=wavInfo(wav)
 const view=Buffer.from(data)
 const pcm=Float32Array.from({length:data.length/2},(_,i)=>view.readInt16LE(i*2)/32768)
 const text='Bob made five blue paper boats.'
 const fit=streamingCues(text,'en',sampleRate)
 for(let n=0;n<pcm.length;n+=3000)assert.ok(validate(fit(pcm.subarray(0,n))).length)
 assert.deepEqual(fit(pcm,true),localClip(wav,text,'en').cues)
})

// Voiced stretches in seconds, with silence between them.
function speech(length:number,...voiced:[number,number][]){
 const pcm=new Float32Array(length*8000)
 for(const [from,to] of voiced)for(let i=Math.round(from*8000);i<Math.round(to*8000);i++)pcm[i]=.6*Math.sin(2*Math.PI*200*i/8000)
 return pcm
}
const spoken=(cues:ReturnType<ReturnType<typeof streamingCues>>)=>cues.filter(c=>c.pose!=='rest')

test('the next sentence waits for a long pause to end, during and after the stream',()=>{
 const text='Good morning! How are you today?'
 const pcm=speech(3.6,[.1,.8],[2.3,3.4])
 const next=estimate(text,'en').words.slice(0,2).reduce((n,w)=>n+w.phones.length,0)
 const fit=streamingCues(text,'en',8000)
 for(let t=.1;t<3.6;t+=.1){
   const start=spoken(validate(fit(pcm.subarray(0,Math.round(t*8000)))))[next].start
   if(t>1.2&&t<2.3)assert.ok(start>=t-.11,'started at '+start+' after '+t)
   if(t>2.5)assert.ok(Math.abs(start-2.3)<.03)
 }
 assert.ok(Math.abs(spoken(fit(pcm,true))[next].start-2.3)<.03)
})

test('long replies keep updating after five seconds and stay fast',()=>{
 const text='We see three green trees. '.repeat(11).trim()
 const pcm=speech(60,...Array.from({length:11},(_,i):[number,number]=>[i*5.4,i*5.4+4.8]))
 const fit=streamingCues(text,'en',8000)
 const size=estimate('We see three green trees.','en').cues.length
 let slowest=0
 for(let t=.5;t<60;t+=.5){
   const started=performance.now()
   const cues=spoken(fit(pcm.subarray(0,t*8000)))
   slowest=Math.max(slowest,performance.now()-started)
   assert.equal(cues.length,size*11)
   if(t===50)assert.ok(Math.abs(cues[size*9].start-48.6)<.03)
 }
 assert.ok(slowest<250,'slowest update took '+slowest+' ms')
})
