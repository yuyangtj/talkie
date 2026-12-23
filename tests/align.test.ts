import test from 'node:test'
import assert from 'node:assert/strict'
import {align,alignTranscript,estimate,type Cue} from '../packages/lip-sync/index.ts'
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
 const plan=estimate(readFileSync(dir+'sample.txt','utf8'))
 const {cues}=plan
 const aligned=align(pcm,wav.readUInt32LE(24),plan)
 const ref:Cue[]=JSON.parse(readFileSync(dir+'cues.json','utf8'))
 const span=(ref.at(-1)!.end-ref[0].start)/cues.at(-1)!.end
 const baseline=cues.map(c=>({pose:c.pose,start:ref[0].start+c.start*span,end:ref[0].start+c.end*span}))
 console.log({baseline:benchmark(baseline,ref),aligned:benchmark(aligned,ref)})
 assert.ok(benchmark(aligned,ref)!.mean<benchmark(baseline,ref)!.mean)
 assert.deepEqual(aligned.map(c=>c.pose),cues.map(c=>c.pose))
 assert.ok(aligned.at(-1)!.end<=pcm.length/22050)
})

test('fast Swedish opening, two stop closures and a word gap stay distinct',()=>{
 // Synthetic 10 ms frames based on landmarks in a Gemini take, with no network dependency.
 const rate=16000
 const pcm=new Float32Array(rate*2.5)
 const segment=(from:number,to:number,amplitude:number,hz=200)=>{
   for(let i=from*16;i<to*16;i++)pcm[i]=amplitude*Math.sin(2*Math.PI*hz*i/rate)
 }
 segment(0,330,.8)
 segment(330,450,.24,4000) // ɕ in köpa
 segment(450,600,.7)
 segment(720,870,.6) // vowel after p
 segment(950,1250,.4) // en
 segment(1350,1850,.55) // lå
 segment(1980,2330,.3) // il
 segment(2330,2500,.02,3500)
 const {cues:aligned,words}=alignTranscript(pcm,rate,'Jag vill köpa en blå bil.','sv')
 assert.deepEqual(words.map(w=>w.word),['Jag','vill','köpa','en','blå','bil'])
 assert.ok(words[2].end<words[3].start)
 const phones=aligned.filter(c=>c.pose!=='rest')
 assert.equal(phones.length,17)
 for(const [i,ms] of [[5,330],[6,450],[7,600],[8,720],[9,950],[11,1250],[14,1850],[15,1980]]){
   assert.ok(Math.abs(phones[i].start*1000-ms)<=30,`phone ${i} started at ${phones[i].start}`)
 }
 assert.ok(aligned.some(c=>c.pose==='rest'&&c.start<=.89&&c.end>=.93))
 assert.ok(Math.abs(phones.at(-1)!.end-2.33)<.01)
})

test('a recording without marks never places words inside a long pause',()=>{
 const rate=8000
 const pcm=new Float32Array(rate*4)
 for(const [from,to] of [[.1,.4],[1.9,2.7],[3.1,3.9]])for(let i=Math.round(from*rate);i<Math.round(to*rate);i++)
   pcm[i]=.6*Math.sin(2*Math.PI*200*i/rate)
 const {words}=alignTranscript(pcm,rate,'Hej! Hur mår du? Jag vill äta.','sv')
 assert.deepEqual(words.map(w=>w.word),['Hej','Hur','mår','du','Jag','vill','äta'])
 assert.ok(words[0].end<.45)
 assert.ok(Math.abs(words[1].start-1.9)<.03)
 assert.ok(words[3].end<2.75)
 assert.ok(Math.abs(words[4].start-3.1)<.03)
})
