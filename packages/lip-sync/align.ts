import type {estimate} from './estimate.ts'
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
export function align(pcm:Float32Array,rate:number,plan:Cue[]|ReturnType<typeof estimate>,marks?:readonly number[]):Cue[]{
  const input=Array.isArray(plan)?plan:plan.cues
  // Several phones share a mouth pose. Only sibilants predict strong frication.
  const phones=new Map<number,string>()
  const wordStarts=new Set(Array.isArray(plan)?[]:plan.words.map(w=>w.start))
  if(!Array.isArray(plan)){
    for(const word of plan.words)for(const {cue,ipa} of word.phones)phones.set(cue.start,ipa)
  }
  // Mark times are in recording seconds. Attach them only to the first phone
  // of each word, never to an optional rest at the same estimated time.
  const anchors=new Map<number,number>()
  if(marks){
    if(Array.isArray(plan)||marks.length!==plan.words.length)throw Error('Expected one mark per word')
    for(const [i,t] of marks.entries()){
      if(!Number.isFinite(t)||t<0||t>=pcm.length/rate||(i>0&&t<=marks[i-1]))
        throw Error('Invalid mark at word '+(i+1))
      anchors.set(plan.words[i].start,t)
    }
  }
  validate(input)
  if(!input.length||input.length>400)throw Error('Supply 1–400 cues')
  const {data,step}=frames(pcm,rate)
  // Energy is square-root normalized. Ignore tails below 9% of peak RMS.
  const active=(f:{energy:number})=>f.energy>.30
  const first=Math.min(data.findIndex(active),marks?Math.floor(marks[0]/step):data.length)
  const stop=data.findLastIndex(active)+1
  const sequence:Cue[]=[]
  for(const cue of input){
    const prev=sequence.at(-1)
    if(prev&&prev.end<cue.start)sequence.push({pose:'rest',start:prev.end,end:cue.start})
    // Allow unpunctuated word gaps without stealing a stop's lip closure.
    else if(prev&&wordStarts.has(cue.start)&&prev.pose!=='closed'&&cue.pose!=='closed')
      sequence.push({pose:'rest',start:cue.start,end:cue.start})
    sequence.push(cue)
  }
  const n=stop-first
  if(n<input.length)throw Error('Recording is too short for transcript')
  const duration=sequence.at(-1)!.end-sequence[0].start
  let costs=new Float64Array(n+1).fill(Infinity)
  costs[0]=0
  const paths:Int32Array[]=[]
  for(const c of sequence){
    // A word gap can consume zero frames or up to half a second of quiet.
    const optional=c.start===c.end
    const expect=n*(c.end-c.start)/duration
    const center=n*(c.end-sequence[0].start)/duration
    const window=Math.max(15,Math.ceil(n*.22))
    const anchor=c.pose==='rest'?undefined:anchors.get(c.start)
    // A soft constraint lets the waveform refine a mark by a few frames.
    const onset=new Float64Array(n+1)
    if(anchor!==undefined){
      for(let j=0;j<=n;j++)onset[j]=(((first+j)*step-anchor)/.025)**2
    }
    const prefix=new Float64Array(n+1)
    const quiet=c.pose==='closed'||c.pose==='rest'
    const hiss=c.pose==='teeth'||c.pose==='bite'
    const sibilant=/^[sʃɕʂɧ]/.test(phones.get(c.start)??'')
    for(let j=0;j<n;j++){
      const {energy,noise}=data[first+j]
      const cost=optional?Math.max(0,energy-.12)*8
        :sibilant?3*(.7-noise)+Math.max(0,.3-energy)*4
        :quiet?energy*2
        :hiss?energy*.75+.45*(1-noise)
        :1-energy+.45*noise
      prefix[j+1]=prefix[j]+cost
    }
    const next=new Float64Array(n+1).fill(Infinity)
    const back=new Int32Array(n+1)
    for(let end=Math.max(0,Math.floor(center-window));end<=Math.min(n,center+window);end++){
      const bound=Math.max(0,end-(optional?50:Math.ceil(expect*3+12)))
      for(let start=optional?end:end-1;start>=bound;start--){
        const deviation=(end-start-expect)/Math.max(2,expect)
        const penalty=optional?(start===end?0:2):3*deviation**2
        const cost=costs[start]+onset[start]+prefix[end]-prefix[start]+penalty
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
    if(start<end)result.push({pose:sequence[k].pose,start:(first+start)*step,
      end:Math.min(pcm.length/rate,(first+end)*step)})
    end=start
  }
  return validate(result.reverse())
}
