import {useId} from 'react'
export const pins=[[61,91],[153,193],[262,99]]
const lines=[
 'M61 91L99 130L129 158L153 193',
 'M61 91L80 63L161 46L209 71L262 99',
 'M153 193L212 184L232 156L262 99'
]
function frame(start:number,end:number,t:number){
 const i=start+end-1,path=lines[i]
 const points=path.slice(1).split('L').map(a=>a.split(' ').map(Number))
 const position=(points.length-1)*(start<end?t:1-t)
 const j=Math.min(Math.floor(position),points.length-2)
 const at=(axis:number)=>points[j][axis]+(points[j+1][axis]-points[j][axis])*(position-j)
 return <><path d={path} stroke="#fff" strokeWidth="10" fill="none" strokeLinejoin="round"/>
  <path d={path} stroke="#1651e2" strokeWidth="6" fill="none" strokeLinejoin="round"/>
  <circle cx={at(0)} cy={at(1)} r="8" stroke="white" strokeWidth="3" fill="#0c2c94"/></>
}
export function City({route,active=false}:{route?:[number,number,number],active?:boolean}){
 const p='vxb'+useId().replace(/\W/g,'')
 return <svg width="100%" height="100%" aria-hidden="true" viewBox="0 0 320 260" style={{display:'block',background:'#edeee6'}} preserveAspectRatio="none">
  <defs><pattern id={p} patternUnits="userSpaceOnUse" width="62" height="45" patternTransform="rotate(-14)"><rect width="62" height="45" fill="#fffdf8"/>
   <rect x="1" y="1" width="36" height="42" rx="2" fill="#ebece5"/><rect x="41" y="1" width="18" height="26" rx="2" fill="#e6e9e1"/>
   <rect x="41" y="31" width="18" height="12" rx="2" fill="#dcdfd8"/><path d="M4 5H29V13H13V34H4Z" fill="#dedfd8"/></pattern></defs>
  <rect width="320" height="260" fill={`url(#${p})`}/>
  <path d="M-4 -4H41L64 22L48 52L13 80L-3 75Z M169 -3L265 -5L247 35L219 67L153 41Z M98 203L115 168L141 193L119 224Z M248 202L311 186L344 202L316 246L268 237Z" fill="#bcde86"/>
  <path d="M-10 87Q80 155 160 127Q267 101 350 175" stroke="#cbe4a1" fill="none" strokeWidth="60"/>
  <path d="M-10 87Q80 155 160 127Q267 101 350 175" stroke="#8dcbf3" fill="none" strokeWidth="37"/>
  {Array.from({length:35},(_,i)=><path d={`M${(i*151)%320} ${(i*139)%260}l6 -1`} key={i} stroke="#fff" strokeWidth="1" opacity=".58"/>)}
  <path d="M-10 38L67 98L153 194L263 278M-30 225L191 190L214 187L278 71L351 96M7 292L124 62L228 38L265 -17M-13 88L148 45L168 45L320 131 M131 193L156 142L138 84L135 -10" stroke="#d5d8d0" strokeWidth="10" fill="none"/>
  <path d="M-10 38L67 98L153 194L263 278M-30 225L191 190L214 187L278 71L351 96M7 292L124 62L228 38L265 -17M-13 88L148 45L168 45L320 131 M131 193L156 142L138 84L135 -10" stroke="#fffefa" strokeWidth="8" fill="none"/>
  <path d="M5 -25Q169 38 117 92Q83 133 66 210L-2 261 M230 -14L193 59Q173 94 242 100L296 108Q332 117 302 148L269 185L244 266" stroke="#fff7d8" strokeWidth="6" fill="none"/>
  {Array.from({length:26},(_,i)=><circle key={'a'+i} cx={i%2===0?173+i*3:248+i*2.7} cy={(i%2===0?17:218)+Math.cos(i*9.41)*13} r={i%3+1.4} fill="#9dc684"/>)}
  {route&&frame(...route)}
  {!active&&pins.map(([x,y],i)=><g key={x}><circle cx={x} cy={y} r="20" stroke="#fff" strokeWidth="4" fill={i===0?'#b4ff4c':'#132c20'}/><g transform={`translate(${x-13} ${y-4})`} stroke={i===0?'#173420':'#fff'} strokeWidth="1.6" fill="none" strokeLinejoin="round" strokeLinecap="round">
   <circle cx="5" cy="6" r="5"/><circle cx="21" cy="6" r="5"/><path d="M5 6L9 -2L13 6L19 -2L9 -2M7 -5H10M9 -5V-2 M13 -6H18L21 6H20M5 6H13"/>
  </g></g>)}
 </svg>
}
export function Bike({color='#ff563b',scene=false}:{color?:string,scene?:boolean}){
 return <g strokeLinecap="round" strokeLinejoin="round">
  <ellipse cx="160" cy="208" rx="145" ry="7" fill="#130c1d" opacity=".27"/>
  {[75,243].map(x=><g key={x}>
    <circle cx={x} cy="153" r="52" stroke="#201e22" strokeWidth="10" fill="none"/>
    <circle cx={x} cy="153" r="48" stroke="#b9b5a8" strokeWidth="2.4" fill="none"/>
    {Array.from({length:18},(_,i)=><path key={i} d={`M${x-3} 153v-46`} transform={`rotate(${i*20} ${x} 153)`} stroke="#aaa6a1" strokeWidth=".9"/>)}
    <circle cx={x} cy="153" r="6" fill="#292c2a"/>
  </g>)}
  {scene&&<path d="M129 86L115 114L166 168H184" fill="none" stroke="#192e57" strokeWidth="13"/>}
  <path d="M75 153L120 89L148 153L75 153L120 89H213L148 153L75 153M205 62L243 153" fill="none" stroke="#332326" strokeWidth="10"/>
  <path d="M75 153L120 89L148 153L75 153M205 62L243 153" fill="none" stroke={color} strokeWidth="7"/>
  <path d="M120 89H213L148 153" fill="none" stroke={color} strokeWidth="10"/>
  <path d="M137 106L188 106" stroke="#fafbe0" strokeWidth="2"/>
  <path d="M97 116L181 116" stroke={color} strokeWidth="2"/>
  <path d="M77 150H149" stroke="#353139" strokeWidth="8"/>
  <circle cx="148" cy="153" r="13" stroke="#f4f1da" strokeWidth="4" fill="#242325"/>
  <path d="M148 153L138 172H127M203 61L210 47H194M120 90L110 66" stroke="#deddd0" strokeWidth="4" fill="none"/>
  <path d="M92 60Q81 63 95 71H122Q136 67 124 62Z" fill="#1c1d24"/>
  <path d="M183 47H198M35 80H88" stroke="#1c1d24" strokeWidth="6"/>
  <path d="M78 80L57 148M35 80L72 145" fill="none" stroke="#878687" strokeWidth="3"/>
  <path d="M215 52L268 50L263 80H224Z" fill="#302e30"/>
  <path d="M217 59H266M220 66H264M224 73H263" stroke="#68635d" strokeWidth="2"/>
  <path d="M218 47H269" stroke="#b7b8aa" strokeWidth="3"/>
  {scene&&<g>
   <path d="M113 65L167 77L136 160" stroke="#264189" strokeWidth="19" fill="none"/>
   <path d="M132 162L149 168H131" stroke="#fff7da" strokeWidth="8" fill="none"/>
   <path d="M96 62Q113 7 146 -19L167 6L139 72Z" fill="#ff662e"/>
   <path d="M147 4L158 38L192 44" fill="none" stroke="#fba67b" strokeWidth="11"/>
   <path d="M147 -3L157 24" stroke="#ff8345" strokeWidth="15"/>
   <path d="M153 -7L147 5" stroke="#bf6036" strokeWidth="10"/>
   <circle cx="157" cy="-20" r="16" fill="#fdaf74"/>
   <path d="M137 -21Q140 -42 168 -36L182 -18L145 -20L144 -14Z" fill="#fcf4dc"/>
   <path d="M146 -13Q130 -6 122 -14T90 -5Q125 -42 146 -22Z" fill="#26242d"/>
  </g>}
 </g>
}
export function Art({v}:{v:number}){
 return v===0?<City/>:<svg width="100%" height="100%" style={{display:'block',background:v===1?'#17201e':'#b8acfb'}} viewBox="0 0 320 260" aria-hidden="true">
 {v===1?<><g stroke="#2e3733" strokeWidth="1">{Array.from({length:20},(_,i)=><path key={i} d={`M${20*i} 14V240M0 ${20*i}H320`}/>)}</g>
  <circle cx="160" cy="130" r="110" fill="#ffd454"/><g transform="translate(0 7)"><Bike/></g></>:<>
  <circle cx="224" cy="114" r="93" fill="#fff7bc"/>
  <path d="M-100 164L39 66L83 117L132 95L190 159L319 106L427 163V326H-100Z" fill="#8a84d2"/>
  <path d="M-100 153Q103 205 259 146L415 112V326H-100Z" fill="#58569d"/>
  <path d="M-100 199Q66 172 422 204V326H-100Z" fill="#ffd66f"/>
  <path d="M0 236H320" stroke="#ffffcf" strokeWidth="7" strokeDasharray="54 21"/>
  <g transform="translate(23 44) scale(.85)"><Bike scene color="#33b0ad"/></g></>}
 </svg>
}
