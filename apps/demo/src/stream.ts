import {loudness,streamingCues,type Language} from '../../../packages/lip-sync/index.ts'
import {quietEdge,remainingPause} from './pauses.ts'
import type {SpeechClip} from './clip'

const rate=24000
export async function prepareStream(text:string,language:Language,signal:AbortSignal){
 const response=await fetch('/api/assistant/stream',{
   method:'POST',headers:{'Content-Type':'application/json'},
   body:JSON.stringify({text,language}),signal
 })
 if(!response.ok||!response.body||response.headers.get('Content-Type')!=='application/octet-stream')
   throw Error(response.status===429?'Gemini quota reached. Try Cloud TTS.':'Gemini speech unavailable. Check the local server.')
 return {text,language,body:response.body}
}

// The context clock runs ahead of the speaker, by 100 ms or more on Bluetooth.
// Browsers without outputLatency report undefined.
export function speakerDelay(ctx:AudioContext){
 const delay=(ctx.baseLatency||0)+(ctx.outputLatency||0)
 return Number.isFinite(delay)?Math.max(0,Math.min(1,delay)):0
}

type Stream=Awaited<ReturnType<typeof prepareStream>>
export async function playStream(ctx:AudioContext,{text,language,body}:Stream,signal:AbortSignal,
 render:(clip:SpeechClip,time:number)=>void,previousVoiceEnd=-Infinity,pause=0){
 const reader=body.getReader()
 const bytes=new Uint8Array(rate*2*60)
 const samples=new Float32Array(rate*60)
 const view=new DataView(bytes.buffer)
 const fit=streamingCues(text,language,rate)
 const clip:SpeechClip={transcript:text,audio:new Blob(),cues:fit(samples.subarray(0,0))}
 let received=0,scheduled=0,until=0,frame=0,heard=0,measured=0
 const segments:{start:number,end:number,offset:number}[]=[]
 const sources=new Set<AudioBufferSourceNode>()
 let drained:(()=>void)|undefined
 function tick(){
   // The latency estimate fluctuates. Never let the mouth step backwards.
   const now=heard=Math.max(heard,ctx.currentTime-speakerDelay(ctx))
   while(segments.length&&segments[0].end<=now)segments.shift()
   const part=segments[0]
   if(part&&now>=part.start)render(clip,part.offset+now-part.start)
   else if(scheduled)render(clip,-1)
   frame=requestAnimationFrame(tick)
 }
 function cancel(){
   void reader.cancel().catch(()=>{})
   for(const source of sources){
     source.stop()
     source.disconnect()
   }
   drained?.()
 }
 signal.throwIfAborted()
 signal.addEventListener('abort',cancel,{once:true})
 try{
   while(true){
     const {value,done}=await reader.read()
     signal.throwIfAborted()
     if(value){
       if(received+value.length>bytes.length)throw Error('Speech exceeds 60 seconds.')
       bytes.set(value,received)
       received+=value.length
     }
     if(done&&(!received||received%2))throw Error('Incomplete speech audio.')
     // Network reads can split even a single 16-bit sample. Start with
     // 120 ms of audio and batch subsequent writes into at least 40 ms.
     const count=Math.floor(received/2)
     if(!done&&count-scheduled<rate*(scheduled ? .04 : .12))continue
     for(let i=scheduled;i<count;i++)samples[i]=view.getInt16(i*2,true)/32768
     if(!scheduled&&pause>0){
       const leading=quietEdge(samples.subarray(0,count),rate,'start')
       const wait=remainingPause(pause,previousVoiceEnd,ctx.currentTime,leading)
       // If all buffered audio is silent, more leading silence may yet arrive.
       if(!done&&wait>0&&leading>=count/rate)continue
       until=ctx.currentTime+wait
     }
     if(count>scheduled){
       const buffer=ctx.createBuffer(1,count-scheduled,rate)
       buffer.copyToChannel(samples.subarray(scheduled,count),0)
       const source=ctx.createBufferSource()
       source.buffer=buffer
       source.connect(ctx.destination)
       sources.add(source)
       source.onended=()=>{
         sources.delete(source)
         source.disconnect()
         if(!sources.size)drained?.()
       }
       const start=Math.max(until,ctx.currentTime+.005)
       until=start+buffer.duration
       segments.push({start,end:until,offset:scheduled/rate})
       source.start(start)
       scheduled=count
       if(!frame)frame=requestAnimationFrame(tick)
     }
     const heard=samples.subarray(0,count)
     clip.cues=fit(heard,done)
     if(done||count-measured>=rate*.1){
       clip.loudness=loudness(heard,rate)
       measured=count
     }
     if(done)break
   }
   if(sources.size)await new Promise<void>(resolve=>{drained=resolve})
   signal.throwIfAborted()
   // Sources end on the context clock. Keep animating until the speaker catches up.
   const tail=until+speakerDelay(ctx)-ctx.currentTime
   if(tail>0)await new Promise<void>(resolve=>{
     const timer=setTimeout(resolve,tail*1000)
     drained=()=>{clearTimeout(timer);resolve()}
   })
   signal.throwIfAborted()
   return until-quietEdge(samples.subarray(0,scheduled),rate,'end')
 }catch{
   cancel()
   throw Error('Gemini stream interrupted. Try again.')
 }finally{
   signal.removeEventListener('abort',cancel)
   cancelAnimationFrame(frame)
   reader.releaseLock()
 }
}
