import {estimate,speechMotionAt} from '../../packages/lip-sync/index.ts'

const phrases=document.querySelector('select')!
const button=document.querySelector('button')!
const output=document.querySelector('output')!
const mouth=document.querySelector('ellipse')!
let frame=0

function reset(){
  cancelAnimationFrame(frame)
  mouth.setAttribute('rx','25')
  mouth.setAttribute('ry','3')
  output.value='Ready'
  button.textContent='Play motion'
}
phrases.onchange=reset
button.onclick=()=>{
  reset()
  button.textContent='Replay'
  const option=phrases.options[phrases.selectedIndex]
  const {words,cues}=estimate(option.text,option.lang==='sv'?'sv':'en')
  const start=performance.now()
  function draw(now:number){
    const t=(now-start)/1500
    if(t>=(cues.at(-1)?.end??0))return reset()
    const m=speechMotionAt(cues,t)
    mouth.setAttribute('rx',String(36*m.width*(1-.15*m.protrusion)))
    mouth.setAttribute('ry',String(2+19*m.jaw*(1-.25*m.compression)))
    const word=words.find(w=>w.start<=t&&w.phones.at(-1)!.cue.end>t)
    const phone=word?.phones.find(({cue})=>cue.start<=t&&t<cue.end)
    output.value=phone?word!.word+' /'+phone.ipa+'/':'…'
    frame=requestAnimationFrame(draw)
  }
  frame=requestAnimationFrame(draw)
}
