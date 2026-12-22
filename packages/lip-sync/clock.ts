// Feed elapsed playback seconds with pauses removed. An anchor describes
// where the playhead belongs in the estimated timeline at that instant.
export function speechClock(rate=1){
  if(!Number.isFinite(rate)||rate<=0)throw RangeError('Invalid rate')
  let last=0, position=0, speed=rate, debt=0
  let previous:{elapsed:number,target:number}|undefined
  function read(elapsed:number){
    if(!Number.isFinite(elapsed)||elapsed<=last)return position
    const dt=elapsed-last
    const adjustment=Math.sign(debt)*Math.min(Math.abs(debt),dt*rate*.45)
    position+=dt*speed+adjustment
    debt-=adjustment
    last=elapsed
    return position
  }
  function anchor(elapsed:number,target:number){
    if(!Number.isFinite(elapsed)||elapsed<last||!Number.isFinite(target)||target<0)return
    if(previous&&(target<=previous.target||elapsed<=previous.elapsed))return
    read(elapsed)
    if(previous){
      const ratio=(target-previous.target)/(elapsed-previous.elapsed)
      speed=.65*speed+.35*Math.max(.6*rate,Math.min(1.6*rate,ratio))
    }
    debt=target-position
    previous={elapsed,target}
  }
  return {read,anchor}
}
