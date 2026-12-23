import type {Language} from '../../../packages/lip-sync/index.ts'
import {parseClip,type SpeechClip} from './clip.ts'

export type Reply=string|AsyncIterable<string>

// A streaming assistant can yield complete sentences before the reply is finished.
async function* sentences(reply:Reply,language:Language){
 const splitter=new Intl.Segmenter(language,{granularity:'sentence'})
 const parts=typeof reply==='string'?[reply]:reply
 let first=true,breaks=0
 for await(const part of parts){
   for(const {segment} of splitter.segment(part)){
     const text=segment.trim().normalize('NFC')
     const newlines=segment.match(/\r\n|[\r\n]/g)?.length??0
     if(!text){
       breaks+=newlines
       continue
     }
     if(text.length>300||/\p{N}/u.test(text)||!/[\p{L}]/u.test(text))
       throw Error('Use up to 300 characters per sentence and spell out numbers.')
     const pause=first ? 0 : breaks>=2 ? .45 : .30
     first=false
     breaks=newlines
     yield {text,pause}
   }
 }
}

export async function prepare(text:string,language:Language,signal:AbortSignal){
 const response=await fetch('/api/assistant',{
   method:'POST',headers:{'Content-Type':'application/json'},
   body:JSON.stringify({text,language}),signal
 })
 if(!response.ok)throw Error(response.status===429?'Speech quota reached.':'Cloud speech unavailable. Check the local server and Google credentials.')
 const data=await response.json()
 if(data.transcript!==text||data.language!==language)throw Error('Unexpected speech response.')
 return parseClip(data)
}

export function runReply(reply:Reply,language:Language,signal:AbortSignal,
 play:(clip:SpeechClip,pause:number)=>Promise<void>,synthesize=prepare){
 return queueReply(reply,language,signal,play,synthesize)
}

export async function queueReply<T>(reply:Reply,language:Language,signal:AbortSignal,
 play:(clip:T,pause:number)=>Promise<void>,synthesize:(text:string,language:Language,signal:AbortSignal)=>Promise<T>){
 const lines=sentences(reply,language)
 async function next(){
   const item=await lines.next()
   signal.throwIfAborted()
   if(item.done)return null
   const {text,pause}=item.value
   return {audio:await synthesize(text,language,signal),pause}
 }
 try{
   let clip=await next()
   if(!clip)throw Error('Enter a reply first.')
   while(clip){
     signal.throwIfAborted()
     // Start playback immediately. Only one future sentence can be in flight.
     const playing=play(clip.audio,clip.pause)
     // Surface a failed prefetch after the current sentence finishes.
     const upcoming=next().then(value=>({value}),error=>({error}))
     await playing
     const result=await upcoming
     if('error' in result)throw result.error
     clip=result.value
   }
 }finally{void lines.return(undefined).catch(()=>{})}
}
