import {useId} from 'react'
const prefix=()=>useId().replaceAll(':','')
export function Plan({route=-1}:{route?:number}){
 const id='plan'+prefix()
 return <svg width="100%" height="100%" viewBox="0 0 360 366" preserveAspectRatio="none" aria-hidden>
 <defs>
 <pattern id={id} width="112" height="117" patternUnits="userSpaceOnUse">
 <rect x="3" y="3" rx="7" width="48" height="76" fill="#E4E2DA"/>
 <rect x="59" y="3" rx="6" width="49" height="76" fill="#DFE1DC"/>
 <rect x="3" y="86" rx="5" width="105" height="28" fill="#ECE6DB"/>
 {[0,1].map(x=>[0,1,2].map(y=><path key={x+':'+y} d={'M'+(9+57*x)+' '+(10+22*y)+'h19v13h-19zM'+(32+57*x)+' '+(10+22*y)+'h10v13h-10z'} fill="#D5D6D0"/>))}
 </pattern>
 </defs>
 <rect width="360" height="366" fill="#FBFBF9"/>
 <g transform="rotate(-17 180 184)">
 <rect x="-100" y="-100" width="560" height="566" fill={'url(#'+id+')'}/>
 <path d="M-31 168H474M137 -127V480" stroke="#FFF" strokeWidth="17"/>
 <path d="M-31 168H474M137 -127V480" stroke="#F5D092" strokeWidth="8"/>
 <path d="M-31 168H474M137 -127V480" stroke="#FCF4D7" strokeWidth="5"/>
 <rect x="228" y="3" width="104" height="110" rx="7" fill="#BCE1CA"/>
 <path d="M228 61H287L332 31M284 62L257 112" stroke="#FCFEF0" strokeWidth="4" fill="none"/>
 <path d="M-20 194H48V295H-20Z" fill="#C0DFBE"/>
 <path d="M-100 337C100 205 169 466 500 248" stroke="#AAD6A2" strokeWidth="72" fill="none"/>
 <path d="M-100 337C100 205 169 466 500 248" stroke="#A2D9F5" strokeWidth="57" fill="none"/>
 <path d="M145 463V286M272 438V263" stroke="#9CB5BD" strokeWidth="14"/>
 <path d="M145 463V286M272 438V263" stroke="#FFFEFA" strokeWidth="11"/>
 </g>
 <path d="M-15 5L117 227Q120 239 124 252L169 382" stroke="#FFFFFF" fill="none" strokeWidth="9"/><path d="M-15 5L117 227Q120 239 124 252L169 382" stroke="#B2B8B4" strokeDasharray="5 3" fill="none" strokeWidth="4"/>
 {route>=0&&<path d={['M182 176L137 190 108 95 89 101','M182 176L236 161 242 184 268 175','M182 176L137 190 110 198 135 262 113 269'][route]} fill="none" stroke="#1170D1" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="2 8"/>}
 <circle cx="182" cy="176" r="28" fill="#0E80DF" opacity=".16"/><circle cx="182" cy="176" r="10" fill="#1A80D8" stroke="white" strokeWidth="4"/>
 </svg>
}
export function Coupe(){
 const id='coupe'+prefix()
 const g=(i:number)=>'url(#'+id+i+')'
 return <svg width="100%" height="100%" viewBox="0 0 352 212" aria-hidden>
 <defs>{[['#645542','#FF9415','#F4501B'],['#E9AC62','#FFF5BD','#EE8046'],['#151A24','#404142','#131922'],['#D06028','#F9833D','#773223'],['#A0AFB7','#1D2029','#626E71']].map((t,i)=><linearGradient id={id+i} key={i} x1="0" y1="0" x2=".5" y2="1">{t.map((c,j)=><stop offset={j/2} stopColor={c} key={c}/>)}</linearGradient>)}</defs>
 <circle cx="248" cy="84" r="69" fill={g(0)}/><path d="M28 131V95H44V79H48V95H58V124H77V57H112V94H138V109H202V75H217V126H243V72H266V131H280V108H303V88H328V154H20Z" fill="#24252E"/>
 {[0,1,2,3].map(n=><path key={n} d={'M85 '+(65+n*9)+'h18m145 10h10m43 20h9'} stroke="#FFB16F" strokeDasharray="5 4" strokeWidth="3" opacity=".57"/>)}
 <path d="M8 167H344M27 177H303M41 189H281" stroke="#BE845E" strokeWidth="2" opacity=".3"/>
 <ellipse cx="176" cy="172" rx="142" ry="11" fill="#01040C" opacity=".6"/>
 <path d="M36 145L46 106 61 104 107 75Q130 65 195 74Q211 76 244 102L292 112Q314 119 317 142V158H35Z" fill={g(3)}/>
 <path d="M39 139L50 108 75 105 106 82Q133 70 188 77L239 105 293 112 313 125 273 133 89 136Z" fill={g(0)}/>
 <path d="M62 105Q116 63 128 68Q193 65 211 78L247 103 303 116 244 108 202 86 121 80Z" fill={g(1)}/>
 <path d="M81 102Q115 74 139 75Q185 75 195 78T233 104L149 103Z" fill={g(2)}/>
 <path d="M143 75L147 104M191 77L213 103" stroke="#EB984E" strokeWidth="5"/>
 <path d="M90 104H146L141 151H81M146 104H224L227 151H140" fill="none" stroke="#9B4626" strokeWidth="1.3"/><path d="M95 113H113M157 113H175" stroke="#833B22" strokeWidth="3" strokeLinecap="round"/>
 <path d="M38 145H317V159H35ZM281 123H313V143H278Z" fill="#1D2029"/>
 <path d="M34 151H319V156H34Z" fill="#77828C"/>
 <path d="M281 124H311L306 130H282Z" fill="#FFEDC9"/><path d="M47 112H63L59 120H44Z" fill="#A21527"/>
 {[79,252].map(x=><g key={x}><circle cx={x} cy={151} r={27} fill="#0E1018"/><circle cx={x} cy={151} r={19} fill={g(4)} stroke="#434651" strokeWidth="1.5"/><circle cx={x} cy={151} r={15} fill="#191F24"/>{[0,1,2,3,4].map(i=><path transform={'rotate('+72*i+' '+x+' 151)'} key={i} d={'M'+(x-1)+' 150l-3 -14h8l-3 14Z'} fill={g(4)}/>)}<circle cx={x} cy={151} r={5} fill="#FFB344"/></g>)}
 </svg>
}
export function TicketArt(){
 return <svg width="100%" height="100%" viewBox="0 0 326 233" aria-hidden>
 <ellipse cx={150} cy={198} rx="128" ry="15" fill="#00464B" opacity=".1"/>
 <g transform="rotate(-13 137 114)">
 <rect x={41} y={46} rx={19} width={208} height={137} fill="#053D37"/><rect x={41} y={42} rx={19} width={208} height={137} fill="#087867"/>
 <circle cx={92} cy={108} r={32} fill="#E5FED4"/><path d="M85 127v-36h9a11 11 0 0 1 0 22H85" stroke="#087867" strokeWidth={8} strokeLinecap="round" fill="none"/>
 <path d="M144 92H220M144 105H205M144 118H199" stroke="#A5E0BA" strokeWidth={6} strokeLinecap="round"/>
 </g>
 <g transform="rotate(12 206 158)">
 <path d="M117 110H286V139Q270 150 286 161V194H117V161Q133 150 117 139Z" fill="#FFFBEE" stroke="#032C2B" strokeWidth={2}/>
 <path d="M232 110V194" stroke="#A2B1A3" strokeWidth={2} strokeDasharray="3 4"/>
 {[0,2,3,6,7,10,12,13,15,17,18,20].map((a,i)=><path d={'M'+(139+a*3.8)+' 129V175'} stroke="#173931" strokeWidth={i%3===0?4:2} key={i}/>)}
 <circle cx={255} cy={151} r={13} fill="#A2DC54"/><path d="M248 150L254 156 262 145" stroke="#32612B" strokeWidth="3" fill="none"/></g></svg>
}
