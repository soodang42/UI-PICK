import {useId} from 'react'

const seq=(n:number)=>Array.from({length:n},(_,i)=>i)
const fit={width:'100%',height:'100%',display:'block'}

export function Wave({points,position=0.44}:{points:number[],position?:number}){
 const total=points.at(-1)!
 const x=(sec:number)=>sec*330/total
 const cursor=position*330
 const id=useId().replace(/[^a-z0-9]/gi,'')
 const sound=(ch:number)=>seq(315).map(i=>{
  const t=i*total/315
  const distance=Math.min(...points.map(p=>Math.abs(p-t)))
  const peak=(1-Math.exp(-distance/9))*(.76+.14*Math.cos(i/7)+.1*Math.sin(i/5))
  const h=2+peak*(11+24*Math.abs(Math.sin(1041*i+456*ch)*Math.cos(7*i))+6*Math.cos(i/9))
  const y=ch?121:58
  return 'M'+(i*330/315).toFixed(1)+' '+(y-h).toFixed(1)+'v'+(h*(1.87+.3*Math.cos(i))).toFixed(1)
 }).join('')
 return <svg viewBox="0 0 330 178" style={fit} aria-hidden="true" preserveAspectRatio="none">
  <defs>
   <clipPath id={id+'heard'}><rect width={cursor} height="178"/></clipPath>
   <g id={id+'channels'} strokeWidth=".86"><path d={sound(0)}/><path d={sound(1)}/></g>
  </defs>
  <rect width="330" height="178" fill="#10191e" rx="6"/>
  {seq(41).map(i=><path key={i} d={'M'+i*8.25+' 0v'+(i%5?5:153)} stroke={i%5?'#637579':'#354245'} strokeWidth=".7"/>)}
  {seq(5).map(i=><path key={i} d={'M0 '+(26+i*32)+'h330'} stroke="#354245" strokeWidth=".7"/>)}
  <rect x="0" width={cursor} y="26" height="128" fill="#60dfb4" opacity=".06"/>
  <use href={'#'+id+'channels'} stroke="#486e77"/>
  <use href={'#'+id+'channels'} clipPath={'url(#'+id+'heard)'} stroke="#55e9ca"/>
  {points.slice(0,-1).map((p,i)=><g key={i} transform={'translate('+x(p)+' 0)'}>
   <path d="M0 10V155" stroke="#a2b8b8" strokeDasharray="2 2"/>
   <path d="M0 8h24l-4 7 4 7H0Z" fill={x(p)<cursor?'#a5fcee':'#84a4aa'}/>
   <text x="4" y="18.5" fontFamily="monospace" fontSize="10" fontWeight="bold" fill="#101d22">0{i+1}</text>
  </g>)}
  {seq(5).map(i=>{
   const sec=total*i/4
   return <text key={i} fontSize="10" fontFamily="monospace" y="170" x={x(sec)} textAnchor={i===4?'end':i?'middle':'start'} fill="#b0c4cb">{String(Math.floor(sec/60)).padStart(2,'0')}:{String(Math.floor(sec%60)).padStart(2,'0')}</text>
  })}
  <g transform={'translate('+cursor+' 0)'} fill="#d2ff55"><path d="M-5 0H5V7L0 12L-5 7Z"/><path d="M0 2V155" stroke="#d2ff55" strokeWidth="1.5"/></g>
 </svg>
}

