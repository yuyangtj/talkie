import type {Cue,Pose} from './speech.ts'

function shape(jaw:number,width:number,round:number,smile:number,teeth:number,tongue:number,protrusion=0,compression=0){
 return {jaw,width,round,smile,teeth,tongue,protrusion,compression}
}
export type Motion=ReturnType<typeof shape>
export const targets:Record<Pose,Motion>={
 //                 jaw, width, round, smile, teeth, tongue
 rest:    shape(0,    .73, .10, .85, 0,   0),
 closed:  shape(0,    .64, .05, .08, 0,   0),
 teeth:   shape(.24,  .84, .12, .32, 1,   0),
 mid:     shape(.57,  .76, .28, .26, .65, .21),
 open:    shape(1,    .69, .66, .08, .50, .40),
 round:   shape(.79,  .47, .98, 0,   0,   .16),
 pucker:  shape(.42,  .29, 1,   0,   0,   .08, .08,.65),
 bite:    shape(.27,  .58, .26, 0,   .84, .19),
 tongue:  shape(.56,  .67, .31, .12, .48, .90),
 front:   shape(.34,  .48, .96, .04, .20, 0, 1,.02),
 central: shape(.39,  .46, .74, .04, 0, 0, .04,.94),
 rounded: shape(.60,  .54, .88, .04, .1, .10,.72,.10),
 wide:    shape(.44,  .99, .08, .90, .77, .12)
}
function mix(a:Motion,b:Motion,t:number):Motion{
 const u=t*t*(3-2*t)
 const out={...a}
 for(const k of Object.keys(a) as (keyof Motion)[])out[k]+=u*(b[k]-a[k])
 return out
}
// Use both sides of each boundary. Take the entire transition out of
// the open side for bilabial closures. Never extrapolate through silence.
export function motionAt(cues:Cue[],time:number,seconds=.065):Motion{
 return sample(cues,time,seconds,cues.findIndex(c=>time>=c.start&&time<c.end))
}

function sample(cues:Cue[],time:number,seconds:number,index:number):Motion{
 if(index<0)return targets.rest
 const c=cues[index],current=targets[c.pose]
 if(seconds<=0||c.pose==='rest')return current
 const room=(v:Cue|undefined,other:Pose)=>{
   if(!v||v.pose==='rest'||(v.pose==='closed'&&other!=='rest'))return 0
   return Math.min((v.end-v.start)*.48,seconds*(other==='closed'||other==='rest'?1:.5))
 }
 const before=cues[index-1],after=cues[index+1]
 const prev=before?.end===c.start?before:undefined
 const next=after?.start===c.end?after:undefined
 const a=prev?.pose??'rest',b=next?.pose??'rest'
 const enter=room(c,a),exit=room(c,b)
 if(time-c.start<enter){
   const lead=room(prev,c.pose)
   return mix(targets[a],current,(lead+time-c.start)/(lead+enter))
 }
 if(c.end-time<exit){
   const tail=room(next,c.pose)
   return mix(current,targets[b],(exit-(c.end-time))/(exit+tail))
 }
 return current
}

// Anticipate the upcoming vowel with the outer lips while keeping contact.
// Blend back into the ordinary release curve as the jaw opens.
export function speechMotionAt(cues:Cue[],time:number,seconds=.065,
  timing:{jaw?:number,lips?:number,detail?:number}={}){
  const i=cues.findIndex(c=>time>=c.start&&time<c.end)
  if(i<0||seconds<=0)return sample(cues,time,seconds,i)
  function duration(value:number){
    if(!Number.isFinite(value)||value<0)throw RangeError('Invalid transition multiplier')
    return seconds*value
  }
  const lips=duration(timing.lips??1)
  const jaw=sample(cues,time,duration(timing.jaw??1.4),i)
  const detail=sample(cues,time,duration(timing.detail??.55),i)
  const base={...sample(cues,time,lips,i),jaw:jaw.jaw,teeth:detail.teeth,tongue:detail.tongue}
  if(!lips)return base
  const closed=cues[i].pose==='closed'?i:i-1
  const lip=cues[closed],vowel=cues[closed+1]
  if(lip?.pose!=='closed'||!vowel||lip.end!==vowel.start)return base
  if(!['wide','front','central','rounded','pucker','round','mid','open'].includes(vowel.pose))return base
  const onset=Math.min(.09,lip.end-lip.start)
  const release=Math.min(lips,.48*(vowel.end-vowel.start))
  const phase=time<lip.end?(lip.end-time)/onset:(time-lip.end)/release
  if(phase>=1)return base
  const amount=.48*(1-phase*phase*(3-2*phase))
  const result={...base}
  for(const key of ['width','round','protrusion','compression'] as const){
    result[key]+=amount*(targets[vowel.pose][key]-result[key])
  }
  return result
}
