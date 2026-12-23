import {loudness,validate,wavInfo,type Cue,type Loudness} from '../../../packages/lip-sync/index.ts'
import {quietEdge} from './pauses.ts'
export type SpeechClip={audio:Blob,cues:Cue[],transcript:string,loudness?:Loudness,leading?:number,trailing?:number}
export interface SpeechProvider { synthesize(text:string,signal:AbortSignal):Promise<SpeechClip> }

export function parseClip(data:{audioBase64:string,mimeType:string,transcript:string,cues:Cue[]}):SpeechClip{
 if(data.mimeType!=='audio/wav'||typeof data.audioBase64!=='string'||typeof data.transcript!=='string'||
    !data.transcript.trim()||data.transcript.length>300||!validate(data.cues).some(c=>c.pose!=='rest'))
   throw Error('Invalid speech response.')
 const bytes=Uint8Array.from(atob(data.audioBase64),x=>x.charCodeAt(0))
 const wav=wavInfo(bytes)
 if(data.cues.at(-1)!.end>wav.seconds+.001)throw Error('Invalid speech response.')
 return {audio:new Blob([bytes],{type:'audio/wav'}),cues:data.cues,transcript:data.transcript,...measure(wav)}
}

// Other formats still play, with an even jaw.
function measure({data,bits,channels,sampleRate}:ReturnType<typeof wavInfo>){
 if(bits!==16||channels!==1)return undefined
 const view=new DataView(data.buffer,data.byteOffset,data.length)
 const pcm=new Float32Array(data.length>>1)
 for(let i=0;i<pcm.length;i++)pcm[i]=view.getInt16(i*2,true)/32768
 return {loudness:loudness(pcm,sampleRate),leading:quietEdge(pcm,sampleRate,'start'),
   trailing:quietEdge(pcm,sampleRate,'end')}
}
