import {align} from './align.ts'
import {alignPhrases} from './phrases.ts'
import {estimate,type Language} from './estimate.ts'
import {validate} from './speech.ts'

export type TimedWord={word:string,start:number,end:number}
const normalize=(word:string)=>word.normalize('NFC').toLowerCase().replaceAll('’',"'").replace(/^\p{P}+|\p{P}+$/gu,'')

// Word timestamps anchor the estimate. Preserve the relative phone lengths and silence between words.
export function timeWords(text:string,lang:Language,words:TimedWord[],seconds:number){
 const plan=estimate(text.normalize('NFC'),lang)
 if(!Number.isFinite(seconds)||seconds<=0||!words.length||words.length!==plan.words.length)
   throw Error('Expected one timestamp per spoken word')
 const cues=plan.words.flatMap(({word,start,phones},i)=>{
   const w=words[i]
   if(normalize(w.word)!==normalize(word))throw Error('Transcript mismatch at word '+(i+1))
   // Recognition can round the final offset up to the next tenth of a second.
   const end=Math.min(w.end,seconds)
   if(!Number.isFinite(w.start)||!Number.isFinite(w.end)||w.start>=end||w.end>seconds+.1)
     throw Error('Invalid timestamp at word '+(i+1))
   const length=phones.at(-1)!.cue.end-start
   const at=(t:number)=>w.start+(t-start)/length*(end-w.start)
   return phones.map(({cue},j)=>({
     pose:cue.pose,start:at(cue.start),end:j===phones.length-1?end:at(cue.end)
   }))
 })
 return validate(cues)
}

// Alignment preserves phone order and may insert rests between words.
export function alignTranscript(pcm:Float32Array,rate:number,text:string,lang:Language,marks?:readonly number[]){
 const plan=estimate(text.normalize('NFC'),lang)
 const cues=marks?align(pcm,rate,plan,marks):alignPhrases(pcm,rate,plan)
 const speech=cues.filter(c=>c.pose!=='rest')
 let index=0
 const words:TimedWord[]=plan.words.map(({word,phones})=>{
   const start=speech[index].start
   index+=phones.length
   return {word,start,end:speech[index-1].end}
 })
 return {words,cues}
}
