import {useId} from 'react'
export function Van(){
 const k='veh'+useId().replaceAll(':',''),g=(n:number)=>'url(#'+k+n+')'
 return <svg width="100%" height="100%" viewBox="0 0 360 205" aria-hidden>
 <defs>{[['#FFFFFF','#E0EBF1','#859BB1'],['#B1C6D9','#879FBB','#45596D'],['#597D94','#273E55','#102338'],['#1B2532','#2E3A45','#080F1D'],['#FEFFFF','#A3ADB8','#3D4E62'],['#E7F6FF','#B2CAEF','#EEF7FC']].map(([a,b,c],i)=><linearGradient key={i} id={k+i} x1="0" y1="0" x2={i%2?'.4':'.9'} y2="1"><stop stopColor={a}/><stop offset=".55" stopColor={b}/><stop offset="1" stopColor={c}/></linearGradient>)}</defs>
 <ellipse cx="177" cy="166" rx="143" ry="20" fill="#22416A" opacity=".1"/><ellipse cx="180" cy="163" rx="127" ry="14" fill="#133356" opacity=".21"/>
 <path d="M53 136L61 149 247 175 310 143 307 96Z" fill={g(3)}/>
 {[[114,131],[293,142],[79,144],[206,158]].map(([x,y],i)=><g key={i} transform={'translate('+x+' '+y+') skewY(6) scale(.84 1)'}>
 <rect x="-5" y="-27" width="48" height="54" rx="20" fill="#131F2B"/>
 <circle r="28" fill={g(3)}/><circle r="20" fill={g(4)}/><circle r="17" fill="#2E3E55"/>
 {Array.from({length:6},(_,j)=><path d="M-3 -2L-7 -15Q-2 -19 7 -15L3 -2Z" transform={'rotate('+j*60+')'} key={j} fill={g(4)}/>)}<circle r="6" fill="#A5BDCF"/><circle r="3" fill="#374957"/>
 </g>)}
 <path d="M34 102L52 52 70 39 175 43 202 52 248 89 291 96 320 107 322 145 244 166 229 164Q232 125 207 125Q182 124 180 158L104 148Q103 114 78 113 53 113 53 143L32 139Z" fill={g(0)}/>
 <path d="M35 108L42 78 202 92 285 108 245 157 230 156Q225 121 206 122Q182 118 177 154L105 144Q101 110 79 110Q58 107 52 140L31 135Z" fill={g(1)}/>
 <path d="M216 47L256 75 295 87 319 102 257 114 245 89 202 52 75 41 115 33 192 36Z" fill={g(0)}/>
 <path d="M53 51L80 47 170 52 202 87 44 76ZM185 55L219 50 251 75 212 86Z" fill={g(2)}/>
 <path d="M99 45L96 81M147 49L149 85M171 50L204 90" stroke="#21384A" strokeWidth={6}/>
 <path d="M50 59L93 49 86 75 45 76ZM106 51L137 54 122 81 101 78ZM186 55L219 50 226 55 204 77Z" fill="#C4DCFB" opacity=".22"/>
 <path d="M42 81L192 95 245 122" stroke="#F9FDFF" strokeWidth={2} fill="none"/>
 <path d="M92 80L90 110Q106 119 109 141L178 150 193 94M145 85L148 145" fill="none" stroke="#566E86"/>
 <path d="M105 92L120 94M158 97L173 99" stroke="#F9FFFF" strokeWidth={4} strokeLinecap="round"/>
 <path d="M39 89L47 90 45 108 35 107Z" fill="#DD4535"/>
 <path d="M199 85L201 94 213 95 210 86Z" fill="#19364A"/><rect x={188} y={80} width={24} height={12} rx={6} fill={g(0)}/>
 <path d="M234 117L320 100 324 117 322 145 245 163 236 145Z" fill={g(2)}/>
 <path d="M229 112L249 117 320 100 321 109 249 126 234 122Z" fill="#E7FDFF"/>
 <path d="M234 134L246 139 320 121M237 141L246 146 320 128" stroke="#658093" strokeWidth={3} fill="none"/>
 <path d="M232 151L247 157 323 139 323 149 245 169 232 163Z" fill={g(3)}/>
 <path d="M267 137L298 129 298 141 267 149Z" fill="#DAE7EF"/>
 <path d="M76 37L83 30 161 34 170 41M106 35L111 28 188 31 196 39" stroke="#293645" strokeWidth={4} fill="none"/>
 </svg>
}
export function Gauge({km=48400}:{km?:number}){
 const n=km%10000/10000
 return <svg width="100%" height="100%" viewBox="0 0 330 228" aria-hidden>
 <path d="M43 202A132 132 0 1 1 287 202" stroke="#35404D" strokeWidth="2" fill="none"/>
 {Array.from({length:61},(_,i)=><g transform={'rotate('+(-116+i*232/60)+' 165 152)'} key={i}>
  <path d={i%5?'M165 27V36':'M165 26V45'} stroke={i<=n*60?'#FFB262':'#6A7683'} strokeWidth={i%5?2.5:4} strokeLinecap="round"/>
 </g>)}
 <path d="M75 190A98 98 0 1 1 255 190" stroke="#545F70" strokeWidth="1" strokeDasharray="1 4" fill="none"/>
 <g transform={'rotate('+(-116+n*232)+' 165 152)'}><path d="M165 49L157 66H173Z" fill="#FF9140"/></g>
 <g textAnchor="middle" fontFamily="Pretendard, sans-serif"><text x="165" y="115" fontSize="13" fill="#AEBACB">누적 주행 거리</text><text x="165" y="158" fill="#FAFCFF" fontSize="38" fontWeight="760" letterSpacing="-1">{km.toLocaleString('ko-KR')}</text><text x="165" y="182" fill="#FFB262" fontSize="14" fontWeight="650">km</text></g>
 </svg>
}
export function Part({i}:{i:number}){
 const k='part'+useId().replaceAll(':','')
 return <svg width="100%" height="100%" viewBox="0 0 90 90" fill="none" strokeWidth="2" aria-hidden>
 <defs><linearGradient id={k} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#929FAD"/><stop offset="1" stopColor="#3C4B57"/></linearGradient></defs>
 <ellipse cx="46" cy="78" rx="33" ry="6" fill="#153842" opacity=".13"/>
 {i===0?<g stroke="#5E3620" strokeLinejoin="round"><path d="M21 21H53L68 38V74Q68 79 63 79H22Q17 79 17 74V26Z" fill="#F6B03C"/><path d="M44 27H51L62 39H52Z" fill="#FFF7E8"/><rect x="22" y="12" width="19" height="10" rx="2" fill="#F16A2C"/><rect x="23" y="41" width="37" height="30" rx="2" fill="#FFF4DC"/><path d="M42 45Q25 66 42 66T42 45" fill="#BD5715"/></g>:i===1?<g transform="rotate(-13 45 45)" stroke="#415268"><path d="M13 28L17 20H76V66L69 73H13Z" fill="#8FA0A6"/><path d="M14 28H69V73H14Z" fill="#FFF8E8"/>{[0,1,2,3,4,5,6].map(j=><path key={j} d={'M'+(21+j*7)+' 32v37'} stroke="#BAA069" strokeWidth={4}/>)}</g>:i===2?<g><circle cx="44" cy="45" r="32" fill={'url(#'+k+')'} stroke="#243849"/><circle cx="44" cy="45" r="22" fill="#E2EBEA" stroke="#263F49"/>{[0,1,2,3,4,5,6,7].map(j=><path key={j} d="M44 15V21M44 30V44" transform={'rotate('+45*j+' 44 45)'} stroke="#304356" strokeWidth={4}/>)}
 <circle cx="44" cy="45" r="7" stroke="#1F363F" fill="#EDA432"/></g>:<g stroke="#344256"><path d="M11 29H78V72H11Z" fill="#578E83"/><rect x="18" y="18" width="12" height="16" fill="#A9BCCB"/><rect x="60" y="18" width="12" height="16" fill="#E97852"/><rect x="8" y="26" width="73" height="12" rx="4" fill="#244B53"/><path d="M45 42L34 56H43L40 68 55 51H47L50 42Z" fill="#FFDB64" stroke="none"/></g>}
 </svg>
}
