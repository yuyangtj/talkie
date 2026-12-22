import {useEffect,useRef,useState} from 'react'
import {speechClock,estimate,type Language} from '../../../packages/lip-sync/index.ts'
import {poseAt} from '../../../packages/lip-sync/index.ts'
const synth=window.speechSynthesis
export const supported=!!synth&&!!window.SpeechSynthesisUtterance
export function useBrowserVoice(lang:Language){
 const [all,list]=useState<SpeechSynthesisVoice[]>([])
 const [uri,select]=useState('')
 const locale=lang==='sv'?'sv-SE':'en-US'
 const score=(v:SpeechSynthesisVoice)=>Number(v.localService)*100+Number(/premium|enhanced|natural/i.test(v.name))*20+Number(v.lang===locale)*10+Number(!!v.default)
 const voices=all.filter(v=>v.lang.toLowerCase().split(/[-_]/)[0]===lang).sort((a,b)=>score(b)-score(a))
 const voice=voices.find(v=>v.voiceURI===uri)??voices[0]
 const [rate,speed]=useState(.8),[status,statusTo]=useState('Ready'),[error,fail]=useState('')
 const [clip,setClip]=useState(()=>estimate('')),[time,setTime]=useState(0)
 const clock=useRef(speechClock())
 const active=useRef<SpeechSynthesisUtterance|null>(null)
 const frame=useRef(0),origin=useRef(0),paused=useRef<number|null>(null),timer=useRef(0)
 const silent=useRef(false),limit=useRef(0),running=useRef(false)
 function clear(){
   const current=active.current
   active.current=null
   running.current=false
   cancelAnimationFrame(frame.current)
   clearTimeout(timer.current)
   if(current){synth.cancel();if(synth.paused)synth.resume()}
   paused.current=null
 }
 function finish(message=''){
   clear();setClip(estimate(''));setTime(0);statusTo(message?'Ready':'Finished');fail(message)
 }
 function stop(){finish();statusTo('Stopped')}
 useEffect(()=>{
   if(!supported)return
   const refresh=()=>list([...synth.getVoices()])
   synth.addEventListener('voiceschanged',refresh)
   refresh()
   return ()=>synth.removeEventListener('voiceschanged',refresh)
 },[])
 useEffect(()=>{
   window.addEventListener('pagehide',stop)
   return ()=>{clear();window.removeEventListener('pagehide',stop)}
 },[])
 function tick(){
   if(!running.current||paused.current!==null)return
   const t=clock.current.read((performance.now()-origin.current)/1000)
   if(silent.current&&t>=limit.current){finish();return}
   setTime(t)
   frame.current=requestAnimationFrame(tick)
 }
 function speak(text:string,planned:ReturnType<typeof estimate>,preview=false){
   stop()
   if(!text.trim())return
   silent.current=preview
   limit.current=planned.cues.at(-1)?.end??0
   function start(){
     clearTimeout(timer.current)
     clock.current=speechClock(rate)
     origin.current=performance.now()
     running.current=true
     setClip(planned);statusTo('Playing');tick()
   }
   if(preview){start();return}
   if(!supported||!voice){finish('Choose a matching voice or use silent preview.');return}
   const u=new SpeechSynthesisUtterance(text)
   u.voice=voice
   u.lang=voice.lang
   u.rate=rate
   active.current=u
   statusTo('Preparing')
   u.onstart=()=>{if(active.current===u)start()}
   u.onboundary=e=>{
     if(active.current!==u||paused.current!==null||e.name==='sentence')return
     const word=planned.words.find(w=>w.index===e.charIndex)
     if(word&&running.current)clock.current.anchor((performance.now()-origin.current)/1000,word.start)
   }
   u.onend=()=>{if(active.current===u)finish()}
   u.onerror=e=>{if(active.current===u)finish('Voice failed ('+e.error+'). Try another voice or silent preview.')}
   timer.current=window.setTimeout(()=>{if(active.current===u)finish('Voice did not start. Try silent preview.')},12000)
   try{synth.speak(u)}catch{finish('Speech unavailable. Try silent preview.')}
 }
 function pause(){
   if(status!=='Playing')return
   if(active.current)synth.pause()
   paused.current=performance.now();cancelAnimationFrame(frame.current);statusTo('Paused')
 }
 function resume(){
   if(paused.current===null)return
   origin.current+=performance.now()-paused.current
   paused.current=null
   if(active.current)synth.resume()
   statusTo('Playing');tick()
 }
 return {voices,voice,select,rate,speed,time,clip,pose:poseAt(clip.cues,time),status,error,stop,pause,resume,speak}
}
