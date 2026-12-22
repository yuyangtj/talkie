import test from 'node:test'
import assert from 'node:assert/strict'
import {align,estimate,type Cue} from '../packages/lip-sync/index.ts'
import {benchmark} from '../apps/lab/metrics.ts'
import {readFileSync} from 'node:fs'

test('delayed quiet closure follows the audio, including leading and trailing silence',()=>{
 const pcm=new Float32Array(1000)
 pcm.fill(.8,100,620);pcm.fill(.8,720,950)
 const output=align(pcm,1000,[{pose:'open',start:0,end:.45},{pose:'closed',start:.45,end:.55},{pose:'open',start:.55,end:1}])
 assert.equal(output[0].start,.1)
 assert.ok(Math.abs(output[1].start-.62)<.021)
 assert.ok(Math.abs(output[2].end-.95)<.001)
 assert.throws(()=>align(new Float32Array(100),1000,output))
 assert.throws(()=>align(pcm,1000,[]))
})

test('compare sample against annotations excluded from alignment',()=>{
 const dir='apps/demo/src/sample/'
 const wav=readFileSync(dir+'sample.wav')
 const start=wav.indexOf('data')+8
 const pcm=Float32Array.from({length:wav.readUInt32LE(start-4)/2},(_,i)=>wav.readInt16LE(start+2*i)/32768)
 const cues=estimate(readFileSync(dir+'sample.txt','utf8')).cues
 const aligned=align(pcm,wav.readUInt32LE(24),cues)
 const ref:Cue[]=JSON.parse(readFileSync(dir+'cues.json','utf8'))
 const span=(ref.at(-1)!.end-ref[0].start)/cues.at(-1)!.end
 const baseline=cues.map(c=>({pose:c.pose,start:ref[0].start+c.start*span,end:ref[0].start+c.end*span}))
 console.log({baseline:benchmark(baseline,ref),aligned:benchmark(aligned,ref)})
 assert.ok(benchmark(aligned,ref)!.mean<benchmark(baseline,ref)!.mean)
 assert.deepEqual(aligned.map(c=>c.pose),cues.map(c=>c.pose))
 assert.ok(aligned.at(-1)!.end<=pcm.length/22050)
})
