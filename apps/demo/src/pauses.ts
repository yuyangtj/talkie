// Seconds of quiet at either edge of a mono recording. Use the same
// 5 ms, -40 dBFS RMS threshold for streamed PCM and complete WAV clips.
export function quietEdge(samples:Float32Array,rate:number,edge:'start'|'end'){
 const size=Math.max(1,Math.round(rate*.005))
 const limit=Math.min(samples.length,Math.ceil(rate*.45))
 let quiet=0
 while(quiet<limit){
   const count=Math.min(size,limit-quiet)
   const start=edge==='start'?quiet:samples.length-quiet-count
   let energy=0
   for(let i=start;i<start+count;i++)energy+=samples[i]*samples[i]
   if(energy>count*.0001)break
   quiet+=count
 }
 return quiet/rate
}

// Both timestamps must use the same clock. A late response needs no extra wait.
export function remainingPause(target:number,previousVoiceEnd:number,now:number,leading:number){
 return Math.max(0,previousVoiceEnd+target-now-leading)
}

export function waitForPause(seconds:number,signal:AbortSignal){
 signal.throwIfAborted()
 if(seconds<=0)return Promise.resolve()
 return new Promise<void>((resolve,reject)=>{
   function cancel(){clearTimeout(timer);reject(signal.reason)}
   const timer=setTimeout(()=>{
     signal.removeEventListener('abort',cancel)
     resolve()
   },seconds*1000)
   signal.addEventListener('abort',cancel,{once:true})
 })
}
