import {useId} from 'react'

// Each illustration is vector and entirely offline. The progress controls the
// elevation, lit constellation and finish-line motion without replacing assets.
function rand(seed:number){
  const n=Math.sin(751.57*seed+26.37)*15438.912
  return n-Math.floor(n)
}
function uid(id:string){return 'mx'+id.replace(/[^a-zA-Z0-9]/g,'')}
function Fir({x,y,h,c}:{x:number,y:number,h:number,c:string}){
  return <path transform={`translate(${x} ${y-h}) scale(${h/100})`} fill={c}
    d="M0 0 5 19 3 17 8 32 6 31 11 43 8 41 15 54 12 51 19 65 13 61 24 79 17 75 26 92 3 89 3 100 -3 100 -3 89 -27 92 -18 76 -25 80 -14 61 -21 66 -13 49 -16 53 -9 40 -12 44 -7 29 -10 34 -3 16 -5 20Z"/>
}
export function Ascent({fraction}:{fraction:number}){
  const p=uid(useId())
  const ref=(s:string)=>'url(#'+p+s+')'
  const x=83+fraction*220,y=226-x*.35
  return <svg className="mi-alps" viewBox="0 0 390 365" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs>
      <linearGradient id={p+'sky'} x2=".1" y2="1">
        <stop stopColor="#bfe0f6"/><stop offset=".42" stopColor="#f3eece"/><stop offset=".65" stopColor="#ffcf9d"/><stop offset="1" stopColor="#fff1c8"/>
      </linearGradient>
      <linearGradient id={p+'lake'} x2=".04" y2="1">
        <stop stopColor="#ffe7b4"/><stop offset=".45" stopColor="#9dcdbb"/><stop offset="1" stopColor="#41887f"/>
      </linearGradient>
      <linearGradient id={p+'mist'} x2="0" y2="1">
        <stop stopColor="#154959"/><stop offset="1" stopColor="#237970"/>
      </linearGradient>
      <radialGradient id={p+'glow'}>
        <stop stopColor="#fff9de"/><stop offset="1" stopColor="#fff4bd" stopOpacity="0"/>
      </radialGradient>
      <filter id={p+'grain'}><feTurbulence type="fractalNoise" baseFrequency=".7" numOctaves="3" stitchTiles="stitch"/></filter>
    </defs>
    <path fill={ref('sky')} d="M0 0H390V365H0Z"/>
    <circle cx="299" cy="146" r="113" fill={ref('glow')}/>
    <circle cx="299" cy="146" r="38" fill="#fffef2"/>
    <path d="M161 114Q165 107 184 107Q194 92 214 98Q224 84 250 97L266 98L282 102L205 104L195 108L227 109L239 113Z M57 132Q91 126 103 129Q120 117 141 128L163 132 M304 88Q345 84 353 80Q379 71 400 74V88Z" fill="#fffdf0" opacity=".77"/>
    <g stroke="#244e51" strokeWidth="1.4" fill="none" strokeLinecap="round">
      <path d="M221 78Q225 77 229 81Q230 76 235 74M245 72Q248 70 251 73Q252 69 256 69M237 87Q240 86 242 88Q244 85 247 85"/>
    </g>
    <path fill="#f0b893" d="M0 196L89 158L116 167L151 150L173 163L183 158L216 184L275 167L308 172L390 134V238H0Z"/>
    <path fill="#dda685" d="M212 211L271 175L276 179L313 145L322 152L349 131L389 93V211"/>
    <path fill="#fcf3d8" d="M295 163L313 145L322 152L349 131L390 93L390 130L371 139L381 115L362 133L352 135L327 162L319 156L314 169L314 150Z"/>
    <path fill="#87a89d" d="M-2 181L88 119L122 149L154 168L193 208L273 225H-2Z"/>
    <path fill="#f7f1d2" d="M44 149L88 119L122 149L154 168L161 176L122 155L112 160L93 140L84 130L73 135L52 160Z"/>
    <path fill="#568987" d="M-2 181L88 119L77 143L55 163L62 162L20 204Z"/>
    <path fill="#8daba3" d="M172 237L252 199L277 187L313 185L351 153L371 152L390 131V250Z"/>
    <path fill="#387778" d="M-2 153L39 179L60 194L91 205L108 206L158 226L226 240L0 248Z"/>
    <path d="M0 232H390V365H0Z" fill={ref('lake')}/>
    {Array.from({length:64},(_,i)=><path key={i} d={`M${rand(i)*160+112} ${233+rand(i+45)*94}h${4+rand(i*23)*29}`} stroke="#fffbcd" opacity={.16+rand(i*51)*.6}/>)}
    <path fill="#588d82" d="M390 152Q323 189 307 202L281 210L265 217L253 228L224 233Q290 239 309 236L390 258"/>
    <path fill="#2a6961" d="M-2 197Q80 240 173 247L80 248L-2 276Z"/>
    <path fill={ref('mist')} d="M390 176Q315 212 296 245Q268 268 215 274L304 276L390 315Z"/>
    {Array.from({length:42},(_,i)=><Fir key={i} x={i*3+270} y={Math.min(269,246-i*1.84)} h={6+rand(i)*24} c="#1a5557"/>)}
    <path fill="#165e55" d="M0 194Q59 239 105 273L187 291L85 295L0 311Z"/>
    {Array.from({length:36},(_,i)=><Fir key={i} x={i*4-15} y={207+i*2.18} h={7+rand(i)*34} c="#185957"/>)}
    <path fill="#113c3a" d="M0 244Q71 284 103 310Q214 300 248 319Q360 252 390 255V365H0Z"/>
    {Array.from({length:62},(_,i)=>{
      const x=i*6.65-8
      const edge=Math.min(1,Math.abs(x-210)/210)
      return <Fir key={i} x={x} y={349-53*edge*edge+rand(i)*12} h={16+edge*edge*rand(i+31)*105} c={i%3?'#123f3e':'#0c3535'}/>
    })}
    <rect width="390" height="365" opacity=".13" filter={ref('grain')} style={{mixBlendMode:'multiply'}}/>
    <path d="M-4 227.4L394 88.1" stroke="#194144" strokeWidth="2.2"/>
    <path d="M-4 233L394 93.7" stroke="#163936" strokeWidth="1.1"/>
    <g style={{transform:`translate(${x}px, ${y}px)`,transition:'transform 1.15s cubic-bezier(.22,.67,.25,1)'}}>
      <g stroke="#153e3c" strokeLinecap="round" strokeLinejoin="round" fill="none">
        <path d="M0 0v14q0 4 6 6t6 10v6" strokeWidth="4"/>
        <path d="M-9 3L9 -3" strokeWidth="6"/>
        <path d="M-7 3L7 -2" stroke="#f5944c" strokeWidth="2"/>
      </g>
      <g className="mi-swing">
        <path fill="#123d3c" d="M-21 31H38L43 37H-25Z"/>
        <path fill="#b73320" d="M-25 37H43L48 48V74L40 81H-20L-29 74V48Z"/>
        <path fill="#ff5b39" d="M-25 37H28L33 48V74L25 81H-20L-29 74V48Z"/>
        <path fill="#ff9262" d="M-25 37H28L30 41H-26Z"/>
        <path fill="#ffe4ad" d="M-29 61H33V67H-29Z"/>
        <path fill="#ebab68" d="M33 61H48V67H33Z"/>
        <g fill="#113f42"><path d="M-23 44H-11V59H-25V49Z M-7 44H7V59H-7ZM11 44H24L28 50V59H11ZM35 44H41L45 49V59H35Z"/></g>
        <path fill="#549da0" d="M-23 44H-11V46L-25 55V49ZM-7 44H5L-7 53ZM11 44H24L11 54Z"/>
        <path d="M-21 81H37" stroke="#173e38" strokeWidth="3.5"/>
        <text x="-4" y="77" fontSize="9" fontWeight="900" fill="#fff3d8">07</text>
      </g>
    </g>
  </svg>
}

