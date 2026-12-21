import {useId} from 'react'
const yarn=['#ba5435','#4e8060','#e39b42']
export function Motif({v}:{v:number}){
 const id='thread'+useId().replace(/\W/g,'')
 return <svg width="100%" height="100%" viewBox="0 0 220 220" aria-hidden style={{display:'block'}}>
  <defs>
   <pattern id={id} width="10" height="12" patternUnits="userSpaceOnUse">
    <rect width="10" height="12" fill={yarn[v]}/><path d="M1 0Q-1 8 5 11Q11 6 9 0" stroke="#000" fill="none" strokeWidth="2.8" opacity=".23"/>
    <path d="M2 0Q0 8 5 10Q10 6 8 0" stroke="#fff" fill="none" strokeWidth="1.7" opacity=".42"/>
   </pattern>
  </defs>
  {v===0?<g transform="translate(110 110)">
   {Array.from({length:12},(_,k)=><g key={k} transform={`rotate(${k*30})`}><ellipse cy="-67" rx="23" ry="35" fill={`url(#${id})`} stroke="#a94d32" strokeWidth="2"/>
   <ellipse cy="-65" rx="15" ry="25" fill="none" stroke="#ffd3ad" strokeWidth="3" strokeDasharray="3 2"/></g>)}
   <circle r="54" fill="#fff3d3"/>
   {[8,16,24,32,40,48].map(r=><circle key={r} r={r} stroke="#efb554" strokeWidth="6" strokeDasharray="3.5 2" fill="none"/>)}
  </g>:v===1?<g>
   <path d="M67 121V68Q67 13 110 13T153 68V120" fill="none" stroke={`url(#${id})`} strokeWidth="17"/>
   <path d="M23 76Q103 67 195 76L190 192Q110 219 29 192Z" fill={`url(#${id})`} stroke="#355d43" strokeWidth="2"/>
   <path d="M26 100H193M26 113H193" stroke="#f0e0b8" strokeWidth="7" strokeDasharray="4 2"/>
   <path d="M31 187Q103 204 188 187" stroke="#224533" strokeWidth="6" strokeDasharray="3 2" fill="none"/>
   <rect x="91" y="136" width="41" height="24" rx="4" fill="#f4c783"/><path d="M100 148H123" stroke="#7b5635" strokeWidth="3"/>
  </g>:<g transform="translate(4 4)">
   <path d="M28 173Q23 75 53 57Q108 17 161 55Q196 75 185 173" fill={`url(#${id})`}/>
   <circle cx="108" cy="34" r="29" fill={`url(#${id})`} stroke="#fce2b0" strokeWidth="4" strokeDasharray="3 2"/>
   <rect x="18" y="141" width="177" height="52" rx="12" fill={`url(#${id})`} stroke="#c78122" strokeWidth="3"/>
   <path d="M23 153H191M22 178H192" stroke="#fff1ce" strokeWidth="7" strokeDasharray="3 2"/>
  </g>}
 </svg>
}
export function Art({v}:{v:number}){
 return <div style={{display:'grid',placeItems:'center',background:['#F6DDAE','#abc6a6','#e3dcff'][v],height:'100%',width:'100%',position:'relative',overflow:'hidden'}}>
  <svg width="100%" height="100%" style={{position:'absolute'}} viewBox="0 0 320 260" aria-hidden><path d="M129 220Q18 285 37 123T22 -10M187 210Q295 284 271 112T353 57" stroke={yarn[v]} strokeWidth="4" fill="none"/><path d="M262 238L288 26Q289 7 278 23" stroke="#9e6b36" strokeLinecap="round" strokeWidth="7" fill="none"/></svg>
  <div style={{width:'76%',height:'86%',position:'absolute',filter:'drop-shadow(2px 9px 5px #66310e38)',transform:`rotate(${v===1?-5:8}deg)`}}><Motif v={v}/></div>
 </div>
}
