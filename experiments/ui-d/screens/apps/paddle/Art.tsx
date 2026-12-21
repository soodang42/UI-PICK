import React,{useId} from 'react'

function Boat({tone='#fb852d'}:{tone?:string}){
 return <g>
  <g fill="none" stroke="#f7ffef" strokeWidth="1" strokeLinecap="round">
   <path d="M-1 -40 Q-28 -12 -26 46 M0 -41 Q30 -9 27 50"/>
   <path opacity=".55" d="M-14 -28 Q-34 -9 -32 26 M16 -27 Q34 -8 34 24 M-21 1l-10 52M20 6l13 51"/>
   <path strokeWidth="3" opacity=".64" d="M-16 -2l-4 30 M18 25l-4 -29 M-4 54l2 13 M4 60l3 18"/>
  </g>
  <path d="M0 -55C17 -30 20 28 1 56C-18 32 -18 -22 0 -55" fill="#014e60" opacity=".44" transform="translate(4 5)"/>
  <path d="M0 -55C17 -30 20 28 1 56C-18 32 -18 -22 0 -55" fill={tone} stroke="#fff7d8" strokeWidth="1.4"/>
  <path d="M-1 -51Q-20 4 1 54" fill="#ffd68a" opacity=".75"/>
  <path d="M0 -49Q24 2 1 54" fill="#702c22" opacity=".26"/>
  <path d="M-6 -33L5 -26H-6L6 -33M-6 27L5 38H-6L6 27Z" stroke="#593822" strokeWidth="1.4" fill="none"/>
  <ellipse cy="1" rx="9" ry="18" fill="#163442"/><ellipse cy="1" rx="6" ry="13" fill="#29576a"/>
  <g transform="rotate(-27)">
   <path d="M-34 0H34" stroke="#112d3d" strokeWidth="2"/>
   <path d="M-27 0Q-34 -6 -48 -4Q-51 1 -48 4Q-31 5 -27 0M27 0Q34 6 48 4Q51 -1 48 -4Q31 -5 27 0" fill="#fff9db"/>
  </g>
  <path d="M-15 8L-9 13L-5 9M5 7L13 9L16 -7" fill="none" stroke="#ffdda5" strokeWidth="3.2" strokeLinecap="round"/>
  <rect x="-8" y="2" width="16" height="13" fill="#ff5425" rx="4"/>
  <path d="M-7 7H7 M-7 11H7" stroke="#562a2b" strokeWidth="1.8"/>
  <ellipse cy="4" rx="6.5" ry="6" fill="#52271d"/>
  <circle cy="1" r="6" fill="#fff7cd"/><circle cy="0" r="3.6" fill="#f1ad51"/>
 </g>
}
function Coast({id}:{id:string}){
 return <>
 <defs>
  <linearGradient id={id+'s'} x2="0%" y2="100%"><stop stopColor="#7bdcee"/><stop offset="1" stopColor="#fff0be"/></linearGradient>
  <linearGradient id={id+'w'} x2=".4" y2="1"><stop stopColor="#1598a8"/><stop offset=".43" stopColor="#47d5bd"/><stop offset="1" stopColor="#027b89"/></linearGradient>
  <radialGradient id={id+'r'}><stop stopColor="#fff9d8" stopOpacity=".85"/><stop offset="1" stopColor="#fff9d8" stopOpacity="0"/></radialGradient>
 </defs>
 <path fill={`url(#${id}s)`} d="M-100 -80H480V111H-100Z"/>
 <circle cx="139" cy="54" r="78" fill={`url(#${id}r)`}/><circle cx="139" cy="54" r="24" fill="#fffbcf"/>
 <path d="M-20 75L66 64L82 51L97 51L142 93L179 80L197 56L214 54L247 80L268 53L390 91V119H-40" fill="#82b9b9"/>
 <path d="M44 82L82 65L111 77L138 96L158 94L188 86L230 71L266 77L287 105V114H40Z" fill="#46949b"/>
 <path fill={`url(#${id}w)`} d="M-70 103H450V355H-70Z"/>
 <path d="M-50 119C124 123 230 91 411 157L407 305C259 167 167 225 -50 323Z" fill="#6de6c4" opacity=".35"/>
 <path d="M-50 142Q-8 181 104 119Q48 181 -33 227Z M370 155Q302 237 165 119Q212 180 322 246Z" fill="#03677a" opacity=".53"/>
 {Array.from({length:105},(_,i)=><path key={i} d={`M${(i*171.09)%400-40} ${104+(i*i*134.5)%205}h${i%16+1}${i%2?'l3 -1h3':''}`} stroke="#dbffdf" opacity={.17+.08*(i%5)} strokeWidth={1+i%3*.45} strokeLinecap="round"/>)}
 {Array.from({length:30},(_,i)=><path key={i} d={`M${127+Math.sin(i*24)*(.8*i+4)} ${104+i*2.6}h${2+i%20}`} stroke="#fff5c9" opacity={1-i/35} strokeWidth="2" strokeLinecap="round"/>)}
 <path d="M-50 0L0 10L14 21L30 23L57 57L61 81L81 89L94 119L83 126L56 127L55 144L21 146L13 173L-50 178Z" fill="#115052"/>
 <path d="M-23 77L9 22L18 112L35 129L25 153L3 96L-7 141Z M26 29L48 47L55 101L70 126L44 112Z M66 86L81 89L93 119L84 121L81 99Z" fill="#259378"/>
 <path d="M-70 34L-20 -21L17 10L31 11L47 43L54 40L63 64L74 75L41 68L26 48L18 68L-7 53Z" fill="#407e48"/>
 <path d="M19 31L13 5L33 9L48 29L55 34L61 54L73 65L41 53Z M51 91L60 69L82 86L94 108L72 94L69 101Z" fill="#8ab856"/>
 <path d="M388 -70L294 -9L277 21L255 34L241 72L219 98L225 126L250 129L272 153L318 159L388 142Z" fill="#155355"/>
 <path d="M305 -2L275 24L256 67L252 111L264 91L267 71L278 67L288 82L312 51L317 82L340 44L325 7Z M229 77L218 100L225 123L243 88Z" fill="#3b9469"/>
 <path d="M388 -50H284L266 15L247 21L233 66L217 71L213 90L242 61L259 65L285 43L311 51L356 70Z" fill="#317744"/>
 <path d="M284 -14L249 14L236 44L224 46L213 80L248 45L255 38L277 36L279 20L308 8Z" fill="#7eb245"/>
 <path d="M-30 169L14 169L29 158L51 160L57 147L92 145L117 121L107 142L71 156L61 173L31 177L-30 200Z" fill="#cdecc1" opacity=".57"/>
 <path d="M-20 169L11 170L16 159L19 145H54L56 130L77 127L92 126 M221 123L227 129L253 131L270 154L330 164" stroke="#fcffdf" strokeWidth="3" fill="none"/>
 <g transform="translate(112 193) rotate(24) scale(.83)"><Boat tone="#ff933d"/></g>
 <g transform="translate(226 154) rotate(-12) scale(.48)"><Boat tone="#ffda54"/></g>
 <path d="M175 33q6 0 8 5q2-7 9-8M200 19q5 1 7 4q2-5 7-6 M97 46q4 -1 6 3q2 -5 5 -4" fill="none" stroke="#25505a" strokeWidth="1.6" strokeLinecap="round"/>
 </>
}
function Gauge({id}:{id:string}){
 return <><defs><radialGradient id={id}><stop stopColor="#195666"/><stop offset="1" stopColor="#062532"/></radialGradient></defs>
 <rect x="-80" y="-80" width="480" height="430" fill={`url(#${id})`}/>
 <g transform="translate(160 130)">
 {[34,62,89,116].map(r=><circle key={r} r={r} fill="none" stroke="#82d9d4" strokeDasharray="2 3" opacity=".5"/>)}
 {Array.from({length:72},(_,i)=><path key={i} d={`M0 -108v${i%3?5:10}`} stroke={i%3?'#62a4a8':'#a6fcec'} strokeWidth={i%3?.8:2} transform={`rotate(${i*5})`}/>)}
 <path d="M0 83V-83 M-83 0H83" stroke="#9deae0" opacity=".25" strokeWidth="1"/>
 <path d="M0 -123L-5 -114H5Z" fill="#fc813c"/>
 <path d="M-53 59C-106 1 37 23 38 -68" stroke="#b8ffef" strokeWidth="2" fill="none" strokeDasharray="5 6" strokeLinecap="round"/>
 <circle cx="38" cy="-68" r="5" fill="#ffc676"/><circle cx="38" cy="-68" r="10" stroke="#ffc676" fill="none"/>
 <circle cx="-53" cy="59" r="4" fill="#b4fff1"/>
 <g transform="translate(-6 8) rotate(62) scale(.85)"><Boat tone="#ff9132"/></g>
 </g></>
}
function Party(){
 return <>
 <rect x="-80" y="-80" width="480" height="430" fill="#68c7bc"/>
 <path d="M-60 -80L-32 26Q-23 131 109 71Q205 26 319 76L380 -70Z M-10 250Q144 142 245 196Q294 218 359 150L380 350H-50Z" fill="#349f9f"/>
 <path d="M-74 257Q142 132 214 171T381 141 M-74 247Q142 122 214 161T381 131 M-40 100Q58 117 140 68T351 78" stroke="#cae6b5" fill="none" opacity=".74" strokeWidth="2"/>
 {[0,1,2,3,4,5,6].map(k=><g key={k} transform={`translate(${52+k*12} ${194+18*Math.cos(k*2)-k*4}) rotate(40)`}><path d="M0 13C-2 5 -6 -12 0 -13 C7 -12 2 6 0 13L4 20L-4 20Z" fill="#006d79"/></g>)}
 <g transform="translate(96 90) rotate(-17) scale(1.35)"><Boat tone="#ffde66"/></g>
 <g transform="translate(216 148) rotate(-31) scale(1.57)"><Boat tone="#ff7345"/></g>
 <g transform="translate(284 29) rotate(-32) scale(.87)"><Boat tone="#fcfeeb"/></g>
 {Array.from({length:48},(_,i)=><circle key={i} cx={(i*127)%320} cy={(i*i*31)%254} r={.5+i%3*.4} fill="#fff4dd" opacity=".67"/>)}
 </>
}
export function Art({v}:{v:number}){
 const id='paddle'+useId().replace(/[^a-zA-Z0-9]/g,'')
 return <svg width="100%" height="100%" viewBox="0 0 320 260" preserveAspectRatio={v===1?'xMidYMid meet':'xMidYMid slice'} style={{display:'block',background:v===1?'#062532':'#55b9aa'}} aria-hidden="true">
  {v===0?<Coast id={id}/>:v===1?<Gauge id={id}/>:<Party/>}
 </svg>
}
