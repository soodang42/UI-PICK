import {useId} from 'react'
export function Art({v}:{v:number}){
 const id=useId().replace(/[^a-zA-Z0-9]/g,'')
 const fill=(field:string)=>'url(#'+id+field+')'
 return <svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" viewBox="0 0 320 250" aria-hidden="true">
 <defs>
  <linearGradient id={id+'top'} x1="0" x2=".9" y1="0" y2=".9"><stop stopColor="#fff7d8"/><stop offset="1" stopColor="#f0b078"/></linearGradient>
  <linearGradient id={id+'side'} x1="0" x2="1" y1="0" y2=".3"><stop stopColor="#d78c51"/><stop offset="1" stopColor="#a95c34"/></linearGradient>
  <linearGradient id={id+'front'} x1=".2" x2=".8" y1="0" y2="1"><stop stopColor="#ffda9a"/><stop offset="1" stopColor="#eb9f64"/></linearGradient>
  <linearGradient id={id+'door'} x1="0" x2=".8" y1="0" y2="1"><stop stopColor="#4f6876"/><stop offset="1" stopColor="#293842"/></linearGradient>
  <linearGradient id={id+'ticket'} x1="0" x2="1" y1="0" y2=".3"><stop stopColor="#fffef8"/><stop offset="1" stopColor="#e6eeff"/></linearGradient>
  <linearGradient id={id+'blue'} x1=".1" x2=".7" y1="0" y2="1"><stop stopColor="#7797ff"/><stop offset="1" stopColor="#183be6"/></linearGradient>
  <radialGradient id={id+'shadow'}><stop stopColor="#3d1910" stopOpacity=".32"/><stop offset="1" stopColor="#3d1910" stopOpacity="0"/></radialGradient>
  <g id={id+'parcel'}>
   <ellipse cx="157" cy="205" rx="139" ry="34" fill={fill('shadow')}/>
   <path d="M49 75L140 30Q143 28 150 30L274 63L180 111Z" fill={fill('top')}/>
   <path d="M49 75L180 111L180 228L53 190Q49 189 49 184Z" fill={fill('front')}/>
   <path d="M180 111L274 63L274 176Q274 182 270 184L180 228Z" fill={fill('side')}/>
   <path d="M49 75L180 111L274 63" stroke="#693207" strokeOpacity=".35" fill="none"/>
   <path d="M98 88L188 41L215 47L124 96V130L118 127L114 128L107 124L98 124Z" fill="#ca4315"/>
   <path d="M98 88L188 41L215 47L124 96Z" fill="#ff6529"/>
   <path d="M208 91L81 59 M180 112V227" stroke="#723e18" strokeOpacity=".36" fill="none"/>
   <g transform="matrix(1 .29 0 1 62 126)">
    <rect width="87" height="49" rx="3" fill="#fffdf6"/>
    <path d="M7 7H39M7 12H51M7 17H33" stroke="#594031" strokeWidth="1.6"/>
    {Array.from({length:25},(_,i)=><rect key={i} x={8+i*2.87} y="23" width={[1,2,.8,1.7,1.1][i%5]} height={i%3===2?20:17} fill="#432b24"/>)}
    <circle cx="71" cy="12" r="6" fill="#ff6529"/>
   </g>
   <g transform="matrix(1 -.49 0 1 222 164)" fill="#5b2e1d"><path d="M0 21H36V24H0ZM3 0L9 -7L15 0H11V17H7V0ZM21 0L27 -7L33 0H29V17H25V0Z"/></g>
   <path d="M65 192L168 223M187 223L267 183" stroke="#fff" opacity=".42"/>
  </g>
 </defs>
 {v===0?<><ellipse cx="160" cy="138" rx="142" ry="64" transform="rotate(-16 160 138)" stroke="#e76c38" opacity=".39" strokeDasharray="4 5" fill="none"/>
 <use href={'#'+id+'parcel'}/><g transform="translate(244 55) rotate(11)"><circle r="31" fill="#94360a" opacity=".23" cy="5"/><circle r="31" fill="#f34f19"/><circle r="27" fill="none" stroke="#ffd7b7" strokeWidth="1" strokeDasharray="1 3"/><path d="M-13 -1L-4 9L14 -11" stroke="white" fill="none" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round"/></g>
 <path d="M44 21L47 32L59 35L47 38L44 49L41 38L29 35L41 32ZM291 177L293 184L300 186L293 188L291 195L289 188L282 186L289 184Z" fill="#ff722d"/></>:v===1?
 <g transform="translate(30 25)">
 <path d="M53 4H223L254 18V193L222 178H53Z" fill="#14222a"/>
 <rect x="22" y="18" width="232" height="176" rx="6" fill="#0f1a20"/>
 {Array.from({length:12},(_,i)=>{
   const x=27+i%3*74.8,y=24+Math.floor(i/3)*41.5
   return <g key={i} transform={'translate('+x+' '+y+')'}>
    <rect width="72" height="39" rx="3" fill={i===4?'#f4c562':fill('door')}/>
    <rect x="6" y="6" width="9" height="2" rx="1" fill={i===4?'#fff8ac':'#b0d0dc'}/>
    <rect x="60" y="16" width="6" height="10" rx="2" fill="#0c2024"/>
   </g>
 })}
 <g transform="translate(69 41) scale(.47)"><use href={'#'+id+'parcel'}/></g>
 <path d="M102 65L68 46V93L102 105Z" fill="#ffcd73" stroke="#ffe79d" strokeWidth="2"/>
 <rect x="221" y="159" width="51" height="51" rx="15" fill="#affacf"/><path d="M236 184L243 191L258 175" stroke="#153231" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" fill="none"/>
 </g>:<g>
 <g transform="rotate(13 160 125)"><rect x="62" y="37" rx="22" width="202" height="151" fill={fill('blue')}/><path d="M77 72H251" stroke="#fafeff" strokeWidth="4" strokeDasharray="7 9"/></g>
 <g transform="rotate(-10 160 125)">
 <path d="M64 61H240Q254 61 254 75V147A11 11 0 0 0 254 169V198Q254 211 240 211H64Q50 211 50 198V169A11 11 0 0 0 50 147V75Q50 61 64 61Z" stroke="#c7d5fc" fill={fill('ticket')}/>
 <text x="68" y="103" fill="#1d40d2" fontSize="26" fontWeight="900" fontFamily="Arial">PICK UP</text>
 <path d="M71 119H145M71 131H173" stroke="#b3c2e4" strokeWidth="5" strokeLinecap="round"/>
 <path d="M69 158H237" stroke="#9daecf" strokeDasharray="4 4"/>
 {Array.from({length:50},(_,i)=><rect key={i} x={71+3.3*i} y={173} width={[1,2.4,1.2,.8,2][i%5]} height="22" fill="#1b2b54"/>)}
 </g>
 <g transform="translate(159 -2) scale(.5)"><use href={'#'+id+'parcel'}/></g></g>}
 </svg>
}
