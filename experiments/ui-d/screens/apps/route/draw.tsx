import React,{useId} from 'react'
import {paths,stops} from './ways'
const each=(n:number,f:(i:number)=>React.ReactNode)=>Array.from({length:n},(_,i)=><g key={i}>{f(i)}</g>)
const routes=['M68 322L161 270V201L285 126','M68 322L73 299V211L136 174H206L285 126','M68 322L161 322L230 283H319V230L285 193V126']
const extensions=['','L323 94L358 105','L227 84V48']
const targets=[[285,126],[358,105],[227,48]]
const markers=[[161,221],[99,195],[314,253]]
const districts=[
 'M1 140H87L127 85L99 32H0Z','M204 380L267 316L390 314V411H238Z','M302 135V178L339 219H402V139Z'
]
export function NightMap({path,stop,choose}:{path:number;stop:number;choose?:(i:number)=>void}){
 const id=useId()
 const [x,y]=targets[stop]
 return <div className="rt-map-art">
  <svg viewBox="0 0 390 390" preserveAspectRatio="none" width="100%" height="100%" aria-hidden>
   <defs>
    <pattern id={id} width={107} height={75} patternUnits="userSpaceOnUse" patternTransform="rotate(-29)">
     <rect width="107" height="75" fill="#20353E"/>
     <path d="M0 0V75H107V0ZM63 0V75M0 42H63M35 0V42M63 22H107" stroke="#314A56" strokeWidth={3} fill="none"/>
     {each(5,i=><rect x={5+i*11} y={49} width={8} height={15} rx={1} fill="#253D4B"/>)}
     <path d="M71 36H82V53H91V68H71ZM7 8H25V19H17V32H7ZM91 31H102V45H91Z" fill="#2B424D"/>
    </pattern>
   </defs>
   <rect width="390" height="390" fill={`url(#${id})`}/>
   {districts.map(d=><path key={d} d={d} fill="#244941"/>)}
   <path d="M-8 59Q80 113 89 32M-8 43Q79 94 70 141M302 166Q378 164 372 259M331 139Q340 173 400 194M231 398Q269 319 395 338" stroke="#355B55" strokeWidth="3" fill="none"/>
   <path d="M-11 162C111 175 32 102 172 81S380 58 408 28" stroke="#2D4E5B" strokeWidth={42} fill="none"/>
   <path d="M-11 162C111 175 32 102 172 81S380 58 408 28" stroke="#1C4460" strokeWidth={32} fill="none"/>
   <g stroke="#42606A" strokeWidth={7} fill="none">
    <path d="M0 254L168 154L193 21M131 401L410 237M70 347L370 151M0 311L310 105L390 75M31 43L283 395M114 30L390 324M0 386L87 334L0 197"/>
    {routes.map(d=><path key={d} d={d}/>)}
   </g>
   <g fontSize={11} textAnchor="middle" fill="#9FBAC2" fontWeight={610}><text x={221} y={306}>소극장</text><text x={322} y={344}>느티공원</text><text x={57} y={108}>솔빛초등학교</text><text x={163} y={119}>우체국</text><text x={351} y={180}>체육관</text><text x={30} y={286}>보건소</text><text x={243} y={224}>광장길</text></g>
   {[...routes.keys()].sort((a,b)=>Number(a===path)-Number(b===path)).map(i=>{
    const chosen=i===path, d=routes[i]+extensions[stop]
    return <g key={i}>
      <path d={d} fill="none" stroke={chosen?'#0B2B24':'#13222D'} strokeWidth={chosen?12:7} strokeLinejoin="round" strokeLinecap="round"/>
      <path d={d} fill="none" stroke={i===0?'#F19786':chosen?'#CBF979':'#98ADBB'} strokeWidth={chosen?7:4} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={i===0?'4 9':undefined}/>
     </g>
   })}
   <g transform="translate(68 322)">
    <circle r={29} fill="#6F9EFE" opacity=".18"/><circle r={12} fill="#5797FF" stroke="white" strokeWidth="3"/><path d="M-5 4L0 -7L5 4L0 2Z" fill="white"/>
   </g>
   <g transform={`translate(${x} ${y})`}><circle r="9" fill="#152D29" stroke="white" strokeWidth={4}/><path d="M0 -8V-31H18L13 -26L18 -20H0" stroke="white" strokeWidth={2} fill="#CBF979"/></g>
   <g fill="#fff" fontSize={14} fontWeight={740} strokeWidth={4} paintOrder="stroke" stroke="#1A3039">
    <text x={48} y={358}>바른역</text><text x={x-(stop===1?92:86)} y={y-12}>{stops[stop]}</text>
   </g>
  </svg>
  {choose&&markers.map(([x,y],i)=><button key={i} aria-pressed={i===path} aria-label={paths[i].title} onClick={()=>choose(i)} style={{left:x/390*100+'%',top:y/390*100+'%'}}>{i===0?'점검':i===1?'B 승강기':'경사로'}</button>)}
 </div>
}
export function Profile({i,small=false}:{i:number;small?:boolean}){
 const id=useId()
 const samples=[[5,8,7,7,10,12,15,15,18,19,19,16,16,13,11],[3,3,5,4,6,10,14,18,15,15,17,21,22,22,21],[5,5,4,6,7,7,6,8,10,12,11,12,12,14,15]][i]
 const coords=samples.map((n,i)=>[i*300/14,81-n*3])
 const points=coords.map(p=>p.join(',')).join(' ')
 const peak=coords[samples.indexOf(Math.max(...samples))]
 const color=['#C34720','#2E50D9','#11826E'][i]
 return <svg aria-hidden width="100%" height="100%" viewBox="0 0 300 85" preserveAspectRatio="none">
  <defs><linearGradient x2="0" y2="1" id={id}><stop stopColor={color} stopOpacity={.4}/><stop offset="1" stopColor={color} stopOpacity=".02"/></linearGradient></defs>
  {!small&&each(4,j=><path d={`M0 ${20*j+14}H300`} stroke="#D7DFE8" strokeDasharray="2 4"/>)}
  <polygon fill={`url(#${id})`} points={'0,84 '+points+' 300,84'}/>
  <polyline points={points} stroke={color} strokeLinejoin="round" strokeWidth={small?4:2.4} fill="none"/>
  {!small&&<><path d={`M${peak[0]} ${peak[1]}V83`} stroke={color} strokeDasharray="3 5"/><circle fill={color} stroke="#fff" strokeWidth="2" cx={Math.min(294,peak[0])} cy={peak[1]} r={5}/></>}
 </svg>
}
const ink='#142244',sun='#FFDD61'
function Passenger({x,y}:{x:number;y:number}){
 return <g transform={`translate(${x},${y})`} fill={ink}>
  <circle cx={13} cy={5} r={4.5}/>
  <path fill="none" stroke={ink} strokeWidth={3} d="M7 18A10 10 0 1 0 21 30"/><path d="M13 13L15 25H25L30 35H34M14 19H24" stroke={ink} fill="none" strokeWidth={5} strokeLinecap="round" strokeLinejoin="round"/>
 </g>
}
export function Station({way}:{way:number}){
 return <svg width="100%" viewBox="0 0 350 203" aria-hidden>
  <path d="M0 58H350M0 184H350" stroke={ink} strokeWidth={7}/>
  <path d="M0 67H350V180H0Z" fill="#EEE4C5"/>
  <g stroke="#C6BC9C" strokeWidth="1.2">{each(17,i=><path d={`M${i*22} 67V180`}/>)}{each(5,i=><path d={`M0 ${68+i*22}H350`}/>)}</g>
  <path d="M0 61H350V75H0Z" fill="#AD9F81" opacity=".35"/>
  <g fill={ink} fontWeight={850} fontSize={13}>
    <text x={1} y={49}>1F</text><text x={8} y={107}>B1</text>
    <text x={116} y={23}>북문 출구</text><path d="M167 20h14m-5 -5l5 5l-5 5" stroke={ink} strokeWidth={2.2} fill="none"/>
  </g>
  <g transform="translate(182 10)" fill={ink}>
    <path d="M-18 39V35H27V39ZM-14 33V27H22V33ZM-10 25V22H18V25Z"/>
   <path d="M50 46H95V24L74 5H66L50 24Z"/><path d="M57 45V30H68V45M74 30H83V37H74Z" fill={sun}/>
  </g>
  <rect x={35} y={10} width={51} height={173} fill={ink}/>
  <rect x={39} y={14} width={43} height={162} fill="#F4F1E7"/>
  <rect x={44} y={23} width={33} height={31} fill={ink}/>
  <path d="M49 51L71 27M49 27L71 51" stroke="#FF8254" strokeWidth={4}/>
  <rect x={47} y={64} width={27} height={109} fill="#C5C6C5"/>
  <path d="M60 64V175" stroke={ink} strokeWidth={2} strokeDasharray="3 4"/>
  <rect x={37} y={95} width={46} height={23} fill="#BD3D19" rx={3}/><text textAnchor="middle" x={60} y={111} fill="#fff" fontSize="12" fontWeight={720}>점검</text>
  <rect x={280} y={7} width={64} height={176} fill={ink}/>
  <rect x={285} y={12} width={54} height={163} fill="#F9F5E6"/>
  <rect x={293} y={82} width={39} height={41} rx={3} fill="#21764F"/>
  <path d="M313 114V94L304 103M312 94L321 103" stroke="#FFF" strokeWidth={4} fill="none"/>
  <Passenger x={295} y={135}/>
  <path d="M294 21H310V55H294ZM313 21H329V55H313Z" fill={ink}/>
  <path d="M116 156H268V145L281 159L268 172V162H116Z" fill={way===0?'#B33F2D':ink}/>
  <rect x={127} y={88} width={116} height={39} rx={4} fill={ink}/>
  <text x={184} y={113} fill={sun} fontWeight={680} textAnchor="middle" fontSize={16}>B 승강기　65 m</text>
  <path d="M131 88V68M239 88V68" stroke={ink} strokeWidth={2}/>
  <path d="M0 197H350" stroke={ink} strokeWidth={3} strokeDasharray="5 5"/>
 </svg>
}
