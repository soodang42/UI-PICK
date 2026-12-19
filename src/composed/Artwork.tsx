import {memo,useId} from 'react'
import type {Look} from './schema'

const steps=(n:number)=>Array.from({length:n},(_,i)=>i)
const noise=(n:number)=>Math.abs(Math.sin(n*732.51)*478.2)%1
function Ridge({y,seed,fill}:{y:number;seed:number;fill:string}){
 const points=steps(161).map(i=>[i*2,y+Math.sin(i*.045+seed)*15+Math.cos(i*.086-seed)*6+Math.sin(i*.26+seed)*2+noise(i)*1.7])
 return <polygon points={'0,368 '+points.join(' ')+' 320,368'} fill={fill}/>
}
export const ArtSurface=memo(function ArtSurface({look,variant=0}:{look:Look;variant?:number}){
 const id=useId().replace(/[^a-zA-Z0-9]/g,'')
 const paint=(s:string)=>'url(#'+id+s+')'
 const dark=look==='orbit'
 const shift=variant%3
 return <svg className="art-surface" data-look={look} style={variant?{filter:'hue-rotate('+variant*42+'deg)'}:undefined} viewBox="0 0 320 368" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
  <defs>
   <linearGradient id={id+'sky'} x2="0" y2="1">
    <stop stopColor="#7fa4bd"/><stop offset=".31" stopColor="#efcebb"/><stop offset=".56" stopColor="#ffba82"/><stop offset=".72" stopColor="#fbe1b2"/><stop offset="1" stopColor="#668b95"/>
   </linearGradient>
   <linearGradient id={id+'sea'} x2=".12" y2="1"><stop stopColor="#efc4a7"/><stop offset=".55" stopColor="#70969c"/><stop offset="1" stopColor="#193f50"/></linearGradient>
   <radialGradient id={id+'sun'}><stop stopColor="#fffbd8"/><stop offset=".45" stopColor="#ffe5ac" stopOpacity=".5"/><stop offset="1" stopColor="#ffc884" stopOpacity="0"/></radialGradient>
   <linearGradient id={id+'metal'} x2=".8" y2="1"><stop stopColor="#e4e4fb"/><stop offset=".24" stopColor="#787592"/><stop offset=".48" stopColor="#1c1a24"/><stop offset=".63" stopColor="#14151b"/><stop offset="1" stopColor="#555564"/></linearGradient>
   <radialGradient id={id+'glow'}><stop stopColor="var(--co-accent)" stopOpacity=".65"/><stop offset="1" stopColor="var(--co-accent)" stopOpacity="0"/></radialGradient>
   <linearGradient id={id+'leaf'} x2=".8" y2="1"><stop stopColor="#fff" stopOpacity=".75"/><stop offset=".42" stopColor="var(--co-accent)"/><stop offset="1" stopColor="var(--co-ink)"/></linearGradient>
   <filter id={id+'grain'} x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".64" numOctaves="3" stitchTiles="stitch"/></filter>
  </defs>
  {look==='horizon'?<>
   <rect width="320" height="368" fill={paint('sky')}/>
   <circle cx="202" cy="203" r="119" fill={paint('sun')}/>
   <circle cx={202-shift*48} cy={203+shift*11} r="38" fill="#fffbe0"/>
   <g fill="none" stroke="#493c3f" strokeWidth="1.1" strokeLinecap="round">
    {[[54,155,1],[69,147,.65],[86,151,.46],[249,178,.45]].map(([x,y,k])=><path key={x} transform={'translate('+x+' '+y+') scale('+k+') rotate(-15)'} d="M-7 -3Q-2 -3 0 1Q2 -3 7 -3"/>)}
   </g>
   <Ridge y={227} seed={3} fill="#ce8b79"/><Ridge y={242} seed={1.8} fill="#9b7480"/><Ridge y={251} seed={.8} fill="#626379"/>
   <rect y="258" width="320" height="110" fill={paint('sea')}/>
   {steps(84).map(i=><rect key={i} x={200+(noise(i)-.5)*(18+i*.7)} y={259+i*.91} height={noise(i+4)+.25} width={3+noise(20+i)*18} rx="1" fill="#fff4cb" opacity={1-i/92}/>)}
   <path fill="#344c60" d="M0 197Q34 207 64 244L104 265L151 274H0M320 228L300 235L267 267L240 278H320"/>
   <path fill="#162f40" d="M0 242L24 256L65 285L116 296L48 299L0 309M320 250L291 270L269 302L229 318L320 314Z"/>
   {steps(80).map(i=>{
    const right=i>43,x=right?320-(i-44)*1.5:i*1.62,h=(right?40-(i-44):60-i)*(.4+noise(i)*.75),y=right?280+(i-44)*.72:251+i*.96
    return <path key={i} fill="#162f40" transform={'translate('+x+' '+y+') scale('+h/45+')'} d="M0 -42L-3 -24L-1 -26L-5 -12L-2 -14L-7 4H7L2 -14L5 -12L1 -26L3 -24Z"/>
   })}
   <g style={{transform:"translate(calc(115px + var(--passed,0) * 95px),284px)"}}><path fill="#fffae6" d="M0 0V-23L-10 0M2 0V-17L7 0"/><path fill="#223345" d="M-12 1H10L6 5H-8Z"/><path fill="#f8faf2" opacity=".4" d="M-7 7H5L0 20Z"/></g>
  </>:dark?<>
   <rect width="320" height="368" fill="#101114"/>
   <circle cx="160" cy="180" r="166" fill={paint('glow')} opacity=".38"/>
   <circle cx="160" cy="179" r="117" fill={paint('metal')}/>
   <circle cx="160" cy="179" r="113" fill="#131419"/>
   {steps(120).map(i=><path key={i} transform={'rotate('+i*3+' 160 179)'} d={'M160 73v'+(i%10===0?13:5)} stroke={i%10===0?'#fff':'#84878f'} opacity={i%10===0?1:.56} strokeWidth={i%10===0?2:1}/>)}
   <circle cx="160" cy="179" r="128" fill="none" stroke="var(--co-accent)" strokeWidth="5" strokeDasharray="804.25" style={{strokeDashoffset:'calc(-804.25 * var(--passed,0))'}} transform="rotate(-90 160 179)" strokeLinecap="round"/>
   <circle cx="160" cy="51" r="6" fill="white" stroke="var(--co-accent)" strokeWidth="3" style={{transformOrigin:'160px 179px',transform:'rotate(calc(360deg * var(--passed,0)))'}}/>
  </>:look==='bloom'?<>
   <rect width="320" height="368" fill="var(--co-wash)"/>
   <g transform={'translate(165 275) rotate('+variant*28+')'}>{steps(17).map(i=><ellipse key={i} cx="0" cy="-65" rx="39" ry="85" transform={'rotate('+i*360/17+')'} fill={paint('leaf')} opacity=".65"/>)}</g>
   <circle cx="165" cy="244" r="29" fill="var(--co-accent)"/>
  </>:look==='contour'?<>
   <rect width="320" height="368" fill="var(--co-ink)"/>
   {steps(52).map(i=><path key={i} d={'M-10 '+(146+i*5)+' C90 '+(390-i*3)+' 192 '+(64+i*3)+' 330 '+(190+i*4)} stroke="var(--co-accent)" strokeWidth="1.25" fill="none"/>)}
  </>:<>
   <rect width="320" height="368" fill="var(--co-accent)"/>
   <g transform={'translate(248 285) rotate('+variant*10+')'}>{steps(28).map(i=><rect key={i} x="-8" y="-157" width="16" height="99" rx="8" fill="var(--co-on)" transform={'rotate('+i*360/28+')'}/>)}</g>
  </>}
  <rect width="320" height="368" filter={paint('grain')} opacity={dark?.05:.115} style={{mixBlendMode:'multiply'}}/>
 </svg>
})
