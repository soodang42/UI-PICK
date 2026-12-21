import {useId} from 'react'
export const pieces=['포플린 셔츠','바시티 저지','리브 가디건','플리츠 스커트','워시드 데님','울 트라우저']
const inks=['#aec7dd','#fbea67','#b42b33','#404655','#6885a6','#514a44']
export function Cloth({n}:{n:number}){
 const p='co'+useId().replace(/\W/g,'')
 const ref=(s:string)=>'url(#'+p+s+')'
 const jacket='M78 14L58 21L42 28Q34 33 32 44L9 136Q6 140 13 146L9 161L35 168L39 152Q46 148 46 140L54 101L52 170Q100 187 148 170L146 101L154 139Q154 148 161 152L166 168L192 161L187 146Q195 140 191 134L168 43Q165 30 155 26L124 14Z'
 const tee='M73 15L36 30L4 78L36 96L48 80L47 169Q100 176 153 169L152 79L163 96L196 78L163 30L126 15Q99 35 73 15Z'
 const skirt='M55 18Q100 23 145 18L152 55L182 157Q101 180 18 158L47 53Z'
 const pants='M51 9Q102 15 149 9Q159 44 158 68L172 189L112 192L100 74L88 192L28 189L42 68Q41 43 51 9Z'
 const shape=[jacket,tee,jacket,skirt,pants,pants][n]
 const light=n===0||n===1
 const stitch=n===4?'#e7bc8c':light?'#6886a1':'#221b20'
 return <svg className="co-cloth" viewBox="0 0 200 200" role="img" aria-label={pieces[n]}>
  <defs>
    <clipPath id={p+'clip'}><path d={shape}/></clipPath>
    <linearGradient id={p+'fold'} x1="0" x2="1" y2=".04">
      {['#281f1e4a','#fff7e941','#170e1339','#fff8ee33','#0003','#0608221a','#faf2ec3d','#00000018','#fffafa18','#0d12182b','#fff7e72e','#00000031','#fff7e63d','#0001','#0006','#fff8ed30','#15121a61'].map((k,i)=><stop key={k} offset={i/16} stopColor={k}/>)}
    </linearGradient>
    <linearGradient id={p+'hem'} x1="0" y1="0" x2=".1" y2="1"><stop stopColor="#fff7f032"/><stop offset=".6" stopColor="#0000"/><stop offset=".95" stopColor="#140d2333"/><stop offset="1" stopColor="#f5ede730"/></linearGradient>
    <pattern id={p+'weave'} patternUnits="userSpaceOnUse" width={n===0?5:2.6} height="5" patternTransform={n===4?'rotate(-43)':'rotate(2)'}>
      <path d="M.3 0V5" stroke={n===0?'#f6fbff':'#161625'} strokeWidth={n===0?1:.6} opacity={n===0?.89:.25}/>
      <path d="M1.3 0V5" stroke="#fffafa" strokeWidth=".45" opacity=".32"/>
    </pattern>
    <filter id={p+'grain'}><feTurbulence type="fractalNoise" baseFrequency=".65" numOctaves="3" seed={n+4}/></filter>
    <linearGradient id={p+'pleat'} x1="0" x2="1" y2=".1"><stop stopColor="#0009"/><stop offset=".18" stopColor="#ffffff30"/><stop offset=".79" stopColor="#ffffff0a"/><stop offset="1" stopColor="#04040799"/></linearGradient>
  </defs>
  <path d={shape} fill={inks[n]} stroke="#130d2028"/>
  <g clipPath={ref('clip')}>
    <path d={shape} fill={ref('weave')}/>
    <path d={shape} fill={ref('fold')}/>
    <path d={shape} fill={ref('hem')}/>
    {n===3&&Array.from({length:14},(_,i)=><path key={i} fill={ref('pleat')} d={`M${54+i*6.6} 28h7L${18+(i+1)*11.7} 180h-12Z`}/>)}
    {n===1?<g fill="#183530">
      <path d="M4 71L42 94L38 99L0 78ZM160 91L195 71L201 79L165 99ZM47 26L77 14L73 6L35 22L9 51L22 58ZM151 26L123 14L129 6L169 22L195 51L180 58"/>
      <path d="M2 65L45 90M158 86L195 65M43 30L74 18M152 30L126 18" stroke="#19302f" strokeWidth="2"/>
      <text x="100" y="69" textAnchor="middle" style={{fontFamily:'Arial,sans-serif',fontSize:12,fontWeight:900,letterSpacing:1}}>COURT</text>
      <text x="98" y="121" textAnchor="middle" style={{fontFamily:'Arial,sans-serif',fontSize:58,fontWeight:950,letterSpacing:-4}}>07</text>
      <path d="M78 36Q100 47 122 36L113 20L82 18Z"/>
    </g>:n<3?<>
      <path d="M51 36L53 90L34 141L44 76ZM145 41L144 94L163 147L151 81Z" fill="#0d0b1d22"/>
      <path d="M55 146Q78 151 93 135L61 157ZM144 123Q110 121 103 112L137 135Z" fill="#fff5e32b"/>
      <path fill="none" stroke={stitch} strokeWidth=".7" d="M12 143L40 151M162 151L189 143M51 162Q100 177 149 162M98 40V179M104 40V179"/>
      <path d="M105 65H135V95L120 100L106 94Z" fill={inks[n]} stroke={stitch} strokeWidth=".55"/>
      <path d="M105 65H135V95L120 100L106 94Z" fill={ref('weave')}/>
      {Array.from({length:6},(_,i)=><circle key={i} cx={101} cy={n===0?45+23*i:80+16*i} r={n===0?1.8:2.6} stroke="#795a43" strokeWidth=".5" fill="#fff5db"/>)}
      </>:null}
    {n>=3&&<>
     <path fill={inks[n]} stroke="#1114" d="M38 5H169V22Q100 31 38 23Z"/>
     <path d="M38 22Q100 30 165 22" fill="none" stroke={stitch} strokeDasharray="1.5 1" strokeWidth=".8"/>
     {n>3&&<>
      <g fill="none" stroke={stitch} strokeWidth=".8">
        <path d="M45 45Q67 46 74 24M155 45Q133 46 126 24M100 23V70Q110 67 110 59V24M40 55L31 184M159 55L169 184M29 184L90 187M110 187L170 184"/>
        <path d="M45 47Q69 48 76 24M155 47Q132 48 124 24M56 10V25M139 10V25" strokeDasharray="2 1"/>
      </g>
      <path d="M68 40Q56 104 61 174Q64 119 73 41M130 38L139 174L136 57Z" fill="#edf2f82c"/>
      <path d="M63 57L94 70L54 54M111 78L148 64L134 73M42 125L61 116L39 132M133 118L161 121L142 126Z" fill="#1b142023"/>
      <circle cx="101" cy="18" r="2.5" stroke="#493b28" strokeWidth=".6" fill="#d9b58a"/>
     </>}
    </>}
    <rect width="200" height="200" filter={ref('grain')} opacity=".24" style={{mixBlendMode:'soft-light'}}/>
  </g>
  {n===0?<g stroke="#496982" strokeWidth=".65" strokeLinejoin="round"><path d="M73 17L79 9Q102 3 122 9L127 17L100 41Z" fill="#7a97ad"/>
   <path d="M79 9Q99 14 122 9L129 15L125 40L101 23L76 40L71 16Z" fill="#d7e5ee"/>
   <path d="M79 10L101 24L122 10Q100 13 79 10Z" fill="#8098ae"/>
  </g>:n===2?<><path d="M74 15Q100 1 127 16L101 78Z" fill="#701a26"/><path d="M74 14L101 78L126 15" fill="none" stroke="#c94144" strokeWidth="6"/></>:null}
 </svg>
}
