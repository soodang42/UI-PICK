import {useId} from 'react'
function random(i:number){const x=Math.sin(823.43*i+1294.6)*43566;return x-Math.floor(x)}
export function Envelope({sealed=false}:{sealed?:boolean}){
 const id='po'+useId().replace(/\W/g,'')
 const ref=(key:string)=>'url(#'+id+key+')'
 return <svg viewBox="0 0 370 329" className="po-envelope" aria-hidden="true">
  <defs>
    <linearGradient id={id+'body'} x2=".4" y2="1">
     <stop stopColor="#b41823"/><stop offset=".66" stopColor="#921320"/><stop offset="1" stopColor="#631120"/>
    </linearGradient>
    <linearGradient id={id+'paper'} x2=".03" y2="1">
     <stop stopColor="#fff6d9"/><stop offset=".8" stopColor="#e6d2ae"/><stop offset="1" stopColor="#ceb99b"/>
    </linearGradient>
    <linearGradient id={id+'flap'} x2=".73" y2="1">
     <stop stopColor="#e45446"/><stop offset=".47" stopColor="#ca3434"/><stop offset="1" stopColor="#a21b29"/>
    </linearGradient>
    <radialGradient id={id+'wax'} cx=".38" cy=".32" r=".78">
     <stop stopColor="#fee1a4"/><stop offset=".25" stopColor="#eab567"/><stop offset=".55" stopColor="#c78436"/><stop offset=".78" stopColor="#f8d383"/><stop offset="1" stopColor="#774121"/>
    </radialGradient>
    <filter id={id+'grain'}><feTurbulence baseFrequency=".7" numOctaves="3" type="fractalNoise"/></filter>
    <filter id={id+'shadow'} x="-.3" y="-.3" width="1.6" height="1.6"><feDropShadow dx="0" dy="4" stdDeviation="4" floodOpacity=".34"/></filter>
    <clipPath id={id+'clip'}><path d={sealed?'M22 101H348V307H22Z':'M22 101L169 14Q185 5 199 14L348 101V307H22Z'}/></clipPath>
  </defs>
  <g clipPath={ref('clip')}>
   <path d="M0 0H370V329H0Z" fill={ref('body')}/>
   {!sealed&&<g transform="rotate(-5 185 169)" filter={ref('shadow')}>
    <path d="M49 65H320V304H49Z" fill={ref('paper')}/>
    <path d="M56 72H313V297H56Z" stroke="#986c45" strokeWidth=".7" fill="none"/>
    <text x="80" y="131" fontSize="36" fontFamily="Georgia,serif" fontStyle="italic" fill="#713122" letterSpacing="-1.4">Dear, me</text>
    <path d="M81 153H287M81 173H287M81 193H287" stroke="#b9a486" strokeWidth=".8"/>
    <path d="M271 103C256 93 242 108 272 129C300 107 286 95 271 103Z" fill="#af2a2f"/>
   </g>}
   <path d="M22 101L190 230L22 307ZM348 101L179 230L348 307Z" fill={ref('flap')}/>
   <path d="M22 307L173 188Q184 181 197 189L348 307Z" fill={ref('flap')} stroke="#9f2730" strokeWidth=".7"/>
   {sealed&&<path d="M22 101L165 214Q183 228 200 216L348 101Z" fill={ref('flap')} filter={ref('shadow')}/>}
   <rect width="370" height="329" filter={ref('grain')} opacity=".37" style={{mixBlendMode:'soft-light'}}/>
  </g>
  <g filter={ref('shadow')} transform="translate(185 215)">
   <path d="M-39 5Q-42 -14 -29 -18Q-28 -29 -16 -31Q-8 -40 4 -36Q12 -39 25 -29Q36 -25 36 -12Q43 -5 37 8Q39 21 25 25Q14 41 -1 37Q-22 40 -28 27Q-41 24 -39 5" fill={ref('wax')}/>
   <circle r="27" fill={ref('wax')} stroke="#90511f" strokeWidth="2.5"/>
   <circle r="24" fill="none" stroke="#f8cb7e" strokeWidth="1.6"/>
   <path d="M-11 16Q3 8 9 -15M-1 9Q-14 7 -12 -4Q-1 -5 -1 9ZM5 3Q12 -9 18 -5Q16 6 5 3ZM5 -5Q-7 -10 -4 -16Q6 -13 5 -5ZM9 -10Q9 -19 16 -17Q17 -12 9 -10" fill="#a96431" stroke="#ffe3a8"/>
  </g>
 </svg>
}
export function Orbit({count}:{count:number}){
 const id='po'+useId().replace(/\W/g,'')
 return <svg viewBox="0 0 355 355" className="po-orbit" aria-hidden="true">
  <defs>
   <radialGradient id={id}><stop stopColor="#cedcfe"/><stop offset=".2" stopColor="#adc5ff" stopOpacity=".6"/><stop offset="1" stopColor="#7395f6" stopOpacity="0"/></radialGradient>
   <linearGradient x2=".7" y2="1" id={id+'dust'}><stop stopColor="#ffdaa1"/><stop offset=".58" stopColor="#cfc9ff"/><stop offset="1" stopColor="#566bff" stopOpacity=".25"/></linearGradient>
  </defs>
  <g transform="rotate(-25 178 178)">
   {Array.from({length:750},(_,k)=>{
     const a=random(k)*Math.PI*2,r=125+random(34*k)**3*53
     return <circle key={k} cx={178+Math.cos(a)*r} cy={178+Math.sin(a)*r} r={random(27*k)**3*1.4+.2} fill={k%4?'#d5d9ff':'#d6b08d'} opacity={random(72*k)*.86+.12}/>
   })}
   <circle cx="178" cy="178" r="128" fill="none" stroke={'url(#'+id+'dust)'} strokeWidth="1.4"/>
   <circle cx="178" cy="178" r="114" fill="none" stroke="#a9a0ff6e" strokeDasharray="1 6"/>
   <g transform={'rotate('+count%360+' 178 178)'}>
    <circle cx="178" cy="50" r="53" fill={'url(#'+id+')'}/>
    <path d="M161 50Q178 51 178 30Q178 49 195 50Q178 49 178 70Q178 50 161 50" fill="#fff3d7"/>
   </g>
  </g>
 </svg>
}
export function Postage({night}:{night:boolean}){
 const id='po'+useId().replace(/\W/g,'')
 return <svg className="po-stamp" viewBox="0 0 115 138" aria-hidden="true">
  <defs>
   <linearGradient id={id} x2=".2" y2="1"><stop stopColor={night?'#123766':'#87b8bd'}/><stop offset="1" stopColor={night?'#998fb2':'#f2c587'}/></linearGradient>
   <filter id={id+'noise'}><feTurbulence type="fractalNoise" baseFrequency=".5" numOctaves="3"/></filter>
  </defs>
  <path fill="#fffcdf" d="M4 4H111V134H4Z" stroke="#fffcdf" strokeWidth="6" strokeDasharray="5 4"/>
  <path fill={'url(#'+id+')'} d="M10 10H105V111H10Z"/>
  <circle cx={night?65:41} cy={night?44:58} r="23" fill={night?'#fff8d6':'#eb5e38'}/>
  <path fill={night?'#271f56':'#216366'} d="M10 89Q28 54 51 72L68 64L105 88V111H10Z"/>
  <path fill="#103657" d="M10 76Q37 99 54 91T105 72V111H10Z"/>
  <path d="M55 89L60 84Q77 77 86 82T104 82V111H10V90Z" fill="#4588a2"/>
  <path d="M15 96H52M49 100H96M29 105H78" stroke="#e7f8df"/>
  <path d="M68 45L70 89L87 89L82 45Z" fill="#fff9e3"/><path d="M64 45L76 32L87 44ZM69 60H84L85 67H69Z" fill="#a53925"/>
  <path d="M75 48H79V56H75Z" fill="#153450"/>
  <text x="16" y="32" fontFamily="Georgia" fontWeight="bold" fontSize="18" fill="#fff9e8">50</text>
  <text x="15" y="126" fontFamily="Georgia" fontSize="10" letterSpacing="1.2" fill="#114c53">SLOW POST</text>
  <rect width="115" height="138" filter={'url(#'+id+'noise)'} style={{mixBlendMode:'multiply'}} opacity=".25"/>
 </svg>
}
