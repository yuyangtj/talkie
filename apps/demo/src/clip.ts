import type {Cue} from '../../../packages/lip-sync/index.ts'
export type SpeechClip={audio:Blob,cues:Cue[],transcript:string}
export interface SpeechProvider { synthesize(text:string,signal:AbortSignal):Promise<SpeechClip> }
