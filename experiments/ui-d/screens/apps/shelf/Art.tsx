import {useId} from 'react'
export function ObjectArt({n}:{n:number}){
 const p='fu'+useId().replace(/:/g,'')
 const ids=(key:string)=>'url(#'+p+key+')'
 const grad=(k:string,colors:string[],angle=false)=><linearGradient id={p+k} x2={angle?0:1} y2={angle?1:0}>{colors.map((c,i)=><stop key={i} offset={i/(colors.length-1)} stopColor={c}/>)}</linearGradient>
 const timber=ids('wood'),mid=ids('red'),light=ids('top'),black='#312626'
 return <svg viewBox="0 0 240 210" className="sh-object" aria-hidden>
 <defs>
  {grad('wood',['#6f341d','#b65f32','#da9352','#7b3923'])}
  {grad('red',['#923920','#cd4c20','#fa7740','#cf3b15'])}
  {grad('top',['#ffb35e','#fd7136','#ba381b'],true)}
  {grad('soft',['#ece9cd','#fff8e0','#dbc99e','#ad8f62'])}
  {grad('green',['#354535','#7d8c60','#a3aa78','#64754e'],true)}
  <radialGradient id={p+'shade'}><stop stopColor="#2d170e" stopOpacity=".32"/><stop offset="1" stopColor="#3d1c0e" stopOpacity="0"/></radialGradient>
  <radialGradient id={p+'glow'}><stop stopColor="#fffce1"/><stop offset="1" stopColor="#ecc785" stopOpacity="0"/></radialGradient>
  <pattern id={p+'grain'} width="4" height="4" patternUnits="userSpaceOnUse"><path d="M0 1H4M1 0V4" stroke="#371220" opacity=".19" strokeWidth=".4"/></pattern>
 </defs>
 <ellipse cx="120" cy="181" rx="112" ry="23" fill={ids('shade')}/>
 {n===0?<g>
  <path d="M65 105L42 171L48 173L83 110" fill="#69391f"/>
  <path d="M37 107Q37 100 55 103L177 108L199 176L190 177L158 126L43 125Z" fill={timber}/>
  <path d="M44 119L25 24L35 25L69 122L75 183L67 185Z" fill={timber}/>
  <path d="M27 32Q22 15 45 14L99 20Q109 19 116 42L133 100L60 109Z" fill={mid}/>
  <path d="M49 30Q44 18 57 18L108 22Q119 23 124 40L145 89L78 98Z" fill={light}/>
  <path d="M64 91Q80 83 115 83L186 89Q207 89 207 107L205 113L152 127L75 120L64 109Z" fill={mid}/>
  <path d="M64 98Q65 86 92 85L126 80L190 86Q203 87 207 96L156 109Z" fill={light}/>
  <path d="M60 115L154 123L210 109L206 120L174 127L184 190L174 191L151 133L63 125Z" fill={timber}/>
  <path d="M52 75L73 123M148 80L157 127M163 126L159 85" stroke="#512717" strokeWidth="7"/>
  <path d="M40 72Q33 68 45 63L146 69Q170 69 167 78L158 84L53 77Z" fill={timber}/>
  <path d="M46 64L146 68L163 74L146 76L41 69Z" fill="#cb824b"/>
  <path d="M35 23L67 102L158 111L207 104L206 111L154 126L69 115Z" fill={ids('grain')}/>
  <circle cx="66" cy="121" r="2" fill="#d9ac78"/><circle cx="156" cy="126" r="2" fill="#d9ac78"/>
 </g>:n===1?<g>
  <ellipse cx="120" cy="175" rx="62" ry="11" fill={black}/><ellipse cx="120" cy="171" rx="62" ry="12" fill={ids('green')}/>
  <path d="M111 168L115 70H126L129 168Q123 177 111 168" fill={timber}/>
  <circle cx="120" cy="89" r="88" fill={ids('glow')}/>
  <path d="M58 90L84 21Q119 10 156 21L182 90Z" fill={ids('soft')}/>
  {Array.from({length:22},(_,i)=><path key={i} d={`M${84+i*3.4} 21L${58+i*5.9} 90`} stroke="#b58858" strokeWidth="1.2" opacity=".54"/>)}
  <ellipse cx="120" cy="90" rx="62" ry="12" fill="#ffecab"/><ellipse cx="120" cy="87" rx="38" ry="8" fill="#fffada"/>
  <path d="M147 93v31" stroke={black}/><circle cx="147" cy="124" r="3" fill="#b38530"/>
 </g>:n===2?<g>
  {[40,165].map((x,i)=><g key={i} transform={'translate('+x+' 0)'}>
   <path d="M-5 68L-11 178H-4L9 75L34 166H40L20 62Z" fill={timber}/></g>)}
  <path d="M21 71L70 53L221 62L215 153L171 167L21 155Z" fill="#6f311c"/>
  <path d="M25 73L171 85V164L25 151Z" fill="#a65d36"/>
  <path d="M32 80L92 85V151L32 145Z" fill="#512919"/>
  {['#ffffed','#688880','#bd532d','#e6bb65','#f9e4b5','#627067'].map((c,i)=><path key={i} d={`M${35+i*8} ${92+(i%3)*5}v52l-6 -1V${92+(i%3)*5}Z`} fill={c} transform="translate(5 0)"/>)}
  <path d="M99 85L167 91V157L99 151Z" fill="#c17843"/>
  <circle cx="107" cy="116" r="3" fill="#49291f"/>
  <path d="M19 65L68 46L223 57L172 79Z" fill="#da955a"/>
  <path d="M19 65L172 79L223 57V65L172 86L19 73Z" fill={timber}/>
  {[0,1,2].map(i=><path key={i} d={`M${40+i*15} 63q-3 -19 7 -41q8 27 -1 41Z`} fill={ids('green')} transform={`rotate(${-35+i*33} 55 39)`}/>)}
  <path d="M43 44h30l-5 19H49Z" fill="#fbe9ce"/>
 </g>:<g>
  <path d="M65 75L44 172H51L80 76M152 70L183 168H192L168 66M110 74L104 186H114L125 64" fill={timber}/>
  <ellipse cx="119" cy="73" rx="81" ry="30" fill="#423321"/>
  <ellipse cx="119" cy="66" rx="82" ry="31" fill={ids('green')}/>
  <ellipse cx="119" cy="65" rx="81" ry="30" fill={ids('grain')}/>
  <ellipse cx="119" cy="62" rx="74" ry="24" fill="none" stroke="#ffe9cb" opacity=".54" strokeDasharray="2 2"/>
 </g>}
 </svg>
}
export function Streets(){
 return <svg className="sh-map" viewBox="0 0 345 260" preserveAspectRatio="xMidYMid slice" aria-hidden>
  <rect width="345" height="260" fill="#eee8da"/>
  <path d="M0 36Q74 66 99 42T227 27T359-9V31Q278 68 231 48T129 55T0 61Z" fill="#a7d7dc"/>
  <path d="M0 134L85 110L121 221L5 246M288 40L326 193L359 177L362 23" fill="#acd6b1"/>
  <g fill="none" stroke="#fffef7" strokeWidth="8">{Array.from({length:7},(_,i)=><path key={i} d={`M${i*64-23} 0l67 260M0 ${i*50+10}l345 -67`}/>)}</g>
  <path d="M197 0L256 260M0 219L345 138" fill="none" stroke="#fff7cf" strokeWidth="14"/>
  <text x="23" y="194" fontSize="11" fill="#345c43">중앙 공원</text>
 </svg>
}
export function Art({v}:{v:number}){
 return <div className={'sh-art sh-a'+v} aria-hidden>
  {v===0?<><ObjectArt n={1}/><ObjectArt n={0}/></>:v===1?<>{[0,1,2,3].map(n=><ObjectArt key={n} n={n}/>)}</>:<><Streets/><ObjectArt n={2}/></>}
 </div>
}