export function Runner({index}:{index:number}){
  const p=uid(useId())
  const black="#191c20", eggshell="#fffef2", yellow="#feda27"
  return <svg aria-hidden="true" viewBox="0 0 305 185" className="mi-runner" key={index}>
    <defs><pattern id={p} patternUnits="userSpaceOnUse" width="4" height="4"><circle cx="1" cy="1" r=".8" fill={black}/></pattern></defs>
    <g stroke={black} fill="none" strokeLinecap="round">
      <ellipse cx="154" cy="164" rx="102" ry="6" fill={black} stroke="none"/>
      <path strokeWidth="3" d="M14 99H55M19 107H44M24 115H32M64 36H112M85 29H118M53 43H95M67 145H92M81 151H101M225 93H248"/>
      <path d="M126 111C93 155 64 110 61 101M144 107Q176 156 217 118" strokeWidth="13"/>
      <path d="M127 107Q83 43 59 80M170 72Q214 93 223 66" strokeWidth="8"/>
    </g>
    <g stroke={black} strokeWidth="3" fill={eggshell} strokeLinejoin="round" strokeLinecap="round">
      <path d="M99 128L99 145L67 142L57 125L70 105Z" fill={yellow}/>
      <path d="M77 108Q94 122 93 126Q87 133 78 133Q71 156 50 157L26 150Q20 140 37 130L52 118L59 92Q66 84 70 91L71 106Z"/>
      <path d="M28 143Q57 163 78 133M54 116L71 123M49 122L66 129M43 128L59 134" fill="none"/>
      <path d="M211 105L234 111L239 132L207 144L196 124Z" fill={yellow}/>
      <path d="M230 110Q218 100 210 101Q196 102 193 119L184 148Q196 162 219 163L275 159Q290 143 261 135L243 127Q249 117 243 111Q239 108 230 110Z"/>
      <path d="M186 141C194 154 232 156 278 150M231 110L222 120M240 121L229 130M245 129L236 138" fill="none"/>
      <path d="M202 115L219 122L209 134L201 130Z" fill={black}/>
      <path d="M60 71Q74 70 77 80Q80 85 69 85Q67 101 55 99Q41 95 45 86L47 78Q51 69 60 71Z M219 69Q211 63 218 57Q219 42 227 44Q240 40 242 55L237 66Q231 77 219 69Z"/>
      <path d="M212 48Q204 54 212 60L226 65Q235 62 226 55L220 52L225 46" fill={eggshell}/>
      <path d="M92 53Q110 17 157 18Q201 19 201 67Q201 118 157 121Q122 124 105 108Q93 101 81 99L62 91Q67 84 84 85Q68 77 74 70L89 71Z" strokeWidth="4" fill={yellow}/>
      <path d="M82 83Q125 123 174 108L158 120L123 119L97 101Z" stroke="none" fill={`url(#${p})`}/>
      <path d="M109 77Q132 100 98 95L76 89Q61 79 72 76Q60 61 78 64L89 69Q86 58 95 61Z" fill={yellow}/>
      <g fill={black} stroke="none" transform="rotate(8,171,53)">
        <ellipse cx="164" cy="56" rx="5" ry="10"/>
        <ellipse cx="192" cy="54" rx="4.5" ry="9.8"/>
      </g>
      <path d="M132 23Q153 -5 179 10L195 30L207 33L209 41Q166 40 123 31Z" fill="#fb5c28"/>
      <path d="M121 24Q170 32 210 32M164 8L176 28" fill="none"/>
      <path d="M176 74Q196 55 213 74Q202 88 176 74Z" fill="#fa6c2b"/>
      <path d="M178 74L209 74M129 47L141 37M119 43L129 34" fill="none"/>
    </g>
    <g fill={black}><path d="M41 52Q33 52 33 39Q32 51 20 53Q33 53 32 63Q33 53 41 52ZM284 78Q270 78 269 57Q267 77 249 78Q268 79 268 97Q269 79 284 78ZM246 21Q238 21 237 10Q236 21 226 21Q236 21 237 31Q238 21 246 21Z"/></g>
  </svg>
}

