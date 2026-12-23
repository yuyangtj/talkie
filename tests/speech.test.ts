import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {convert,plain,synthesize} from '../azure.ts'
import {duration,validate,poseAt,type Cue} from '../packages/lip-sync/index.ts'
const wav=readFileSync('apps/demo/src/sample/sample.wav')
const sample=validate(JSON.parse(readFileSync('apps/demo/src/sample/cues.json','utf8')))
const fixture:Cue[]=[{start:.1,end:.2,pose:'closed'},{start:.2,end:.4,pose:'open'},{start:.5,end:.6,pose:'bite'}]
test('half-open intervals and gaps',()=>{
 assert.deepEqual([0,.1,.199,.2,.4,.45,.5,.6].map(t=>poseAt(fixture,t)),['rest','closed','closed','open','rest','rest','bite','rest'])
})
test('invalid input',()=>{
 for(const [start,end] of [[-1,1],[0,0],[1,.5],[NaN,1],[1,Infinity],[.3,.5]])assert.throws(()=>validate([...fixture,{start,end,pose:'open'}]))
 assert.throws(()=>validate([{start:0,end:1,pose:'bad'}] as unknown as Cue[]))
 assert.throws(()=>duration(wav.subarray(0,100)))
 for(const v of ['  ','<speak>Hello</speak>',1,'a'.repeat(301),null])assert.equal(plain(v),'')
 assert.equal(plain(' Hey '),'Hey')
 assert.equal(plain('a'.repeat(300)).length,300)
})
test('waveform landmarks and trailing silence',()=>{
 assert.ok(duration(wav)>2.7)
 assert.deepEqual([.04,.17,.3,.49,.83,1.18,1.34,1.435,1.68,1.88,2.52].map(t=>poseAt(sample,t)),['rest','closed','open','closed','bite','closed','pucker','closed','closed','closed','rest'])
})
const mark=(visemeId:number,audioOffset:number)=>({visemeId,audioOffset})
test('all Azure IDs, ticks, duplicate offsets and merging',()=>{
 const expected='rest mid open round mid round wide pucker round open round open back round tongue teeth pucker tongue bite teeth back closed'.split(' ')
 const cues=convert(expected.map((_,i)=>mark(i,i*1e7)).reverse(),22)
 expected.forEach((v,i)=>assert.equal(poseAt(cues,i+.5),v))
 assert.deepEqual(convert([mark(21,3e6),mark(5,1e6),mark(21,1e6),mark(0,5e6)],1),[{start:.1,end:.5,pose:'closed'},{start:.5,end:1,pose:'rest'}])
 for(const events of [[],[mark(0,0)],[mark(22,0)],[mark(1,-1)]])assert.throws(()=>convert(events,1))
})
test('mock SDK returns the same WAV and closes on success and cancellation',async()=>{
 let closed=0
 const mock={visemeReceived:(_:unknown,event:ReturnType<typeof mark>)=>{void event},
 speakTextAsync(text:string,done:(r:{reason:number,audioData:ArrayBuffer})=>void){
   assert.equal(text,'Bob made five blue paper boats.')
   this.visemeReceived(null,mark(21,1200000));this.visemeReceived(null,mark(0,24400000))
   done({reason:1,audioData:Uint8Array.from(wav).buffer})
 },close(){closed++}}
 const clip=await synthesize(mock,'Bob made five blue paper boats.',1,new AbortController().signal)
 assert.equal(clip.audioBase64,wav.toString('base64'))
 assert.equal(clip.cues.at(-1)?.end,duration(wav))
 await assert.rejects(synthesize(mock,'',1,AbortSignal.abort()))
 assert.equal(closed,2)
})
