import React,{useId} from 'react'
export const ports=[
 {label:'여울섬',dir:46,distance:8.4,water:'물새 만',route:[[75,307],[133,285],[236,209],[264,113],[306,84]]},
 {label:'푸른 등대',dir:9,distance:6.2,water:'모래톱 수로',route:[[75,307],[128,273],[163,206],[131,138],[112,83]]},
 {label:'외딴 포구',dir:98,distance:9.6,water:'비밀 해협',route:[[75,307],[139,254],[202,259],[241,286],[306,338]]},
]
export const heading=(d:number)=>String(d).padStart(3,'0')+'°'
const many=(n:number,f:(i:number)=>React.ReactNode)=>Array.from({length:n},(_,i)=><g key={i}>{f(i)}</g>)
const rotate=(d:number)=>'rotate('+d+')'
export function Compass({route}:{route:number}){
 const id=useId(),dir=ports[route].dir
 return <svg className="sa-compass" viewBox="-180 -180 360 360" width="100%" aria-hidden>
  <defs>
   <radialGradient id={id+'screen'}><stop stopColor="#0C3A43"/><stop offset=".82" stopColor="#0B252E"/><stop offset="1" stopColor="#091822"/></radialGradient>
   <linearGradient id={id+'rim'} x1=".35" x2=".65" y2="1"><stop stopColor="#90B2BF"/><stop offset=".36" stopColor="#223C46"/><stop offset=".68" stopColor="#72949D"/><stop offset="1" stopColor="#263F49"/></linearGradient>
   <radialGradient id={id+'glow'}><stop stopColor="#53ECD6" stopOpacity=".48"/><stop offset="1" stopColor="#59EFE2" stopOpacity="0"/></radialGradient>
  </defs>
  <circle r={172} fill={'url(#'+id+'rim)'}/><circle r={170} fill="#0B1721"/>
  <circle r={163} stroke="#375460" strokeWidth="2" fill={'url(#'+id+'screen)'}/>
  <circle r={137} stroke="#2E4C56" fill="none"/>
  {many(120,i=><path transform={rotate(i*3)} d={'M0 -159 V'+(i%10?i%5?-152:-147:-138)} stroke={i===0?'#FF876D':i%5?'#74919B':'#CFDDEA'} strokeWidth={i%5?.9:i%10?1.5:2.4}/>)}
  {many(12,i=>{
    const d=i*30,r=121,x=Math.sin(d*Math.PI/180)*r,y=-Math.cos(d*Math.PI/180)*r
    return <text x={x} y={y+5} textAnchor="middle" fontWeight={i%3?570:780} fontSize={i%3?11:18} fill={i===0?'#FF816A':i%3?'#ABC5D1':'#F3F9FB'}>{i%3?i*30:'NESW'[i/3]}</text>
  })}
  {[40,68,99].map(r=><circle key={r} r={r} stroke="#2F515A" strokeDasharray={r===68?'2 4':undefined} fill="none"/>)}
  {many(8,i=><path d="M0 -105 V0" transform={rotate(45*i)} stroke="#41616C" strokeWidth=".75"/>)}
  {many(8,i=><g transform={rotate(45*i)}><path fill="#173E4C" d={`M0 -${i%2?72:104}L-16 -24L0 0Z`}/><path fill="#345663" d={`M0 -${i%2?72:104}L16 -24L0 0Z`}/></g>)}
  <g className="sa-point" style={{transform:rotate(dir).replace(')','deg)')}}>
   <circle cy={-90} r={78} fill={`url(#${id}glow)`}/>
   <path d="M0 -162L-9 -180H9Z" fill="#66F0C7"/>
   <path d="M0 -105L-16 0L0 104L16 0Z" fill="#85A1A7" stroke="#A2BDC0"/>
   <path d="M0 -105L-16 0L0 4L16 0Z" fill="#59F5C4"/><path d="M0 -105V4L16 0Z" fill="#0EBB95"/>
   <path d="M0 3V104L16 0Z" fill="#465F6B"/>
  </g>
  <circle r={16} stroke="#DFE9EA" strokeWidth={1.5} fill="#0E1C28"/><circle r={6} fill="#67E8C7"/>
 </svg>
}
function isle(cx:number,cy:number,rx:number,ry:number,s:number,exp=0){
 return Array.from({length:50},(_,i)=>{
  const t=i/50*2*Math.PI
  const a=1+.11*Math.sin(t*3+s)+.08*Math.sin(t*7+s)+.05*Math.sin(t*13+s)
  return [Math.round(cx+(rx*a+exp)*Math.cos(t)),Math.round(cy+(ry*a+exp)*Math.sin(t))].join(',')
 }).join(' ')
}
export function Chart({route,progress=0,choose}:{route:number;progress?:number;choose?:(r:number)=>void}){
 const id=useId()
 const islands=[[12,88,47,111],[118,43,44,34],[266,33,106,43],[366,169,45,108],[246,365,61,36],[15,353,58,89],[221,162,14,26],[177,311,15,20],[301,186,9,14],[51,220,11,9],[119,113,7,4]]
 const j=Math.min(3,Math.floor(progress*4))
 const a=ports[route].route[j],b=ports[route].route[j+1]
 const x=a[0]+(b[0]-a[0])*(4*progress-j),y=a[1]+(b[1]-a[1])*(4*progress-j)
 return <div className="sa-chart">
 <svg width="100%" height="100%" preserveAspectRatio="none" viewBox="0 0 390 400" aria-hidden>
  <defs>
   <pattern id={id+'waves'} width="32" height="15" patternUnits="userSpaceOnUse">
    <rect width="32" height="15" fill="#D5E3D4"/>
    <path d="M4 7q4 2 9 0t9 0" stroke="#AECAC0" fill="none" strokeWidth=".45"/>
   </pattern>
   <pattern id={id+'grid'} width="49" height="49" patternUnits="userSpaceOnUse">
    <path d="M0 49V0H49" fill="none" stroke="#436B60" strokeWidth=".52"/>
   </pattern>
   <pattern id={id+'shade'} width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(30)">
    <rect width={5} height={5} fill="#F6EBC0"/><path d="M0 0V5" stroke="#AE9059" strokeWidth=".6"/>
   </pattern>
  </defs>
  <rect width={390} height={400} fill={'url(#'+id+'waves)'}/>
  {islands.map(([cx,cy,rx,ry],i)=><g key={i}>
    <polygon points={isle(cx,cy,rx,ry,i,9)} fill="none" stroke="#488D82" strokeWidth=".65" strokeDasharray="1 2"/>
    <polygon points={isle(cx,cy,rx,ry,i,4)} fill="#B6D8CB" stroke="#86B6A9"/>
    <polygon points={isle(cx,cy,rx,ry,i)} fill={'url(#'+id+'shade)'} stroke="#7A7650" strokeWidth=".95"/>
    {rx>13&&<polygon points={isle(cx,cy,rx*.77,ry*.64,i)} stroke="#C9AE70" fill="none" strokeWidth=".9"/>}
    {rx>25&&<polygon points={isle(cx,cy,rx*.58,ry*.43,i)} stroke="#BF9D56" fill="#D8BE775B" strokeWidth=".82"/>}
  </g>)}
  <rect width={390} height={400} fill={'url(#'+id+'grid)'}/>
  {many(40,i=><text x={14+(i*79)%344} y={29+(i*43)%323} fill="#2F6664" fontFamily="Georgia,serif" fontSize={7}>{11+i%24}</text>)}
  <g transform="translate(69 158)" fill="#365C58">
   {many(16,i=><path transform={rotate(i*22.5)} d="M0 32V-32" stroke="#6F907D" strokeWidth=".4"/>)}
   <circle fill="none" r={28} stroke="#37534D"/><circle fill="none" r={25} stroke="#37534D" strokeDasharray="1 2"/>
   {many(8,i=><g transform={rotate(45*i)}><path d={'M0 -'+(i%2?20:35)+'L5 0H-5Z'} fill="#FDF1C6" stroke="#345753" strokeWidth=".75"/><path d={'M0 -'+(i%2?20:35)+'L5 0H0Z'}/></g>)}
   <text textAnchor="middle" y={-39} fontFamily="Georgia" fontSize={11}>N</text>
  </g>
  <g textAnchor="middle" fontSize={10} fontWeight={650} fill="#55736C">
   <text x={180} y={88}>모래톱 수로</text><text x={276} y={152}>물새 만</text><text x={279} y={251}>비밀 해협</text><text x={34} y={248}>방파제</text>
  </g>
  {ports.map((entry,i)=><polyline key={i} points={entry.route.map(p=>p.join(',')).join(' ')} stroke={i===route?'#B43927':'#597171'} strokeWidth={i===route?2.8:1.3} fill="none" strokeLinecap="round" strokeDasharray={i===route?'6 5':'1 4'}/>)}
  {ports[route].route.slice(1,4).map(([x,y],k)=><circle cx={x} cy={y} r={4.5} key={k} stroke="#B43927" strokeWidth={2} fill="#FAF2D8"/>)}
  <g transform="translate(75 307)"><circle r={7} fill="#204942" stroke="#fff" strokeWidth={2}/><text x="-21" y="24" fontSize="13" fontWeight="750" fill="#193D38">연안항</text></g>
  {!choose&&<>
   <polyline points={ports[route].route.slice(0,j+1).concat([[x,y]]).map(p=>p.join(',')).join(' ')} stroke="#21585B" strokeWidth="3.7" fill="none"/>
   <g transform={`translate(${x} ${y}) rotate(${90+Math.atan2(b[1]-a[1],b[0]-a[0])*180/Math.PI})`}><circle r={19} fill="#B4392726"/><path d="M0 -14L9 9L0 5L-9 9Z" fill="#AE302C" stroke="white" strokeWidth="2"/></g>
   <text x={ports[route].route[4][0]-(route===2?9:29)} y={ports[route].route[4][1]-19} fontSize={15} fontWeight={780} fill="#963227">{ports[route].label}</text>
  </>}
 </svg>
 {choose&&ports.map((port,i)=>{
  const [x,y]=port.route[4]
  return <button key={i} aria-pressed={route===i} onClick={()=>choose(i)} style={{left:x/390*100+'%',top:y/400*100+'%'}}>{port.label}<i/></button>
 })}
 </div>
}
export function SailPrint(){
 const id=useId()
 return <svg width="100%" viewBox="0 0 360 248" aria-hidden>
  <defs>
   <linearGradient id={id} x2="0" y2="1"><stop stopColor="#5283A9"/><stop offset=".6" stopColor="#F3C498"/><stop offset="1" stopColor="#FF9749"/></linearGradient>
   <pattern id={id+'dot'} patternUnits="userSpaceOnUse" width="2.5" height="2.5"><circle cx={1} cy={1} r={.46} fill="#0F1528" opacity=".3"/></pattern>
  </defs>
  <rect width="360" height="248" fill={'url(#'+id+')'}/>
  <circle cx={244} cy={109} r={44} fill="#FCECC9"/>
  <path d="M0 35C37 33 16 42 84 36Q146 35 179 57Q116 39 45 50L0 49ZM322 76Q264 58 145 84L286 83ZM337 120L223 111L71 122L157 118Z" fill="#FCE7C7" opacity=".53"/>
  <path d="M0 92Q29 115 66 117L88 132L134 133L148 146L195 152L303 139L316 121L331 128L360 99V178H0Z" fill="#617799"/>
  <path d="M0 118L27 135L82 154L217 168L360 130L360 159L0 172Z" fill="#21527A"/>
  <rect y="157" width="360" height="91" fill="#285A7D"/>
  {many(56,i=><path d={`M${i*41%360} ${160+i*53%88}h${9+(i*37%73)}`} stroke={i%3?'#FEE8BC':'#84B5C1'} strokeWidth={i%3?.7:2.2} opacity={.42+(i%4)*.16}/>)}
  {many(20,i=><rect x={226+(i*23%28)} y={160+i*4} width={14+i*73%39} height={i%3+1} fill="#FFCE84" opacity=".77"/>)}
  <g transform="translate(134 169)">
   <path d="M0 -135V-1M-65 0H82" stroke="#152841" strokeWidth="2"/>
   <path d="M-3 -122Q-16 -46 -66 -20L-5 -14Z" fill="#F8D4A2"/>
   <path d="M3 -128Q63 -51 55 -11L4 -13Z" fill="#FFF1D4"/>
   <path d="M4 -121L17 -99L13 -61ZM9 -63Q41 -35 41 -24L25 -18Z" fill="#FFCDA4"/>
   <path d="M-6 -68L-17 -41L-54 -25L-28 -35Z" fill="#EF6841"/>
   <path d="M0 -133L-27 -121L0 -115Z" fill="#E8522F"/>
   <path d="M-63 -2L89 -5L69 10L-47 14Z" fill="#F8DAB4"/>
   <path d="M-56 5L78 3L65 16L-36 17Z" fill="#172B42"/>
   <path d="M-28 17L62 16L19 21L41 25L-43 23M-21 26L29 31L-5 29Z" fill="#122844"/>
  </g>
  <g fill="none" stroke="#06284A" strokeWidth="1.3"><path d="M188 64Q193 62 198 68Q202 62 210 63M211 47Q218 46 220 50Q224 45 231 44M211 76Q216 75 219 79Q221 76 227 76"/></g>
  <path d="M0 196L35 199L46 218L87 227L129 248H0ZM302 229L338 215L360 215V248H250Z" fill="#132D4A"/>
  <rect width="360" height="248" fill={'url(#'+id+'dot)'}/>
 </svg>
}
