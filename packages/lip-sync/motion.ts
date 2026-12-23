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
 back:    shape(.34,  .72, .28, .20, .45, .10),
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

// Smooth integral of a bell-shaped influence curve. Subtracting the two
// edges gives each phone a weight proportional to the time it occupies.
function influence(distance:number,radius:number){
 const x=Math.max(0,Math.min(1,.5+.5*distance/radius))
 return x*x*x*(10+x*(6*x-15))
}

// Consonants that need contact cap the jaw while neighboring vowels blend in.
// P, B and M hold for the whole cue. F and V rest the upper teeth on the lower
// lip around the middle of the cue. S, Z, T, D and N only narrow the teeth.
const holds:Partial<Record<Pose,{jaw:number,core:number,release:number}>>={
 closed:{jaw:0,core:1,release:.09},
 bite:{jaw:targets.bite.jaw,core:.5,release:.08},
 teeth:{jaw:.34,core:0,release:.07}
}

// K, G, H and NG are made behind the visible mouth, so they mostly take the
// shape of the sounds around them. Alone they fall back to the back pose.
const yielding=.3

// Outer lips follow overlapping vowel gestures. The jaw, teeth and tongue
// can articulate a short consonant without pulling the lips to a new shape.
// Gain scales the jaw with loudness. Contact limits still apply afterwards.
export function naturalMotionAt(cues:Cue[],time:number,gain=1):Motion{
 const index=cues.findIndex(c=>time>=c.start&&time<c.end)
 if(index<0||cues[index].pose==='rest')return targets.rest
 const reach=.145
 let first=index,last=index
 while(first>0&&cues[first].start>time-reach&&cues[first-1].end===cues[first].start&&cues[first-1].pose!=='rest')first--
 while(last+1<cues.length&&cues[last].end<time+reach&&cues[last+1].start===cues[last].end&&cues[last+1].pose!=='rest')last++
 let lipWeight=0,detailWeight=0,limit=1,bite=0
 let width=0,round=0,smile=0,protrusion=0,compression=0,jaw=0,teeth=0,tongue=0
 for(let i=first;i<=last;i++){
   const {pose,start,end}=cues[i]
   const m=targets[pose]
   const a=start-time,b=end-time
   const hold=holds[pose]
   if(hold){
     const margin=(end-start)*(1-hold.core)/2
     const x=Math.min(1,Math.max(0,a+margin,margin-b)/hold.release)
     const open=x*x*(3-2*x)
     limit=Math.min(limit,hold.jaw+(1-hold.jaw)*open)
     if(pose==='bite')bite=Math.max(bite,1-open)
   }
   const strength=pose==='teeth'||pose==='tongue'||pose==='back' ? .22 : pose==='closed' ? .45 : 1
   const lip=strength*(influence(b,reach)-influence(a,reach))
   const detail=(pose==='back'?yielding:1)*(influence(b,.115)-influence(a,.115))
   lipWeight+=lip
   detailWeight+=detail
   width+=lip*m.width
   round+=lip*m.round
   smile+=lip*m.smile
   protrusion+=lip*m.protrusion
   compression+=lip*m.compression
   jaw+=detail*m.jaw
   teeth+=detail*m.teeth
   tongue+=detail*m.tongue
 }
 const out={
   width:width/lipWeight,round:round/lipWeight,smile:smile/lipWeight,
   protrusion:protrusion/lipWeight,compression:compression/lipWeight,
   jaw:Math.min(jaw/detailWeight*gain,limit),
   teeth:teeth/detailWeight+bite*Math.max(0,targets.bite.teeth-teeth/detailWeight),tongue:tongue/detailWeight
 }
 const rest=Math.min(time-cues[first].start,cues[last].end-time)
 return rest<.09?mix(targets.rest,out,rest/.09):out
}

// Streaming alignment can revise the current phone mid-frame. Ease from
// the last displayed position when a new timeline replaces the estimate.
export function streamingMotion(){
 let previous:Cue[]|undefined
 let last=targets.rest,from=last,changed=-Infinity
 return (cues:Cue[],time:number,gain=1)=>{
   if(time<0){previous=undefined;changed=-Infinity;return last=targets.rest}
   if(previous&&previous!==cues){from=last;changed=time}
   previous=cues
   const target=naturalMotionAt(cues,time,gain)
   const phase=(time-changed)/.09
   // A revision can reveal a pause under the playhead. Ease into that too.
   if(phase>=1||phase<0)return last=target
   const frame=mix(from,target,phase)
   if(target.jaw===0&&target!==targets.rest)frame.jaw=0
   return last=frame
 }
}
