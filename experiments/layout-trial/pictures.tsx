import {useId} from 'react'
import {Cloth} from '../ui-d/screens/apps/closet/fabric'
import {Bike} from '../ui-d/screens/apps/ferry/Art'
// Drink drawing from the team's cafe screens, which do not export it.
function Cup({i,hot=false}:{i:number,hot?:boolean}){
 const k='cup'+useId().replaceAll(':',''),g=(j:number)=>'url(#'+k+j+')'
 const dark=['#8B4E2E','#331D1A','#9B502A','#F59C15','#457234'][i]
 const milk=['#FFF2D7','#A05225','#F3E0BE','#F7DC44','#DCE7B3'][i]
 return <svg width="100%" height="100%" viewBox="0 0 224 224" aria-hidden>
 <defs>
 <clipPath id={k+'cup'}><path d="M49 53H175L161 191Q113 208 63 191Z"/></clipPath>
 {[[milk,dark,dark],[dark,milk,milk],['#FFFEF6','#FFFAEB','#D9BCA3'],['#96674D','#653A27','#28170B']].map(([x,y,z],j)=><linearGradient id={k+j} key={j} x1="0" y1="0" x2=".1" y2="1"><stop stopColor={x}/><stop offset=".5" stopColor={y}/><stop offset="1" stopColor={z}/></linearGradient>)}
 <linearGradient id={k+4}><stop stopColor="white" stopOpacity=".62"/><stop offset=".17" stopColor="white" stopOpacity=".04"/><stop offset=".79" stopColor="#411500" stopOpacity="0"/><stop offset="1" stopColor="#391B0D" stopOpacity=".3"/></linearGradient>
 </defs>
 <ellipse cx="116" cy="200" rx="72" ry="11" fill="#532813" opacity=".12"/>
 <g clipPath={'url(#'+k+'cup)'}>
 <rect x={36} y={40} width={149} height={169} fill={g(1)}/>
 <path d="M25 64H178V93Q132 90 138 141Q121 153 105 111T52 128Z" fill={g(0)} opacity=".65"/>
 {Array.from({length:38},(_,n)=><circle key={n} cx={55+n*31%112} cy={63+n*43%133} r={n%3+.6} fill={i===3?'#D67E04':'#FFE5BC'} opacity=".4"/>)}
 {i===3&&<g transform="translate(135 142) rotate(-15)"><circle r="31" fill="#FFC923" stroke="#FFF4C1" strokeWidth={4}/>{[0,60,120,180,240,300].map(x=><path d="M0 0V29" key={x} stroke="#FFF9D9" strokeWidth={2.5} transform={'rotate('+x+')'}/>)}</g>}
 {hot&&<rect width={200} height={220} fill={g(3)}/>}
 <rect x={40} y={40} width={150} height={170} fill={g(4)}/>
 <path d="M63 71L74 178M160 66L153 141" stroke="white" strokeWidth={4} opacity=".4" strokeLinecap="round"/>
 </g>
 <ellipse cx={112} cy={53} rx={65} ry={19} fill={i===0?g(2):g(0)} stroke="#FFFAE8" strokeWidth={2}/>
 {hot?<><path d="M49 52L56 34Q104 18 170 35L175 52Z" fill="#4C3224"/><ellipse cx="112" cy="35" rx="57" ry="13" fill={g(3)}/></>:i===0?<g>
 <path d="M48 51Q48 36 70 33Q70 18 98 22Q123 8 141 26Q162 28 162 38Q193 53 151 61Q101 73 48 51" fill={g(2)}/>
 {Array.from({length:38},(_,n)=><circle key={n} cx={80+n*39%64} cy={25+n*71%32} r={n%3+.5} fill="#82572A" opacity=".61"/>)}
 </g>:Array.from({length:6},(_,n)=><rect key={n} x={63+n*17} y={35+n%2*10} width={22} height={16} rx={4} transform={'rotate('+((n%3-1)*24)+' '+(71+n*17)+' 44)'} fill="#FFFFFA" stroke="#FFFFFA" opacity=".55"/>)}
 <circle cx="111" cy="133" r="26" fill={['#BA3920','#18593D','#4A305C','#175E53','#CA3024'][i]}/>
 <path d="M96 137Q113 114 126 137M96 143Q113 122 126 143" fill="none" stroke="#FFF7DF" strokeLinecap="round" strokeWidth="3"/>
 </svg>
}
export type Picture={kind:'cloth'|'bike'|'cup';value:number|string}
export function Art({kind,value}:Picture){
 if(kind==='cloth')return <Cloth n={Number(value)}/>
 if(kind==='bike')return <svg width="100%" height="100%" viewBox="0 20 320 210" aria-hidden><Bike color={String(value)}/></svg>
 return <Cup i={Number(value)}/>
}
