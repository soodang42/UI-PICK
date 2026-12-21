import {useId} from 'react'
export function Art({v}:{v:number}){
 const id='f'+useId().replace(/[^a-zA-Z0-9]/g,'')
 const f=(k:string)=>'url(#'+id+k+')'
 return <svg viewBox="0 0 320 250" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" height="100%" width="100%">
 <defs>
 <linearGradient id={id+'jade'} x1=".2" x2=".7" y1="0" y2="1"><stop stopColor="#7ed692"/><stop offset="1" stopColor="#0e7357"/></linearGradient>
 <linearGradient id={id+'paper'} x1=".2" x2=".7" y1="0" y2="1"><stop stopColor="#fffef4"/><stop offset="1" stopColor="#ffe4bf"/></linearGradient>
 <linearGradient id={id+'coral'} x1=".2" x2=".7" y1="0" y2="1"><stop stopColor="#ff7b4e"/><stop offset="1" stopColor="#e34532"/></linearGradient>
 <linearGradient id={id+'ribbon'} x1="0" x2="1"><stop stopColor="#273c91"/><stop offset=".45" stopColor="#657dfb"/><stop offset="1" stopColor="#3e50b4"/></linearGradient>
 <linearGradient id={id+'gold'} x1=".2" x2=".8" y1=".1" y2=".9"><stop stopColor="#fff0ad"/><stop offset=".36" stopColor="#efad43"/><stop offset=".6" stopColor="#fff7d1"/><stop offset="1" stopColor="#e49629"/></linearGradient>
 <radialGradient id={id+'inner'} cx=".2" cy=".3" r=".8"><stop stopColor="#fff5b5"/><stop offset="1" stopColor="#d9902b"/></radialGradient>
 <path id={id+'star'} d="M0 -17C2 -4 4 -2 17 0C4 2 2 4 0 17C-2 4 -4 2 -17 0C-4 -2 -2 -4 0 -17"/>
 <path id={id+'heart'} d="M0 24C-4 19 -32 1 -28 -14C-25 -28 -7 -29 0 -17C7 -29 25 -28 28 -14C32 1 4 19 0 24Z"/>
 </defs>
 {v===0?<g>
 <circle cx="158" cy="125" r="101" fill="#c8f1d3"/>
 <circle cx="108" cy="65" r="23" fill="#fdad49"/>
 <g transform="translate(153 148)"><path d="M0 23L0 -32Q7 -70 37 -91" fill="none" stroke="#12774d" strokeWidth="6" strokeLinecap="round"/>
 <path d="M4 -7C-61 -2 -38 -47 -80 -57Q-9 -77 4 -7Z" fill={f('jade')}/>
 <path d="M7 -51C10 -93 40 -116 97 -111C78 -45 49 -49 7 -51Z" fill={f('jade')}/>
 <path d="M10 -54Q34 -76 63 -90M-3 -11L-48 -43" stroke="#d2f5c9" strokeWidth="2" fill="none" strokeLinecap="round"/>
 </g>
 <g transform="rotate(-9 160 173)"><path d="M28 149H81V202H28Z" fill="#128763"/>
 <path d="M80 155C126 126 142 147 174 159C186 164 182 179 169 179L151 177C186 185 219 169 245 157C264 150 280 166 265 177Q189 231 138 215L80 193Z" fill="#f5a36a"/>
 <path d="M130 168L155 178L173 179" stroke="#d6773b" strokeWidth="3" fill="none" strokeLinecap="round"/>
 <path d="M38 150V202M49 150V202M60 150V202" stroke="#a7edb4" strokeWidth="3"/></g>
 <use href={'#'+id+'heart'} transform="translate(222 119) scale(.63) rotate(12)" fill="#f4623a"/>
 <use href={'#'+id+'star'} x="59" y="76" fill="#ff9547"/><use href={'#'+id+'star'} x="279" y="134" fill="#2e9161"/>
 </g>:v===1?<g transform="rotate(-9 160 125)">
 <rect x="83" y="47" width="174" height="164" rx="21" fill="#c93220" transform="rotate(18 170 130)"/>
 <rect x="66" y="39" width="186" height="176" rx="21" fill="#e6bc96"/>
 <rect x="66" y="33" width="186" height="176" rx="21" fill={f('paper')}/>
 <path d="M66 83V54Q66 33 87 33H231Q252 33 252 54V83Z" fill={f('coral')}/>
 {[106,211].map(x=><g key={x}><circle cx={x} cy="56" r="10" fill="#7c2418"/><rect x={x-6} y="12" rx="6" width="12" height="49" fill="#242726"/></g>)}
 {[0,1,2,3,4,5].map(i=><rect key={i} x={88+i%3*51} y={100+Math.floor(i/3)*48} width="38" height="34" rx="7" fill="#ffd3b2"/>)}
 <use href={'#'+id+'heart'} transform="translate(157 119) scale(.76)" fill="#db3820"/>
 <circle cx="231" cy="185" r="41" fill="#236950"/><path d="M211 184L225 198L253 173" fill="none" stroke="#f9f7ed" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round"/>
 <use href={'#'+id+'star'} x="38" y="120" fill="#f75841"/><use href={'#'+id+'star'} x="285" y="77" fill="#ffb841"/>
 </g>:<g transform="rotate(10 160 125)">
 <path d="M113 132L75 236L108 223L130 245L160 147L193 245L215 223L248 236L207 132Z" fill={f('ribbon')}/>
 <path d="M121 150L93 228M139 164L117 229M179 164L205 229M202 152L230 228" stroke="#a4b8ff" strokeWidth="3"/>
 <circle cx="160" cy="103" r="87" fill="#b96926"/><circle cx="160" cy="99" r="87" fill={f('gold')}/>
 <circle cx="160" cy="99" r="76" fill="none" stroke="#89420e" strokeDasharray="1 5" strokeWidth="4" opacity=".54"/>
 <circle cx="160" cy="99" r="68" fill="#c77b1f" stroke="#f6c666" strokeWidth="3"/>
 <circle cx="160" cy="102" r="65" fill={f('inner')}/>
 <use href={'#'+id+'heart'} transform="translate(160 106) scale(1.37)" fill="#b56c23"/>
 <use href={'#'+id+'heart'} transform="translate(160 101) scale(1.37)" fill={f('gold')}/>
 <g stroke="#fff1b6" strokeWidth="2.5" fill="none" strokeLinecap="round"><path d="M115 67Q99 116 137 146M205 67Q221 116 184 146"/></g>
 <g fill="#fff8c6">{[0,1,2,3].map(k=><g key={k} transform={'rotate('+k*16+' 160 100)'}><ellipse cx="208" cy="84" rx="3.3" ry="6" transform="rotate(25 208 84)"/></g>)}</g>
 <use href={'#'+id+'star'} x="91" y="45" fill="#fff9d4"/><use href={'#'+id+'star'} x="265" y="110" fill="#f7c460"/><use href={'#'+id+'star'} x="49" y="135" fill="#ffd368"/>
 </g>}
 </svg>
}
