import test from 'node:test'
import assert from 'node:assert/strict'
import {motionAt,targets} from '../packages/lip-sync/index.ts'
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
