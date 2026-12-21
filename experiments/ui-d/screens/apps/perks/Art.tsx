import {useId} from 'react'
function seeds(n:number){
 const a=Math.sin(n*142+17)*71415
 return a-Math.floor(a)
}
export function Dish({n}:{n:number}){
 const id='bowl'+useId().replace(/[^a-zA-Z0-9]/g,'')
 const url=(f:string)=>'url(#'+id+f+')'
 const colors=n===0?['#c64016','#2b793b','#f8af19','#935127','#537929','#ed7630']:['#7b9f20','#dab655','#f65531','#9bcc41','#c13e31','#569f3c']
 return <svg viewBox="0 0 220 222" width="100%" height="100%" aria-hidden="true">
 <defs>
 <radialGradient id={id+'shadow'}><stop stopColor="#662414" stopOpacity=".55"/><stop offset=".7" stopColor="#662414" stopOpacity=".28"/><stop offset="1" stopColor="#662414" stopOpacity="0"/></radialGradient>
 <linearGradient id={id+'plate'} x1="0" x2="1" y1="0" y2="1"><stop stopColor="#ffffff"/><stop offset=".6" stopColor="#fffdf3"/><stop offset="1" stopColor="#d9c7ae"/></linearGradient>
 <radialGradient id={id+'yolk'} cx=".3" cy=".3" r=".76"><stop stopColor="#ffe973"/><stop offset=".4" stopColor="#ffbd17"/><stop offset="1" stopColor="#ea6e04"/></radialGradient>
 <clipPath id={id+'food'}><circle cx="110" cy="104" r="81"/></clipPath>
 </defs>
 <ellipse cx="110" cy="119" rx="112" ry="103" fill={url('shadow')}/><circle cx="110" cy="106" r="98" fill="#d8c8b7"/><circle cx="110" cy="103" r="98" fill={url('plate')}/>
 <circle cx="110" cy="103" r="93" stroke={n===2?'#51623d':'#c39550'} strokeWidth="1" opacity=".6" fill="none"/>
 <circle cx="110" cy="104" r="82" fill={n===3?'#803822':'#e9d6a8'}/>
 <g clipPath={'url(#'+id+'food)'}>{n===0||n===2?<g>
 {colors.map((c,j)=><g key={c} transform={'rotate('+j*60+' 110 104)'}>
 <path d="M110 104L61 14H158Z" fill={c}/>
 {Array.from({length:23},(_,i)=><rect key={i} x={-5} y={-4} width={n===2?18:6} height={n===2?13:22} rx={n===2?7:2} transform={'translate('+(76+seeds(i+j*22)*68)+' '+(22+seeds(i+62+j)*48)+') rotate('+(seeds(i+100)*80-40)+')'} stroke="#432711" strokeWidth=".7" strokeOpacity=".2" fill={[c,'#ffdc4e66','#061c0822','#ffe8cd33'][i%4]}/>)}
 </g>)}
 {n===0?<g transform="rotate(-17 110 104)"><path d="M83 70C100 58 117 69 134 73C157 77 166 106 148 124C126 151 84 155 72 131C59 111 63 84 83 70" fill="#fff7d6" stroke="#c46e23" strokeWidth="3"/>
 <circle cx="108" cy="105" r="23" fill={url('yolk')}/><ellipse cx="101" cy="97" rx="7" ry="4" fill="#ffeb9b"/></g>:
 <g>{[0,1,2,3,4,5,6,7].map(i=><g key={i} transform={'translate('+(61+seeds(i+41)*99)+' '+(50+seeds(i+78)*105)+')'}><circle r="14" fill="#d63212"/><circle r="10" fill="#fc6934" stroke="#ff9678" strokeWidth="2"/><path d="M-8 -5L8 5M7 -6L-7 6" stroke="#ffbaa0" strokeWidth="1.8"/></g>)}
 {[0,1,2,3,4].map(i=><path d={'M'+(73+i*9)+' 84 l17 -6 26 47 -19 8Z'} key={i} fill="#ffe1ab" stroke="#bc6e33" strokeWidth="3"/>)}</g>}
 </g>:n===1?<g>
 {Array.from({length:106},(_,i)=><ellipse key={i} cx={42+seeds(i)*101} cy={24+seeds(i+28)*151} rx="3" ry="1.7" fill="#fff7de"/>)}
 <path d="M103 14Q68 48 109 96Q132 145 76 202H214V14Z" fill="#a75a12"/>
 {Array.from({length:16},(_,i)=><rect key={i} width="15" height="17" rx="4" transform={'translate('+(105+seeds(i+63)*75)+' '+(26+seeds(i+29)*135)+') rotate('+(i*44)+')'} fill={['#ed9435','#d3771e','#6a9628','#ffbf48'][i%4]} stroke="#7b320a" strokeWidth="1"/>)}
 <g transform="rotate(-32 110 104)">{[0,1,2,3,4].map(i=><rect key={i} x={51+i*24} y={79+(i-2)**2*3} width="21" height={66-(i-2)**2*6} rx="8" fill="#e59337" stroke="#8b4009" strokeWidth="3"/>)}</g>
 </g>:<g>
 {Array.from({length:25},(_,i)=><path key={i} d={'M48 '+(46+i*5)+'Q120 '+(68+i*6)+' 177 '+(46+i*4)} stroke={['#f3c664','#deb132','#ffe8aa'][i%3]} fill="none" strokeWidth="3"/>)}
 <g transform="rotate(22 146 95)"><rect x="130" y="47" width="48" height="71" rx="6" fill="#254538"/><rect x="134" y="51" width="41" height="61" rx="6" fill="#0d3027"/></g>
 <ellipse cx="76" cy="130" rx="27" ry="35" fill="#fff2cf"/><circle cx="75" cy="135" r="18" fill={url('yolk')}/>
 {[0,1,2,3,4,5].map(i=><circle key={i} cx={115+seeds(i)*38} cy={108+seeds(i+41)*44} r="6" fill="#587921" stroke="#a7d072" strokeWidth="3"/>)}</g>}
 {Array.from({length:44},(_,i)=><ellipse key={i} cx={41+seeds(i+3)*131} cy={33+seeds(i+312)*144} rx={i%2?1.2:2.2} ry="1" fill={['#fff0bf','#fff9cb','#19442c','#783118'][i%4]}/>)}</g></svg>
}
export function Art({v}:{v:number}){
 return <svg width="100%" height="100%" viewBox="0 0 320 240" aria-hidden="true">
 {v===0?<><svg x="37" width="230" height="230"><Dish n={0}/></svg><path d="M274 43L293 199M286 42L301 198" stroke="#65361d" strokeWidth="6" strokeLinecap="round"/></>:
 v===1?<g><svg x="3" y="6" width="178" height="178"><Dish n={1}/></svg><svg x="137" y="49" width="184" height="184"><Dish n={2}/></svg></g>:
 <g transform="rotate(-9 160 120)"><rect x="24" y="46" width="272" height="154" rx="16" fill="#143c38"/><path d="M211 46V200" stroke="#7ebaaa" strokeWidth="2" strokeDasharray="4 5"/>
 <svg x="38" y="53" width="143" height="143"><Dish n={3}/></svg>
 {Array.from({length:24},(_,i)=><rect key={i} x="234" y={67+i*4.8} width="39" height={1+i%3} fill="#faf5dd"/>)}</g>}
 </svg>
}
