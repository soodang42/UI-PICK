import React,{useId} from 'react'
export const list=[
 {name:'햇살 블렌드',place:'에티오피아',flavor:'오렌지 · 꿀',ratio:15,heat:92,seconds:[30,45,45,30],paper:'#F8BD60'},
 {name:'숲의 향기',place:'과테말라',flavor:'다크 초콜릿 · 아몬드',ratio:14,heat:90,seconds:[35,50,55,40],paper:'#C1D8BC'},
 {name:'산딸기 정원',place:'콜롬비아',flavor:'산딸기 · 허브',ratio:16,heat:93,seconds:[30,40,40,30],paper:'#FFAD92'}
]
const range=(n:number)=>Array.from({length:n},(_,i)=>i)
export function Beans({i}:{i:number}){
 return <svg viewBox="0 0 138 145" width="100%" height="100%" aria-hidden>
 <rect width="138" height="145" rx="5" fill={list[i].paper}/>
 <path d="M0 140Q81 136 69 5Q111 123 138 121V145H0" fill="#135238"/>
 <path d="M66 59Q12 55 10 6Q54 4 66 59M66 75Q115 76 130 24Q82 35 66 75" fill="#32764C"/>
 {i===0?<g transform="rotate(-15 72 81)"><circle cx="72" cy="81" r="52" fill="#E95A23"/><path d="M21 81a51 51 0 0 0 102 0Z" fill="#FFF6C9"/>{range(6).map(n=><path key={n} d="M76 84H116Q115 96 110 102Z" fill="#FF8C21" transform={'rotate('+n*30+' 72 81)'}/>)}</g>
 :i===1?<g>{[43,82,117].map((x,n)=><g key={x} transform={`translate(${x} ${n===1?109:81}) rotate(${n%2?-55:25})`}><ellipse rx="21" ry="32" fill="#642D21"/><path d="M0 -30C-22 -6 22 10 0 30" fill="none" stroke="#DF9A58" strokeWidth="4"/></g>)}</g>
 :<g>{[0,1,2,3,4].map(n=>range(5-n).map(k=><circle key={n+'-'+k} cx={23+12*n+24*k} cy={52+17*n} r={14} fill={(n+k)%2?'#DA2D45':'#AC1732'}/>))}</g>}
 </svg>
}
export function Art({v}:{v:number}){
 const id=useId().replaceAll(':','')
 const ref=(x:string)=>'url(#'+id+x+')'
 const box={width:'100%',height:'100%',display:'block'}
 if(v===2)return <svg viewBox="-11 -8 350 282" style={box} aria-hidden>{[1,2,0].map((n,j)=><g key={n} transform={`translate(${[9,157,82][j]} ${[62,50,20][j]}) rotate(${[-13,14,-4][j]} 75 80)`}><rect width="147" height="172" fill="#301D14" opacity=".17" x="4" y="6"/><rect width="147" height="172" fill="#FFFAEA" rx="4"/><svg x="7" y="11" width="133" height="149"><Beans i={n}/></svg></g>)}</svg>
 if(v===1)return <svg viewBox="0 0 300 264" style={box} aria-hidden>
 <defs><radialGradient id={id+'g'}><stop stopColor="#387C67"/><stop offset="1" stopColor="#0B2725"/></radialGradient></defs>
 <circle cx="150" cy="133" r="126" fill={ref('g')} stroke="#37635A"/>
 <g transform="translate(150 133)">{range(72).map(n=><path key={n} d={n%6?'M0 -116v5':'M0 -116v12'} stroke={n<42?'#B6EDBC':'#659E8F'} strokeWidth={n%6?1:2.5} transform={'rotate('+n*5+')'}/>)}
 <circle r="90" stroke="#487368" strokeWidth="6" fill="none"/><circle r="90" fill="none" stroke="#E9BA74" strokeWidth="6" strokeLinecap="round" strokeDasharray="325 600" transform="rotate(-90)"/>
 {range(15).map(n=><ellipse key={n} rx="27" ry="51" stroke="#E6F4C5" opacity=".58" transform={'rotate('+12*n+')'} fill="none"/>)}
 <circle r="11" fill="#E8B770"/></g></svg>
 return <svg viewBox="0 0 340 273" style={box} aria-hidden>
 <defs>
 <linearGradient id={id+'d'} x2="1" y2=".2"><stop stopColor="#874325"/><stop offset=".38" stopColor="#F47835"/><stop offset=".72" stopColor="#DC5B27"/><stop offset="1" stopColor="#9D3615"/></linearGradient>
 <linearGradient id={id+'glass'}><stop stopColor="#B5C2B0"/><stop offset=".17" stopColor="#FFFDEE"/><stop offset=".49" stopColor="#F4DFBD"/><stop offset="1" stopColor="#BDAB8B"/></linearGradient>
 <linearGradient id={id+'bean'} x2=".2" y2="1"><stop stopColor="#8A3C1C"/><stop offset=".8" stopColor="#34190F"/></linearGradient>
 <filter id={id+'t'}><feTurbulence baseFrequency=".8" numOctaves="3" type="fractalNoise"/></filter>
 </defs>
 <path d="M42 224V125A128 110 0 0 1 298 125V224Z" fill="#F4AF77"/>
 <circle cx="236" cy="75" r="41" fill="#FFE6AB"/>
 <path d="M36 221Q120 156 199 192T309 207V228H36" fill="#983915" opacity=".35"/>
 <ellipse cx="165" cy="230" rx="141" ry="17" fill="#844422" opacity=".22"/>
 <g transform="translate(-3 0)"><path d="M194 150C294 85 284 231 209 203" stroke="#65321D" strokeWidth="15" fill="none"/><path d="M198 146C285 95 281 227 211 199" stroke="#AF6334" strokeWidth="6" fill="none"/>
 <path d="M126 118L102 119L123 142L92 212Q87 238 160 239T228 210L199 143L207 118Z" fill={ref('glass')} stroke="#AA8469" strokeWidth="2"/>
 <path d="M112 174L94 213C91 240 231 245 225 210L211 174Z" fill={ref('bean')}/>
 <ellipse cx="161" cy="174" rx="50" ry="10" fill="#BD6838"/><ellipse cx="161" cy="176" rx="45" ry="8" fill="#5C2815"/>
 <path d="M134 145L108 208Q106 216 119 218" stroke="#FFFFFF" strokeOpacity=".66" strokeWidth="7" strokeLinecap="round" fill="none"/>
 <path d="M194 154L215 211" stroke="#FFE5D6" strokeOpacity=".32" strokeWidth="6" strokeLinecap="round"/>
 <path d="M178 192h20m-15 7h15m-20 7h20" stroke="#F7EED3" strokeWidth="1.6"/>
 <ellipse cx="158" cy="123" rx="62" ry="9" fill="#8E331B"/>
 <ellipse cx="158" cy="119" rx="62" ry="8" fill="#DE6A39"/>
 <path d="M230 65Q283 52 255 84Q241 101 200 98" fill="none" stroke="#A94218" strokeWidth="11"/>
 <path d="M78 55L138 117Q155 124 180 117L239 55Z" fill={ref('d')}/>
 {range(10).map(n=><path key={n} d={`M${88+n*15} 60L${140+n*4.2} 116`} stroke="#FEB477" strokeOpacity=".44" strokeWidth="2"/>)}
 <ellipse cx="158" cy="56" rx="81" ry="13" fill="#F49356"/><ellipse cx="158" cy="55" rx="71" ry="9" fill="#853417"/>
 <path d="M101 57L95 41L153 31L211 42L214 57Q157 72 101 57" fill="#FCE9C3"/><ellipse cx="157" cy="52" rx="50" ry="9" fill="#562A19"/>
 {range(9).map(n=><ellipse key={n} cx={118+n*10} cy={49+n%3*3} rx="3" ry="1.2" fill="#AD693D"/>)}
 </g>
 {[0,1,2].map(k=><g key={k} transform={`translate(${[57,76,287][k]} ${[226,245,237][k]}) rotate(${[40,-36,21][k]})`}><ellipse rx="14" ry="9" fill={ref('bean')}/><path d="M-13 0Q-7 -4 1 0T13 0" fill="none" stroke="#D58454" strokeWidth="1.5"/></g>)}
 <clipPath id={id+'grain'}><path d="M42 224V125A128 110 0 0 1 298 125V224Z"/></clipPath><rect clipPath={ref('grain')} x="25" y="27" width="289" height="213" filter={ref('t')} opacity=".32" style={{mixBlendMode:'soft-light'}}/></svg>
}
