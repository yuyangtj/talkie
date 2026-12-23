import React,{useEffect,useRef,useState} from 'react'

// Opt-in, local energy detector. No audio destination, recording or upload.
export function Interruption({active,stop}:{active:boolean,stop:()=>void}){
 const [enabled,toggle]=useState(false)
 const [error,warn]=useState('')
 const interrupt=useRef<null|(()=>void)>(null)
 interrupt.current=active?stop:null
 useEffect(()=>{
   if(!enabled)return
   let closed=false,frame=0
   let stream:MediaStream|undefined,context:AudioContext|undefined
   async function listen(){
     context=new AudioContext()
     await context.resume()
     if(closed)return
     stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true}})
     if(closed){stream.getTracks().forEach(t=>t.stop());return}
     const analyser=context.createAnalyser()
     context.createMediaStreamSource(stream).connect(analyser)
     const data=new Float32Array(analyser.fftSize)
     let since=0
     function check(now:number){
       analyser.getFloatTimeDomainData(data)
       const rms=Math.sqrt(data.reduce((sum,x)=>sum+x*x,0)/data.length)
       if(!interrupt.current||rms<.045)since=0
       else if(!since)since=now
       else if(now-since>=120){interrupt.current();since=0}
       frame=requestAnimationFrame(check)
     }
     frame=requestAnimationFrame(check)
   }
   listen().catch(()=>{if(!closed){warn('Microphone unavailable. Use Stop.');toggle(false)}})
   return ()=>{
     closed=true
     cancelAnimationFrame(frame)
     stream?.getTracks().forEach(t=>t.stop())
     void context?.close()
   }
 },[enabled])
 return <div className="dictionary">
 <label><input type="checkbox" checked={enabled} onChange={e=>{warn('');toggle(e.target.checked)}}/> Interrupt with microphone</label>
 <footer>{error||'Local volume detection only. Use headphones to avoid false stops.'}</footer>
 </div>
}
