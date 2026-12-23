import {lexicon} from './en-lexicon.ts'
export const dictionary:Record<string,string>={
 bob:'bɑb',made:'meɪd',five:'faɪv',blue:'bluː',paper:'peɪpɚ',boats:'boʊts',ship:'ʃɪp',sheep:'ʃiːp',
 full:'fʊl',fool:'fuːl',bit:'bɪt',beat:'biːt',think:'θɪŋk',sink:'sɪŋk',
 hello:'həloʊ',how:'haʊ',are:'ɑɹ',you:'juː',please:'pliːz',move:'muːv',my:'maɪ',purple:'pɝpəl',
 bike:'baɪk',we:'wiː',see:'siː',three:'θɹiː',green:'ɡɹiːn',trees:'tɹiːz'
 }
// Unstressed in running speech, so estimated shorter than content words.
export const weak=new Set('a an the of to in on at and or but is are was be as for from with that it he she we you i my your his her our can will would do'.split(' '))
let common:Map<string,string>|undefined
export function lookup(word:string){
 common??=new Map(lexicon.trim().split('\n').map(line=>line.split(' ') as [string,string]))
 const found=common.get(word)
 if(found||!word.endsWith("'s"))return found
 const stem=common.get(word.slice(0,-2))
 return stem&&stem+(/[szʃʒ]$/.test(stem)?'əz':/[ptkfθ]$/.test(stem)?'s':'z')
}
// Names and rare words only. Later rules see the output of earlier ones.
export const rules:[RegExp,string][]=[
 [/^kn/,'n'],[/^wr/,'r'],[/wh/g,'w'],[/igh/g,'aɪ'],[/tion/g,'ʃən'],
 [/a([^aeiouywx])e('?s?)$/,'eɪ$1$2'],[/i([^aeiouywx])e('?s?)$/,'aɪ$1$2'],[/o([^aeiouywx])e('?s?)$/,'oʊ$1$2'],[/u([^aeiouywx])e('?s?)$/,'uː$1$2'],
 [/([^aeiou])e$/,'$1'],[/([bdfgklmnprstz])\1/g,'$1'],
 [/th/g,'θ'],[/sh/g,'ʃ'],[/ch/g,'tʃ'],[/ph/g,'f'],[/ck/g,'k'],[/ng/g,'ŋ'],[/qu/g,'kw'],[/x/g,'ks'],
 [/ee|ea/g,'iː'],[/oo/g,'uː'],[/ou|ow/g,'aʊ'],[/oa/g,'oʊ'],[/ai|ay/g,'eɪ'],[/au|aw/g,'ɔ'],
 [/er$/,'ɚ'],[/c(?=[eiyɪ])/g,'s'],[/c/g,'k'],[/j/g,'dʒ'],[/^y/,'j'],[/y$/,'i'],[/y/g,'ɪ'],[/r/g,'ɹ'],
 [/a(?![ɪʊ])/g,'æ'],[/e(?!ɪ)/g,'ɛ'],[/i(?!ː|$)/g,'ɪ'],[/o(?!ʊ)/g,'ɑ'],[/u(?!ː)/g,'ʌ'],[/g/g,'ɡ']
]
