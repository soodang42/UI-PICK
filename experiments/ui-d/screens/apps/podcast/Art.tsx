import {useId} from 'react'
function Valley({id}:{id:string}){
 return <>
  <defs><linearGradient id={id+'sky'} x2=".22" y2="1"><stop stopColor="#7681c9"/><stop offset=".55" stopColor="#f9c7b4"/><stop offset="1" stopColor="#ff854d"/></linearGradient></defs>
  <rect x="-100" y="-50" width="500" height="430" fill={`url(#${id}sky)`}/>
  <circle cx="183" cy="116" r="54" fill="#fff4c0"/>
  <path d="M-30 141L31 87L49 90L91 128L112 125L154 155L227 88L251 101L272 86L410 114V290H-30Z" fill="#9460a7"/>
  <path d="M-10 106L16 127L74 115L144 175L202 140L234 156L315 96L400 215V320H-10Z" fill="#534c8e"/>
  <path d="M-50 157L25 132L51 147L74 152L183 194L279 145L305 148L392 227V340H-50Z" fill="#263269"/>
  <path d="M-110 187L304 176L419 329H-110Z" fill="#f89e7a"/>
  <path d="M-80 201Q8 168 160 193Q288 210 -100 222Z" fill="#3e3b76"/>
  <path d="M311 173L158 227L44 255L364 307Z" fill="#1d2653"/>
  <path d="M-50 194L54 215L73 222L103 227Q141 250 267 263L331 314H-90Z" fill="#151c45"/>
  {Array.from({length:24},(_,i)=><path key={i} stroke="#ffedbc" d={`M${184-9*Math.sin(8*i)-.35*i} ${179+1.55*i}h${4+Math.cos(i*35)*4+i/4}`} opacity={1-i/30}/>)}
  {Array.from({length:17},(_,i)=><path key={i} fill="#121b45" transform={`translate(${(i*71)%300} 275) scale(${.49+(i%6)/8})`} d="M0 0V-25L-13 -21L-6 -39L-12 -36L-5 -52L-8 -51L0 -78L8 -52L5 -55L12 -34L7 -38L15 -20L2 -25L3 0Z"/>)}
  <g fill="none" stroke="#3d3064" strokeLinecap="round" strokeWidth="1.8"><path d="M86 78q8 -2 14 5q3-8 12-9M112 61q6 0 9 4q3-6 9-6 M80 51q5 0 7 3q2-5 8-5"/></g>
 </>
}
function Vinyl({id}:{id:string}){
 return <>
  <defs><linearGradient id={id+'vinyl'} x2=".7" y2="1"><stop stopColor="#245172"/><stop offset=".26" stopColor="#1d3236"/><stop offset=".54" stopColor="#b7fbee"/><stop offset=".56" stopColor="#3d736a"/><stop offset=".8" stopColor="#152227"/><stop offset="1" stopColor="#0b1617"/></linearGradient></defs>
  <rect x="-100" y="-100" width="500" height="500" fill="#112024"/>
  <circle cx="150" cy="150" r="141" fill={`url(#${id}vinyl)`}/>
  {Array.from({length:38},(_,i)=><circle key={i} cx="150" cy="150" r={56+i*2.2} fill="none" stroke="#101c20" strokeWidth={i%8===0?4:1.3} opacity={.42+(i%4)*.14}/>)}
  <path d="M150 150L38 65A141 141 0 0 1 112 14ZM150 150L264 233A141 141 0 0 1 187 286Z" fill="#bfeedb" opacity=".17"/>
  <circle cx="150" cy="150" r="55" fill="#ff6c47"/><circle cx="150" cy="150" r="50" fill="none" stroke="#251916"/>
  <g transform="translate(150 150)">{Array.from({length:12},(_,i)=><path key={i} fill="#151d20" d="M0 -9Q-37 -37 -3 -44L-1 -11Z" transform={`rotate(${i*30})`}/>)}</g>
  <circle cx="150" cy="150" r="6" fill="#112024"/><circle cx="150" cy="150" r="3" fill="#cdf8dc"/>
 </>
}
function Mic(){
 return <>
 <rect x="-100" y="-100" width="500" height="500" fill="#ffbb2c"/>
 <path d="M-20 68Q47 15 87 66T188 67T290 65T386 56M-20 256Q47 203 87 254T188 255T290 253T386 244" stroke="#fff38f" strokeWidth="27" fill="none"/>
 <g transform="rotate(15 150 150)" stroke="#1e272d" strokeWidth="7" strokeLinejoin="round">
  <path d="M142 210V246H108Q95 246 95 261H207Q207 246 190 246H159V210" fill="#fff8dc"/>
  <path d="M80 139C76 238 226 240 220 139" strokeLinecap="round" strokeWidth="16" fill="none"/>
  <rect x="99" y="36" width="103" height="157" fill="#ff5532" rx="51"/>
  <path d="M118 61Q129 46 153 46" stroke="#fff4cc" strokeWidth="6" fill="none" strokeLinecap="round"/>
  <path d="M101 91H120M181 91H201M101 111H120M181 111H201" strokeLinecap="round"/>
  <path d="M122 144Q150 177 179 144Z" strokeWidth="4" fill="#fff9d9"/>
  <circle cx="140" cy="109" r="3"/><circle cx="161" cy="109" r="3"/>
 </g>
 <path d="M43 115L51 131L67 138L51 144L43 162L36 144L18 138L36 131ZM228 211L233 225L247 229L233 234L228 248L223 234L208 229L223 225Z" fill="#273026"/>
 <path d="M234 57L242 33M247 74L270 58M250 90L274 95" fill="none" stroke="#29322a" strokeWidth="6" strokeLinecap="round"/>
 </>
}
export function Art({v}:{v:number}){
 const id='poe'+useId().replace(/\W/g,'')
 return <svg viewBox="0 0 300 300" style={{display:'block',width:'100%',height:'100%',background:v===1?'#112024':'transparent'}} preserveAspectRatio={v===1?'xMidYMid meet':'xMidYMid slice'} aria-hidden="true">
  {v===0?<Valley id={id}/>:v===1?<Vinyl id={id}/>:<Mic/>}
 </svg>
}
