import {useEffect,useRef,useState} from 'react'
import {poseAt,streamingMotion,type Motion,type Language} from '../../../packages/lip-sync/index.ts'
import type {SpeechClip} from './clip'
import {remainingPause,waitForPause} from './pauses'
import {playStream,prepareStream} from './stream'
import {queueReply,runReply,type Reply} from './assistant'

const idle={motion:undefined as Motion|undefined,status:'Ready',time:0,clip:{transcript:'',cues:[],audio:new Blob()} as SpeechClip,error:''}
export function useAssistant(){
 const [state,set]=useState(idle)
 const [audio]=useState(()=>new Audio())
 const current=useRef<AbortController|null>(null)
 function stop(){
   current.current?.abort()
   current.current=null
   set({...idle,status:'Stopped'})
 }
 async function speak(reply:Reply,language:Language,stream=false){
   current.current?.abort()
   const controller=new AbortController()
   current.current=controller
   const {signal}=controller
   set({...idle,status:'Preparing'})
   let voiceEnd=-Infinity
   async function play(clip:SpeechClip,pause:number){
     if(pause>0){
       await waitForPause(remainingPause(pause,voiceEnd,performance.now()/1000,clip.leading??0),signal)
       signal.throwIfAborted()
     }
     return new Promise<void>((resolve,reject)=>{
       const url=URL.createObjectURL(clip.audio)
       let frame=0
       function tick(){
         set({motion:undefined,clip,time:audio.currentTime,status:'Playing',error:''})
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
       audio.onended=()=>{
         voiceEnd=performance.now()/1000-(clip.trailing??0)
         clean();set({...idle,status:'Preparing'});resolve()
       }
       audio.onerror=()=>{clean();reject(Error('Audio unavailable.'))}
       audio.onplaying=()=>{cancelAnimationFrame(frame);tick()}
       audio.src=url
       audio.play().catch(()=>{
         if(!signal.aborted){clean();reject(Error('Playback blocked. Press Speak to retry.'))}
       })
     })
   }
   const cancelled=new Promise<void>(resolve=>signal.addEventListener('abort',()=>resolve(),{once:true}))
   let context:AudioContext|undefined
   async function streaming(){
     const ctx=context=new AudioContext({latencyHint:'interactive'})
     await ctx.resume()
     signal.throwIfAborted()
     let previousVoiceEnd=-Infinity
     await queueReply(reply,language,signal,async (chunk,pause)=>{
       const motion=streamingMotion()
       previousVoiceEnd=await playStream(ctx,chunk,signal,(clip,time)=>{
         set({motion:motion(clip.cues,time,clip.loudness?.(time)),clip,time,status:time<0?'Preparing':'Playing',error:''})
       },previousVoiceEnd,pause)
       if(!signal.aborted)set({...idle,status:'Preparing'})
     },prepareStream)
   }
   try{
     const playback=stream?streaming():runReply(reply,language,signal,play)
     await Promise.race([playback,cancelled])
     if(!signal.aborted)set({...idle,status:'Finished'})
   }catch(error){
     if(!signal.aborted){
       controller.abort()
       set({...idle,error:error instanceof Error?error.message:'Unable to speak.'})
       throw error
     }
   }finally{
     if(context)void context.close()
     if(current.current===controller)current.current=null
   }
 }
 useEffect(()=>()=>current.current?.abort(),[])
 return {...state,pose:poseAt(state.clip.cues,state.time),speak,stop,pause:stop}
}
