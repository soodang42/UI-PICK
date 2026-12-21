import {useId} from 'react'
export const colors=['#0A6468','#D44235','#6D50C6','#2451A9']
export const clubs=['포구 파도','서산 여우','남문 제비','송림 별']
export const sections=['1루 응원석','중앙 지정석','3루 응원석']
export function Crest({i}:{i:number}){
 return <svg viewBox="0 0 90 90" width="100%" height="100%" fill={colors[i]} aria-hidden>
 <path d="M45 3L83 17V47Q78 74 45 86Q12 74 7 47V17Z" stroke="#FFFCDF" strokeWidth={3}/>
 <path d="M45 10L76 22V45Q72 68 45 79Q18 68 14 45V22Z" fill="none" stroke="#FFFCDF" strokeWidth={1.5} opacity=".64"/>
 {!i?<g fill="#FFF9DC"><path d="M16 48Q27 44 33 33Q44 14 65 32Q48 28 47 45Q59 37 71 46Q59 46 53 56Q40 68 16 48Z"/><path d="M20 54Q48 69 65 50Q56 78 20 54" fill="#85E6ED"/><circle cx="58" cy="37" r="3"/><circle cx="64" cy="33" r="2"/></g>
 :i===1?<><path d="M21 21L39 32H51L69 21 64 53 45 69 26 53Z" fill="#FFE6AB"/><path d="M23 26L45 44 67 26 45 62Z" fill="#EC733B"/><path d="M31 44L41 51 32 48ZM59 44L49 51 58 48ZM40 58H50L45 63Z" fill="#531F23"/></>
 :i===2?<path d="M17 31Q41 31 46 43L69 19Q65 40 52 47L62 65 44 54 28 65 32 52Q20 45 17 31Z" fill="#FFFCDF"/>:<g fill="#FFE45E"><path d="M45 18L52 37H72L56 49 62 68 45 56 27 68 33 49 18 37H38Z"/><path d="M36 43L42 48 55 37" stroke="#2555A4" strokeWidth="4" fill="none"/></g>}
 </svg>
}
export function Park({seat=1,dusk=false}:{seat?:number,dusk?:boolean}){
 const key='park'+useId().replaceAll(':',''),g=(i:number)=>'url(#'+key+i+')'
 const offset=[-63,0,63][seat]
 const c=dusk?['#382565','#CD628B','#FFE7AA']:['#6EBEFF','#C6E9F7','#FEFFD3']
 return <svg viewBox="0 0 360 255" preserveAspectRatio="xMidYMid slice" width="100%" height="100%" aria-hidden>
 <defs>
  <linearGradient id={key+0} x1="0" x2="0" y1="0" y2="1"><stop stopColor={c[0]}/><stop offset=".32" stopColor={c[1]}/><stop offset=".48" stopColor={c[2]}/></linearGradient>
  <pattern id={key+1} width="12" height="10" patternUnits="userSpaceOnUse"><rect width="12" height="10" fill="#33526A"/><circle cx="3" cy="3" r="1.7" fill="#FAEBB6"/><circle cx="8" cy="4" r="1.7" fill="#D36C50"/><circle cx="10" cy="8" r="1.4" fill="#ACC9D8"/><circle cx="1" cy="8" r="1.4" fill="#7EB7BD"/></pattern>
  <pattern id={key+2} width="47" height="47" patternUnits="userSpaceOnUse" patternTransform="rotate(31)"><rect width="47" height="47" fill={dusk?'#33845F':'#50A353'}/><rect width="23" height="47" fill={dusk?'#479D7C':'#69BA64'}/></pattern>
  <pattern id={key+3} width="8" height="6" patternUnits="userSpaceOnUse"><rect width={8} height={6} fill="#243344"/><rect width={6} height={4} fill="#FFFBDF"/></pattern>
 </defs>
 <rect width={360} height={255} fill={g(0)}/>
 <circle cx={dusk?275:64} cy={47} r={22} fill={dusk?'#FFCB79':'#FFFFD2'}/>
 <g fill="#FFFEEF" opacity={dusk?.24:.85}><path d="M6 43Q20 33 34 37Q55 14 75 31Q93 32 103 41Z"/><path d="M182 29Q201 20 217 24Q234 8 251 19Q261 19 281 29Z"/><path d="M229 44Q257 29 286 42Q308 23 315 40Q338 36 353 43Z"/></g>
 <path d="M0 78L23 66 42 74 87 48 111 69 156 51 194 67 233 62 252 74 277 55 300 63 313 50 360 72V117H0Z" fill={dusk?'#884263':'#7EB6A8'}/>
 {Array.from({length:20},(_,j)=><g key={j} transform={'translate('+(18*j)+' '+(67+j*31%23)+')'}><rect width={16} height={48} rx={2} fill={dusk?'#573555':j%2?'#5C91A5':'#6E9D9D'}/><path d="M3 7H12M3 13H12M3 19H12" fill="none" stroke={dusk?'#FFB64C':'#C7DECF'} opacity=".69" strokeWidth={2} strokeDasharray="3 2"/></g>)}
 <g transform={'translate('+offset*.25+' 0)'}>
 {[40,313].map((x,i)=><g key={i} transform={'translate('+x+' 46)'}>
 <path d="M-8 54L-1 5 7 54M-3 33L4 19M-3 22L4 33" stroke="#304453" strokeWidth="2" fill="none"/><rect x="-16" width="32" height="14" fill={g(3)} stroke="#425661" rx="1"/>
 </g>)}
 <path d="M148 104V61H216V104Z" fill="#203448" stroke="#585352" strokeWidth={3}/>
 {Array.from({length:7},(_,i)=><g key={i}><rect x={153+i*8.4} y={70} width={5} height={4} fill="#F5C454"/><rect x={153+i*8.4} y={78} width={5} height={4} fill={i%2?'#8FAD98':'#D9774F'}/></g>)}
 {[119,133,229,245].map((x,i)=><g key={i}><path d={'M'+x+' 57V95'} stroke="#483B3F" strokeWidth={1}/><path d={'M'+x+' 57l11 2v6l-11 -1Z'} fill={colors[i]}/></g>)}
 </g>
 <path d="M0 85Q186 102 360 85V157L171 171 0 155Z" fill={g(1)} stroke="#122538" strokeWidth="4"/>
 <path d="M0 109Q179 98 360 109L360 128Q169 100 0 128Z" fill="#164A57" stroke="#D4DFE0" strokeWidth={1.6}/>
 <path d="M0 114Q179 103 360 114" stroke="#FFD381" strokeWidth={3} opacity=".75" fill="none" strokeDasharray="17 15"/>
 <ellipse cx="180" cy="180" rx="223" ry="67" fill={g(2)} stroke="#974B29" strokeWidth={6}/>
 <g transform={'translate('+(180+offset)+' 185) skewX('+((seat-1)*28)+') scale(.9 .88)'}>
 <path d="M-94 -4Q-85 -51 -1 -52Q85 -49 94 -4L0 52Z" fill="#CF884D"/>
 <path d="M0 36L-64 0 0 -31 64 0Z" fill="#4F9D60"/>
 <ellipse rx={14} ry={8} fill="#D89450"/>
 <path d="M-160 -42L0 49 160 -42M0 49L-65 11 0 -24 65 11Z" stroke="#FEF9DB" strokeWidth={1.7} fill="none"/>
 {[[0,-25],[-65,10],[65,10],[0,47]].map(([x,y],i)=><path key={i} d={'M'+x+' '+y+'l5 2 -5 2 -5 -2Z'} fill="white"/>)}
 {[[0,0],[63,3],[-69,3],[-42,-22],[45,-22],[2,-61],[-106,-35],[110,-24],[7,47]].map(([x,y],i)=><g key={i} transform={'translate('+x+' '+y+')'}>
  <ellipse cx="3" cy="1" rx="5" ry="1" opacity=".33" fill="#1B4832"/>
  <path d="M-1 0L0 -5 2 0" fill="none" stroke="#F9F5F0" strokeWidth="2"/><rect x="-2" y="-7" width="4" height="4" fill={i%2?'#F44335':'#232F61'}/><circle cy="-8" r="1.8" fill="#3D2F2D"/>
 </g>)}</g>
 <path d="M-10 212Q96 264 372 227V260H0Z" fill={g(1)} stroke="#192B3B" strokeWidth="4"/>
 </svg>
}
export function Seating({active}:{active:number}){
 return <svg width="100%" height="100%" viewBox="0 0 310 211" aria-hidden>
 <path d="M12 75Q155 -44 298 75L191 195Q155 214 119 195Z" fill="#F1F3F8" stroke="#B8C1E0" strokeWidth={3}/>
 {[0,1,2].map(i=><path key={i} d={['M24 77 47 62 126 148 109 166Z','M117 172L139 153H171L193 172 178 189H131Z','M286 77L263 62 184 148 201 166Z'][i]} fill={i===active?'#6545DE':'#B6B6D8'}/>)}
 <path d="M49 55Q155 -1 261 55L166 157H144Z" fill="#79AF7D"/>
 <path d="M102 98Q155 51 208 98L155 152Z" fill="#D4965A"/>
 <path d="M155 78L191 110 155 145 119 110Z" fill="#699E67" stroke="#FFFFFF" strokeWidth="2"/><circle cx="155" cy="111" r="7" fill="#D29856"/>
 <path d="M133 36H177" stroke="#203C48" strokeWidth="8" strokeLinecap="round"/>
 {[[64,116],[155,172],[246,116]].map(([x,y],i)=><circle key={i} cx={x} cy={y} r="8" fill={i===active?'#FFDB56':'#E8E8F8'} stroke="#FFF" strokeWidth={2}/>)}
 </svg>
}
