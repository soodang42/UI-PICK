import {useId} from 'react'

// Orthographic projection of four greenhouses. Beds, support frames and
// roofs are separate layers so a selected area can change color in place.
function House({x,y,index,selected}:{x:number,y:number,index:number,selected:boolean}){
 const tint=selected?'#ffa967':'#6595ad'
 const ground=selected?'#4a9078':'#709380'
 const leaves=['#6fa951','#328969','#82bc52','#a6c861'][index]
 return <g transform={'translate('+x+' '+y+')'}>
  <path d="M-15 6L33 -17L126 32L69 67L-15 25Z" fill="#37655c" opacity=".16"/>
  <path d="M-23 0L31 -27L117 16L63 43Z" fill={ground}/>
  <path d="M-23 0L63 43V52L-23 9Z" fill="#7d9388"/>
  <path d="M63 43L117 16V25L63 52Z" fill="#b5bd9a"/>
  <g transform="matrix(1 .5 -1 .5 31 -27)">
   {Array.from({length:4},(_,i)=><g key={i}>
    <rect x="3" y={3+12*i} width="80" height="10" rx="2" fill="#434e31"/>
    {Array.from({length:8},(_,j)=><g key={j} transform={`translate(${8+j*10} ${7+12*i})`}>
     <circle r="5.6" fill="#205c38"/><circle cx="-2" cy="-1.5" r="4.9" fill={leaves}/><ellipse cx="1" cy="-2" rx="3.7" ry="4" fill={index===2&&j%2?'#f87837':'#c9eb81'}/>
    </g>)}
   </g>)}
  </g>
  {index<3&&Array.from({length:index===0?6:8},(_,i)=>{
    const x=(i%2===0?6:29)+Math.floor(i/2)*19,y=(i%2===0?9:-2)+Math.floor(i/2)*9.5
    const h=index===0?38:26
    return <g key={i} transform={`translate(${x} ${y})`}>
     <path d={`M0 0V-${h}`} stroke={index===0?'#94724b':'#38673c'} strokeWidth={index===0?3:1.65}/>
     {index===0?<path d="M0 -34Q-11 -36 -14 -26Q-14 -43 -1 -38Q-8 -49 -13 -43Q-4 -51 0 -41Q8 -45 12 -39Q7 -41 2 -37Q14 -40 16 -26Q4 -34 1 -34Q4 -23 -4 -17Q-2 -31 0 -34" fill={i%2?'#649942':'#488044'}/>:index===1?<g fill={i%2?'#6ea840':'#497d43'}>
       <ellipse cy="-22" rx="6" ry="11" transform="rotate(-23)"/><ellipse cy="-18" rx="6" ry="10" transform="rotate(25)"/><ellipse cy="-22" rx="5" ry="7"/>
     </g>:<>
       <path d="M0 -2V-34" stroke="#9eba6d" strokeWidth="2"/>
       <circle cy="-11" cx="-4" r="5" fill="#ff7549"/><circle cy="-17" cx="3" r="4" fill="#ff4f18"/><circle cy="-24" cx="-3" r="4" fill="#ff7355"/>
       <ellipse cy="-30" rx="8" ry="4" fill="#78a947"/>
     </>}
    </g>
  })}
  <g strokeLinejoin="round" stroke={tint} strokeWidth="1.4">
   <path fill="#a0ecd8" fillOpacity=".31" d="M-23 0V-32L63 11V43Z"/>
   <path fill="#aff8d8" fillOpacity=".38" d="M63 43V11L90 -22L117 -16V16Z"/>
   <path fill="#e7ffff" fillOpacity=".23" d="M-23 -32L4 -65L90 -22L63 11Z"/>
   <path fill="#abceca" fillOpacity=".6" d="M4 -65L31 -59L117 -16L90 -22Z"/>
   <g fill="none" stroke="#f3fff9" strokeWidth="2.4" opacity=".62">
    {Array.from({length:5},(_,i)=><path key={i} d="M-23 0V-32L4 -65L31 -59V-27" transform={`translate(${i*21.5} ${i*10.75})`}/>)}
    <path d="M4 -65L90 -22M-23 -32L63 11L117 -16V16M63 11V43L-23 0"/>
    <path d="M79 35V7L100 -4V24M89.5 30V2"/>
   </g>
  </g>
  {selected&&<path d="M-29 1L63 47L123 17" stroke="#f57c31" strokeWidth="3" transform="translate(0 10)" strokeLinecap="round" fill="none"/>}
 </g>
}
export function Garden({selected}:{selected:number}){
 const id=useId().replace(/\W/g,'')
 return <svg viewBox="0 0 390 304" aria-hidden="true" className="ga-garden">
   <defs><pattern id={'ga'+id} width="40" height="20" patternUnits="userSpaceOnUse"><path d="M0 10L20 0L40 10L20 20Z" fill="none" stroke="#83a8d4" opacity=".29" strokeWidth=".7"/></pattern></defs>
   <rect x="0" y="0" width="390" height="304" fill={`url(#ga${id})`}/>
   <path d="M31 153L201 68L361 148L190 234Z" fill="#6a879c" opacity=".6"/>
   <path d="M108 107L285 196M275 105L100 196" stroke="#a4b6c5" strokeWidth="11"/>
   <path d="M106 105L285 194M275 103L100 194" stroke="#759f90" strokeDasharray="3,3" fill="none"/>
   <g transform="translate(53 73)">
      <path d="M10 -4H79V-5L110 11" stroke="#82a4cd" fill="none" strokeWidth="3"/>
      <path d="M-15 -19V0Q0 13 15 0V-19" fill="#838fae"/>
      <ellipse cy="-19" rx="15" ry="7" fill="#b2c9e2"/>
      <path d="M-10 -4V-17M-6 -2V-14" stroke="#cedcf9" strokeWidth="2"/>
    </g>
    <g transform="translate(287 69)">
      <path d="M-16 -14L22 -35L64 -19L28 4Z" fill="#4683b6"/>
      <path d="M-16 -14L28 4V12L-16 -6Z" fill="#617b96"/>
      <path d="M28 4L64 -19V-10L28 12Z" fill="#99acb9"/>
      <path d="M-14 -12L22 -35L63 -20L28 4ZM4 -25L46 -9M20 -32L60 -17M-4 -7L35 -30M15 -2L49 -24" fill="none" stroke="#bedde4" strokeWidth=".8"/>
    </g>
    <House x={145} y={94} index={0} selected={selected===0}/>
   <House x={48} y={145} index={1} selected={selected===1}/>
   <House x={238} y={145} index={2} selected={selected===2}/>
   <House x={140} y={198} index={3} selected={selected===3}/>
   {[[50,203],[81,217],[305,234],[324,218],[128,268]].map(([x,y],i)=><g key={i} transform={`translate(${x} ${y})`}>
     <ellipse cx="-4" cy="3" rx="10" ry="4" fill="#243950"/>
     <path d="M0 -10V0" stroke="#946736" strokeWidth="3"/>
     <ellipse cy="-15" rx="9" ry="12" fill="#5f9464"/>
     <ellipse cx="3" cy="-18" rx="7" ry="9" fill="#9bc276"/>
   </g>)}
 </svg>
}
export function Trend({values,idx,onPick}:{values:number[],idx:number,onPick:(idx:number)=>void}){
 const id='chart'+useId().replace(/\W/g,'')
 const x=(i:number)=>8+i*27,y=(n:number)=>151-(n-18)*8.6
 const path=values.map((n,i)=>(i?'L':'M')+x(i)+' '+y(n)).join(' ')
 return <div className="ga-trend">
  <svg viewBox="0 0 340 172" aria-hidden="true">
    <defs><linearGradient id={id} x2="0" y2="1"><stop stopColor="currentColor" stopOpacity=".36"/><stop offset="1" stopColor="currentColor" stopOpacity="0"/></linearGradient></defs>
    {[20,24,28,32].map(n=><path key={n} d={`M0 ${y(n)}H340`} stroke="#848889" strokeWidth=".8" strokeDasharray="2 4"/>)}
    <path d={`M0 ${y(28)}H340`} stroke="#f87842" strokeWidth="1" strokeDasharray="4 3"/>
    <path d={path+'V165H8Z'} fill={`url(#${id})`}/>
    <path d={path} stroke="currentColor" fill="none" strokeWidth="3" strokeLinejoin="round"/>
    <path d={`M${x(idx)} 4V153`} stroke="currentColor" opacity=".5"/>
    <circle cx={x(idx)} cy={y(values[idx])} r="9" fill="currentColor" opacity=".2"/>
    <circle cx={x(idx)} cy={y(values[idx])} r="5.2" fill="currentColor" stroke="#171a19" strokeWidth="2"/>
  </svg>
  <input type="range" aria-label="최근 한 시간 온도" aria-valuetext={values[idx]+'도'} min="0" max="12" value={idx} onChange={e=>onPick(Number(e.target.value))}/>
 </div>
}
