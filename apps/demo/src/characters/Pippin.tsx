import React from 'react'
const ink='#362544'
export function Body(){return <g className="torso" stroke={ink} strokeWidth="6" strokeLinejoin="round">
 <path fill="#5066e7" d="M119 403Q135 302 240 302T361 403Z"/>
 <path fill="#3946ac" d="M236 362Q110 358 135 306Q152 275 240 284Q328 275 345 306Q370 358 244 362Z"/>
 <path d="M206 354v33m68-33v33" stroke="#fff4d9" strokeLinecap="round"/>
 </g>
 }
export function Head(){return <> <g stroke={ink} strokeWidth="6" strokeLinejoin="round">
 <path d="M98 214C84 -19 396 -19 382 214" fill="none" strokeWidth="24"/>
 <path d="M98 214C84 -19 396 -19 382 214" fill="none" stroke="#7385ff" strokeWidth="12"/>
 {[0,1].map(i=><g key={i} transform={i?'translate(480) scale(-1 1)':''}>
 <path fill="#fa803e" d="M111 171Q77 76 101 35Q115 12 203 116Z"/>
 <path fill="#a33b50" stroke="none" d="M121 144Q103 84 114 60Q135 69 175 122Z"/>
 <rect x="73" y="169" width="57" height="96" rx="26" fill="#6375f7"/><path d="M86 200v30" stroke="#a9cbff" strokeLinecap="round"/>
 </g>)}
 <path fill="#ff9146" d="M102 204Q115 105 212 99L199 77Q226 76 245 94L260 73L265 98Q363 105 378 204L396 218L381 223L393 243Q362 322 240 330Q118 322 87 243L99 223L84 218Z"/>
 <path fill="#fff0cf" stroke="none" d="M94 245Q125 185 190 225Q240 251 290 225Q355 185 386 245Q353 319 240 326Q127 319 94 245"/>
 <path fill={ink} d="M223 232Q240 224 257 232Q253 247 240 247Q227 247 223 232Z"/>
 </g></>}
export function Eyes(){return <g className="eyes" stroke="none">{[172,308].map(x=><g key={x}>
 <ellipse cx={x} cy="200" rx="19" ry="25" fill={ink}/><circle cx={x-5} cy="191" r="6" fill="white"/><ellipse cx={x<240?145:335} cy="239" rx="18" ry="9" fill="#ffab89"/>
 </g>)}</g>
 }
export function Brows(){return <g stroke={ink} className="brows" fill="none" strokeLinecap="round" strokeWidth="8"><path d="M150 161q16-14 35-8M295 153q19-6 35 8"/></g>
 }