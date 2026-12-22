import React from 'react'
import * as Emma from './characters/Emma'
import * as Pippin from './characters/Pippin'
import config from './characters/config.json'
import type {Pose} from '../../../packages/lip-sync/index.ts'
import {Mouth,type Style} from './Mouth'
import {targets,type Motion} from '../../../packages/lip-sync/index.ts'
export const cast={Emma,Pippin}
export type Name=keyof typeof cast
export type Mode='full'|'base'|'lips'
type Props={movement?:Motion,appearance?:Style,name:Name,pose:Pose,mode?:Mode,expression?:'calm'|'curious'|'happy',blink?:number,tilt?:number}
export function Character({name,pose,movement=targets[pose],appearance=config[name].style,mode='full',expression='calm',blink=1,tilt=0}:Props){
 const {Body,Head,Eyes,Brows}=cast[name]
 const {mouth:[x,y,scale],eyeY,background,halo}=config[name]
 return <svg viewBox="0 0 480 390" xmlns="http://www.w3.org/2000/svg" aria-label={name+' • '+mode} role="img">
 <rect width="480" height="390" fill={background}/>
 <circle cx="240" cy="214" r="175" fill={halo}/>
 <g fill="#fff9de"><path id="star" d="M60 112Q62 130 75 132Q62 134 60 151Q57 134 45 132Q57 130 60 112"/><use href="#star" transform="translate(345 -45)"/><use href="#star" transform="translate(376 156) scale(.8)"/><circle cx="95" cy="64" r="5"/><circle cx="47" cy="246" r="4"/></g>
 {mode!=='lips'&&<Body/>}
 <g className={mode==='lips'?'':'head'} transform={`rotate(${tilt} 240 325)`}>
 {mode!=='lips'&&<>
 <Head/>
 <g transform={`translate(0 ${eyeY}) scale(1 ${blink*(expression==='happy'?.72:1)}) translate(0 ${-eyeY})`}><Eyes/></g>
 <g transform={expression==='curious'?'translate(0 -6) rotate(-5 240 160)':expression==='happy'?'translate(0 -3)':''}><Brows/></g>
 </>}
 {mode!=='base'&&<g data-pose={pose} transform={mode==='lips'?'translate(240 190) scale(5)':`translate(${x} ${y}) scale(${scale})`}><Mouth movement={movement} style={appearance}/></g>}
 </g></svg>
}
