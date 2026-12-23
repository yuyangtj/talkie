import test from 'node:test'
import assert from 'node:assert/strict'
import {playStream,speakerDelay} from '../apps/demo/src/stream.ts'

// A minimal real-time audio context: half a second of audio, no device.
function setup(latency:{baseLatency?:number,outputLatency?:number}){
 const origin=performance.now()
 const ctx={
   ...latency,destination:{},
   get currentTime(){return (performance.now()-origin)/1000},
   createBuffer:(_:number,length:number,rate:number)=>({duration:length/rate,copyToChannel(){}}),
   createBufferSource(){
     const source={
       buffer:{duration:0},onended:()=>{},connect(){},disconnect(){},stop(){},
       start(at:number){setTimeout(()=>source.onended(),(at+source.buffer.duration-ctx.currentTime)*1000)}
     }
     return source
   }
 }
 return ctx as unknown as AudioContext
}
const stream=()=>({text:'Hello',language:'en' as const,body:new Response(new Uint8Array(24000)).body!})
globalThis.requestAnimationFrame=callback=>setTimeout(()=>callback(performance.now()),4) as unknown as number
globalThis.cancelAnimationFrame=id=>clearTimeout(id)

test('the mouth trails the context clock by the speaker delay and finishes the phrase',async()=>{
 for(const outputLatency of [0,.2]){
   const ctx=setup({baseLatency:.01,outputLatency})
   const frames:{at:number,time:number}[]=[]
   await playStream(ctx,stream(),new AbortController().signal,(_,time)=>frames.push({at:ctx.currentTime,time}))
   const spoken=frames.filter(f=>f.time>=0)
   // Audio is scheduled within a few milliseconds of context time zero.
   assert.ok(spoken[0].at>=outputLatency+.01)
   assert.ok(spoken.every(f=>f.at-f.time>=outputLatency+.01))
   assert.ok(spoken.every((f,i)=>!i||f.time>=spoken[i-1].time))
   assert.ok(spoken.at(-1)!.time>.44,'stopped at '+spoken.at(-1)!.time)
 }
})

test('stopping while the speaker catches up rejects promptly',async()=>{
 const controller=new AbortController()
 const started=performance.now()
 setTimeout(()=>controller.abort(),600)
 await assert.rejects(playStream(setup({outputLatency:1}),stream(),controller.signal,()=>{}))
 assert.ok(performance.now()-started<900)
})

test('missing or invalid latency values fall back to zero',()=>{
 assert.equal(speakerDelay(setup({})),0)
 assert.equal(speakerDelay(setup({outputLatency:NaN})),0)
 assert.equal(speakerDelay(setup({outputLatency:-1})),0)
})
