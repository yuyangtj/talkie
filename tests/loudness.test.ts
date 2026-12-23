import test from 'node:test'
import assert from 'node:assert/strict'
import {loudness,naturalMotionAt,targets,type Cue} from '../packages/lip-sync/index.ts'

const rate=8000
function tone(...parts:[number,number][]){
 return Float32Array.from(parts.flatMap(([seconds,level])=>
   Array.from({length:Math.round(seconds*rate)},(_,i)=>level*Math.sin(2*Math.PI*200*i/rate))))
}
test('loud syllables open the jaw more than quiet ones, within a gentle range',()=>{
 const gain=loudness(tone([.4,.3],[.4,.8],[.4,.3],[.4,.12]),rate)
 assert.ok(gain(.6)>gain(.2))
 assert.ok(gain(1.4)<gain(1))
 for(let t=-.1;t<1.8;t+=.01){
   assert.ok(gain(t)>=.75-1e-9&&gain(t)<=1.15+1e-9)
   assert.ok(Math.abs(gain(t+.01)-gain(t))<.05)
 }
})
test('recording level does not matter and short quiet consonants are ignored',()=>{
 const word=tone([.3,.5],[.06,.02],[.3,.5])
 const gain=loudness(word,rate),quieter=loudness(word.map(x=>x*.1),rate)
 assert.ok(Math.abs(gain(.33)-1)<.01)
 assert.ok(Math.abs(gain(.2)-quieter(.2))<.001)
 assert.equal(loudness(new Float32Array(0),rate)(0),1)
 assert.equal(loudness(new Float32Array(rate),rate)(.5),1)
})
test('gain never breaks lip closure, F contact or rest',()=>{
 const cues:Cue[]=[{pose:'open',start:0,end:.2},{pose:'closed',start:.2,end:.3},{pose:'open',start:.3,end:.5},{pose:'bite',start:.5,end:.6},{pose:'open',start:.6,end:.8}]
 for(const gain of [.75,1.15]){
   for(let t=.2;t<.3;t+=.005)assert.equal(naturalMotionAt(cues,t,gain).jaw,0)
   assert.ok(naturalMotionAt(cues,.55,gain).jaw<=targets.bite.jaw)
   assert.deepEqual(naturalMotionAt(cues,.9,gain),targets.rest)
 }
 for(let t=0;t<.8;t+=.005)assert.ok(naturalMotionAt(cues,t,1.15).jaw<=1)
 assert.ok(naturalMotionAt(cues,.12,.75).jaw<naturalMotionAt(cues,.12).jaw)
})
