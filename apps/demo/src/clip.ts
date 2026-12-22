import {duration,validate,type Cue} from '../../../packages/lip-sync/index.ts'
export type SpeechClip={audio:Blob,cues:Cue[],transcript:string}
export interface SpeechProvider { synthesize(text:string,signal:AbortSignal):Promise<SpeechClip> }

export function parseClip(data:{audioBase64:string,mimeType:string,transcript:string,cues:Cue[]}){
 if(data.mimeType!=='audio/wav'||typeof data.audioBase64!=='string'||typeof data.transcript!=='string'||
    !data.transcript.trim()||data.transcript.length>300||!validate(data.cues).some(c=>c.pose!=='rest'))
   throw Error('Invalid speech response.')
 const bytes=Uint8Array.from(atob(data.audioBase64),x=>x.charCodeAt(0))
 if(data.cues.at(-1)!.end>duration(bytes)+.001)throw Error('Invalid speech response.')
 return {audio:new Blob([bytes],{type:'audio/wav'}),cues:data.cues,transcript:data.transcript}
}
