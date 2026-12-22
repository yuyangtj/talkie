import React from 'react'
const hair='#362237',skin='#ffbf95',line='#512c39'
export function Body(){
 return <g>
 <path fill={hair} d="M119 185C96 298 69 292 86 353Q236 390 392 353C406 285 378 304 361 175Z"/>
 <path fill="#ed936e" d="M208 267H272L276 316L309 329L240 382L178 325L205 317Z"/>
 <path fill="#bb5b57" opacity=".55" d="M208 275H272L274 303Q230 326 207 295Z"/>
 <g className="torso">
 <path fill="#146460" d="M73 407Q79 348 137 332L197 312Q240 352 283 312L343 332Q401 348 407 407Z"/>
 <path d="M128 399Q131 361 116 345Q163 377 165 399M352 399Q349 361 364 345Q317 377 315 399" fill="#104c50"/>
 <path fill="#fff3cd" d="M200 307L240 333Q191 389 158 325ZM280 307L240 333Q289 389 322 325Z"/>
 <path d="M240 335V392" stroke="#104c50" strokeWidth="3"/>
 {[352,379].map(y=><circle key={y} cx="240" cy={y} r="5" fill="#ffc14a"/>)}
 </g></g>
}
export function Head(){
 return <>
 <defs>
 <radialGradient id="blush"><stop stopColor="#f36c68" stopOpacity=".72"/><stop offset="1" stopColor="#f36c68" stopOpacity="0"/></radialGradient>
 <linearGradient id="locks" x2=".2" y2="1"><stop stopColor="#68384a"/><stop offset="1" stopColor={hair}/></linearGradient>
 <linearGradient id="skin" x2="0" y2="1"><stop stopColor="#ec835f"/><stop offset=".44" stopColor={skin}/><stop offset="1" stopColor="#ffaf85"/></linearGradient>
 </defs>
 <path fill="url(#locks)" d="M114 234C83 86 153 25 235 31C291 -3 379 63 367 175L364 227L320 291L160 274Z"/>
 <path fill="#e85742" d="M115 153C91 22 266 -30 341 89C240 27 156 72 115 153"/>
 <path fill="#f46a51" d="M182 53C118 64 101 16 117 13Q152 3 182 53M182 53Q210 -20 232 12Q246 44 182 53"/>
 <circle cx="181" cy="49" r="13" fill="#c33d3e"/>
 {[0,1].map(i=><g key={i} transform={i?'translate(480) scale(-1 1)':''}>
 <ellipse cx="136" cy="213" rx="26" ry="33" fill="#f79e76"/>
 <path d="M121 212Q126 192 137 216L130 224" stroke="#c05d54" fill="none" strokeLinecap="round" strokeWidth="5"/>
 <circle cx="128" cy="241" r="8" fill="#ffd158"/><circle cx="126" cy="238" r="3" fill="#fff7c0"/>
 </g>)}
 <path fill="url(#skin)" d="M137 153C143 41 337 56 343 153L340 219C336 264 274 304 240 304C206 304 144 264 140 219Z"/>
 <path fill="#e78362" d="M139 178Q205 161 266 107Q290 152 341 161L334 105L259 67L155 96Z"/>
 <path fill="url(#locks)" d="M130 196C88 90 203 32 264 51Q369 51 350 199L337 148Q296 142 267 96Q230 142 143 163Z"/>
 <path fill="#965063" opacity=".65" d="M147 124Q184 56 253 66Q190 80 147 124M289 74Q329 81 338 126Q314 91 289 74"/>
 <path d="M246 80Q223 128 161 141M278 85Q287 115 318 127" fill="none" stroke="#854258" strokeWidth="4" strokeLinecap="round"/>
 {[176,304].map(x=><g key={x}>
 <ellipse cx={x} cy="224" rx="36" ry="21" fill="url(#blush)"/>
 {[-9,0,9].map(dx=><circle key={dx} cx={x+dx} cy={dx?222:226} r="2" fill="#cd6550"/>)}
 </g>)}
 <path d="M238 203Q237 217 231 222Q238 229 247 224" fill="#ed8868" stroke="#d76b53" strokeWidth="3" strokeLinecap="round"/>
 </>
}
export function Eyes(){
 return <g className="eyes">
 {[0,1].map(i=><g key={i} transform={i?'translate(480) scale(-1 1)':''}>
 <path fill="#fff9eb" d="M160 194C160 166 206 159 213 193Q192 218 162 198Z"/>
 <ellipse cx="188" cy="190" rx="17" ry="17.5" fill="#492633"/>
 <path fill="#ab5835" d="M174 193Q186 206 202 193Q191 217 174 193"/>
 <ellipse cx="188" cy="187" rx="10" ry="14" fill="#2c1f33"/>
 <circle cx={i?194:182} cy="183" r="5.5" fill="white"/><circle cx="194" cy="198" r="2.4" fill="white"/>
 <path fill="#321e30" d="M214 194C204 166 171 170 161 199L149 182L159 185L155 175L165 180C182 159 212 169 214 194"/>
 </g>)}
 </g>
}
export function Brows(){
 return <g className="brows" fill={line}>
 <path d="M158 166Q178 143 208 154Q215 159 208 162Q184 155 158 166M322 164Q302 141 272 152Q265 157 272 160Q296 153 322 164"/>
 </g>
}
