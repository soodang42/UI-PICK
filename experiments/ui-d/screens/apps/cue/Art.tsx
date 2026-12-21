import {useId} from 'react'

function Stage(){
 const id='cue'+useId().replace(/\W/g,'')
 const paint=(name:string)=>'url(#'+id+name+')'
 return <svg aria-hidden width="100%" height="100%" viewBox="0 0 390 212" preserveAspectRatio="xMidYMid slice" style={{display:'block',background:'#111020'}}>
  <defs>
   <linearGradient id={id+'sky'} x2="0" y2="1">
    <stop stopColor="#100f28"/><stop offset=".36" stopColor="#343676"/><stop offset=".72" stopColor="#9277bc"/><stop offset=".95" stopColor="#ffbcaa"/>
   </linearGradient>
   <linearGradient id={id+'floor'} x2="0" y2="1">
    <stop stopColor="#131024"/><stop offset=".4" stopColor="#3e325c"/><stop offset="1" stopColor="#100f1e"/>
   </linearGradient>
   <linearGradient id={id+'velvet'}>
    <stop stopColor="#0c0a1c"/><stop offset=".45" stopColor="#422858"/><stop offset=".65" stopColor="#372047"/><stop offset="1" stopColor="#190e2d"/>
   </linearGradient>
   <linearGradient id={id+'beam'} x2="0" y2="1">
    <stop stopColor="#ffedc1" stopOpacity=".96"/><stop offset=".16" stopColor="#ffc77a" stopOpacity=".6"/><stop offset="1" stopColor="#ffdf96" stopOpacity=".14"/>
   </linearGradient>
   <radialGradient id={id+'halo'}>
    <stop stopColor="#fff2b5"/><stop offset=".24" stopColor="#ffcb89" stopOpacity=".67"/><stop offset="1" stopColor="#ffbf98" stopOpacity="0"/>
   </radialGradient>
   <filter id={id+'blur'}><feGaussianBlur stdDeviation="3"/></filter>
   <filter id={id+'grain'}><feTurbulence baseFrequency=".8" numOctaves="2" stitchTiles="stitch"/></filter>
  </defs>
  <path d="M0 0H390V157H0Z" fill={paint('sky')}/>
  {Array.from({length:110},(_,i)=><circle key={i} cx={i*73%370} cy={18+(i*i*7)%103} r={i%4===0?.85:.42} fill="#fff8dc" opacity={.4+.1*(i%6)}/>)}
  <circle cx="226" cy="86" r="84" fill={paint('halo')} opacity=".7"/>
  <circle cx="226" cy="86" r="30" fill="#ffebc4"/>
  <path d="M140 84l61-3 14 3 30 1zm66 19 53-4 30 3zm-132 7 57-5 55 3zm133 5 91-5 25 4z" fill="#ffe9fa" opacity=".53"/>
  <path d="M0 128L55 101 90 117 125 110 168 134 216 121 241 126 296 104 334 115 390 92V146H0Z" fill="#6c5584"/>
  <path d="M0 120L107 142 141 130 193 142 239 136 315 114 390 129V160H0Z" fill="#493460"/>
  {Array.from({length:43},(_,i)=><g transform={'translate('+(i*9)+' '+(130+i*23%14)+')'} key={i}>
   <rect width={5+i%5} height="26" fill="#302447"/><path d="M2 4h2m-2 3h1" stroke="#ffc585" opacity={i%3?.95:.25}/>
  </g>)}
  <path d="M0 153H390V212H0Z" fill={paint('floor')}/>
  <path d="M0 163H390M0 171H390M0 184H390M0 202H390" stroke="#746392" opacity=".5"/>
  {Array.from({length:21},(_,i)=><path key={i} d={'M'+i*20+' 155l'+(i-10)*16+' 57'} stroke="#0f0e23" opacity=".56"/>)}
  <path d="M0 155H239v9H0Z M0 165H251v7H0Z M0 173H265v8H0Z" fill="#110d21"/>
  <path d="M0 155H239M0 165H251M0 173H265" stroke="#e4a788" strokeWidth="1.4"/>
  {[1,-1].map(side=><g key={side} transform={side<0?'translate(390 0) scale(-1 1)':''}>
   <path d="M61 17l33 1 75 142H55Z" fill="#af9aff" opacity=".21" filter={paint('blur')}/>
   <path d="M110 14l13-2 103 151-103-4z" fill={paint('beam')} filter={paint('blur')}/>
   <path d="M113 17l8-3 98 147-94-1z" fill={paint('beam')} opacity=".6"/>
   <ellipse cx="163" cy="156" rx="68" ry="5" fill={paint('halo')}/>
   <ellipse cx="151" cy="184" rx="120" ry="9" fill={paint('halo')} opacity=".54"/>
   <g fill="#17132c" stroke="#161325">
    <path d="M101 154h8l-3-17V88h-2v49zm-4-78h16l-8-7zM102 91h6l2-3h-10z"/>
    <path d="M99 77h12l-2 11h-8z" fill="#ffd6a0" strokeWidth="1.7"/>
    <circle cx="105" cy="82" r="21" fill={paint('halo')} stroke="none"/>
   </g>
   <path d="M0 -6H43L38 111 60 189H0Z" fill="#0f0b20"/>
   {[0,1,2,3,4].map(i=><path key={i} d={'M'+(i*15-12)+' 0h24q-3 60 -'+(i*7)+' 109l'+(i*4+1)+' 76-22 4z'} fill={paint('velvet')}/>)}
   <path d="M0 116q37 1 53-13M0 120q37 1 53-13" stroke="#d39165" strokeWidth="2"/>
   <path d="M50 109l5 18m-7-18 2 22" stroke="#e4ac6e" strokeWidth="1.5"/>
   <path d="M0 0H195V8Q117 12 0 38" fill="#100c23"/>
   <path d="M0 0h148Q100 49 0 57Z" fill="#211433"/>
   <path d="M0 50Q96 43 143 0Q100 40 0 40M0 32Q56 29 119 0Q47 18 0 16" fill="#432850"/>
   <path d="M0 56Q103 45 148 0" stroke="#a67064" fill="none"/>
   <g transform="translate(110 6) rotate(-26)">
    <rect width="16" height="18" rx="3" fill="#100c1c"/><ellipse cx="8" cy="17" rx="8" ry="3" fill="#fff6d0"/>
    <circle cx="8" cy="18" r="19" fill={paint('halo')}/>
   </g>
  </g>)}
  <g fill="#161124">
   <path d="M117 132h35v4h-35zm0 6h35v4h-35zm-2 6h39v4h-39zM119 130h2v25h-2zm29 0h2v25h-2z"/>
   <path d="M177 155l4-18-5-1 5-24 5-3 1-4h4l1 4 5 2 3 17-4 1-3-13 1 13 3 10-4 1 2 12 5 2v1h-9l-4-18-6 18z"/>
   <path d="M185 107q-7 0-5-7t10-6l4 3-1 5 2 2-2 1v3h-6l-6 9z"/>
   <path d="M199 126v15m-3-7h6" stroke="#161124" strokeWidth="2"/>
   <rect x="192" y="136" width="16" height="15" rx="2"/>
   <path d="M177 156l-16 6h13l18-6z" opacity=".7"/>
  </g>
  <path d="M0 0H390V210H0Z" filter={paint('grain')} opacity=".065"/>
 </svg>
}

