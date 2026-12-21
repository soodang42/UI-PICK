import React,{useId} from 'react'
const seq=(n:number)=>Array.from({length:n},(_,i)=>i)
export const courts=[
 {name:'포레스트',type:'하드',in:false,price:12000,c:'#216F5A',field:'#237F8C',ground:'#67A688'},
 {name:'라운지',type:'실내 하드',in:true,price:21000,c:'#1D459B',field:'#3673C6',ground:'#84B3DE'},
 {name:'선셋',type:'클레이',in:false,price:16000,c:'#93421F',field:'#D86741',ground:'#E7945B'}
]
export function Field({i}:{i:number}){
 const c=courts[i]
 return <g>
  <rect width="240" height="126" fill={c.ground}/>
  <rect x="20" y="13" width="200" height="100" fill={c.field} stroke="#FFFEF4" strokeWidth="2"/>
  <path d="M20 24H220M20 102H220M64 24V102M176 24V102M64 63H176" stroke="#FFFDE9" strokeWidth="1.8" fill="none"/>
  <path d="M120 8V118" stroke="#142432" strokeWidth="2"/>
 </g>
}
export function Art({v}:{v:number}){
 const id=useId().replace(/[^a-z0-9]/gi,'')
 const ref=(s:string)=>'url(#'+id+s+')'
 const fit={width:'100%',height:'100%',display:'block'}
 const defs=<defs>
  <radialGradient id={id+'ball'} cx="35%" cy="24%" r="78%"><stop stopColor="#F3FF9C"/><stop stopColor="#C7EC2C" offset=".6"/><stop stopColor="#7F9B0A" offset="1"/></radialGradient>
  <filter id={id+'grain'}><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="3"/></filter>
  <pattern id={id+'strings'} patternUnits="userSpaceOnUse" width="6" height="6"><path d="M0 0H6V6" stroke="#FFECBD" strokeWidth=".8" fill="none"/></pattern>
  <clipPath id={id+'orb'}><circle r="63"/></clipPath></defs>
 const ball=<g><circle r="63" fill={ref('ball')}/><g clipPath={ref('orb')}><path d="M-78 -100C61 -47 -82 51 111 4M-96 6Q-8 1 -45 92" fill="none" stroke="#FDFBE0" strokeWidth="4.5"/><rect x="-64" y="-64" width="128" height="128" filter={ref('grain')} opacity=".6" style={{mixBlendMode:'multiply'}}/></g></g>
 if(v===1)return <svg style={fit} viewBox="0 0 330 255" aria-hidden>{defs}
  <rect x="6" y="6" width="318" height="243" rx="26" fill="#113EAC"/>
  <path d="M6 207L324 43M102 6L231 249" stroke="#D5E0FF" strokeWidth="4" opacity=".75"/>
  <ellipse cx="193" cy="161" rx="106" ry="63" transform="rotate(-29 193 161)" fill="#052071" opacity=".88"/>
  <g transform="translate(145 111) scale(1.39) rotate(-25)">{ball}</g>
  <path d="M49 92A101 101 0 0 1 86 30M57 52Q38 72 32 96" stroke="#FFF9D2" strokeWidth="4" strokeLinecap="round" fill="none"/>
 </svg>
 if(v===2)return <svg viewBox="0 0 330 265" style={fit} aria-hidden>{defs}
  <path d="M27 213L247 32M142 258L324 107" stroke="#8D321E" strokeWidth="2" opacity=".6"/>
  {[0,1].map(n=><g key={n} transform={`translate(${n?236:91} 91) rotate(${n?38:-39})`}>
   <path d="M-44 30L-7 89V146H7V89L44 30" fill="none" stroke="#86331F" strokeWidth="6"/>
   <ellipse rx="52" ry="68" fill="#D26942" stroke="#93361C" strokeWidth="10"/>
   <ellipse rx="52" ry="68" fill={ref('strings')} stroke={n?'#163A35':'#F9E4C0'} strokeWidth="6"/>
   <rect x="-11" y="87" width="22" height="72" fill={n?'#F9E4C0':'#153C34'} rx="4"/>
   {seq(7).map(j=><path key={j} d={'M-11 '+(90+j*9)+'l22 7'} stroke={n?'#CD8B65':'#387F67'} strokeWidth="1.7"/>)}
  </g>)}
  <g transform="translate(53 200) scale(.54)">{ball}</g>
 </svg>
 function tree(x:number,y:number,s:number,n:number){
  const c=['#1A6243','#648942','#276444','#97AB4E'][n%4]
  return <g key={x+'-'+n} transform={`translate(${x} ${y}) scale(${s})`}><ellipse rx="19" ry="6" cy="2" cx="10" fill="#164D38" opacity=".45"/>
   <path d="M0 0V-32" stroke="#673E29" strokeWidth="4"/>
   <ellipse cx="-5" cy="-31" rx="14" ry="22" fill={c}/><ellipse cx="6" cy="-31" rx="11" ry="17" fill="#103526" opacity=".34"/><ellipse cx="-10" cy="-39" rx="8" ry="12" fill="#EFFF88" opacity=".3"/>
  </g>
 }
 return <svg viewBox="0 0 360 273" style={fit} aria-hidden>{defs}
 <path d="M10 164L148 64L353 151L229 263Z" fill="#174037" opacity=".14"/>
 <path d="M6 155L216 243L351 142V155L216 257L6 168Z" fill="#19644D"/>
 <path d="M6 155L144 47L351 142L216 244Z" fill="#8CCF7F"/>
 {seq(10).map(n=>tree(82+n*19,104-Math.min(n,3)*15+Math.max(0,n-3)*8,.63+n%4*.1,n))}
 <g transform="matrix(.82 .34 -.83 .66 133 60)">
  <path d="M0 -10H240V126H0Z" fill="#21644D"/>
  <Field i={0}/>
  <path d="M121 8L111 -2V108L121 118Z" fill="#173C37" opacity=".48"/>
  {seq(5).map(n=><path key={n} d={'M'+(111+2*n)+' '+(-2+n*2)+'v110'} stroke="#182E2E" strokeWidth=".5"/>)}
  <path d="M111 -2V108" stroke="#FFF9DA" strokeWidth="2.5"/>
 </g>
 {seq(11).map(n=><path key={n} d={`M${131+n*19.7} ${60+n*8.16}v-16`} stroke="#154A33" strokeWidth="1.5"/>)}
 <path d="M131 44L328 126L328 139L131 57Z" fill="#18402A" opacity=".33" stroke="#174732"/>
 <path d="M131 44L328 126" stroke="#194D37" strokeWidth="1.5"/>
 {[[72,135],[272,160]].map(([x,y],n)=><g key={n} transform={`translate(${x} ${y})`}><ellipse rx="7" ry="2.5" cx="4" fill="#0C4852"/><path d="M-2 0L0 -6L4 0" stroke="#58391D" strokeWidth="2"/><rect x="-3.3" y="-11" width="6.6" height="7" rx="2" fill={n?'#FFF2CD':'#F8A952'}/><circle cy="-13" r="2.7" fill="#AC714D"/><path d="M-3 -15L3 -14" stroke="#F8F4DD" strokeWidth="2"/></g>)}
 {[[23,154],[53,177],[103,198],[209,242],[237,225],[313,167],[337,155]].map(([x,y],i)=>tree(x,y,.54+i%4*.11,i))}
 <circle cx="222" cy="125" r="3" fill="#E5FF42"/>
 </svg>
}
