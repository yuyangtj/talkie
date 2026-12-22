import type {Cue} from '../../packages/lip-sync/index.ts'

export function closures(cues:Cue[]){
 const result:number[]=[]
 cues.forEach((c,i)=>{
   const prev=cues[i-1]
   if(c.pose==='closed'&&(prev?.pose!=='closed'||prev.end!==c.start))result.push(c.start)
 })
 return result
}

export function benchmark(cues:Cue[],reference:Cue[]){
 const predicted=closures(cues), actual=closures(reference)
 if(!actual.length||predicted.length!==actual.length)return null
 const errors=predicted.map((t,i)=>Math.abs(t-actual[i])*1000)
 return {count:errors.length,mean:errors.reduce((a,b)=>a+b)/errors.length,max:Math.max(...errors)}
}
