import {useId} from 'react'
export function Art({v}:{v:number}){
 const id='lp'+useId().replace(/\W/g,'')
 return <svg viewBox="0 0 320 260" width="100%" height="100%" aria-hidden style={{display:'block',background:['#F9EFD9','#191922','#E6E9FC'][v]}}>
 {v===0?<><defs><linearGradient id={id}><stop stopColor="#622719"/><stop offset=".36" stopColor="#bd632d"/><stop offset="1" stopColor="#512016"/></linearGradient></defs>
  <ellipse cx="162" cy="242" rx="128" ry="9" fill="#ab6833" opacity=".21"/>
  <path d="M124 12H195L246 237H74Z" fill={`url(#${id})`}/>
  <path d="M132 22H187L216 179H103Z" fill="#46221c"/>
  <path d="M140 28H180L205 173H115Z" fill="#fdd698"/>
  {Array.from({length:19},(_,i)=><path key={i} d={`M${141-i} ${34+i*7}h${i%3?8:14}M${178+i} ${34+i*7}h${i%3?-8:-14}`} stroke="#562a1e" strokeWidth="1.4"/>)}
  <g transform="rotate(21 160 177)"><path d="M160 15V177" stroke="#281922" strokeWidth="6"/><path d="M160 15V177" stroke="#efbd6f" strokeWidth="3"/>
   <rect x="147" y="35" width="26" height="35" rx="3" fill="#322223"/><path d="M149 41H171M149 64H171" stroke="#eca351" strokeWidth="4"/>
  </g>
  <rect x="76" y="185" width="168" height="52" rx="6" fill={`url(#${id})`}/>
  <circle cx="160" cy="209" r="16" fill="#ffcb6d"/><circle cx="160" cy="209" r="10" fill="none" stroke="#734528"/>
  <path d="M71 237H249" stroke="#311d1c" strokeWidth="8" strokeLinecap="round"/>
 </>:v===1?<g transform="translate(160 130)">
  {[112,91,71,52].map((r,i)=><circle key={r} r={r} fill="none" stroke="#FF635D" opacity={.3+i*.15} strokeWidth="3"/>)}
  {Array.from({length:32},(_,i)=><path key={i} d={`M0 -103v${i%4?8:36}`} transform={`rotate(${i*11.25})`} stroke="#ff6b5d" strokeWidth="4"/>)}
  <circle r="37" fill="#FF6559"/>
 </g>:<>
  <ellipse cx="158" cy="236" rx="144" ry="10" fill="#c2c7ea"/>
  <path d="M41 109H278V205Q165 261 41 205Z" fill="#3b4ab2"/>
  <path d="M45 130L81 211L115 146L152 225L185 148L222 219L271 133" fill="none" stroke="#c8cfff" strokeWidth="7"/>
  <ellipse cx="160" cy="119" rx="120" ry="36" fill="#252449"/>
  <ellipse cx="160" cy="110" rx="120" ry="36" fill="#fff5cb" stroke="#5566d5" strokeWidth="8"/>
  <path d="M123 109L28 32M192 111L273 17" stroke="#f59343" strokeWidth="10" strokeLinecap="round"/>
  <circle cx="121" cy="108" r="12" fill="#f4763f"/><circle cx="194" cy="108" r="12" fill="#f4763f"/>
 </>}
 </svg>
}
