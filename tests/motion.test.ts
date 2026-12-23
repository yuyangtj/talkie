import test from 'node:test'
import assert from 'node:assert/strict'
import {motionAt,targets,viseme} from '../packages/lip-sync/index.ts'
import {poses,type Cue} from '../packages/lip-sync/index.ts'
import {readFileSync} from 'node:fs'
const sample:Cue[]=JSON.parse(readFileSync('apps/demo/src/sample/cues.json','utf8'))
test('full closure on every millisecond of every bilabial',()=>{
 for(const cue of sample.filter(c=>c.pose==='closed')){
   for(let t=cue.start;t<cue.end;t+=.001)assert.equal(motionAt(sample,t).jaw,0)
 }
})
test('smooth boundaries, even with 8 ms cues',()=>{
 for(const a of poses)for(const b of poses){
  const pair:Cue[]=[{pose:a,start:0,end:.008},{pose:b,start:.008,end:.016}]
  const left=Object.values(motionAt(pair,.008-1e-8))
  Object.values(motionAt(pair,.008+1e-8)).forEach((v,i)=>assert.ok(Math.abs(v-left[i])<.0001,a+' to '+b))
  assert.deepEqual(motionAt(pair,.004),targets[a])
  assert.deepEqual(motionAt(pair,.012),targets[b])
 }
})
test('motion interpolates, stepped mode stays fixed and seeks are deterministic',()=>{
 const frame=motionAt(sample,.242)
 assert.ok(frame.jaw>0&&frame.jaw<1)
 assert.equal(motionAt(sample,.242,0).jaw,1)
 assert.deepEqual(motionAt(sample,2.52),targets.rest)
 assert.deepEqual(motionAt(sample,.242),frame)
})
test('gaps and final silence are exactly at rest',()=>{
 const c:Cue[]=[{start:.2,end:.4,pose:'open'},{start:.6,end:.7,pose:'wide'}]
 for(const t of [0,.2,.4,.5,.6,.7,1])assert.deepEqual(motionAt(c,t),targets.rest)
})
import {estimate,speechMotionAt} from '../packages/lip-sync/index.ts'
test('the lips anticipate Swedish vowels without losing B contact',()=>{
 const frames=['bil','by','bu','bo'].map(text=>{
   const {cues}=estimate(text,'sv')
   const t=cues[0].end
   const frame=speechMotionAt(cues,t-.001)
   assert.equal(frame.jaw,0)
   assert.ok(Math.abs(frame.width-speechMotionAt(cues,t+.001).width)<.01)
   return frame
 })
 assert.ok(frames[0].width>frames[1].width)
 assert.ok(frames[1].protrusion>frames[2].protrusion)
 assert.ok(frames[2].compression>frames[3].compression)
})
test('no anticipation across silence or in stepped mode',()=>{
 const pair:Cue[]=[{pose:'closed',start:0,end:.1},{pose:'wide',start:.11,end:.2}]
 assert.deepEqual(speechMotionAt(pair,.09),motionAt(pair,.09))
 pair[1].start=.1
 assert.deepEqual(speechMotionAt(pair,.09,0),targets.closed)
})
test('jaw and tongue timing can vary independently and never break lip contact',()=>{
 const cues:Cue[]=[{pose:'closed',start:0,end:.2},{pose:'tongue',start:.2,end:.5}]
 const normal=speechMotionAt(cues,.23)
 const faster=speechMotionAt(cues,.23,.065,{jaw:.3})
 assert.ok(faster.jaw>normal.jaw)
 assert.equal(faster.tongue,normal.tongue)
 assert.ok(normal.tongue>faster.jaw)
 for(let t=0;t<.2;t+=.001)assert.equal(speechMotionAt(cues,t).jaw,0)
 assert.deepEqual(speechMotionAt(cues,.23,0),targets.tongue)
 assert.throws(()=>speechMotionAt(cues,.23,.065,{detail:-1}))
})

import {naturalMotionAt,streamingMotion} from '../packages/lip-sync/index.ts'

test('short phones influence lip width without a full pose change',()=>{
 const cues:Cue[]=[{pose:'round',start:0,end:.2},{pose:'wide',start:.2,end:.22},{pose:'round',start:.22,end:.5}]
 const width=naturalMotionAt(cues,.21).width
 assert.ok(width>targets.round.width)
 assert.ok(width<(targets.wide.width+targets.round.width)/2)
 assert.equal(speechMotionAt(cues,.21).width,targets.wide.width)
})

test('natural movement preserves closures, rests and deterministic seeking',()=>{
 for(const cue of sample.filter(c=>c.pose==='closed')){
   for(let t=cue.start;t<cue.end;t+=.001)assert.equal(naturalMotionAt(sample,t).jaw,0)
 }
 const cues:Cue[]=[{pose:'open',start:0,end:.18},{pose:'wide',start:.19,end:.4}]
 assert.deepEqual(naturalMotionAt(cues,.185),targets.rest)
 assert.deepEqual(naturalMotionAt(cues,.16),naturalMotionAt(cues.slice(0,1),.16))
})

