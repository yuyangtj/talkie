import React from 'react'
import type {Style} from './Mouth'
import type {Name} from './Character'
import config from './characters/config.json'
const colors=[['lip','Lips'],['inside','Inside'],['teeth','Teeth'],['tongue','Tongue']] as const
const sizes=[['width','Width',.7,1.25],['height','Height',.7,1.25],['thickness','Lip weight',1,9],['softness','Roundness',0,1]] as const
export function Appearance({name,style,update}:{name:Name,style:Style,update:(s:Style)=>void}){
 const other=name==='Emma'?'Pippin':'Emma'
 return <div className="editor">
 <div className="row colors">{colors.map(([key,label])=><label key={key}>
 <input type="color" value={style[key]} onChange={e=>update({...style,[key]:e.target.value})}/>{label}</label>)}</div>
 {sizes.map(([key,label,min,max])=><label className="adjust" key={key}>{label}
 <input type="range" min={min} max={max} step={key==='thickness'?.1:.01} value={style[key]} onChange={e=>update({...style,[key]:+e.target.value})}/>
 <output>{key==='thickness'?style[key].toFixed(1):Math.round(style[key]*100)+'%'}</output></label>)}
 <div className="row"><button onClick={()=>update(config[other].style)}>Use {other}’s look</button>
 <button onClick={()=>update(config[name].style)}>Reset</button></div>
 </div>
}
