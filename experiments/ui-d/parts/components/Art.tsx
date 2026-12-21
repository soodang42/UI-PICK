import {useId} from 'react'
export function Art({show,alt=false,poster=false}:{show:boolean,alt?:boolean,poster?:boolean}){
 const id=useId()
 const url=(n:string)=>'url(#'+id+n+')'
 if(poster&&show)return <svg className="lab-art" aria-hidden="true" viewBox="0 0 340 168">
  <defs>
   <linearGradient id={id+'ticket'} x2=".94" y2="1">
    <stop stopColor={alt?'#c7c3ff':'#ffb080'}/><stop offset="1" stopColor={alt?'#e9dcfe':'#ffd996'}/>
   </linearGradient>
  </defs>
  <path d="M0 0H340V119a8 8 0 0 0 0 16v33H0v-33a8 8 0 0 0 0-16Z" fill={url('ticket')}/>
  <g fill="#231d29" fontFamily="Arial,sans-serif">
    <text x="18" y="26" fontSize="10" letterSpacing="2.1" fontWeight="bold">SOUND CHECK</text>
    <text x="15" y="82" fontSize="55" fontWeight="900" letterSpacing="-3">15:30</text>
    <text x="18" y="106" fontSize="13" fontWeight="bold">{alt?'공간 미정   /   60분':'연습실 A   /   45분'}</text>
    <g transform="translate(260 64)" fill="none" stroke="#312033" strokeWidth=".85">
     {Array.from({length:44},(_,i)=><ellipse key={i} rx={alt?53:56} ry={alt?22:26} cx={alt?0:3} transform={'rotate('+i*(alt?4.1:3.3)+')'}/>)}
    </g>
    <path d="M9 127H331" stroke="#36242c" strokeDasharray="4 4" opacity=".65"/>
    {Array.from({length:38},(_,i)=><rect key={i} x={18+i*3.2} y="139" width={[1,2.5,1.6,.7,2][i%5]} height="17"/>)}
    <text x="319" y="152" textAnchor="end" fontSize="12" fontWeight="bold" letterSpacing="1.4">DEC 21　/　0{alt?2:1}</text>
  </g>
 </svg>
 return <svg className="lab-art" aria-hidden="true" viewBox="0 0 340 168" preserveAspectRatio="xMidYMid slice">
 <defs>
  <linearGradient id={id+'bg'} x2="1" y2=".85"><stop stopColor={show?'#252246':alt?'#f8dfbf':'#e9ede4'}/><stop offset="1" stopColor={show?'#432755':alt?'#dcb995':'#b8c9bd'}/></linearGradient>
  <linearGradient id={id+'metal'} x2=".95" y2=".2">{['#8a8e88','#f8f6e9','#c0c2b9','#fafbef','#a1a49b'].map((s,i)=><stop offset={i/4} stopColor={s} key={s}/>)}</linearGradient>
  <radialGradient id={id+'glass'} cx=".42" cy=".32">{['#4c6971','#1a2c35','#10121f','#184444','#0b1116'].map((s,i)=><stop offset={i/4} stopColor={s} key={s}/>)}</radialGradient>
  <pattern id={id+'texture'} width="3" height="3" patternUnits="userSpaceOnUse"><path d="M0 0l3 3" stroke="#fff" opacity=".1"/></pattern>
  <filter id={id+'blur'} x="-50%" width="200%" y="-100%" height="300%"><feGaussianBlur stdDeviation="5"/></filter>
 </defs>
 <rect width="340" height="168" fill={url('bg')}/>
 {show?<g>
   <circle cx="258" cy="82" r="55" fill="#fdb769"/>
   {Array.from({length:42},(_,i)=><path key={i} d={'M'+(i*8+6)+' 170v-'+(65+Math.sin(i/2)*18+Math.cos(i*.59)*26)} stroke={i%3?'#c08cfa':'#ff6b73'} strokeWidth="5"/>)}
   <text x="21" y="43" fill="white" fontFamily="Georgia" fontSize="27" fontStyle="italic">Stage {alt?'02':'01'}</text>
 </g>:<g>
   {poster&&<g fontFamily="Arial,sans-serif">
     <text x="169" y="116" fontSize="145" fontWeight="900" letterSpacing="-10" textAnchor="middle" fill="white" opacity=".65">{alt?'X6':'M35'}</text>
     <g fill={alt?'#533317':'#203729'} fontSize="10" fontWeight="bold" letterSpacing="1.5">
       <text x="15" y="19">LUMA</text>
       <text x="325" y="19" textAnchor="end">0{alt?2:1} / 02</text>
       <text x="15" y="156">{alt?'120 FILM':'35 MM'}</text>
     </g>
     <g fill="#17251c" opacity=".78">{Array.from({length:9},(_,i)=><rect key={i} x={254+i*8} y="150" width="5" height="6" rx="1"/>)}</g>
   </g>}
   <path d="M-10 146L251 -15h95L112 177H-10" fill="white" opacity=".21"/>
   <ellipse cx="176" cy="139" rx="104" ry="9" opacity=".28" filter={url('blur')}/>
   <g transform={poster&&alt?'translate(20 -8) rotate(6 170 88) scale(.88 1.05)':'rotate(-7 170 88)'}>
    {alt&&poster&&<path d="M139 40l13-22h45l10 22" fill={url('metal')} stroke="#30302d" strokeWidth="2"/>}
    <rect x="108" y="28" width="31" height="12" rx="3" fill="#242624"/><rect x="209" y="30" width="20" height="9" rx="3" fill={url('metal')}/>
    <rect x="83" y="36" width="175" height="97" rx="10" fill="#242626"/>
    <rect x="83" y="35" width="175" height="94" rx="9" fill={url('metal')}/>
    <rect x="83" y="62" width="175" height="60" rx="2" fill={alt?'#6d3b28':'#242728'}/>
    <rect x="83" y="62" width="175" height="60" fill={url('texture')}/>
    <rect x="95" y="43" width="28" height="14" rx="2" fill="#333636"/><rect x="99" y="46" width="20" height="8" fill="#111c27"/>
    <circle cx="134" cy="49" r="4" fill="#ec5028"/>
    <text x="235" y="53" textAnchor="end" fontSize="8" letterSpacing="1.6" fontWeight="bold" fill="#242629">LUMA</text>
    <circle cx="178" cy="93" r="48" fill="#000" opacity=".3" filter={url('blur')}/>
    {['#151613',url('metal'),'#121613','#41423d','#151714','#353b3a','#090e0e',url('glass')].map((fill,i)=><circle key={i} cx="177" cy="87" r={[47,46,43,39,37,31,30,25][i]} fill={fill}/>)}
    <circle cx="177" cy="87" r="41" stroke="#ffffff55" strokeWidth="2" strokeDasharray="1 3" fill="none"/>
    <circle cx="170" cy="78" r="6" fill="#fff" opacity=".21"/><circle cx="183" cy="92" r="3" fill="#aaccfe" opacity=".45"/>
    <rect x="230" y="69" width="17" height="46" rx="5" fill="#101213"/>
   </g>
 </g>}
 </svg>
}
