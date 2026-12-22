import {validate,type Cue} from './speech.ts'

export function frames(pcm:Float32Array,rate:number){
  if(!Number.isFinite(rate)||rate<1000||!pcm.length||pcm.length>rate*60)
    throw Error('Use up to 60 seconds of PCM audio')
  const hop=Math.round(rate*.01)
  const data=[]
  let peak=0
  for(let i=0;i<pcm.length;i+=hop){
    let energy=0,changes=0
    const end=Math.min(i+hop,pcm.length)
    for(let j=i;j<end;j++){
      energy+=pcm[j]**2
      if(j>i&&pcm[j]*pcm[j-1]<0)changes++
    }
    const rms=Math.sqrt(energy/(end-i))
    data.push({energy:rms,noise:Math.min(1,changes/35)})
    peak=Math.max(peak,rms)
  }
  if(!Number.isFinite(peak)||peak<1e-5)throw Error('No speech energy detected')
  for(const f of data)f.energy=Math.sqrt(f.energy/peak)
  return {data,step:hop/rate}
}

// Duration-constrained forced alignment with simple acoustic costs.
// Each transcript phone must occupy one contiguous run of frames.
export function align(pcm:Float32Array,rate:number,input:Cue[]):Cue[]{
  validate(input)
  if(!input.length||input.length>400)throw Error('Supply 1–400 cues')
  const {data,step}=frames(pcm,rate)
  const first=data.findIndex(f=>f.energy>.10)
  const stop=data.findLastIndex(f=>f.energy>.10)+1
  const sequence:Cue[]=[]
  for(const cue of input){
    const prev=sequence.at(-1)
    if(prev&&prev.end<cue.start)sequence.push({pose:'rest',start:prev.end,end:cue.start})
    sequence.push(cue)
  }
  const n=stop-first
  if(n<sequence.length)throw Error('Recording is too short for transcript')
  const duration=sequence.at(-1)!.end-sequence[0].start
  let costs=new Float64Array(n+1).fill(Infinity)
  costs[0]=0
  const paths:Int32Array[]=[]
  for(const [k,c] of sequence.entries()){
    const expect=n*(c.end-c.start)/duration
    const center=n*(c.end-sequence[0].start)/duration
    const window=Math.max(15,Math.ceil(n*.14))
    const prefix=new Float64Array(n+1)
    const quiet=c.pose==='closed'||c.pose==='rest'
    const hiss=c.pose==='teeth'||c.pose==='bite'
    for(let j=0;j<n;j++){
      const {energy,noise}=data[first+j]
      const cost=quiet?energy*2:hiss?energy*.75+.45*(1-noise):1-energy+.45*noise
      prefix[j+1]=prefix[j]+cost
    }
    const next=new Float64Array(n+1).fill(Infinity)
    const back=new Int32Array(n+1)
    for(let end=Math.max(k+1,Math.floor(center-window));end<=Math.min(n,center+window);end++){
      const bound=Math.max(k,end-Math.ceil(expect*3+12))
      for(let start=end-1;start>=bound;start--){
        const deviation=(end-start-expect)/Math.max(2,expect)
        const cost=costs[start]+prefix[end]-prefix[start]+3*deviation**2
        if(cost<next[end]){next[end]=cost;back[end]=start}
      }
    }
    paths.push(back)
    costs=next
  }
  if(!Number.isFinite(costs[n]))throw Error('Could not align recording')
  let end=n
  const result:Cue[]=[]
  for(let k=sequence.length-1;k>=0;k--){
    const start=paths[k][end]
    result.push({pose:sequence[k].pose,start:(first+start)*step,
      end:Math.min(pcm.length/rate,(first+end)*step)})
    end=start
  }
  return validate(result.reverse())
}
