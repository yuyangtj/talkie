import test from 'node:test'
import assert from 'node:assert/strict'
import {runReply} from '../apps/demo/src/assistant.ts'

const clip=(transcript:string)=>({transcript,cues:[],audio:new Blob()})
test('one sentence of lookahead, ordered playback and language propagation',async()=>{
 const events:string[]=[]
 let release!:()=>void,prepared!:()=>void
 const first=new Promise<void>(resolve=>{release=resolve})
 const second=new Promise<void>(resolve=>{prepared=resolve})
 const done=runReply('Hej! Hur mår du? Tack.','sv',new AbortController().signal,
   async c=>{events.push('play '+c.transcript);if(c.transcript==='Hej!')await first},
   async(t,l)=>{
     assert.equal(l,'sv')
     events.push('load '+t)
     if(t==='Hur mår du?')prepared()
     return clip(t)
   })
 await second
 assert.deepEqual(events,['load Hej!','play Hej!','load Hur mår du?'])
 release()
 await done
 assert.deepEqual(events.slice(3),['play Hur mår du?','load Tack.','play Tack.'])
})

test('stream starts before the next sentence arrives and stops before another request',async()=>{
 const controller=new AbortController()
 let started=false
 async function* reply(){
   yield 'Hi there.'
   assert.ok(started)
   controller.abort()
   yield 'Do not send.'
 }
 await assert.rejects(runReply(reply(),'en',controller.signal,async()=>{started=true},
   async t=>{assert.equal(t,'Hi there.');return clip(t)}),{name:'AbortError'})
 assert.ok(started)
})

test('invalid input fails before synthesis',async()=>{
 for(const line of [' ','Hello 123.', 'a'.repeat(301)]){
   await assert.rejects(runReply(line,'en',new AbortController().signal,async()=>{},async()=>assert.fail()),/Enter|spell out/)
 }
})

test('a failed lookahead does not cut off the current sentence',async()=>{
 let finished=false
 await assert.rejects(runReply('First. Second.','en',new AbortController().signal,
   async()=>{await new Promise<void>(r=>setImmediate(r));finished=true},
   async text=>{if(text==='Second.')throw Error('quota');return clip(text)}),/quota/)
 assert.ok(finished)
})

import {quietEdge,remainingPause,waitForPause} from '../apps/demo/src/pauses.ts'

test('sentence pacing keeps paragraph breaks and never delays the first line',async()=>{
 const gaps:number[]=[]
 const record=async(_:unknown,gap:number)=>{gaps.push(gap)}
 await runReply('Hej.\n\nNästa.\r\n  \r\n”Tredje. Fjärde”.','sv',new AbortController().signal,record,async t=>clip(t))
 assert.deepEqual(gaps,[0,.45,.45,.3])
 gaps.length=0
 async function* reply(){yield 'Hello.';yield 'Next.\n';yield '\n';yield 'New paragraph.'}
 await runReply(reply(),'en',new AbortController().signal,record,async t=>clip(t))
 assert.deepEqual(gaps,[0,.3,.45])
})

test('subtract leading and trailing quiet plus any elapsed wait from the target',()=>{
 for(const rate of [16000,24000]){
   const pcm=new Float32Array(rate).fill(.001)
   pcm.fill(.25,rate*.05,rate*.9)
   const head=quietEdge(pcm,rate,'start'),tail=quietEdge(pcm,rate,'end')
   assert.equal(head,.05)
   assert.equal(tail,.1)
   assert.equal(Math.round(1000*remainingPause(.45,1-tail,1.1,head)),200)
   assert.equal(remainingPause(.3,1-tail,1.5,head),0)
   assert.equal(remainingPause(.3,1-tail,1,.25),0)
 }
})

test('stop interrupts a pending pause',async()=>{
 const controller=new AbortController()
 const waiting=waitForPause(.45,controller.signal)
 controller.abort()
 await assert.rejects(waiting,{name:'AbortError'})
})
