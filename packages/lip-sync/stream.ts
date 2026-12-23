import {align,frames} from './align.ts'
import {estimate,type Language} from './estimate.ts'
import {validate,type Cue} from './speech.ts'

type Plan=ReturnType<typeof estimate>
type Phrase=Plan&{start:number,length:number,pause:number}

// Punctuation leaves a gap in the estimate. Each side is a phrase.
function phrases(plan:Plan){
 const result:Phrase[]=[]
 for(const word of plan.words){
   const cues=word.phones.map(p=>p.cue)
   const last=result.at(-1)
   const gap=last?word.start-last.start-last.length:0
   if(last&&gap<.01){
     last.words.push(word)
     last.cues.push(...cues)
     last.length=cues.at(-1)!.end-last.start
   }else{
     if(last)last.pause=gap
     result.push({words:[word],cues,start:word.start,length:cues.at(-1)!.end-word.start,pause:0})
   }
 }
 return result
}

// People speak long phrases faster. Seconds of audio per estimated second.
function typicalPace(words:number){
 return Math.max(.68,Math.min(1,.62+1.25/words))
}

// Quiet stretches of at least 100 ms, including one still in progress.
function pauses(pcm:Float32Array,rate:number){
 const {data,step}=frames(pcm,rate)
 const first=data.findIndex(f=>f.energy>.3)
 const gaps:{start:number,end:number}[]=[]
 let from=-1
 for(let i=first;i<=data.length;i++){
   const quiet=i<data.length&&data[i].energy<.2
   if(quiet&&from<0)from=i
   if(!quiet&&from>=0){
     if((i-from)*step>=.1)gaps.push({start:from*step,end:Math.min(i*step,pcm.length/rate)})
     from=-1
   }
 }
 return {onset:first*step,gaps}
}

// The rest of the audio is unknown until EOF. Pauses show where each phrase
// begins, and finished phrases are aligned on their own. The phrase being
// spoken follows a typical pace, corrected by the phrases before it.
export function streamingCues(text:string,language:Language,rate:number){
 const plan=estimate(text,language)
 const parts=phrases(plan)
 const finished=new Map<string,Cue[]>()
 let cues=plan.cues
 let last=0

 function finish(phrase:Phrase,start:number,end:number){
   const key=phrase.start+' '+start+' '+end
   let result=finished.get(key)
   if(!result){
     const scale=(end-start)/phrase.length
     result=phrase.cues.map(c=>({...c,start:start+(c.start-phrase.start)*scale,end:start+(c.end-phrase.start)*scale}))
     try{
       const from=Math.round(start*rate)
       result=align(current.subarray(from,Math.round(end*rate)),rate,phrase)
         .map(c=>({...c,start:c.start+from/rate,end:c.end+from/rate}))
     }catch{ /* Too short or too quiet to align. Keep the scaled estimate. */ }
     finished.set(key,result)
   }
   return result
 }
 let current:Float32Array

 function follow(pcm:Float32Array,complete:boolean){
   current=pcm
   const now=pcm.length/rate
   const {onset,gaps}=pauses(pcm,rate)
   const result:Cue[]=[]
   let start=onset,index=0,voice=1
   let inside:typeof gaps=[]
   const pace=(p:Phrase)=>typicalPace(p.words.length)*voice
   for(const gap of gaps){
     if(index===parts.length-1)break
     const phrase=parts[index]
     const spoken=gap.start-start-inside.reduce((sum,g)=>sum+g.end-g.start,0)
     const progress=spoken/(phrase.length*pace(phrase))
     const length=gap.end-gap.start
     if(length>=.25&&progress>.5||length>=.12&&progress>.8){
       result.push(...finish(phrase,start,gap.start))
       // Longer phrases say more about this speaker. "Hej!" says very little.
       const size=phrase.words.length
       voice*=Math.max(.7,Math.min(1.4,progress))**(size/(size+4))
       // A pause in progress lasts at least until now.
       start=gap.end>=now?Math.max(now,gap.start+phrase.pause):gap.end
       index++
       inside=[]
     }else inside.push(gap)
   }
   if(complete){
     // Align everything after the last recognized pause together.
     const rest=parts.slice(index)
     const from=index?Math.round(start*rate):0
     const tail=align(pcm.subarray(from),rate,{cues:rest.flatMap(p=>p.cues),words:rest.flatMap(p=>p.words)})
     return validate(result.concat(tail.map(c=>({...c,start:c.start+from/rate,end:c.end+from/rate}))))
   }
   for(;index<parts.length;index++){
     const phrase=parts[index]
     const spoken=now-start-inside.reduce((sum,g)=>sum+g.end-g.start,0)
     // Slow down rather than run into the next phrase while still speaking.
     const scale=Math.max(pace(phrase),Math.min(pace(phrase)*1.35,(spoken+.1)/phrase.length))
     const place=(t:number)=>{
       let at=start+(t-phrase.start)*scale
       for(const g of inside)if(at>g.start)at+=g.end-g.start
       return at
     }
     const forecast=phrase.cues.map(c=>({...c,start:place(c.start),end:place(c.end)}))
     // Fit the sounds already heard, and keep the forecast for the rest.
     const heard=forecast.findIndex(c=>c.end>now)
     const count=heard<0?forecast.length:heard
     let fitted:Cue[]=[]
     if(count>3){
       const from=Math.round(start*rate),end=forecast[count-1].end
       try{
         fitted=align(pcm.subarray(from,Math.round(end*rate)),rate,{cues:phrase.cues.slice(0,count),words:phrase.words})
           .map(c=>({...c,start:c.start+from/rate,end:Math.min(c.end+from/rate,end)}))
       }catch{ /* Too few frames. The forecast is still usable. */ }
     }
     result.push(...(fitted.length?fitted.concat(forecast.slice(count)):forecast))
     start=result.at(-1)!.end+phrase.pause
     inside=[]
   }
   return validate(result)
 }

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
