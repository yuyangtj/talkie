import type {Cue,Pose} from './speech.ts'
export type Language='sv'|'en'
export type Engine={setVoice:(code:string)=>unknown,textToIpa:(word:string)=>string}
export const examples={
 sv:['Jag vill köpa en blå bil.','Bil, by, bu, bo.','Ful, full.','Glas, glass.','Sil, syl.','Sju, tjugo, sjö.','Å, ä, ö.'],
 en:['Bob made five blue paper boats.','Ship, sheep.','Full, fool.','Bit, beat.','Think, sink.']
}
// Broad forms for the visual guide. Stress and pitch accents are omitted.
const dictionary:Record<Language,Record<string,string>>={
 sv:{
 jag:'jɑː',vill:'vɪlː',köpa:'ɕøːpa',en:'ɛn',blå:'bloː',bil:'biːl',by:'byː',bu:'bʉː',bo:'buː',
 ful:'fʉːl',full:'fɵlː',glas:'ɡlɑːs',glass:'ɡlasː',fil:'fiːl',sil:'siːl',syl:'syːl',
 sju:'ɧʉː',tjugo:'ɕʉːɡʊ',sjö:'ɧøː',å:'oː',ä:'ɛː',ö:'øː',
 hus:'hʉːs',sol:'suːl',båt:'boːt',äta:'ɛːta',öl:'øːl',hej:'hɛj',hur:'hʉːr',mår:'moːr',du:'dʉː',
 heter:'heːtɛr',är:'ɛːr',och:'ɔk',det:'deː',bra:'brɑː',tack:'takː',för:'føːr',
 mamma:'mamːa',pappa:'papːa',vatten:'vatːɛn',fisk:'fɪsk',lampa:'lamːpa',svenska:'svɛnːska',
 skola:'skuːla',kan:'kanː',inte:'ɪnːtɛ',dig:'dɛj',mig:'mɛj',att:'atː',vi:'viː',på:'poː',
 god:'ɡuːd',morgon:'mɔrːɔn',kaffe:'kafːɛ',mjölk:'mjœlk',katt:'katː',hund:'hɵnːd'
 },
 en:{
 bob:'bɑb',made:'meɪd',five:'faɪv',blue:'bluː',paper:'peɪpɚ',boats:'boʊts',ship:'ʃɪp',sheep:'ʃiːp',
 full:'fʊl',fool:'fuːl',bit:'bɪt',beat:'biːt',think:'θɪŋk',sink:'sɪŋk',
 hello:'həloʊ',how:'haʊ',are:'ɑɹ',you:'juː',please:'pliːz',move:'muːv',my:'maɪ',purple:'pɝpəl',
 bike:'baɪk',we:'wiː',see:'siː',three:'θɹiː',green:'ɡɹiːn',trees:'tɹiːz'
 }
}
const rules:Record<Language,[RegExp,string][]>={
 sv:[[/sch|skj|stj|sj|sk(?=[eiyäö])/g,'ɧ'],[/tj|kj|k(?=[eiyäö])/g,'ɕ'],[/g(?=[eiyäö])|[ldh]j/g,'j'],[/ng/g,'ŋ'],[/ck/g,'kː'],[/([bcdfghjklmnprstv])\1/g,'$1ː'],[/å/g,'o'],[/ä/g,'ɛ'],[/ö/g,'ø'],[/u/g,'ʉ'],[/x/g,'ks'],[/c/g,'s'],[/w/g,'v']],
 en:[[/([^aeiou])e$/,'$1'],[/th/g,'θ'],[/sh/g,'ʃ'],[/ch/g,'tʃ'],[/ph/g,'f'],[/ng/g,'ŋ'],[/ee|ea/g,'iː'],[/oo/g,'uː'],[/ou|ow/g,'aʊ'],[/oa/g,'oʊ'],[/ai|ay/g,'eɪ'],[/c(?=[eiy])/g,'s'],[/c/g,'k'],[/j/g,'dʒ'],[/y/g,'j'],[/r/g,'ɹ']]
}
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
 return 'mid'
}
export function estimate(text:string,lang:Language='en',engine?:Engine){
 const cues:Cue[]=[],words:{index:number,start:number,word:string,source:string,phones:{ipa:string,cue:Cue}[]}[]=[]
 let time=0
 if(engine)try{engine.setVoice(lang==='sv'?'sv':'en-us')}catch{engine=undefined}
 for(const match of text.matchAll(/\p{L}+(?:[’']\p{L}+)*/gu)){
   const word=match[0].toLowerCase(),index=match.index!
   let ipa=Object.hasOwn(dictionary[lang],word)?dictionary[lang][word]:''
   let source='practice'
   if(!ipa&&engine)try{ipa=engine.textToIpa(word).trim();source='eSpeak'}catch{}
   if(!ipa){
     ipa=rules[lang].reduce((w,[pattern,replacement])=>w.replace(pattern,replacement),word)
     source='estimated'
   }
   const parts=ipa.match(/\p{Ll}ː?/gu)??[]
   if(!parts.length)continue
   const phones=[] as {ipa:string,cue:Cue}[]
   words.push({index,start:time,word:match[0],source,phones})
   const weights=parts.map(p=>p.endsWith('ː')?2.1:/[aeiouyɛʉøɪɑʊʏɐəæɔœɵ]/.test(p)?1.3:1)
   const duration=.135+.052*parts.length+.048*parts.filter(p=>p.endsWith('ː')).length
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
