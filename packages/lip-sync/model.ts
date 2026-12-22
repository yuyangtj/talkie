import {frames} from './align.ts'
import {speechMotionAt,targets,type Motion} from './motion.ts'
import {validate,type Cue} from './speech.ts'

const keys=Object.keys(targets.rest) as (keyof Motion)[]
type Frame=ReturnType<typeof frames>['data'][number]
export type Model={weights:number[][],sampleRate:number}
type Recording={pcm:Float32Array,rate:number,cues:Cue[]}

// Short acoustic context on both sides. Intended for completed recordings.
function features(data:Frame[],index:number){
  const vector=[1]
  for(const delta of [-6,-2,0,2,6]){
    const f=data[index+delta]??{energy:0,noise:0}
    vector.push(f.energy,f.noise,f.energy*f.noise,f.energy**2)
  }
  return vector
}

// Ridge regression. Accumulate X'X and X'Y across takes, then solve the
// small regularized system for all eight output channels together.
export function trainMotion(takes:Recording[],penalty=1):Model{
  if(!takes.length||!Number.isFinite(penalty)||penalty<=0)throw Error('Invalid training configuration')
  const n=features([],0).length
  const rows=Array.from({length:n},()=>new Float64Array(n+keys.length))
  const sampleRate=takes[0].rate
  for(const {pcm,rate,cues} of takes){
    if(rate!==sampleRate||!validate(cues).length||cues.at(-1)!.end>pcm.length/rate)
      throw Error('Use matching sample rates and in-range training annotations')
    const {data,step}=frames(pcm,rate)
    data.forEach((_,i)=>{
      const x=features(data,i)
      const label=speechMotionAt(cues,(i+.5)*step)
      const values=[...x,...keys.map(k=>label[k])]
      rows.forEach((row,j)=>values.forEach((v,k)=>{row[k]+=x[j]*v}))
    })
  }
  rows.forEach((row,i)=>{row[i]+=penalty})
  rows.forEach((row,i)=>{
    const pivot=row[i]
    if(!(pivot>0))throw Error('Unstable regression')
    for(let k=i;k<row.length;k++)row[k]/=pivot
    rows.forEach((other,j)=>{
      if(i===j)return
      const factor=other[i]
      for(let k=i;k<row.length;k++)other[k]-=factor*row[k]
    })
  })
  return {sampleRate,weights:rows.map(row=>Array.from(row.slice(n)))}
}

export function predictMotion(model:Model,pcm:Float32Array,rate:number){
  if(rate!==model.sampleRate)throw Error('Resample audio to the training rate')
  const {data,step}=frames(pcm,rate)
  const predictions=data.map((f,i)=>{
    if(f.energy<.035)return targets.rest
    const x=features(data,i)
    const result={...targets.rest}
    keys.forEach((key,k)=>{
      const y=x.reduce((sum,v,j)=>sum+v*model.weights[j][k],0)
      result[key]=Math.max(0,Math.min(1,y))
    })
    return result
  })
  return (time:number):Motion=>{
    if(time<0||time>=pcm.length/rate||!Number.isFinite(time))return targets.rest
    const pos=Math.max(0,time/step-.5)
    const i=Math.floor(pos)
    const a=predictions[i],b=predictions[i+1]??a
    const result={...a}
    for(const key of keys)result[key]+=(pos-i)*(b[key]-a[key])
    return result
  }
}
