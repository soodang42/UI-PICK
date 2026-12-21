import React,{useId} from 'react'
export const routes=[
 {zone:'A',name:'작은 파도',grade:'V1',color:'#64D9F5',shade:'#116695',angle:'5°',type:'균형',holds:[[25,288],[297,298],[246,249],[116,238],[170,181],[273,150],[111,71],[175,30]]},
 {zone:'B',name:'문라이트',grade:'V3',color:'#DAFA52',shade:'#728620',angle:'15°',type:'다이내믹',holds:[[186,320],[80,268],[146,257],[188,219],[146,161],[212,121],[228,77],[312,36]]},
 {zone:'C',name:'핫 피치',grade:'V4',color:'#FF8065',shade:'#AA4232',angle:'25°',type:'데드포인트',holds:[[33,350],[112,334],[255,285],[287,207],[324,140],[69,175],[42,115],[91,22]]},
 {zone:'D',name:'보랏빛 밤',grade:'V5',color:'#B78FFF',shade:'#624399',angle:'30°',type:'파워',holds:[[329,357],[249,347],[49,216],[118,135],[164,102],[340,91],[47,50],[252,17]]}
]
const shapes=[
 'M-22 -1 Q-20 -18 2 -15 Q22 -12 24 3 Q24 19 12 15 Q0 8 -16 13 Q-28 12 -22 -1',
 'M-18 13 C-22 -4 -13 -15 0 -16 C16 -17 26 -8 19 6 Q15 18 -18 13',
 'M-24 -2 Q-27 -13 -16 -13 Q8 -14 22 -10 C35 -6 20 15 2 14 Q-16 14 -24 -2',
 'M-10 -14 Q-5 -21 9 -18 L20 3 Q24 9 16 13 Q-14 20 -19 11 Q-25 6 -10 -14'
]
export function Wall({index,step=8,compact=false}:{index:number;step?:number;compact?:boolean}){
 const id=useId().replaceAll(':','')
 const ref=(a:string|number)=>'url(#'+id+a+')'
 const points=routes[index].holds.slice(0,step)
 return <svg viewBox={compact?'0 59 360 236':'0 0 360 377'} className="bo-wall" role="img" aria-label={routes[index].name+' 코스 · 홀드 '+step+'개 강조'}>
 <defs>{[...routes.map(x=>[x.color,x.shade]),['#696976','#3B3C4A']].map(([from,to],i)=><linearGradient id={id+i} key={i} x2=".5" y2="1"><stop stopColor="white" stopOpacity=".95"/><stop offset=".1" stopColor={from}/><stop offset=".5" stopColor={from}/><stop offset="1" stopColor={to}/></linearGradient>)}
 <pattern width="34" height="34" id={id+'bolt'} patternUnits="userSpaceOnUse"><circle cx="10" cy="10.8" r="1.6" fill="#f7f7ff" opacity=".18"/><circle cx="10" cy="10" r="1.6" fill="#10111B"/></pattern>
 <filter id={id+'noise'}><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="3" stitchTiles="stitch"/></filter>
 </defs>
 <rect width="360" height="377" fill="#343442"/>
 <path fill="#444550" d="M0 0H174L0 194Z"/><path fill="#292B38" d="M0 194L319 93L360 96V377H98Z"/>
 <path fill="#494A5A" d="M0 194L98 377H0Z"/>
 <path fill="#3D3F50" d="M131 377L360 182V377Z"/>
 <path fill="none" stroke="#1A1B27" strokeWidth="1" d="M174 0L0 194L98 377M0 194L319 93L360 96M131 377L360 182"/>
 <rect width="360" height="377" fill={ref('bolt')}/>
 <path d="M14 104L88 48L96 141Z" fill="#21222E"/><path d="M14 104L88 48L65 90Z" fill="#656571"/><path d="M14 104L65 90L96 141Z" fill="#434552"/>
 <path d="M224 203L329 125L307 286Z" fill="#151620"/><path d="M224 203L329 125L299 211Z" fill="#626477"/><path d="M299 211L329 125L307 286Z" fill="#363844"/>
 <polyline points={points.map(t=>t.join(',')).join(' ')} stroke={routes[index].color} fill="none" strokeDasharray="4 5" opacity=".88" strokeLinecap="round" strokeWidth="2"/>
 {routes.map((r,i)=>r.holds.map(([x,y],k)=>{
 const active=index===i&&k<step
 const num=(k*39+i*31)%113-55, scale=(active?1:.86)*([.59,.73,1,1.06,.76,.85,1,.94][k])
 const d=shapes[(i+k)%4]
 return <g key={i+'-'+k} transform={`translate(${x} ${y}) scale(${scale})`}>
 <g transform={`rotate(${num})`}>
 <path d={d} fill="#0D0D16" opacity=".6" transform="translate(3 8)"/>
 <path d={d} fill={active?r.shade:'#272733'} transform="translate(1 4)"/>
 <path d={d} fill={ref(active?i:4)}/>
 <path d="M-13 -4Q-7 -11 9 -9" stroke="white" opacity=".3" fill="none" strokeLinecap="round" strokeWidth="2"/>
 <circle r="3.2" fill={active?r.shade:'#303040'}/><circle r="2.3" fill="#1B1922"/><path d="M-1 1H1" stroke="#C3C3CD"/>
 </g>{active&&(!k||k===7)&&!compact&&<g transform={k===0?'translate(0 37)':y>35?'translate(-26 30)':'translate(20 24)'}><rect x="-20" y="-10" width="40" height="17" fill={r.color} rx="5"/><text y="2" fontSize="10" fontWeight="900" textAnchor="middle" fill="#101019">{k===0?'START':'TOP'}</text></g>}</g>
 }))}
 <rect width="360" height="377" filter={ref('noise')} opacity=".14" style={{mixBlendMode:'soft-light'}}/>
 </svg>
}
export function Print(){
 const id=useId().replaceAll(':','')
 return <svg className="bo-print" viewBox="0 0 390 324" role="img" aria-label="붉은 사암 절벽에 매달린 등반가">
 <defs><filter id={id}><feTurbulence baseFrequency=".75" type="fractalNoise" numOctaves="3"/></filter></defs>
 <path d="M0 0H390V324H0Z" fill="#F9E9CE"/>
 <circle cx="218" cy="131" r="101" fill="#FFAD50"/>
 <path fill="#FFDB9C" d="M0 130L89 104L132 151L180 187L225 175L248 189L291 183L390 215V324H0"/>
 <path fill="#F7A963" d="M0 120L38 133L89 210L122 192L219 239L267 209L390 235V324H0"/>
 <path fill="#E95432" d="M0 194L26 213L35 251L80 261L107 233L167 245L189 262L227 272L279 239L390 245V324H0"/>
 <path fill="#B43722" d="M0 244L66 288L137 285L152 292L186 280L237 314L333 313V324H0Z"/>
 <path fill="#642B29" d="M0 275L33 302L79 306L95 319L185 324H0Z"/>
 <path fill="#CD4123" d="M390 0H271L246 12L250 29L203 54L204 64L227 72L223 86L246 114L242 127L266 144L272 165L316 181L313 193L346 221L351 244L327 268L319 281L267 310L265 324H390"/>
 <path fill="#7A271F" d="M203 59L274 57L299 28L280 62L227 72L223 86L246 114L297 89L253 124L293 159L272 165L266 144L242 127L246 114L223 86L227 72L204 64M390 108L350 97L335 144L310 172L350 169L316 181L313 193L346 221L351 244L327 268L319 281L267 310L265 324H390"/>
 <path fill="#391E20" d="M390 164L369 201L348 210L355 226L378 211L357 255L333 298L292 324H390Z"/>
 <g stroke="#1E2425" fill="none" strokeLinecap="round" strokeLinejoin="round">
 <path d="M200 144L235 128L260 146M194 147L172 177L184 215" strokeWidth="13"/><path d="M203 144L182 113L181 100" strokeWidth="20"/>
 <path d="M186 107L214 101L227 73M182 111L181 80L205 60" strokeWidth="7"/>
 <circle fill="#1E2425" cx="171" cy="96" r="10"/><path d="M181 215L176 218M261 144L255 149" strokeWidth="8"/>
 <path d="M199 143Q214 226 131 324" strokeWidth="1.4"/><path d="M188 116L212 123L197 134Z" strokeWidth="3" fill="#F1E3CB"/>
 <path d="M89 90l8 4l10 -9M110 71l5 2l7 -5M69 65l5 2l5 -6" strokeWidth="2"/></g>
 <rect width="390" height="324" opacity=".32" filter={'url(#'+id+')'} style={{mixBlendMode:'multiply'}}/>
 </svg>
}