// A stylised level display for the rehearsal simulation. No microphone input.
export function Wave(){
 const id='levels'+useId().replace(/\W/g,'')
 return <svg aria-hidden viewBox="0 0 320 100" width="100%" height="100%" preserveAspectRatio="none">
  <defs><linearGradient id={id}><stop stopColor="#3dbeb3"/><stop offset=".74" stopColor="#c2ff8c"/><stop offset=".74" stopColor="#52615e"/></linearGradient></defs>
  {[0,1,2,3,4].map(i=><path key={i} d={'M0 '+(i*18+13)+'h320'} stroke="#34413d" strokeDasharray="2 3"/>)}
  {Array.from({length:81},(_,i)=><path key={i} d={'M'+i*4+' 0v'+(i%5?3:7)} stroke="#82988e" strokeWidth=".8"/>)}
  <path d={Array.from({length:106},(_,i)=>{
   const amp=3+Math.abs(Math.cos(i*.72)*Math.sin(i*.31)*Math.cos(i*.091))*37
   return 'M'+(i*3+2)+' '+(50-amp)+'v'+2*amp
  }).join('')} stroke={'url(#'+id+')'} strokeWidth="1.9" strokeLinecap="round"/>
  <path d="M229 0h16l-8 9zM236 7h2v93h-2z" fill="#fd866a"/>
 </svg>
}

export function Art({v}:{v:number}){
 if(v===0)return <Stage/>
 if(v===2)return <div style={{width:'100%',height:'100%',padding:'20% 4%',background:'#101919'}}><Wave/></div>
 return <svg aria-hidden viewBox="0 0 360 250" width="100%" height="100%" preserveAspectRatio="xMidYMid slice">
  <rect width="360" height="250" fill="#a83127"/>
  <g transform="rotate(-12 172 118)">
   <rect x="86" y="23" width="198" height="260" fill="#cfb383"/>
   <rect x="80" y="17" width="198" height="260" fill="#fff8e5"/>
   <path d="M98 44h160m-160 6h160M111 97h135" stroke="#33241b" strokeWidth="1.5"/>
   <circle cx="174" cy="73" r="17" fill="#bb382d"/>
   <circle cx="184" cy="68" r="14" fill="#fff8e5"/>
   <path d="M100 171L249 168" stroke="#ffcb4b" strokeWidth="13"/>
   {[0,1,2,3,4,5,6,7].map(i=><path key={i} d={'M101 '+(116+i*18)+'h17m11 0h'+(108-(i*25)%51)} stroke="#372820" strokeWidth="3"/>)}
   <path d="M237 17h21v59l-11-11-10 11z" fill="#e04431"/>
   <path d="M92 157l14 12-14 12" stroke="#b53824" strokeWidth="4" fill="none"/>
  </g>
 </svg>
}
