import type {Cue,Pose} from './speech.ts'
export type Language='sv'|'en'
export type Engine={setVoice:(code:string)=>unknown,textToIpa:(word:string)=>string}
import * as sv from './sv.ts'
import * as en from './en.ts'
type Guide={dictionary:Record<string,string>,rules:[RegExp,string][],weak:Set<string>,lookup?:(word:string)=>string|undefined}
const languages:Record<Language,Guide>={sv,en}

export function viseme(phone:string):Pose{
 const p=phone[0]
 if('bmp'.includes(p))return 'closed'
 if('fv'.includes(p))return 'bite'
 if('lθðɭ'.includes(p))return 'tongue'
 if('yʏ'.includes(p))return 'front'
 if('ʉɵ'.includes(p))return 'central'
 if('øœ'.includes(p))return 'rounded'
 if('uʊwʃʒɧ'.includes(p))return 'pucker'
 if('oɔɒɹɚɝ'.includes(p))return 'round'
 if('ijɪe'.includes(p))return 'wide'
 if('aɑæɐ'.includes(p))return 'open'
 if('sztdnɕʂʈɖɳ'.includes(p))return 'teeth'
 if('kgɡŋhɦ'.includes(p))return 'back'
 return 'mid'
}
export function estimate(text:string,lang:Language='en',engine?:Engine){
 const cues:Cue[]=[],words:{index:number,start:number,word:string,source:string,phones:{ipa:string,cue:Cue}[]}[]=[]
 let time=0
 if(engine)try{engine.setVoice(lang==='sv'?'sv':'en-us')}catch{engine=undefined}
 for(const match of text.matchAll(/\p{L}+(?:[’']\p{L}+)*/gu)){
   const word=match[0].normalize('NFC').toLowerCase().replaceAll('’',"'"),index=match.index!
   let ipa=Object.hasOwn(languages[lang].dictionary,word)?languages[lang].dictionary[word]:''
   let source='practice'
   if(!ipa){ipa=languages[lang].lookup?.(word)??'';source=ipa?'dictionary':source}
   if(!ipa&&engine)try{ipa=engine.textToIpa(word).trim();source='eSpeak'}catch{}
   if(!ipa){
     ipa=languages[lang].rules.reduce((w,[pattern,replacement])=>w.replace(pattern,replacement),word)
     source='estimated'
   }
   const parts=ipa.match(/\p{Ll}ː?/gu)??[]
   if(!parts.length)continue
   const phones=[] as {ipa:string,cue:Cue}[]
   words.push({index,start:time,word:match[0],source,phones})
   const weights=parts.map(p=>p.endsWith('ː')?2.1:/[aeiouyɛʉøɪɑʊʏɐəæɔœɵʌɝɚɒ]/.test(p)?1.3:1)
   const duration=(.135+.052*parts.length+.048*parts.filter(p=>p.endsWith('ː')).length)*(languages[lang].weak.has(word)?.7:1)
   const total=weights.reduce((a,b)=>a+b,0)
   parts.forEach((part,i)=>{
     const end=time+duration*weights[i]/total
     const cue={start:time,end,pose:viseme(part)}
     cues.push(cue);phones.push({ipa:part,cue});time=end
   })
   const punctuation=text[index+match[0].length]??''
   time+=/[.!?]/.test(punctuation)?.28:/[,;:]/.test(punctuation)?.16:0
 }
 return {cues,words}
}
