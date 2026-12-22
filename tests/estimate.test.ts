import {examples} from '../apps/demo/src/examples.ts'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {estimate} from '../packages/lip-sync/index.ts'
import {validate,poseAt} from '../packages/lip-sync/index.ts'
test('word offsets reference original UTF-16 indices, with punctuation pauses',()=>{
 const text='  Bob,   move five blue boats!'
 const {words,cues}=estimate(text)
 validate(cues)
 assert.deepEqual(words.map(w=>w.index),[2,9,14,19,24])
 assert.equal(poseAt(cues,words[1].start-.1),'rest')
 assert.deepEqual(words.map(w=>poseAt(cues,w.start)),['closed','closed','bite','closed','closed'])
})
test('input with no English spelling leaves mouth at rest',()=>{
 assert.deepEqual(estimate('...').cues,[])
})
import {viseme} from '../packages/lip-sync/index.ts'
test('practice phrases have complete built-in guides',()=>{
 for(const lang of ['sv','en'] as const)for(const text of examples[lang]){
  const plan=estimate(text,lang)
  validate(plan.cues)
  assert.ok(plan.words.length)
  assert.ok(plan.words.every(w=>w.source==='practice'))
 }
})
test('Swedish rounded vowels are distinct and length changes timing',()=>{
 const {words}=estimate('Bil, by, bu, bo.','sv')
 assert.deepEqual(words.map(w=>w.phones[1].cue.pose),['wide','front','central','pucker'])
 const pair=estimate('glas glass','sv').words
 const lengths=pair.map(w=>w.phones.map(({cue})=>cue.end-cue.start))
 assert.ok(lengths[0][2]>lengths[1][2])
 assert.ok(lengths[0][3]<lengths[1][3])
 assert.equal(viseme('øː'),'rounded')
})
test('Swedish char indices and optional engine fallback',()=>{
 const line='🙂 Jag vill köpa en blå bil.'
 const plan=estimate(line,'sv')
 for(const w of plan.words)assert.equal(line.slice(w.index,w.index+w.word.length),w.word)
 let voice=''
 const engine={setVoice:(code:string)=>voice=code,textToIpa:()=> 'fˈyːr'}
 const word=estimate('fyr','sv',engine).words[0]
 assert.equal(voice,'sv')
 assert.equal(word.phones[1].cue.pose,'front')
 assert.equal(estimate('fyr','sv').words[0].source,'estimated')
})
