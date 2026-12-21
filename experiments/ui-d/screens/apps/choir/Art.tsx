import {useId} from 'react'
export const hues=['#ec996a','#f2cc72','#9edec4','#b3adff']
export function Staff({notes,active=-1}:{notes:number[],active?:number}){
 return <svg aria-hidden viewBox="0 0 320 117" width="100%" height="100%">
  {[0,1,2,3,4].map(k=><path key={k} d={'M10 '+(32+k*13)+'H307'} stroke="currentColor" strokeWidth=".86" opacity=".56"/>)}
  <path d="M12 32V84 M178 32V84 M302 32V84 M307 32V84" stroke="currentColor"/>
  <path d="M33 70Q26 64 33 57Q45 47 53 59Q61 75 43 81Q27 86 22 71Q18 59 33 43Q52 24 37 8Q25 15 34 46L44 91Q47 106 34 103Q29 101 30 95" fill="none" stroke="currentColor" strokeWidth="3.6" strokeLinecap="round"/>
  <circle cx="31" cy="97" r="4" fill="currentColor"/>
  {notes.map((x,i)=>{
   const y=79-x*6.5,side=y<55?-1:1
   return <g key={i} transform={`translate(${70+29*i+(i>3?11:0)} ${y})`}>
    {active===i&&<rect x="-14" y={19-y} width="28" height="81" rx="12" fill="#ed9b43" opacity=".35"/>}
    <ellipse rx="7" ry="4.9" transform="rotate(-22)" fill="currentColor"/>
    <path d={`M${6*side} 0v${-32*side}`} strokeWidth="1.8" stroke="currentColor"/>
   </g>
  })}
 </svg>
}
function Face({tone,hair,shirt,style}:{tone:string,hair:string,shirt:string,style:number}){
 return <g>
  {style===0?<path d="M-43 6C-56 -63 49 -72 45 7V63H-47Z" fill={hair}/>:style===2?<path d="M-36 -2Q-63 -30 -34 -36Q-24 -68 5 -48Q29 -61 36 -38Q64 -23 41 1L32 23L-42 19Z" fill={hair}/>:<circle cy="-8" r="39" fill={hair}/>}
  <path d="M-55 121V86Q-51 46 -22 45L24 44Q53 52 54 95V121" fill={shirt}/>
  <path d="M-14 23L-15 45L-1 63L14 46L13 21Z" fill={tone}/>
  <ellipse rx="34" ry="38" fill={tone}/>
  {style===1?<path d="M-38 -5Q-45 -46 -8 -54Q62 -50 35 4L30 -16Q6 -10 0 -27Q-20 -6 -38 -5" fill={hair}/>:<path d="M-38 6Q-48 -44 -7 -47Q38 -49 35 -5L13 -24Q-5 -4 -38 6" fill={hair}/>}
  <g fill="none" stroke="#262032" strokeWidth="2.4" strokeLinecap="round"><path d="M-17 6q4 -6 9 0 M9 6q4 -6 8 0"/></g>
  {style===2&&<g stroke="#212236" fill="none" strokeWidth="2.4"><circle cx="-12" cy="6" r="10"/><circle cx="12" cy="6" r="10"/><path d="M-3 5H3"/></g>}
  <ellipse cy="21" rx="6.5" ry="8" fill="#713137"/><ellipse cy="25" rx="4.6" ry="3" fill="#ef7866"/>
  <path d="M-40 57L0 68L40 56V102L0 113L-40 102Z" fill="#fcf1d5"/>
  <path d="M-43 61L0 72L43 60V105L0 117L-43 105Z" fill="#203d49"/>
  <path d="M0 73V116" stroke="#e8ca94" strokeWidth="2"/>
  <rect x="-46" y="81" rx="5" width="11" height="23" fill={tone}/><rect x="36" y="81" rx="5" width="11" height="23" fill={tone}/>
 </g>
}
export function Art({v}:{v:number}){
 const id='choir'+useId().replace(/\W/g,'')
 return <svg aria-hidden viewBox="0 0 320 260" width="100%" height="100%" preserveAspectRatio={v===1?'none':v===2?'xMidYMid meet':'xMidYMid slice'} style={{display:'block',background:['#fff0d3','#131827','#f9e4cd'][v]}}>
  {v===0?<><defs><linearGradient id={id} x2="0" y2="1"><stop stopColor="#eee1c3"/><stop offset="1" stopColor="#de994a"/></linearGradient></defs>
   <rect x="-60" y="-50" width="480" height="340" fill={`url(#${id})`}/>
   <circle cx="222" cy="108" r="75" fill="#fff9cf"/>
   <g fill="none" stroke="#773f21" strokeWidth="1">{[0,1,2,3,4].map(i=><path key={i} d={`M-60 ${15+i*14}C60 ${10+i*16} 73 ${155+i*16} 184 ${106+i*11}S270 ${71+i*8} 370 ${51+i*8}`}/>)}</g>
   <g fill="#532421">{[[28,67],[84,105],[121,143],[169,125],[219,91],[270,73],[304,89]].map(([x,y])=><g transform={`translate(${x} ${y})`} key={x}>
    <ellipse rx="9" ry="6" transform="rotate(-20)"/><path d="M7 0V-37" stroke="#532421" strokeWidth="2.5"/>
   </g>)}</g>
   <path d="M-90 178Q33 120 108 197Q202 218 254 166Q315 115 393 127V311H-50" fill="#a3462f"/>
   <path d="M-90 143Q42 140 183 227Q291 135 409 189V322H-90" fill="#48282d"/>
   <path d="M-40 207Q81 181 207 227T380 194V330H-40" fill="#27212a"/>
   <path d="M137 54q8 1 13 7q5 -7 12-6M169 39q6 0 10 5q4-6 9-6" stroke="#753521" strokeWidth="2" fill="none"/>
  </>:v===1?<>{hues.map((col,i)=><g key={col}>
    {Array.from({length:17},(_,k)=><path key={k} d={`M-30 ${79+i*31}C45 ${260-i*55} 70 ${-98+i*63+k*4} 157 ${93+i*26}S216 ${312-i*52-k*6} 358 ${58+i*38}`} fill="none" stroke={col} strokeWidth="1.2" opacity={.34+.03*k}/>)}
   </g>)}
   {[40,160,280].map(x=><path key={x} d={`M${x} 10V250`} stroke="#fff" opacity=".2" strokeDasharray="2 6"/>)}
   <circle cx="160" cy="118" r=".5" stroke="#fff8e1" strokeWidth="10" vectorEffect="non-scaling-stroke"/>
  </>:<>
   <circle cx="160" cy="137" r="111" fill="#f9b47c"/>
   <g transform="translate(158 95)"><Face style={1} tone="#f3bd86" hair="#4e2525" shirt="#59927d"/></g>
   <g transform="translate(70 143) rotate(-8)"><Face style={0} tone="#f8ca97" hair="#2e2730" shirt="#e26643"/></g>
   <g transform="translate(247 149) rotate(9)"><Face style={2} tone="#9e593f" hair="#271c2a" shirt="#356752"/></g>
   {[[49,82],[116,35],[256,64],[298,99]].map(([x,y],i)=><g transform={`translate(${x} ${y}) rotate(${i%2?19:-18})`} key={i}>
    <ellipse rx="7" ry="5" transform="rotate(-24)" fill="#155447"/><path d="M5 0V-23L14 -13" stroke="#155447" strokeWidth="3" fill="none"/>
   </g>)}
  </>}
 </svg>
}