test('stream updates blend from the last displayed lips while preserving contact',()=>{
 const sampleFrame=streamingMotion()
 const a:Cue[]=[{pose:'open',start:0,end:1}]
 const b:Cue[]=[{pose:'wide',start:0,end:1}]
 const last=sampleFrame(a,.3)
 assert.deepEqual(sampleFrame(b,.31),last)
 const halfway=sampleFrame(b,.35)
 assert.ok(halfway.width>last.width&&halfway.width<targets.wide.width)
 assert.deepEqual(sampleFrame(b,.4),naturalMotionAt(b,.4))
 assert.equal(sampleFrame([{pose:'closed',start:0,end:1}],.41).jaw,0)
 assert.deepEqual(sampleFrame(b,-1),targets.rest)
})

test('Södertälje carries the vowel shape through short consonants',()=>{
 const {words,cues}=estimate('Södertälje.','sv')
 assert.equal(words[0].phones.map(p=>p.ipa).join(''),'sœdɛʈɛlːjɛ')
 const center=(i:number)=>naturalMotionAt(cues,(cues[i].start+cues[i].end)/2)
 assert.ok(center(1).round>center(3).round)
 // The tongue reaches for the L while the outer lips start preparing J.
 assert.ok(center(6).tongue>center(5).tongue)
 assert.ok(center(6).width>targets.tongue.width)
 for(const c of cues.slice(1)){
   const a=naturalMotionAt(cues,c.start-.00001)
   const b=naturalMotionAt(cues,c.start+.00001)
   for(const k of Object.keys(a) as (keyof typeof a)[])assert.ok(Math.abs(a[k]-b[k])<.001)
 }
})

test('a short tongue cue between rounded vowels keeps the lips rounded',()=>{
 const cues:Cue[]=[{pose:'rounded',start:0,end:.25},{pose:'tongue',start:.25,end:.31},{pose:'rounded',start:.31,end:.56}]
 const m=naturalMotionAt(cues,.28)
 assert.ok(m.round>.8)
 assert.ok(m.tongue>.4)
})

test('F and V reach lip to teeth contact between open vowels, S only narrows the jaw',()=>{
 for(const length of [.05,.08,.14]){
   const around=(pose:Cue['pose']):Cue[]=>[{pose:'open',start:0,end:.25},{pose,start:.25,end:.25+length},{pose:'open',start:.25+length,end:.6}]
   const middle=.25+length/2
   const bite=naturalMotionAt(around('bite'),middle)
   assert.ok(bite.jaw<=targets.bite.jaw)
   assert.ok(bite.teeth>=targets.bite.teeth)
   const teeth=naturalMotionAt(around('teeth'),middle).jaw
   assert.ok(teeth<=.34&&teeth>=targets.teeth.jaw)
   // The vowels still open, and the contact never causes a visible jump.
   assert.ok(naturalMotionAt(around('bite'),.12).jaw>.9)
   for(let t=.01;t<.59;t+=.001){
     assert.ok(Math.abs(naturalMotionAt(around('bite'),t).jaw-naturalMotionAt(around('bite'),t+.001).jaw)<.025)
   }
 }
})

test('K, G, H and NG follow the neighboring vowels without an extra jaw flap',()=>{
 for(const ipa of ['k','kː','ɡ','h','ŋ'])assert.equal(viseme(ipa),'back')
 const between=(vowel:Cue['pose'],pose:Cue['pose']):Cue[]=>[{pose:vowel,start:0,end:.2},{pose,start:.2,end:.27},{pose:vowel,start:.27,end:.5}]
 const at=(vowel:Cue['pose'],pose:Cue['pose']='back')=>naturalMotionAt(between(vowel,pose),.235)
 // The jaw never opens past a narrow neighbor, as the old mid pose did.
 for(const vowel of ['wide','pucker','front','central'] as const){
   assert.ok(at(vowel).jaw<=targets[vowel].jaw+1e-9)
   assert.ok(at(vowel,'mid').jaw>targets[vowel].jaw)
   const drift=(pose:Cue['pose'])=>Math.abs(at(vowel,pose).width-targets[vowel].width)
   assert.ok(drift('back')<drift('mid')*.5)
 }
 assert.ok(at('pucker').round>.85)
 assert.ok(at('open').jaw<targets.open.jaw)
})

test('a pause revealed by a stream update closes the mouth gradually',()=>{
 const sampleFrame=streamingMotion()
 const open=sampleFrame([{pose:'open',start:0,end:1}],.3).jaw
 const paused:Cue[]=[{pose:'open',start:0,end:.25},{pose:'open',start:.8,end:1}]
 let previous=open
 for(let t=.31;t<.42;t+=1/60){
   const {jaw}=sampleFrame(paused,t)
   assert.ok(jaw<=previous&&previous-jaw<.3)
   previous=jaw
 }
 assert.equal(previous,0)
})
