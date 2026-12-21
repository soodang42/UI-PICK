import {useId} from 'react'
import {Search,MapPin} from 'lucide-react'
export function Item({n}:{n:number}){
 const suffix=useId().replace(/:/g,'')
 const id=(k:string)=>suffix+k
 const url=(k:string)=>'url(#'+id(k)+')'
 const grad=(k:string,colors:string[],x2=1,y2=1)=><linearGradient id={id(k)} x2={x2} y2={y2}>{colors.map((c,i)=><stop key={i} offset={i/(colors.length-1)} stopColor={c}/>)}</linearGradient>
 return <svg className="lf-item" aria-hidden viewBox="0 0 190 190">
 <defs>
  {grad('blue',['#5799fc','#1e53ce','#16348d'])}
  {grad('gold',['#fff6b4','#efb43e','#bd6a1c','#ffe7ad','#e39727'])}
  {grad('chrome',['#89878a','#f9ffff','#858797','#eff5f9','#9796a1','#f4f6fd'])}
  {grad('ivory',['#ffffff','#edf1ee','#bdc5c7'])}
  {grad('red',['#fb927b','#eb5644','#b0322a'])}
  {grad('yellow',['#fef5b9','#ffdf47','#ec9222'])}
  <pattern id={id('grain')} width="3" height="3" patternUnits="userSpaceOnUse"><path d="M0 0L3 3M3 0L0 3" stroke="#051d44" strokeWidth=".4" opacity=".3"/></pattern>
 </defs>
 {n===0?<g transform="rotate(-14 95 95)">
   <path d="M43 72V65Q44 13 95 15Q146 15 146 65V75" fill="none" stroke={url('blue')} strokeWidth="15"/>
   <path d="M40 69L48 109M148 68L141 109" stroke={url('chrome')} fill="none" strokeWidth="13"/>
   {[0,1].map(i=><g key={i} transform={i?'translate(190) scale(-1 1)':''}>
    <rect x="19" y="91" width="40" height="64" rx="18" fill="#193479"/>
    <rect x="26" y="88" width="45" height="70" rx="20" fill={url('blue')}/>
    <rect x="46" y="90" width="31" height="68" rx="15" fill="#172758"/>
    <rect x="48" y="90" width="27" height="68" rx="13" fill={url('grain')}/>
    <path d="M39 88V66" stroke="#244cb4" strokeWidth="14" strokeLinecap="round"/>
    <path d="M28 117L34 114V131L28 128" fill="#b4d8ff"/>
   </g>)}
   <path d="M56 41Q93 2 135 41" fill="none" stroke="#fff" strokeWidth="2.5" opacity=".35" strokeLinecap="round"/>
 </g>:n===1?<g transform="rotate(9 95 95)">
   <rect x="24" y="48" width="141" height="110" rx="13" fill="#541e1f"/>
   <rect x="27" y="38" width="137" height="108" rx="11" fill={url('red')}/>
   <rect x="30" y="34" width="128" height="93" rx="8" fill={url('yellow')}/>
   <rect x="35" y="31" width="116" height="79" rx="7" fill={url('ivory')}/>
   <path d="M40 39H148" stroke="#323b42" strokeWidth="6"/>
   <rect x="20" y="51" width="141" height="102" rx="11" fill={url('red')}/>
   <rect x="20" y="51" width="141" height="102" rx="11" fill={url('grain')}/>
   <rect x="26" y="57" width="129" height="90" rx="8" fill="none" stroke="#ffb49e" strokeDasharray="3 3"/>
   <path d="M173 86V117H120Q105 102 120 86Z" fill="#982423"/>
   <circle cx="129" cy="101" r="7" fill={url('gold')}/>
 </g>:n===2?<g transform="rotate(27 95 95)">
   <circle cx="80" cy="53" r="32" fill="none" stroke={url('chrome')} strokeWidth="7"/>
   <g transform="rotate(15 75 122)">
    <path d="M64 100L64 166L71 175L83 164L74 155L83 150L77 142L83 136L83 99" fill={url('gold')}/>
    <rect x="47" y="69" width="48" height="47" rx="19" fill={url('gold')}/>
    <circle cx="70" cy="82" r="8" fill="#785326"/>
    <path d="M69 110V163" stroke="#915d1b" strokeWidth="1.5"/>
   </g>
   <path d="M100 71L136 70L160 136L109 153L89 92Z" fill={url('blue')}/>
   <circle cx="110" cy="84" r="6" fill="#172645"/>
   <path d="M115 101L134 94M118 111L139 103M122 121L141 115" stroke="#e1fbff" strokeWidth="5"/>
   <path d="M55 74Q82 99 107 72" fill="none" stroke={url('chrome')} strokeWidth="6"/>
 </g>:<g transform="rotate(-11 95 95)">
   <path d="M95 21V154Q94 176 117 166Q127 161 126 150" stroke="#254346" strokeWidth="8" fill="none" strokeLinecap="round"/>
   <path d="M15 103Q23 32 95 30Q164 33 176 103Q145 78 124 103Q95 81 64 103Q43 82 15 103" fill={url('yellow')}/>
   <path d="M95 30Q65 57 64 103Q95 81 124 103Q125 58 95 30" fill="#ffe364"/>
   <path d="M95 30Q65 57 64 103M95 30Q125 58 124 103" stroke="#eca336" strokeWidth="2" fill="none"/>
 </g>}
 </svg>
}
export function RailMap(){
 return <svg className="lf-map" viewBox="0 0 330 275" aria-hidden preserveAspectRatio="xMidYMid slice">
 <rect width="330" height="275" fill="#e6edf5"/>
 <path d="M0 20Q87 154 210 105T330 120" stroke="#add0e5" strokeWidth="42" fill="none"/>
 <path d="M43 -5V81Q43 105 77 105H221L338 230" stroke="#ce703f" strokeWidth="8" fill="none"/>
 <path d="M-5 239L97 137Q130 105 172 105H239L285 63V-7" stroke="#1f846c" strokeWidth="8" fill="none"/>
 <path d="M102 287V195L193 104V34L257-10" stroke="#4464cb" strokeWidth="8" fill="none"/>
 {[ [43,45],[93,105],[193,105],[285,52],[102,232],[141,156],[238,106],[288,176],[46,189]].map(([x,y],i)=><circle key={i} cx={x} cy={y} r={i===2?11:6} fill="white" stroke="#314350" strokeWidth="3"/>)}
 </svg>
}
export function Art({v}:{v:number}){
 return <div className={'lf-art lf-a'+v} aria-hidden>
  {v===0?<><Item n={0}/><Search strokeWidth={2.3}/></>:v===1?<><RailMap/><MapPin/><Item n={2}/></>:<>{[1,2,3].map(i=><div key={i}><Item n={i}/></div>)}</>}
 </div>
}