export function Universe({ratio}:{ratio:number}){
  const p=uid(useId())
  const ref=(s:string)=>'url(#'+p+s+')'
  return <svg viewBox="0 0 390 780" preserveAspectRatio="xMidYMid slice" className="mi-universe" aria-hidden="true">
    <defs>
      <radialGradient id={p+'star'}>
        <stop stopColor="#e4eaff"/><stop offset=".13" stopColor="#b7cbff"/><stop offset="1" stopColor="#666eff" stopOpacity="0"/>
      </radialGradient>
      <linearGradient id={p+'sky'} x2="0" y2="1">
        <stop stopColor="#0c132c"/><stop offset=".4" stopColor="#172046"/><stop offset=".62" stopColor="#211a3d"/><stop offset="1" stopColor="#10142a"/>
      </linearGradient>
      <radialGradient id={p+'gas'}>
        <stop stopColor="#837fff" stopOpacity=".9"/><stop offset=".59" stopColor="#656cdd" stopOpacity=".35"/><stop offset="1" stopColor="#623c93" stopOpacity="0"/>
      </radialGradient>
      <radialGradient id={p+'shadow'} cx=".12" cy=".25" r=".89">
        <stop stopColor="#ffebcd" stopOpacity=".56"/><stop offset=".25" stopColor="#ffddd4" stopOpacity=".22"/><stop offset=".56" stopColor="#ad5b59" stopOpacity="0"/><stop offset=".86" stopColor="#452948" stopOpacity=".82"/><stop offset=".99" stopColor="#312548"/><stop offset="1" stopColor="#765e78"/>
      </radialGradient>
      <linearGradient id={p+'clouds'} x2=".3" y2="1">
        {['#fff6cb','#ffdab0','#fec195','#d67552','#ef9d76','#ffbe8c','#f9c896','#ffcf9e','#f9a16d','#ec855c','#f6ab81','#f79468','#ffce96','#fb9768','#f9cfad','#d7705b','#ae5857','#da7762','#d45262','#894050','#bd595d','#a84b52','#994753','#a43c4a','#703757'].map((c,i)=><stop stopColor={c} offset={i/24} key={i}/>)}
      </linearGradient>
      <filter id={p+'noise'}><feTurbulence type="fractalNoise" baseFrequency=".45" numOctaves="2" stitchTiles="stitch"/></filter>
    </defs>
    <path d="M0 0H390V780H0Z" fill={ref('sky')}/>
    <ellipse cx="90" cy="355" rx="110" ry="380" transform="rotate(45 90 355)" opacity=".28" fill={ref('gas')}/>
    <ellipse cx="318" cy="372" rx="82" ry="430" transform="rotate(50 318 372)" opacity=".35" fill={ref('gas')}/>
    <ellipse cx="200" cy="375" rx="195" ry="180" fill={ref('gas')} opacity=".48"/>
    <rect width="390" height="780" opacity=".095" filter={ref('noise')} style={{mixBlendMode:'soft-light'}}/>
    {Array.from({length:300},(_,i)=>{
      const x=rand(i+600)*390,y=rand(i+200)*780,r=rand(i)**3
      return i%31===0?<g key={i} opacity=".75" transform={`translate(${x} ${y})`}>
        <circle r="16" fill={ref("star")} opacity=".5"/>
        <path d="M-4 0Q0 0 0 6Q0 0 4 0Q0 0 0 -6Q0 0 -4 0Z" fill="#fff9ed"/>
      </g>:<circle key={i} cx={x} cy={y} r={.38+r} fill={i%3?'#dae4ff':'#e4cffe'} opacity={.32+rand(3*i)*.63}/>
    })}
    <g className="mi-orbital">
      <g transform={`rotate(-26 195 355)`}>
        <ellipse cx="195" cy="355" rx="134" ry="26" fill="none" stroke="#dcb9c9" strokeWidth="6.5" opacity=".45"/>
        <ellipse cx="195" cy="355" rx="144" ry="29" fill="none" stroke="#ffe1c7" opacity=".48"/>
      </g>
      <g style={{transform:'translate(195px,355px) scale('+(.76+ratio*.22)+')',transition:'transform .65s ease'}}>
        <circle r="79" fill={ref('clouds')} transform="rotate(-43)"/>
        <circle r="79" fill={ref('shadow')}/>
        <circle r="78" opacity=".2" filter={ref('noise')} style={{mixBlendMode:"soft-light"}}/>
      </g>
      <g transform="rotate(-26 195 355)" fill="none" stroke="#ffe6d2">
        <path d="M61 355a134 26 0 0 0 268 0" strokeWidth="7" opacity=".7"/>
        <path d="M64 355a131 24 0 0 0 262 0" opacity=".65"/>
        <path d="M51 355a144 29 0 0 0 288 0" opacity=".6"/>
        <path d="M70 355a125 21 0 0 0 250 0" strokeWidth=".65" opacity=".9"/>
      </g>
    </g>
  </svg>
}
