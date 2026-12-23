import {frames} from './align.ts'

export type Loudness=(time:number)=>number

// Jaw multiplier for each instant, near 1 at this speaker's typical level.
// Holding each peak for 80 ms gives consonants the loudness of their syllable,
// so a quiet T or S does not pull the jaw shut between two vowels.
export function loudness(pcm:Float32Array,rate:number):Loudness{
 let data:{energy:number}[],step:number
 try{({data,step}=frames(pcm,rate))}catch{return ()=>1}
 const reach=Math.max(1,Math.round(.08/step))
 const held=data.map((_,i)=>{
   let peak=0
   for(let j=Math.max(0,i-reach);j<=Math.min(data.length-1,i+reach);j++)peak=Math.max(peak,data[j].energy)
   return peak
 })
 const voiced=held.filter(energy=>energy>.3).sort((a,b)=>a-b)
 if(!voiced.length)return ()=>1
 const typical=voiced[voiced.length>>1]
 // Early in a stream there is too little speech to know what is typical.
 const trust=Math.min(1,voiced.length*step/.8)
 const gains=held.map(energy=>{
   // Energy is the square root of RMS, so 40 converts its logarithm to dB.
   const decibels=40*Math.log10(Math.max(energy,.05)/typical)
   return 1+trust*Math.max(-.25,Math.min(.15,decibels*.03))
 })
 // Average over the same reach to turn held peaks into a smooth curve.
 const sums=[0]
 for(const gain of gains)sums.push(sums.at(-1)!+gain)
 const smooth=gains.map((_,i)=>{
   const from=Math.max(0,i-reach),to=Math.min(gains.length,i+reach+1)
   return (sums[to]-sums[from])/(to-from)
 })
 return time=>{
   const x=Math.max(0,Math.min(smooth.length-1,time/step-.5))
   const i=Math.floor(x)
   return smooth[i]+(x-i)*((smooth[i+1]??smooth[i])-smooth[i])
 }
}
