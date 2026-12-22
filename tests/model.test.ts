import {trainMotion,predictMotion,targets,type Cue,speechMotionAt} from '../packages/lip-sync/index.ts'
import {readFileSync} from 'node:fs'
import test from 'node:test'
import assert from 'node:assert/strict'
test('learns an amplitude contrast and reuses a serialized model on a new take',()=>{
 const pcm=new Float32Array(1000).fill(.04)
 pcm.fill(.8,500)
 const model=trainMotion([{pcm,rate:1000,cues:[{start:0,end:.5,pose:'closed'},{start:.5,end:1,pose:'open'}]}])
 const take=new Float32Array(1300).fill(.7)
 take.fill(.03,600,1100);take.fill(0,1100)
 const predict=predictMotion(JSON.parse(JSON.stringify(model)),take,1000)
 assert.ok(predict(.3).jaw>predict(.9).jaw+.5)
 for(const t of [-1,1.2,1.3])assert.deepEqual(predict(t),targets.rest)
 assert.throws(()=>predictMotion(model,take,16000))
})
test('evaluate the final words without using them for training',()=>{
 const dir='apps/demo/src/sample/'
 const wav=readFileSync(dir+'sample.wav')
 const start=wav.indexOf('data')+8
 const rate=wav.readUInt32LE(24)
 const pcm=Float32Array.from({length:wav.readUInt32LE(start-4)/2},(_,i)=>wav.readInt16LE(start+2*i)/32768)
 const ref:Cue[]=JSON.parse(readFileSync(dir+'cues.json','utf8'))
 const train=pcm.slice(0,Math.round(1.4*rate)), test=pcm.slice(train.length)
 const model=trainMotion([{pcm:train,rate,cues:ref.filter(c=>c.end<=1.4)}])
 const predict=predictMotion(model,test,rate)
 let error=0,rest=0
 for(let i=0;i<104;i++){
   const t=i*.01
   const frame=predict(t)
   for(const v of Object.values(frame))assert.ok(Number.isFinite(v)&&v>=0&&v<=1)
   const actual=speechMotionAt(ref,1.4+t).jaw
   error+=Math.abs(frame.jaw-actual)
   rest+=actual
 }
 console.log({jawMAE:error/104,restMAE:rest/104})
})
