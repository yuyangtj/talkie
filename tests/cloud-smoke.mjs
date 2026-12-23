// Opt-in live test. Ten synthesis requests, no recognition or Gemini calls.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {mkdtemp,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {cloudSpeech,localClip,speechCredentials} from '../google.ts'
import {parseClip} from '../apps/demo/src/clip.ts'

const lines={
 sv:['Hej, hur mår du?', 'Mamma vill köpa kaffe och mjölk.', 'Vi bor i ett blått hus.',
     'Sju sjuka sjömän sjunger.', 'Pappa äter glass. Jag vill ha en bulle.'],
 en:['Please move my purple bike.', 'We see three green trees.', 'Hello, how are you?',
     'The sheep is on the ship.', 'Five blue boats. Bob made three more.']
}
if(existsSync('.env'))process.loadEnvFile('.env')
const {project,token}=await speechCredentials()
const dir=await mkdtemp(join(tmpdir(),'Talkie-cloud-'))
console.log(dir)
for(const [lang,sentences] of Object.entries(lines)){
 const local=[],guided=[]
 for(const [i,text] of sentences.entries()){
   const {wav,clip}=await cloudSpeech(text,lang,project,token)
   const loaded=parseClip(JSON.parse(JSON.stringify(clip)))
   assert.deepEqual(Buffer.from(await loaded.audio.arrayBuffer()),wav)
   assert.equal(clip.marks.length,text.split(' ').length)
   const base=localClip(wav,text,lang)
   for(const [j,t] of clip.marks.entries()){
     local.push(Math.abs(base.words[j].start-t)*1000)
     guided.push(Math.abs(clip.words[j].start-t)*1000)
   }
   const path=join(dir,lang+'-'+(i+1))
   await writeFile(path+'.talkie.json',JSON.stringify(clip,null,2))
   await writeFile(path+'.wav',wav)
   console.log(text,clip.marks.length,'marks,',clip.cues.length,'cues')
 }
 const mean=a=>Math.round(a.reduce((x,y)=>x+y)/a.length)
 console.log(lang,guided.length,'marks, mean absolute onset difference from marks (ms)',
   {local:mean(local),guided:mean(guided),maxGuided:Math.round(Math.max(...guided))})
}
