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
