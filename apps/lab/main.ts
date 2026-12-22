import {estimate,speechMotionAt,poseAt,validate,type Cue} from '../../packages/lip-sync/index.ts'
import sample from '../demo/src/sample/sample.wav?inline'
import transcript from '../demo/src/sample/sample.txt?raw'
import annotations from '../demo/src/sample/cues.json'
import {benchmark} from './metrics'

const get=<T extends HTMLElement>(selector:string)=>document.querySelector<T>(selector)!
const audio=get<HTMLAudioElement>('audio'),canvas=get<HTMLCanvasElement>('canvas')
const ctx=canvas.getContext('2d')!, track=get<HTMLSelectElement>('#track')
const blend=get<HTMLInputElement>('#blend')
const ref=validate(annotations as Cue[])
const plan=estimate(transcript)
const scale=(ref.at(-1)!.end-ref[0].start)/plan.cues.at(-1)!.end
const at=(t:number)=>ref[0].start+t*scale
const predicted=plan.cues.map(c=>({...c,start:at(c.start),end:at(c.end)}))
get('#line').textContent=transcript
audio.src=sample
let pcm=new Float32Array(0)
let frame=0
function draw(){
 cancelAnimationFrame(frame)
 const t=audio.currentTime,d=audio.duration
 if(!Number.isFinite(d)||!d)return
 const w=canvas.width=Math.max(300,canvas.clientWidth)
 const x=(s:number)=>s*w/d
 const cues=track.selectedIndex===1?ref:predicted
 const seconds=Number(blend.value)/1000
 const move=(s:number)=>speechMotionAt(cues,s,seconds)
 const m=move(t)
 const mouth=get('ellipse')
 mouth.setAttribute('rx',String(32*m.width))
 mouth.setAttribute('ry',String(1.7+18*m.jaw))
 get('#ms').textContent=blend.value+' ms'
 get('#readout').textContent=t.toFixed(3)+' s · '+poseAt(cues,t)
 const score=benchmark(cues,ref)
 get('#score').textContent=score?score.count+' closure onsets · mean absolute error '+score.mean.toFixed(1)+' ms · maximum '+score.max.toFixed(1)+' ms':'Closure counts differ'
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
 row('Annotated',232,ref)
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
async function decode(){
 const context=new OfflineAudioContext(1,1,22050)
 const buffer=await context.decodeAudioData(await (await fetch(sample)).arrayBuffer())
 pcm=new Float32Array(buffer.getChannelData(0))
 draw()
}
decode().catch(()=>{get('#line').append(' • Waveform unavailable')})
