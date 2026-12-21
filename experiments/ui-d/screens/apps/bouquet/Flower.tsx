import {useId} from 'react'
const hue=[['#FED4CC','#E87978','#B4464D','#FFE69F'],['#FFEDB3','#F2AC33','#B35D28','#663522'],['#FBEFFD','#C695D9','#65418A','#FFCB70'],['#FFFBF2','#EDE7D7','#ABBBA4','#EBB655']]
const mes=(n:number)=>Array.from({length:n},(_,i)=>i)
function Bloom({i=0,token}:{i:number,token:string}){
 const petals=[8,12,6,13][i]
 const petal=['M0 0C-11-6-27-25-21-40C-17-51-12-46-6-49C2-52 8-47 12-47C28-42 15-15 0 0','M0 0Q-19-44-5-52L-2-50L2-53Q16-43 0 0','M0 1C-7-7-33-30-19-41Q-12-49-2-45Q11-53 17-46C34-30 9-8 0 1','M0 0Q-18-49-3-52C11-57 9-27 0 0'][i]
 return <g>
  {mes(i===0?3:2).map(l=><g key={l} transform={'rotate('+l*23+') scale('+(1-l*(i===0?.25:.21))+')'}>
   {mes(petals).map(k=><g key={k} transform={'rotate('+(k*360/petals+3*Math.sin(k*3+l))+') scale('+(1+.1*Math.cos(k+l))+' '+(.97+.085*Math.sin(k*5+l))+')'}>
    <path d={petal} stroke={hue[i][2]} strokeOpacity=".18" strokeWidth=".58" fill={'url(#'+token+'p'+i+')'}/>
    <path d="M0-9Q-6-31-2-42M2-10Q5-27 3-39" fill="none" stroke="#FFF" strokeOpacity=".41" strokeWidth=".65"/>
   </g>)}
  </g>)}
  <circle r="11" fill={hue[i][3]}/>{mes(48).map(k=><circle key={k} cx={Math.sqrt(k)*1.49*Math.cos(k*2.4)} cy={Math.sqrt(k)*1.49*Math.sin(k*2.4)} fill={k%3===0?'#FFDC76':i===1?'#66331C':'#BB761B'} r={k%5===0?1.6:1.1}/>)}
 </g>
}
function Leaf({x,y,r,z=1}:{x:number,y:number,r:number,z?:number}){
 return <g transform={'translate('+x+' '+y+') rotate('+r+') scale('+z+')'}>
  <path d="M0 4Q-18-33 7-68Q36-22 0 4" fill={r%2===1?'#3F7850':'#73935B'}/>
  <path d="M0 2L7-63M3-20L-4-35M4-33L14-47" stroke="#BDD29A" strokeWidth="1" fill="none"/>
 </g>
}
export function Flower({kind=0,mode=0}:{kind?:number,mode?:number}){
 const uid='floral'+useId().replace(/[^a-z0-9]/gi,'')
 const bunch=[[100,100,-20,.8,0],[191,66,3,.84,0],[246,115,12,.65,3],[130,53,-5,.52,3],[147,115,18,.68,0],[211,137,-15,.76,0],[90,144,10,.52,3],[158,167,0,.6,3]]
 return <svg className="fbr-flowers" aria-hidden viewBox={mode===1?'0 0 140 140':mode===2?'0 0 340 178':'0 0 340 320'} xmlns="http://www.w3.org/2000/svg">
  <defs>{hue.map((p,i)=><linearGradient key={i} id={uid+'p'+i} x1=".35" y1="0" x2=".6" y2="1"><stop stopColor={p[0]}/><stop offset=".5" stopColor={p[1]}/><stop offset="1" stopColor={p[2]}/></linearGradient>)}</defs>
  {mode===1?<g transform="translate(71 71) rotate(-13) scale(1.14)"><Bloom token={uid} i={kind}/></g>:mode===2?<g>
   <path d="M12 169Q176 144 234 49M289 85Q209 148 67 178M54 95Q78 143 268 166" fill="none" stroke="#557449" strokeWidth="3"/>
   <Leaf x={180} y={118} r={-28}/><Leaf x={87} y={126} r={8}/><Leaf x={129} y={134} r={-58}/><Leaf x={232} y={137} r={55}/><Leaf x={275} y={102} r={60}/>
   {[[60,96,.9],[233,57,.84],[131,122,.64],[286,84,.72],[191,118,.65]].map(([x,y,s],i)=><g key={i} transform={'translate('+x+' '+y+') scale('+s+')'}><Bloom token={uid} i={i===2||i===3?3:kind}/></g>)}
  </g>:<>
   <path d="M99 221L40 109L66 89L88 80L128 28L179 34L236 30L300 98L224 232Z" fill="#E3BF95"/>
   {bunch.map(([x,y,r],i)=><path key={i} d={'M'+x+' '+y+'L'+(168+i*1.4)+' 236 L'+(172+r*1.16)+' '+(294+(i%3)*8)} stroke={i%2?'#647E47':'#476D45'} strokeWidth="4" fill="none"/>)}
   {[[109,117,-54],[88,136,-65],[166,82,-30],[203,100,48],[237,150,56],[106,138,228],[230,137,127],[183,150,14],[172,164,-39],[113,101,-26],[221,91,23],[117,149,-57]].map(([x,y,r],i)=><Leaf key={i} x={x} y={y} r={r} z={i%2?.85:1.08}/>)}
   <path d="M62 144L142 276L208 272L282 140L231 165L131 184Z" fill="#FDF4E3"/>
   <path d="M85 160L149 273L203 262L215 250L126 167Z" fill="#F0D7B9"/>
   <path d="M144 257L210 265L267 158L222 174L168 223Z" fill="#FFE4C5"/>
   <path d="M91 178L147 247L168 226L185 257L200 265M196 252L223 185" fill="none" stroke="#DAB58C" strokeWidth="1.3"/>
   <path d="M137 238L217 228L211 245L144 252Z" fill="#6A7450"/>
   <path d="M178 240Q115 193 115 233T178 240Q237 193 236 227T178 240M176 239Q144 263 130 292M180 240Q202 261 202 285" fill="none" stroke="#424E2E" strokeWidth="5"/>
   {bunch.map(([x,y,r,s,j],i)=><g key={i} transform={'translate('+x+' '+y+') rotate('+r+') scale('+s+')'}><Bloom token={uid} i={j||kind}/></g>)}
  </>}
 </svg>
}
