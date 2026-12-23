import {trainMotion,predictMotion,type Model,alignPhrases,estimate,speechMotionAt,poseAt,validate,type Cue} from '../../packages/lip-sync/index.ts'
import sample from '../demo/src/sample/sample.wav?inline'
import transcript from '../demo/src/sample/sample.txt?raw'
import annotations from '../demo/src/sample/cues.json'
import {benchmark} from './metrics'

const get=<T extends HTMLElement>(selector:string)=>document.querySelector<T>(selector)!
const audio=get<HTMLAudioElement>('audio'),canvas=get<HTMLCanvasElement>('canvas')
const ctx=canvas.getContext('2d')!, track=get<HTMLSelectElement>('#track')
const blend=get<HTMLInputElement>('#blend')
const ref=validate(annotations as Cue[])
let plan=estimate(transcript)
let scale=(ref.at(-1)!.end-ref[0].start)/plan.cues.at(-1)!.end
let offset=ref[0].start
const at=(t:number)=>offset+t*scale
let predicted=plan.cues.map(c=>({...c,start:at(c.start),end:at(c.end)}))
get('#line').textContent=transcript
audio.src=sample
let pcm=new Float32Array(0)
let model:Model|undefined
let learned:ReturnType<typeof predictMotion>|undefined
let aligned:Cue[]=[]
let custom=false
let frame=0
let generation=0
let objectUrl=''
track.options[2].disabled=true
function draw(){
 cancelAnimationFrame(frame)
 const t=audio.currentTime,d=audio.duration
 if(!Number.isFinite(d)||!d)return
 const w=canvas.width=Math.max(300,canvas.clientWidth)
 const x=(s:number)=>s*w/d
 const cues=track.selectedIndex===2?aligned:track.selectedIndex===1?ref:predicted
 const seconds=Number(blend.value)/1000
 const useModel=track.selectedIndex===3&&!!learned
 blend.disabled=useModel
 const move=(s:number)=>useModel?learned!(s):speechMotionAt(cues,s,seconds)
 const m=move(t)
 const mouth=get('ellipse')
 mouth.setAttribute('rx',String(32*m.width))
 mouth.setAttribute('ry',String(1.7+18*m.jaw))
 get('#ms').textContent=blend.value+' ms'
 get('#readout').textContent=t.toFixed(3)+' s · '+(useModel?'learned jaw '+m.jaw.toFixed(2):poseAt(cues,t))
 const score=custom?null:benchmark(cues,ref)
 get('#score').textContent=useModel?'Learned motion • word and phone rows show the text estimate':score?score.count+' closure onsets · mean absolute error '+score.mean.toFixed(1)+' ms · maximum '+score.max.toFixed(1)+' ms':custom?'No reference annotations for this recording':'Closure counts differ'
 ctx.font='12px system-ui'
 ctx.fillStyle='#87b5dd'
 for(let i=0;i<w;i++){
   let peak=0
   for(let j=Math.floor(i*pcm.length/w);j<(i+1)*pcm.length/w;j++)peak=Math.max(peak,Math.abs(pcm[j]))
   ctx.fillRect(i,37-peak*36,1,peak*72)
 }
 function row(label:string,y:number,items:{start:number,end:number,pose:string}[]){
   ctx.fillStyle='white';ctx.fillText(label,2,y)
   items.forEach((c,i)=>{
     const width=x(c.end-c.start)
     ctx.fillStyle=c.pose==='closed'?'#ffbf77':i%2?'#9ae0d2':'#79c6be'
     ctx.fillRect(x(c.start),y+6,Math.max(1,width-1),23)
     ctx.fillStyle='#102236'
     if(width>10)ctx.fillText(c.pose,x(c.start)+2,y+22,width-4)
   })
 }
 row('Words',88,plan.words.map(w=>({start:at(w.start),end:at(w.phones.at(-1)!.cue.end),pose:w.word})))
 row('IPA',136,plan.words.flatMap(w=>w.phones).map(({ipa,cue})=>({start:at(cue.start),end:at(cue.end),pose:ipa})))
 row('Estimated',184,predicted)
 if(track.selectedIndex===2||custom)row('Audio aligned',232,aligned)
 else row('Annotated',232,ref)
 const points=Array.from({length:w},(_,i)=>move(i*d/w))
 const keys=['jaw','width','round'] as const
 keys.forEach((key,k)=>{
   ctx.fillStyle=ctx.strokeStyle=['#ffa965','#94eed3','#b2abff'][k]
   ctx.fillText(key,5+k*70,292)
   ctx.beginPath()
   points.forEach((v,i)=>ctx.lineTo(i,392-88*v[key]))
   ctx.stroke()
 })
 ctx.fillStyle='white';ctx.fillRect(x(t),0,2,400)
 if(!audio.paused)frame=requestAnimationFrame(draw)
}
for(const event of ['play','pause','seeked','loadedmetadata','ended'])audio.addEventListener(event,draw)
window.addEventListener('resize',draw)
canvas.onclick=e=>{if(Number.isFinite(audio.duration))audio.currentTime=e.offsetX*audio.duration/canvas.clientWidth}
blend.oninput=track.onchange=draw
async function decode(file?:File){
 const request=++generation
 const error=get('#error')
 error.textContent=''
 const line=file?get<HTMLInputElement>('#script').value.trim():transcript
 if(!line)throw Error('Enter the spoken words')
 if(file&&file.size>16000000)throw Error('Choose a file under 16 MB')
 const next=file?estimate(line,get<HTMLSelectElement>('#lang').value==='sv'?'sv':'en'):plan
 const context=new OfflineAudioContext(1,1,22050)
 const buffer=await context.decodeAudioData(await (file??await fetch(sample)).arrayBuffer())
 if(request!==generation)return
 const mono=new Float32Array(buffer.length)
 for(let channel=0;channel<buffer.numberOfChannels;channel++){
   const data=buffer.getChannelData(channel)
   for(let i=0;i<mono.length;i++)mono[i]+=data[i]/buffer.numberOfChannels
 }
 const result=alignPhrases(mono,buffer.sampleRate,next)
 if(!file){
   model=trainMotion([{pcm:mono.slice(0,Math.round(1.4*buffer.sampleRate)),rate:buffer.sampleRate,cues:ref.filter(c=>c.end<=1.4)}])
 }
 if(model){
   learned=predictMotion(model,mono,buffer.sampleRate)
   track.options[3].disabled=false
 }
 pcm=mono
 aligned=result
 track.options[2].disabled=false
 if(file){
   audio.pause()
   if(objectUrl)URL.revokeObjectURL(objectUrl)
   audio.src=objectUrl=URL.createObjectURL(file)
   plan=next
   custom=true
   offset=0
   scale=buffer.duration/plan.cues.at(-1)!.end
   predicted=plan.cues.map(c=>({...c,start:at(c.start),end:at(c.end)}))
   get('#line').textContent=line
   track.options[1].disabled=true
   track.selectedIndex=2
 }
 draw()
}
function report(error:unknown){
 get('#error').textContent=error instanceof Error?error.message:'Cannot decode audio'
 get<HTMLDetailsElement>('details').open=true
}
get('#run').onclick=()=>{
 const file=get<HTMLInputElement>('#file').files?.[0]
 if(!file)return report(Error('Choose a recording'))
 decode(file).catch(report)
}
get('#reset').onclick=()=>location.reload()
get<HTMLButtonElement>('#run').disabled=true
decode().catch(report).finally(()=>{get<HTMLButtonElement>('#run').disabled=false})
