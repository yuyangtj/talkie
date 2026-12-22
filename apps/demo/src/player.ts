import {parseClip,type SpeechClip,type SpeechProvider} from './clip'
import {useEffect,useRef,useState} from 'react'
import {poseAt,type Cue,type Pose} from '../../../packages/lip-sync/index.ts'
import wav from './sample/sample.wav?inline'
import transcript from './sample/sample.txt?raw'
import cues from './sample/cues.json'

export const sample=parseClip({audioBase64:wav.split(',')[1],mimeType:'audio/wav',transcript:transcript.trim(),cues:cues as Cue[]})
export const bundled:SpeechProvider={async synthesize(){return sample}}
const remote:SpeechProvider={
 async synthesize(text,signal){
   const response=await fetch('/api/speech',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({text}),signal})
   if(!response.ok)throw Error(response.status===429?'Speech quota reached.':response.status===504?'Request timed out.':'Custom speech unavailable.')
   const data=await response.json()
   if(data.transcript!==text)throw Error('Invalid speech response.')
   return parseClip(data)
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
 async function importClip(file:File){
   stop()
   const id=serial.current
   statusTo('Preparing')
   try{
     if(file.size>12000000)throw Error()
     const clip=parseClip(JSON.parse(await file.text()))
     if(id!==serial.current)return
     load(clip)
     statusTo('Ready')
   }catch{
     if(id===serial.current){statusTo('Ready');fail('Choose a valid Talkie JSON clip under 12 MB.')}
   }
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
 return {rate(value:number){audio.defaultPlaybackRate=value;audio.playbackRate=value},pose,status,clip,time,length,error,stop,speak,replay,play,importClip,
 pause(){interrupt();sync();statusTo('Paused')},
 seek(t:number){audio.currentTime=t;sync();if(audio.paused)statusTo('Paused')}}
}
