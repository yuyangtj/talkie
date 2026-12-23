export const poses=['rest','closed','teeth','mid','open','round','pucker','bite','tongue','wide','front','central','rounded','back'] as const
export type Pose=typeof poses[number]
export type Cue={start:number,end:number,pose:Pose}
export function validate(cues:Cue[]){
  let last=0
  if(!Array.isArray(cues))throw Error('Missing cues')
  for(const c of cues){
    if(!Number.isFinite(c.start)||!Number.isFinite(c.end)||c.start<last||c.end<=c.start||!poses.includes(c.pose))throw Error('Invalid cue')
    last=c.end
  }
  return cues
}
export function poseAt(cues:Cue[],t:number):Pose{
  return cues.find(c=>c.start<=t&&t<c.end)?.pose??'rest'
}
export function wavInfo(wav:Uint8Array){
  const view=new DataView(wav.buffer,wav.byteOffset,wav.length)
  const id=(i:number)=>String.fromCharCode(...wav.subarray(i,i+4))
  let byteRate=0,sampleRate=0,channels=0,bits=0
  if(id(0)==='RIFF'&&id(8)==='WAVE'){
    for(let i=12;i+8<=wav.length;){
      const size=view.getUint32(i+4,true)
      if(i+8+size>wav.length)break
      if(id(i)==='fmt '&&size>=16&&view.getUint16(i+8,true)===1){
        channels=view.getUint16(i+10,true)
        sampleRate=view.getUint32(i+12,true)
        byteRate=view.getUint32(i+16,true)
        bits=view.getUint16(i+22,true)
      }
      if(id(i)==='data'&&byteRate&&size){
        return {channels,sampleRate,bits,byteRate,seconds:size/byteRate,data:wav.subarray(i+8,i+8+size)}
      }
      i+=8+size+(size%2)
    }
  }
  throw Error('Invalid WAV')
}
export function duration(wav:Uint8Array){
  return wavInfo(wav).seconds
}
