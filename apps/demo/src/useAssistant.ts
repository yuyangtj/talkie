import {useEffect,useRef,useState} from 'react'
import {poseAt,type Language} from '../../../packages/lip-sync/index.ts'
import type {SpeechClip} from './clip'
import {runReply,type Reply} from './assistant'

const idle={status:'Ready',time:0,clip:{transcript:'',cues:[],audio:new Blob()} as SpeechClip,error:''}
export function useAssistant(){
 const [state,set]=useState(idle)
 const [audio]=useState(()=>new Audio())
 const current=useRef<AbortController|null>(null)
 function stop(){
   current.current?.abort()
   current.current=null
   set({...idle,status:'Stopped'})
 }
 async function speak(reply:Reply,language:Language){
   current.current?.abort()
   const controller=new AbortController()
   current.current=controller
   const {signal}=controller
   set({...idle,status:'Preparing'})
   function play(clip:SpeechClip){
     return new Promise<void>((resolve,reject)=>{
       const url=URL.createObjectURL(clip.audio)
       let frame=0
       function tick(){
         set({clip,time:audio.currentTime,status:'Playing',error:''})
         frame=requestAnimationFrame(tick)
       }
       function clean(){
         signal.removeEventListener('abort',cancel)
         cancelAnimationFrame(frame)
         audio.onended=audio.onerror=audio.onplaying=null
         audio.pause()
         audio.removeAttribute('src')
         audio.load()
         URL.revokeObjectURL(url)
       }
       function cancel(){clean();reject(signal.reason)}
       signal.addEventListener('abort',cancel,{once:true})
       audio.onended=()=>{clean();set({...idle,status:'Preparing'});resolve()}
       audio.onerror=()=>{clean();reject(Error('Audio unavailable.'))}
       audio.onplaying=()=>{cancelAnimationFrame(frame);tick()}
       audio.src=url
       audio.play().catch(()=>{
         if(!signal.aborted){clean();reject(Error('Playback blocked. Press Speak to retry.'))}
       })
     })
   }
   const cancelled=new Promise<void>(resolve=>signal.addEventListener('abort',()=>resolve(),{once:true}))
   try{
     await Promise.race([runReply(reply,language,signal,play),cancelled])
     if(!signal.aborted)set({...idle,status:'Finished'})
   }catch(error){
     if(!signal.aborted){
       controller.abort()
       set({...idle,error:error instanceof Error?error.message:'Unable to speak.'})
       throw error
     }
   }finally{if(current.current===controller)current.current=null}
 }
 useEffect(()=>()=>current.current?.abort(),[])
 return {...state,pose:poseAt(state.clip.cues,state.time),speak,stop,pause:stop}
}