export function Art({v,spin=false,side='A'}:{v:number,spin?:boolean,side?:string}){
 const id='rip'+useId().replace(/[^a-z0-9]/gi,'')
 const ref=(k:string)=>'url(#'+id+k+')'
 const metal=ref('metal'),noise=ref('grain')
 const defs=<defs>
  <filter id={id+'grain'} x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".83" numOctaves="3" stitchTiles="stitch"/></filter>
  <linearGradient id={id+'metal'} x1="0" x2=".9" y2=".5"><stop stopColor="#736c61"/><stop offset=".19" stopColor="#f6f1de"/><stop offset=".32" stopColor="#999182"/><stop offset=".59" stopColor="#fffbf0"/><stop offset=".84" stopColor="#aaa599"/><stop offset="1" stopColor="#504c46"/></linearGradient>
  <linearGradient id={id+'body'} x2=".42" y2="1"><stop stopColor="#ffad6c"/><stop offset=".06" stopColor="#f97d47"/><stop offset=".82" stopColor="#df4b25"/><stop offset="1" stopColor="#cc421e"/></linearGradient>
  <linearGradient id={id+'disc'} x2=".75" y2="1"><stop stopColor="#05070a"/><stop offset=".22" stopColor="#363536"/><stop offset=".42" stopColor="#100f12"/><stop offset=".6" stopColor="#222126"/><stop offset=".78" stopColor="#0a0a0b"/><stop offset="1" stopColor="#414045"/></linearGradient>
  <linearGradient id={id+'shine'} x2=".85" y2=".62"><stop stopColor="#f9faf8" stopOpacity=".5"/><stop offset=".5" stopColor="#f9faf8" stopOpacity="0"/><stop offset="1" stopColor="#f9faf8" stopOpacity=".5"/></linearGradient>
  <filter id={id+'lift'} x="-.3" y="-.3" width="1.6" height="1.8"><feDropShadow dx="1" dy="5" stdDeviation="3.4" floodColor="#331c12" floodOpacity=".38"/></filter>
 </defs>
 const vinyl=<g>
  <circle r="104" fill={ref('disc')} stroke="#09090b" strokeWidth="2"/>
  <path d="M0 0L-98 -31A103 103 0 0 1 -56 -86ZM0 0L98 31A103 103 0 0 1 56 86Z" fill={ref('shine')} opacity=".36"/>
  {seq(42).map(i=><circle key={i} fill="none" r={41+1.46*i} stroke={i%10?'#b8b9be':'#000'} opacity={i%10?.22:1} strokeWidth={i%10?.48:1.35}/>)}
  <g className={spin?'rip-spin':''}>
   <circle r="36" fill={v===2?'#f5a14d':v===1?'#d2ff55':'#ffb342'}/>
   <path d="M-36 0A36 36 0 0 0 36 0Z" fill={v===2?'#fa6741':v===1?'#108169':'#e9481e'}/>
   <circle r="32" fill="none" stroke="#faedd2" strokeWidth=".7"/>
   <text y="-9" textAnchor="middle" fill="#33201b" fontFamily="Georgia,serif" fontStyle="italic" fontWeight="bold" fontSize="11">Marée</text>
   <text y="22" textAnchor="middle" fill="#fff5d5" fontFamily="Arial" fontWeight="bold" fontSize="12">{side}</text>
   <circle r="4" fill="#1e1c20"/><circle r="2.8" fill={metal}/>
  </g>
 </g>
 if(v===1)return <svg viewBox="0 0 340 300" style={fit} aria-hidden="true">
  {defs}
  <clipPath id={id+'analog'}><path d="M0 0H170V300H0Z"/></clipPath>
  {seq(10).map(i=><circle key={i} cx="146" cy="150" r={104+4*i} fill="none" stroke="#81fac8" strokeWidth=".55" opacity={.62-i*.06}/>)}
  <g clipPath={ref('analog')}><g transform="translate(146 150)">{vinyl}</g></g>
  <path d="M170 14V286" stroke="#d2ff55" strokeWidth="1.8"/>
  <path d="M164 8h12v8l-6 6-6-6Z" fill="#d2ff55"/>
  {seq(54).map(i=>{
   const h=(12+Math.abs(Math.cos(94*i))*Math.abs(Math.sin(i*.25)+.25)*79)*(1-.013*i)
   return <path key={i} d={'M'+(175+i*3)+' '+(150-h)+'v'+(2*h)} stroke="#55e9ca" strokeWidth="2" strokeLinecap="round"/>
  })}
 </svg>
 if(v===2)return <svg viewBox="0 0 336 212" style={fit} aria-hidden="true">{defs}
  <g transform="translate(223 106) scale(.87)" filter={ref('lift')}>{vinyl}</g>
  <g transform="translate(25 9)" filter={ref('lift')}>
   <path d="M0 0H194V194H0Z" fill="#fbebc6"/>
   <rect x="5" y="5" width="184" height="184" fill="#f6c685"/>
   <circle cx="124" cy="90" r="42" fill="#fa5d39"/>
   <path d="M5 119Q38 88 65 96Q90 103 117 107L189 92V161H5Z" fill="#e88759"/>
   <path d="M5 106L30 96L39 85L66 95L87 110L107 115L139 112L170 88L189 84V189H5Z" fill="#496cac"/>
   <path d="M5 105L29 112L62 119L102 122L155 112L189 103V189H5Z" fill="#1b4590"/>
   <path d="M5 126H189V189H5Z" fill="#142e66"/>
   {seq(37).map(i=><path key={i} d={'M'+(127+Math.cos(i*1.3)*13)+' '+(111+i*1.95)+'h'+(Math.sin(i*37)*31)} stroke={i%4?'#ffb269':'#fff2b7'} strokeWidth="1.2"/>)}
   {seq(36).map(i=><path key={i} d={'M'+(10+(i*31)%157)+' '+(128+i*1.61)+'h'+(6+Math.sin(i*46)*5)} stroke="#719bca" opacity=".75"/>)}
   <path d="M55 135L80 84V135ZM84 135V100L96 135Z" fill="#fff5cf"/><path d="M49 138H100L93 143H59Z" fill="#f47138"/>
   <path d="M47 69q4 -3 7 0q3 -5 7 -4M60 76q3 -3 6 0q3 -4 6 -4" fill="none" stroke="#132653" strokeWidth="1.4"/>
   <text x="14" y="37" fill="#142e66" fontFamily="Georgia,serif" fontStyle="italic" fontWeight="bold" letterSpacing="-2" fontSize="34">Marée</text>
   <text x="17" y="49" fill="#142e66" fontFamily="Arial" fontSize="6" letterSpacing="1.5">SEOHA TRIO</text>
   <rect x="5" y="5" width="184" height="184" filter={noise} opacity=".44" style={{mixBlendMode:'multiply'}}/>
   <path d="M4 0V194" stroke="#60482d" strokeWidth="2" opacity=".25"/>
  </g>
 </svg>
 return <svg viewBox="0 0 336 258" style={fit} aria-hidden="true">{defs}
  <g filter={ref('lift')}>
   <rect x="10" y="12" width="316" height="231" rx="16" fill="#812919"/>
   <rect x="10" y="7" width="316" height="230" rx="16" fill={ref('body')} stroke="#ed6939" strokeWidth="2"/>
   <rect x="15" y="12" width="306" height="220" rx="11" filter={noise} opacity=".18" style={{mixBlendMode:'multiply'}}/>
   <rect x="14" y="11" width="308" height="222" rx="13" fill="none" stroke="#fff3b9" opacity=".43"/>
  </g>
  <g transform="translate(129 122)">
   <circle cy="3" r="112" fill="#3e2319"/>
   <circle r="111" fill={metal}/>
   <circle r="108.5" fill="#111" stroke="#241e1c" strokeWidth="2.7" strokeDasharray="1 2.5"/>
   {vinyl}
  </g>
  <g fill="#542519" stroke="#ffb482" strokeWidth=".7">{[[24,21],[312,21],[24,223],[312,223]].map(([x,y])=><circle key={x+'-'+y} cx={x} cy={y} r="3.3"/>)}</g>
  <g transform="translate(277 64)" filter={ref('lift')}>
   <circle r="28" fill="#2c2928" stroke="#75331e" strokeWidth="2"/>
   <circle r="23" fill={metal}/><circle r="21" fill="#282726"/><circle r="14" fill={metal}/>
   <g transform="rotate(21)">
    <rect x="-11" y="-42" width="22" height="31" rx="4" fill="#272524" stroke="#574639"/>
    {seq(5).map(i=><path key={i} d={'M-10 '+(-36+4*i)+'h20'} stroke={metal} strokeWidth="1.7"/>)}
    <path d="M0 -14V73Q0 84 -8 88L-33 100" stroke="#181919" strokeWidth="10" fill="none"/>
    <path d="M0 -14V73Q0 84 -8 88L-33 100" stroke={metal} strokeWidth="8" fill="none"/>
    <path d="M-2 -14V73Q-2 82 -8 85L-33 97" stroke="#ffffff" opacity=".82" strokeWidth="1.5" fill="none"/>
    <rect x="-10" y="-11" width="20" height="24" rx="4" fill="#353536"/>
    <circle r="5" fill={metal}/>
    <g transform="translate(-33 100) rotate(63)"><rect x="-8" y="-6" width="16" height="29" rx="2" fill="#161719"/><rect x="-6" y="16" width="12" height="6" fill="#ff8c3a"/><path d="M-7 6H-23" stroke="#27282a" strokeWidth="3"/></g>
   </g>
  </g>
  <g transform="translate(279 188)" filter={ref('lift')}>
   {seq(25).map(i=><path key={i} d="M0 -26V-29" stroke="#61291e" transform={'rotate('+(-132+11*i)+')'}/>)}
   <circle cy="2" r="22" fill="#2d221e"/><circle r="21" fill={metal}/><circle r="17" fill="#252526"/><path d="M6 -6L11 -12" stroke="#fff2b6" strokeWidth="2"/>
  </g>
  <path d="M267 114h29m-29 4h29m-29 4h29m-29 4h29m-29 4h29" stroke="#8d331e" strokeWidth="1.8" strokeLinecap="round"/>
  <text x="279" y="222" textAnchor="middle" fontFamily="Arial" fontSize="8" fontWeight="bold" fill="#ffecd5">33 ⅓</text>
 </svg>
}
