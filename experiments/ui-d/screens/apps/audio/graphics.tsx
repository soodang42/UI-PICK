import React,{useId} from 'react'
import {AudioLines,Wind, Waves, Bird, Music2} from 'lucide-react'
export const points=[
 {name:'물결교',title:'다리 아래 잔물결',tag:'물',pos:[207,248],icon:Waves},
 {name:'언덕 숲길',title:'햇살 아래 새소리',tag:'숲',pos:[87,122],icon:Bird},
 {name:'솔빛공원',title:'소나무 사이 바람',tag:'바람',pos:[301,318],icon:Wind},
 {name:'잔디광장',title:'거리의 하모니카',tag:'거리',pos:[105,353],icon:Music2},
]
export const time=(n:number)=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(Math.floor(n%60)).padStart(2,'0')
const each=(n:number,f:(i:number)=>React.ReactNode)=>Array.from({length:n},(_,i)=><g key={i}>{f(i)}</g>)
export function Wave({seed=1,phase=0,a=0,b=1}:{seed?:number;phase?:number;a?:number;b?:number}){
 return <svg viewBox="0 0 320 98" preserveAspectRatio="none" width="100%" height="100%" aria-hidden fill="currentColor">
  {each(83,i=>{
   const t=i/82,v=i+phase
   const amp=Math.abs(Math.sin(v*.36+seed)*Math.cos(v*.137+seed)+.52*Math.cos(v*14)*Math.sin(v*.05+seed))
   const h=4+amp*58
   return <rect opacity={t>=a&&t<=b?1:.24} x={1+i*3.84} y={49-h/2} width={2.52} rx={1.26} height={h}/>
  })}
 </svg>
}
export function Levels({right=false}:{right?:boolean}){
 const id=useId()
 return <svg viewBox="0 0 172 98" width="100%" aria-hidden>
  <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop stopColor="#BAAC94"/><stop offset=".1" stopColor="#F3E3C6"/><stop offset=".94" stopColor="#FFEED2"/><stop offset="1" stopColor="#CEB898"/></linearGradient></defs>
  <rect width="172" height="98" fill={`url(#${id})`}/>
  <path d="M14 51 Q59 15 118 30" stroke="#27251F" strokeWidth={3} fill="none"/>
  <path d="M118 30 Q145 39 158 51" stroke="#D74D32" strokeWidth={3} fill="none"/>
  {each(46,i=>{
    const t=i/45*1.4-.7,x=86+Math.sin(t)*112,y=139-Math.cos(t)*112
    return <path transform={`translate(${x} ${y}) rotate(${t*57.3})`} d={'M0 -1V'+(i%5?4:8)} stroke={i>31?'#CC3428':'#26251E'} strokeWidth={i%5?.8:1.4}/>
  })}
  <g fill="#211D1A" fontSize="9" fontFamily="Arial" fontWeight="700" textAnchor="middle">
   {['−20','−10','−7','−5','−3','−2','−1','0','+1','+3'].map((x,i)=>{
     const t=i/9*1.35-.675
     return <text key={i} transform={`translate(${86+Math.sin(t)*120} ${139-Math.cos(t)*120}) rotate(${t*57.3})`} fill={i>=7?'#D4452C':undefined}>{x}</text>
   })}
   <text x={86} y={63} fontWeight="800" fontSize={15}>VU</text>
   <text x={86} y={77} fontWeight="500" fontSize={9}>dB</text>
   <text x={16} y={87}>{right?'R':'L'}</text>
  </g>
  <path d={right?'M86 104L50 20':'M86 104L30 37'} stroke="#9C744F50" strokeWidth={2}/>
  <path d={right?'M86 103L48 20':'M86 103L28 37'} stroke="#DE411B" strokeWidth={1.5}/>
  <circle cx={86} cy={110} r={20} fill="#232425"/>
 </svg>
}
export function Atlas({selected,choose}:{selected:number;choose:(n:number)=>void}){
 const id=useId()
 const river="M-35 365C65 266 96 283 175 256S309 140 475 217"
 return <div className="au-atlas">
  <svg viewBox="0 0 390 460" width="100%" height="100%" preserveAspectRatio="none" aria-hidden>
   <defs><pattern width={74} height={61} id={id} patternUnits="userSpaceOnUse" patternTransform="rotate(-23)">
    <rect width={74} height={61} fill="#F1EDE4"/>
    <path d="M0 61H74V0M0 34H74M29 0V34M47 34V61" stroke="white" strokeWidth={4} fill="none"/>
    <path d="M7 6H21V20H7ZM35 7H52V13H35ZM54 39H68V54H54ZM9 40H39V45H9Z" fill="#E9E4D9"/>
   </pattern></defs>
   <rect width={390} height={460} fill={`url(#${id})`}/>
   <path d="M-15 1H161L144 106Q121 179 54 183L-5 165ZM390 292Q307 244 265 324L257 435L407 476ZM37 372L135 298L175 401L62 462Z" fill="#CAE6CA"/>
   <path d="M-5 26Q103 65 89 102Q40 146 2 140M-8 109Q49 76 63 18M268 387Q299 297 336 315T421 414M361 460Q321 351 380 288M59 400L133 374L100 335" fill="none" stroke="#E6F4D7" strokeWidth={5}/>
   {each(25,i=><circle cx={(i*747)%114} cy={25+((i*53)%130)} r={i%2?3:6} fill="#ABD3AD"/>)}
   {each(14,i=><circle cx={284+(i*51)%108} cy={328+(i*37)%95} r={5} fill="#B5DAB7"/>)}
   <path d={river} stroke="#B1DCAF" strokeWidth={95} fill="none"/><path d={river} stroke="#CCEBD9" strokeWidth={84} fill="none"/>
   <path d={river} stroke="#8DCAF4" strokeWidth={70} fill="none"/><path d={river} stroke="#B7DCF7" strokeWidth={57} fill="none"/>
   <g fill="none" stroke="#fff" strokeWidth={8}>
    <path d="M-24 267L39 214L243 130L380 22M52 478L281 362L255 301L425 225M-15 53L73 267L151 470M149 -25L199 155L106 232M172 167L283 458M-12 399L417 208"/>
   </g>
   <path d="M168 156L221 292M54 218L110 363" stroke="#E0D9C9" strokeWidth={13}/>
   <path d="M168 156L221 292M54 218L110 363" stroke="white" strokeWidth={9}/>
   <g fill="#77756B" fontSize={11} fontWeight={650} textAnchor="middle"><text x={221} y={76}>서림미술관</text><text x={310} y={157}>소리 문화원</text><text x={171} y={360}>야외 무대</text><text x={38} y={191}>숲길 입구</text><text x={235} y={422}>느티로</text></g>
  </svg>
  {points.map(({name,pos:[x,y],icon:Icon},i)=><button type="button" aria-label={name} key={name} aria-pressed={selected===i} className="au-pin" onClick={()=>choose(i)} style={{left:x/390*100+'%',top:y/460*100+'%'}}>
    <span>{selected===i?<AudioLines size={23}/>:<Icon size={18}/>}</span><b>{name}</b>
  </button>)}
 </div>
}
const palettes=[
 ['#FFC599','#F57651','#ED8051','#FCC183','#B2432C','#812C34','#2E1A35'],
 ['#D7DFC0','#88AC89','#5C9173','#D7DCA8','#44705B','#2F5A51','#173B38'],
 ['#FFDBAD','#C59FD2','#A47DBB','#F5D9A3','#986099','#64406D','#35223F'],
 ['#FFF1B3','#AADDD3','#FFA65C','#FFFFEC','#4A99A2','#406C83','#163E53'],
]
export function Sleeve({seed}:{seed:number}){
 const id=useId()
 const p=palettes[seed%4]
 const terrain=(line:number)=>Array.from({length:101},(_,i)=>{
  const t=i+seed*10
  return (i*2.5)+','+ (130+line*29+12*Math.sin(t*.1+line*3)-4*Math.sin(t*.32)+Math.sin(t*3)*2)
 }).join(' ')
 return <svg viewBox="0 0 250 250" height="100%" width="100%" aria-hidden>
   <defs><linearGradient id={id} x2="0" y2="1"><stop stopColor={p[0]}/><stop offset="1" stopColor={p[1]}/></linearGradient></defs>
   <rect width="250" height="250" fill={`url(#${id})`}/>
   <circle cx={148} cy={117} r={61} fill={p[1]}/>
   {each(38,i=><path d={`M${i*41%240} ${(i*29)%121}h${22+(i*13)%118}`} stroke={p[3]} strokeWidth=".8" opacity=".55"/>)}
   <polygon fill={p[4]} points={'0,250 '+terrain(0)+' 250,250'}/>
   <rect x={0} y={138} width={250} height={112} fill={p[2]}/>
   {each(44,i=><rect y={139+i*1.85} x={139-(i%7)*6} width={26+(i*61)%54} height={1.2} fill={p[3]} opacity=".7"/>)}
   <polygon fill={p[5]} points={'0,250 '+terrain(1)+' 250,250'}/>
   <polygon fill={p[6]} points={'0,250 '+terrain(2)+' 250,250'}/>
   {each(65,i=>{const x=i*4,y=203,n=19+Math.floor(69*Math.pow(Math.abs(x-130)/130,2)+16*Math.sin(i*4.3));return <path d={`M${x-9} ${y}l4 -${n*.4}h-2l4 -${n*.3}h-2l5 -${n*.35}l6 ${n*.35}h-2l4 ${n*.3}h-2l5 ${n*.4}Z`} fill={p[6]}/>})}
   <g stroke={p[6]} fill="none" strokeWidth="1.4"><path d="M73 90q4-1 7 2q2-5 8-5M60 78q4-1 6 2q2-4 7-4M87 74q4-1 6 2q2-4 7-4"/></g>
   <g fontFamily="Georgia, serif" fill="#371F26" fontSize="23" fontStyle="italic"><text x={15} y={32}>Field Notes</text></g>
   <g fontSize="8" fill="#FFF2DA" letterSpacing="1.9" fontWeight="700"><text x={15} y={229}>STEREO</text><text x={194} y={229}>VOL. 0{seed+1}</text></g>
 </svg>
}
