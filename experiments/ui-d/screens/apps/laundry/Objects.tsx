import {useId} from 'react'
const cloths=['#F7FBFF','#BBE0FF','#6082B7','#F9C03C','#81B9B0']
export function Clothes({index:i}:{index:number}){
 const tint=cloths[i],edge='#27384E'
 return <svg width="100%" height="100%" viewBox="0 0 80 80" fill="none" stroke={edge} strokeWidth="1.9" strokeLinejoin="round" strokeLinecap="round" aria-hidden>
 <ellipse cx={41} cy={71} rx={27} ry={4} fill={edge} stroke="none" opacity=".1"/>
 {i===0?<><path d="M26 12 9 20 4 41 17 45 22 37 20 67H60L58 37 63 45 76 41 71 20 53 12Z" fill={tint}/><path d="M28 11Q40 17 52 11L55 21 46 27 40 20 34 27 25 21Z" fill="#E4EDF4"/><path d="M28 12L40 20 52 12M40 20V66M47 31H55V38L51 41 47 38ZM22 37L20 23M58 37L60 23"/>{[31,41,51,61].map(y=><circle key={y} cx={36} cy={y} fill={edge} r={.7}/>)}</>:i===1?<><path d="M20 10H60L66 69H46L40 28 34 69H14Z" fill={tint}/><path d="M21 17H60M37 17V26L40 28V17M22 18L20 62M58 18L60 62M16 63H34M46 63H64M32 17L23 26M48 17L57 26"/></>:i===2?<><path d="M29 10H51L69 19 73 64 62 65 58 48 58 68 40 64 22 68 22 48 18 65 7 64 11 19Z" fill={tint}/><path d="M29 10L40 42 51 10" fill="white"/><path d="M29 10L21 18 28 21 24 24 40 42 56 24 52 21 59 18 51 10M40 42V64M22 48L20 28M58 48L60 28M26 46H34M45 46H53"/><circle cx={44} cy={52} r={1}/></>:i===3?<><path d="M13 22Q17 13 26 14L65 22Q75 27 70 42L63 59Q59 66 51 65L11 57Q3 54 9 42Z" fill={tint}/><path d="M14 28Q13 20 21 21L70 30M8 41Q11 33 21 35L69 44M8 48Q9 40 19 42L65 51M11 51L58 60M29 18L20 53M50 22L41 56" stroke="#FFF6C6" strokeWidth={3}/><path d="M13 28L68 39M9 42L65 53"/></>:<><path d="M12 30Q10 18 24 21L44 36 67 41Q75 42 76 53L71 61H10Q5 60 6 54Z" fill={tint}/><path d="M8 50Q17 55 29 54H56L75 49 76 57 70 62H10Q3 58 8 50Z" fill="white"/><path d="M10 35Q22 43 24 52M52 52Q52 41 64 41M28 28L23 35M35 32L30 39M42 36L37 43"/></>}
 </svg>
}
export function Machine(){
 const id='drum'+useId().replaceAll(':','')
 const g=(i:number)=>'url(#'+id+i+')'
 return <svg width="100%" height="100%" viewBox="0 0 350 260" fill="none" aria-hidden>
 <defs>{[['#FEFFFF','#CCE7F1','#9DCBD9'],['#062B54','#165995','#1E6CAF'],['#6BE6E6','#16AEB4','#155B70'],['#F6FFFE','#8DDBFB','#AFE4E9'],['#FFF7D7','#FFD659','#F6AF12']].map((cs,i)=><linearGradient id={id+i} key={i} x1="0" y1="0" x2="1" y2=".86">{cs.map((c,j)=><stop offset={j/2} key={j} stopColor={c}/>)}</linearGradient>)}
 <radialGradient id={id+5} cx=".3" cy=".2" r=".85"><stop stopColor="white"/><stop offset=".6" stopColor="#8FDDD7" stopOpacity=".12"/><stop offset=".8" stopColor="#A6D8E7" stopOpacity=".72"/><stop offset="1" stopColor="white"/></radialGradient></defs>
 <ellipse cx="173" cy="232" rx="132" ry="14" fill="#083737" opacity=".08"/>
 <g transform="rotate(4 193 145)">
 <rect x="108" y="32" width="169" height="194" rx="22" fill={g(2)}/>
 <rect x="86" y="32" width="174" height="194" rx="22" fill={g(0)} stroke="#FFFFFF" strokeWidth="2"/>
 <path d="M87 82H259" stroke="#78AAB4"/><rect x="101" y="49" width="45" height="15" fill="#B1CDD5" rx="6"/><rect x="104" y="50" width="39" height="7" fill="#EEF8FB" rx="3"/>
 <circle cx="170" cy="58" r="13" fill="#93BBC6"/><circle cx="168" cy="56" r="12" fill={g(0)}/><path d="M169 49L174 52" stroke="#005D69" strokeWidth="2"/>
 <rect x="196" y="48" width="49" height="17" fill="#214051" rx="6"/><circle cx="206" cy="56" r="3" fill="#89EED0"/><circle cx="217" cy="56" r="3" fill="#89EED0"/><circle cx="228" cy="56" r="3" fill="#89EED0"/>
 <circle cx="175" cy="151" r="62" fill="#7DADB8"/><circle cx="171" cy="148" r="61" fill={g(0)} stroke="#F9FFFF" strokeWidth="3"/><circle cx="171" cy="148" r="51" fill={g(1)}/>
 <path d="M120 148Q143 109 174 145T222 148A51 51 0 0 1 120 148" fill="#48CCE6"/>
 <path d="M122 160Q144 179 175 150Q198 132 221 146A50 50 0 0 1 122 160" fill={g(2)}/>
 <path d="M132 132Q140 113 160 111" stroke="#F4FFFE" opacity=".8" strokeWidth="6" strokeLinecap="round"/><path d="M153 151v5m33-5v5M163 163q7 9 15 0" stroke="#043849" strokeWidth="3.8" strokeLinecap="round"/>
 </g>
 <g transform="translate(21 144) rotate(-7 64 50)">
 <path d="M15 39Q7 18 34 16T58 4Q78 -5 82 21Q118 10 117 42" fill="#FFFFFF"/>
 <path d="M7 31H123L111 86Q108 94 99 94H31Q23 94 19 86Z" fill={g(4)}/>
 <rect x="1" y="28" width="127" height="11" rx="6" fill={g(4)}/>
 {[0,1,2,3,4,5].map(i=><path d={'M'+(29+i*14)+' 51V79'} key={i} stroke="#FFFBF1" strokeWidth="6" strokeLinecap="round"/>)}</g>
 {[[47,106,16],[89,37,11],[302,110,24],[275,191,17],[68,73,6],[322,76,6],[247,20,10]].map(([x,y,r],j)=><g key={j}><circle cx={x} cy={y} r={r} fill={g(5)} stroke="white"/><circle cx={x-r*.36} cy={y-r*.39} r={r*.2} fill="white"/></g>)}
 </svg>
}
export function Parcel(){
 const id='car'+useId().replaceAll(':','')
 return <svg width="100%" height="100%" viewBox="0 0 350 255" aria-hidden>
 <defs>
 <linearGradient id={id} x1="0" y1="0" x2=".8" y2="1"><stop stopColor="#EDE8FF"/><stop offset="1" stopColor="#9788FF"/></linearGradient>
 <linearGradient id={id+'d'} x1="0" y1="0" x2=".45" y2="1"><stop stopColor="#6D4EF8"/><stop offset="1" stopColor="#3F2C8B"/></linearGradient>
 </defs>
 <circle cx="262" cy="69" r="47" fill="#FFBF90"/><circle cx="277" cy="58" r="35" fill="#FFD3AD"/>
 <path d="M3 194L3 149H26V86H43V134H66V57H99V115H149V92H170V117H197V65H218V103H240V87H283V140H296V109H322V157H345V197Z" fill="#6453AB" opacity=".35"/>
 {[0,1,2,3,4,5,6].map(i=><g key={i} fill="#FFE5BB">{[31,73,85,202,213,246,259,303].map((x,j)=>(i*j)%4<2&&<rect key={j} x={x} y={(x===31||x>240?94:68)+i*10} width="5" height="5" opacity={(i+j)%4<2?.6:.28}/>)}</g>)}
 <path d="M0 207H350" stroke="#7784D7" strokeWidth="3"/><path d="M74 227H126M191 227H251" stroke="#FAE3C2" strokeWidth="3"/>
 <g transform="translate(59 83)">
 <path d="M139 27H183Q195 27 199 38L211 63 223 67Q231 69 231 82V100Q231 109 221 109H139Z" fill={'url(#'+id+'d)'}/>
 <path d="M164 36H184Q188 36 190 41L200 63H164Z" fill="#191B49"/><rect x="218" y="77" width="14" height="10" rx="4" fill="#FEEA7B"/>
 <rect x="9" y="9" width="145" height="100" rx="13" fill={'url(#'+id+')'}/>
 <path d="M12 98H230" stroke="#534392" strokeWidth="6"/>
 <path d="M44 67Q64 34 80 54T118 48M44 80Q64 47 80 67T118 61" stroke="#413790" fill="none" strokeWidth="6" strokeLinecap="round"/>
 {[47,185].map(x=><g key={x}><circle cx={x} cy="106" r="19" fill="#1C1839"/><circle cx={x} cy="106" r="10" fill="#9E95C1"/><circle cx={x} cy="106" r="4" fill="#504F86"/></g>)}
 </g><g stroke="#FFEDCD" strokeWidth="3" strokeLinecap="round"><path d="M23 162H79M48 148H83M8 150H28"/></g>
 </svg>
}
export function Fold(){
 return <svg viewBox="0 0 346 248" width="100%" height="100%" aria-hidden>
 <circle cx="171" cy="119" r="115" fill="#F1CC5B"/>
 <g transform="translate(55 12) rotate(-9 121 101)">
 <path d="M28 35Q16 11 47 9H169Q190 9 193 27L221 183Q223 212 196 213H55Q32 211 32 197Z" fill="#244169"/>
 <path d="M24 26Q31 14 42 14H167Q182 14 183 26L210 185Q211 197 195 197H45Q30 197 30 184Z" fill="#FBFAF5" stroke="#25395B" strokeWidth="4"/>
 {Array.from({length:14},(_,i)=><path key={i} d={'M'+(32+i*10)+' 18l19 177'} stroke="#ADBFD2" strokeWidth="3"/>)}
 <path d="M68 23L73 6Q111 -6 143 6L154 31 128 68 110 45 96 68Z" fill="#FFF" stroke="#25395B" strokeWidth="3"/><path d="M73 6Q110 18 143 6L110 45ZM110 45L126 196" fill="#DCE5ED" stroke="#25395B" strokeWidth="3"/>
 {[0,1,2,3].map(y=><circle cx={115+y*3} cy={77+y*32} key={y} r="4" fill="#324B71"/>)}
 <path d="M135 96H182L186 141 163 149 139 142Z" fill="#FDFBFA" stroke="#324B71" strokeWidth="2"/><path d="M142 104H176" stroke="#324B71" strokeWidth="2"/>
 </g></svg>
}
