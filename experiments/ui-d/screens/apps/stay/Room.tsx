import {useId} from 'react'
import coast from '../../assets/scene3.webp'
import rose from '../../assets/scene0.webp'
import leaf from '../../assets/green1.webp'
export const views=[coast,rose,leaf]
const colors=[
 ['#997158','#E1C599','#FFF0CD','#BAAA90','#386980','#E6F6FA'],
 ['#CEA784','#E4C29E','#FFF2D8','#D2AF91','#B5523C','#FFE1C6'],
 ['#482F23','#A57955','#DDBE91','#A39672','#53725A','#FEF2D9']
]
export function Room({n,grade=0}:{n:number,grade?:number}){
 const key='view'+useId().replaceAll(':',''),ref=(k:number)=>'url(#'+key+k+')'
 const [wood,honey,light,tan,accent,sun]=colors[n]
 return <svg className="stz-room" width="100%" height="100%" viewBox="0 0 360 270" preserveAspectRatio="xMidYMid slice" aria-hidden>
 <defs>{[[light,tan,wood],[wood,honey,light],[honey,wood,'#3C2519'],['#FFFCF1','#EAE3D5','#C0B099'],['#F5EACA','#FFFFFF','#FFEBCC'],[accent,accent,wood],[sun,'#FFF6E0','#DFC58E']].map(([a,b,c],i)=><linearGradient id={key+i} key={i} x1="0" y1="0" x2={i===3?'.15':'1'} y2=".9"><stop stopColor={a}/><stop offset=".59" stopColor={b}/><stop offset="1" stopColor={c}/></linearGradient>)}
 <clipPath id={key+'win'}><path d={n===1?'M27 183V83A84 76 0 1 1 195 83V183Z':n===0?'M12 15H209V185H12Z':'M0 0H195V177H0Z'}/></clipPath>
 <pattern id={key+'stripe'} width="4" height="5" patternUnits="userSpaceOnUse"><path d="M0 0H4" stroke="#FEF8EC" strokeWidth=".55"/></pattern>
 </defs>
 <rect width={360} height={270} fill={ref(0)}/>
 <path d="M0 185L218 170 360 194V270H0Z" fill={ref(2)}/>
 {Array.from({length:12},(_,i)=><path key={i} d={'M'+(i*34-48)+' 270L'+(i*17+51)+' 179'} stroke={wood} opacity=".7"/>)}
 <rect x="0" y="169" width="212" height="10" fill={wood}/>
 <g clipPath={'url(#'+key+'win)'}>
 <image href={views[n]} y="0" x="0" width={211} height={215} preserveAspectRatio="xMidYMid slice"/>
 <rect width={210} height={215} fill={ref(6)} opacity=".12"/>
 {n===2?<><path d="M0 30H200M0 144H200M60 0V185M136 0V185" stroke={wood} strokeWidth="6"/></>:n===0?<path d="M84 0V190M151 0V190" stroke="white" strokeWidth="4"/>:<path d="M110 0V190M0 80H220" stroke={light} strokeWidth="3"/>}
 </g>
 <path d="M0 185H199L211 177H0Z" fill={honey}/>
 <path d="M4 193H181L248 270H0Z" fill={sun} opacity=".27"/>
 {[0,1,2,3,4].map(i=><path key={i} d={'M'+(9+i*31)+' 193l-21 77h12l19-77z'} fill={sun} opacity=".18"/>)}
 {n===0&&[0,1].map(i=><g key={i} transform={i?'translate(220 0) scale(-1 1)':''}>
 <path d="M0 0H43Q50 78 23 106L31 207H0Z" fill={ref(4)} opacity=".89"/>
 <path d="M8 0L10 202M26 0Q31 57 16 106L20 205" stroke={honey} strokeWidth={3} opacity=".27"/>
 </g>)}
 <path d="M220 0L360 0 360 194 220 175Z" fill={n===2?ref(2):ref(1)} opacity=".93"/>
 {n===2&&Array.from({length:20},(_,i)=><path key={i} d={'M'+(220+i*8)+' 0v185'} stroke="#3E281B" strokeWidth={2} opacity=".34"/>)}
 {n!==2&&<g><path d="M271 27L341 20V106L271 103Z" fill={wood}/><path d="M274 30L338 23V102L274 100Z" fill="#F9EBD7"/><path d="M280 38L331 33V94L280 92Z" fill={sun}/><circle cx={307} cy={61} r={14} fill={n===0?'#D0845C':'#B84522'}/><path d="M280 82Q301 62 331 76V94H280Z" fill={accent}/></g>}
 <path d="M222 113L360 119V199L222 178Z" fill={ref(2)}/>
 <ellipse cx="239" cy="238" rx="153" ry="20" fill="#26180D" opacity=".31"/>
 <path d="M63 209L266 145 360 171V253L62 236Z" fill={wood}/>
 <path d="M60 210L248 140 360 151V225L340 237 65 227Z" fill={ref(3)}/>
 <path d="M63 208L249 146 360 156V200L313 223Z" fill={ref(4)}/>
 <path d="M187 159L218 126Q243 130 263 125L271 156 238 167Z" fill={ref(3)}/>
 <path d="M270 164L315 130Q337 135 360 133V176Z" fill={ref(3)}/>
 <path d="M103 204L211 157Q270 169 360 168V228L314 246 65 232 61 212Z" fill={ref(3)}/>
 <path d="M189 166Q270 179 360 181" fill="none" stroke="#A89787" strokeWidth="3" opacity=".27"/>
 <path d="M74 206L132 186Q198 197 360 202V228L319 248 72 235Z" fill={ref(5)}/>
 <path d="M74 206L132 186Q198 197 360 202V228L319 248 72 235Z" fill={'url(#'+key+'stripe)'} opacity=".45"/>
 {grade>0&&<><path d="M124 201L154 191 207 196 182 211Z" fill={wood}/><ellipse cx={166} cy={195} rx={13} ry={4} fill="#FFF9F0"/><path d="M159 184H173L170 194H162Z" fill="#fff"/><ellipse cx={166} cy={184} rx={7} ry={2.5} fill="#834624"/></>}
 {grade===2&&<path d="M225 158L230 137 260 141 253 163ZM316 163L320 143 348 145 342 166Z" fill={accent}/>}
 <g><path d="M224 0V70" stroke={wood} strokeWidth={2}/><ellipse cx={224} cy={86} rx={21} ry={23} fill={ref(6)}/><path d="M208 75H240M204 82H244M204 89H244M207 96H241" stroke={tan} opacity=".6"/></g>
 <g transform="translate(40 188)"><path d="M-15 -2 -10 31H10L15 -2Z" fill={ref(0)}/><path d="M0 0Q-11 -32 0 -68M0 -4L23 -36" stroke="#3A6240" fill="none" strokeWidth={2}/>{[-1,1].map(k=><g key={k} transform={'scale('+k+' 1)'}>{[0,1,2,3].map(j=><path d={'M-3 '+(-19-j*12)+'q'+(33-j*4)+' -29 30 -2Q11 '+(-7-j*12)+' -3 '+(-19-j*12)} fill={j%2?'#3C673B':'#6A8D49'} key={j}/>)}</g>)}</g>
 </svg>
}
