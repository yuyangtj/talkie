import React from 'react'
import type {Motion} from '../../../packages/lip-sync/index.ts'
export type Style={
 lip:string, inside:string, tongue:string, teeth:string,
 thickness:number, width:number, height:number, softness:number
}
export function Mouth({movement:m,style:s}:{movement:Motion,style:Style}){
 const clip=React.useId()
 const w=30*m.width*s.width*(1-.12*m.protrusion)
 const h=37*m.jaw*s.height*(1-.25*m.compression)
 const smile=m.smile*10
 const r=m.round+(1-m.round)*s.softness
 const control=w*(.56+.44*r)
 const y=-smile*.55
 const middle=smile*.8
 const upper=middle-h*.45,lower=middle+h*.89
 const top=`M${-w} ${y} C${-control} ${upper} ${control} ${upper} ${w} ${y}`
 const outline=top+` C${control} ${lower} ${-control} ${lower} ${-w} ${y} Z`
 const edge=middle*.75+y*.25-h*.3375
 const toothDepth=Math.min(h,11*m.teeth)
 return <g strokeLinejoin="round" strokeLinecap="round" data-jaw={m.jaw.toFixed(4)}>
 <path d={outline} stroke={s.lip} strokeWidth={s.thickness+2.7*m.protrusion+1.3*m.compression} fill={s.inside}/>
 <clipPath id={clip}><path d={outline}/></clipPath>
 <g clipPath={`url(#${clip})`}>
 <path fill={s.teeth} opacity={Math.min(1,m.teeth*4)} d={`M-50 -40H50V${edge+toothDepth-5}q-50 10 -100 0Z`}/>
 <ellipse cx="0" cy={edge+h*(1-m.tongue)+10} rx={w*.84} ry="10" fill={s.tongue}/>
 </g>
 <path d={top} fill="none" stroke={s.inside} strokeWidth={Math.max(0,1.8-10*m.jaw)}/>
 </g>
}
