import {align} from './align.ts'
import {estimate,type Language} from './estimate.ts'

// The duration is unknown until EOF. Fit only the predicted prefix while
// receiving audio, then use the full transcript for the remaining playback.
export function streamingCues(text:string,language:Language,rate:number){
 const plan=estimate(text,language)
 let cues=plan.cues
 let last=0
 return (pcm:Float32Array,complete=false)=>{
   const seconds=pcm.length/rate
   if(!complete&&(seconds-last<.2||seconds>5))return cues
   last=seconds
   const prefix=plan.cues.filter(c=>c.start<seconds)
   try{
     if(complete)return cues=align(pcm,rate,plan)
     if(prefix.length){
       const aligned=align(pcm,rate,prefix)
       const end=aligned.at(-1)!.end
       const tail=plan.cues.slice(prefix.length)
       const shift=Math.max(0,end-(tail[0]?.start??end))
       cues=aligned.concat(tail.map(c=>({...c,start:c.start+shift,end:c.end+shift})))
     }
   }catch{
     // Leading silence or too few voiced frames for the predicted phones.
     // Keep the text estimate until another chunk arrives.
   }
   return cues
 }
}
