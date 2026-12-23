import {estimate,type Language} from './estimate.ts'
import {phraseTracker} from './phrases.ts'

// Mouth cues for the audio received so far. Pass complete at EOF.
export function streamingCues(text:string,language:Language,rate:number){
 const plan=estimate(text,language)
 const follow=phraseTracker(plan,rate)
 let cues=plan.cues
 let last=0
 return (pcm:Float32Array,complete=false)=>{
   const seconds=pcm.length/rate
   if(!complete&&seconds-last<.1)return cues
   last=seconds
   try{
     cues=follow(pcm,complete)
   }catch{
     // Leading silence or too few voiced frames for the predicted phones.
     // Keep the previous timeline until another chunk arrives.
   }
   return cues
 }
}
