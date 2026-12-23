import {duration,validate,type Cue,type Pose} from './packages/lip-sync/index.ts'
export const mapping:Pose[]=[
 'rest','mid','open','round','mid','round','wide','pucker','round','open','round',
 'open','back','round','tongue','teeth','pucker','tongue','bite','teeth','back','closed'
]
type Mark={visemeId:number,audioOffset:number}
export function convert(events:Mark[],seconds:number){
 const points=new Map<number,Pose>()
 for(const {visemeId:id,audioOffset:t} of events){
   if(!Number.isInteger(id)||!mapping[id]||!Number.isSafeInteger(t)||t<0)throw Error('Invalid mark')
   if(t/1e7<seconds)points.set(t/1e7,mapping[id])
 }
 const sorted=[...points].sort(([a],[b])=>a-b)
 const cues:Cue[]=[]
 sorted.forEach(([start,pose],i)=>{
   const end=sorted[i+1]?.[0]??seconds
   const prev=cues.at(-1)
   if(prev?.pose===pose)prev.end=end
   else cues.push({start,end,pose})
 })
 if(!cues.some(c=>c.pose!=='rest'))throw Error('Missing speech timing')
 return validate(cues)
}
export function plain(value:unknown){
 if(typeof value!=='string')return ''
 const text=value.trim()
 return text.length<=300&&!/[<>\x00-\x08\x0b-\x1f]/.test(text)?text:''
}
type Result={reason:number,audioData:ArrayBuffer,errorDetails?:string}
interface Synth{
 visemeReceived?:(sender:unknown,event:Mark)=>void
 speakTextAsync:(text:string,done:(result:Result)=>void,failed:(message:string)=>void)=>void
 close:()=>void
}
export async function synthesize(synth:Synth,text:string,success:number,signal:AbortSignal){
 const marks:Mark[]=[]
 synth.visemeReceived=(_,e)=>marks.push({visemeId:e.visemeId,audioOffset:e.audioOffset})
 let cancel=()=>{}
 try{
   const result=await new Promise<Result>((resolve,reject)=>{
     cancel=()=>reject(Error('Timeout'))
     if(signal.aborted)return cancel()
     signal.addEventListener('abort',cancel,{once:true})
     synth.speakTextAsync(text,resolve,reject)
   })
   if(result.reason!==success)throw Error(result.errorDetails||'Synthesis failed')
   const audio=Buffer.from(result.audioData)
   return {transcript:text,audioBase64:audio.toString('base64'),mimeType:'audio/wav',cues:convert(marks,duration(audio))}
 }finally{
   signal.removeEventListener('abort',cancel)
   synth.close()
 }
}
