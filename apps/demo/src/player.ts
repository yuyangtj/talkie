import type {SpeechClip,SpeechProvider} from './clip'
import {useEffect,useRef,useState} from 'react'
import {duration,poseAt,validate,type Cue,type Pose} from '../../../packages/lip-sync/index.ts'
import wav from './sample/sample.wav?inline'
import transcript from './sample/sample.txt?raw'
import cues from './sample/cues.json'

function blob(s:string){
  const bytes=Uint8Array.from(atob(s),x=>x.charCodeAt(0))
  return new Blob([bytes],{type:'audio/wav'})
}
export const sample={audio:blob(wav.split(',')[1]),transcript:transcript.trim(),cues:validate(cues as Cue[])}
export const bundled:SpeechProvider={async synthesize(){return sample}}
const remote:SpeechProvider={
 async synthesize(text,signal){
   const response=await fetch('/api/speech',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({text}),signal})
   if(!response.ok)throw Error(response.status===429?'Speech quota reached.':response.status===504?'Request timed out.':'Custom speech unavailable.')
   const data=await response.json()
   const audio=blob(data.audioBase64)
   const length=duration(new Uint8Array(await audio.arrayBuffer()))
   if(data.mimeType!=='audio/wav'||data.transcript!==text||!validate(data.cues).some(c=>c.pose!=='rest')||data.cues.at(-1).end>length+.001)throw Error('Invalid speech response.')
   return {audio,cues:data.cues,transcript:text}
 }
}
export function usePlayer(){
 const [audio]=useState(()=>new Audio())
 const [clip,setClip]=useState(sample), [time,setTime]=useState(0),[length,setLength]=useState(0)
 const [pose,setPose]=useState<Pose>('rest'),[status,statusTo]=useState('Ready'),[error,fail]=useState('')
 const current=useRef(sample),frame=useRef(0),serial=useRef(0),request=useRef<AbortController|null>(null),url=useRef('')
 function sync(){
   const t=audio.currentTime
   setTime(t)
   setPose(audio.ended?'rest':poseAt(current.current.cues,t))
 }
 function tick(){
   cancelAnimationFrame(frame.current)
   sync()
   if(!audio.paused&&!audio.ended)frame.current=requestAnimationFrame(tick)
 }
 function interrupt(){
   serial.current++
   request.current?.abort()
   cancelAnimationFrame(frame.current)
   audio.pause()
 }
 function load(c:SpeechClip){
   URL.revokeObjectURL(url.current)
   current.current=c
   setClip(c);setLength(0);setTime(0);setPose('rest')
   audio.src=url.current=URL.createObjectURL(c.audio)
   audio.preload='auto'
 }
 function stop(){
   interrupt();audio.currentTime=0;setTime(0);setPose('rest');statusTo('Stopped');fail('')
 }
 async function play(){
   const id=serial.current
   fail('')
   try{
     await audio.play()
     if(id===serial.current&&!audio.paused){statusTo('Playing');tick()}
   }catch{
     if(id===serial.current){statusTo('Ready');fail('Playback blocked. Press Play to retry.')}
   }
 }
 function replay(c=clip){
   interrupt()
   if(c!==current.current)load(c)
   audio.currentTime=0;sync();void play()
 }
 async function speak(text:string){
   stop()
   const id=serial.current,controller=new AbortController()
   request.current=controller;statusTo('Preparing')
   const timeout=setTimeout(()=>controller.abort(),25000)
   try{
     const c=await remote.synthesize(text.trim(),controller.signal)
     if(id===serial.current&&!controller.signal.aborted)replay(c)
   }catch(e){
     if(id===serial.current){
       statusTo('Ready')
       fail((controller.signal.aborted?'Request timed out.':e instanceof Error&&/^(Speech quota|Request timed|Custom speech|Invalid speech)/.test(e.message)?e.message:'Custom speech unavailable.')+' Try Play sample.')
     }
   }finally{clearTimeout(timeout)}
 }
 useEffect(()=>{
   load(sample)
   audio.onloadedmetadata=()=>setLength(audio.duration)
   audio.onseeked=sync
   audio.onended=()=>{if(audio.ended){sync();statusTo('Finished')}}
   audio.onerror=()=>{if(audio.error){statusTo('Ready');fail('Audio unavailable. Try Play sample.')}}
   document.addEventListener('visibilitychange',tick)
   return ()=>{
     interrupt();document.removeEventListener('visibilitychange',tick)
     audio.onended=audio.onseeked=audio.onloadedmetadata=audio.onerror=null
     audio.removeAttribute('src');audio.load();URL.revokeObjectURL(url.current)
   }
 },[])
 return {rate(value:number){audio.defaultPlaybackRate=value;audio.playbackRate=value},pose,status,clip,time,length,error,stop,speak,replay,play,
 pause(){interrupt();sync();statusTo('Paused')},
 seek(t:number){audio.currentTime=t;sync();if(audio.paused)statusTo('Paused')}}
}
