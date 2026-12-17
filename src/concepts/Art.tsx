import {useId} from 'react'
import {subjectFor,SubjectShape,type Subject,type ArtInput} from './ArtSubject'
import {StoryArt} from './ArtStory'

type Concept='folio'|'grid'|'pulse'|'story'
type Paint={uid:string;subject:Subject}
const jewel='M0-12C1-4 4-1 12 0C4 1 1 4 0 12C-1 4-4 1-12 0C-4-1-1-4 0-12Z'
const paper='#fff3d9',brick='#e24d26',ink='#222523'

function TablePrint({uid}:{uid:string}){
  return <>
    <defs>
      <pattern id={uid+'check'} width="29" height="29" patternUnits="userSpaceOnUse" patternTransform="rotate(-12)">
        <path d="M0 0H14.5V29H0ZM0 0H29V14.5H0Z" opacity=".5" fillRule="evenodd" fill={brick}/>
        <path d="M0 0H14.5V14.5H0Z" fill={brick}/>
      </pattern>
    </defs>
    <path fill={'url(#'+uid+'check)'} d="M0 0H320V180H0Z"/>
    <circle cx="163" cy="95" r="86" fill={ink}/>
    <circle cx="160" cy="90" r="86" fill={paper} stroke={ink} strokeWidth="1.5"/>
    <circle cx="160" cy="90" r="81" fill="none" stroke={brick} strokeWidth="3.5" strokeDasharray="5 3"/>
    <circle cx="160" cy="90" r="67" fill={brick}/>
    <circle cx="160" cy="90" r="67" fill={'url(#'+uid+'lines)'} opacity=".32"/>
    <g transform="rotate(-8 48 90)" stroke={ink} strokeLinecap="round" fill="none">
      <path strokeWidth="11" d="M48 71V157"/>
      <path strokeWidth="5" d="M35 22V58Q35 72 48 72Q61 72 61 58V22M44 22V71M52 22V71"/>
    </g>
    <path fill={ink} transform="rotate(8 267 90)" d="M268 86L258 84Q257 32 273 16Q277 14 278 19V156Q274 163 268 156Z"/>
    <path d={jewel} transform="translate(292 50) scale(1.2)" fill={ink}/>
  </>
}

function MountainPrint({uid}:{uid:string}){
  return <>
    <circle cx="154" cy="89" r="76" fill={brick}/>
    <path fill={'url(#'+uid+'dots)'} opacity=".5" d="M0 162L48 22L91 108L154 161L255 95L292 14L320 52V180H0Z"/>
    <path fill={brick} d="M0 98L46 75L116 167L270 66L324 99V180H0Z"/>
    <path fill={ink} d="M0 109L34 79L117 166L176 143L205 155L306 70L320 91V180H0Z"/>
    <path fill={'url(#'+uid+'lines)'} d="M0 109L34 79L94 142L41 118L22 123Z M226 162L306 70L320 91L320 180H218Z"/>
    <path d="M9 47L108 38H40L71 29H13L23 36H0M205 61L301 31H250L268 22H224L247 35Z" fill={paper}/>
    <path d="M20 38L108 38M228 54L301 31H250L268 22" stroke={ink} strokeWidth="1.4" fill="none"/>
    <path d={jewel} transform="translate(82 66) scale(1.3)" fill={ink}/>
    <path d={jewel} transform="translate(258 75) scale(1.7)" fill={ink}/>
  </>
}

function Print({uid,subject}:Paint){
  const table=subject==='food'||subject==='coffee'
  return <>
    <defs>
      <pattern id={uid+'dots'} width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(28)">
        <circle cx="2" cy="2" r="1.1" fill={ink}/>
      </pattern>
      <pattern id={uid+'lines'} width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(40)">
        <path d="M2 0V5" stroke={paper} strokeWidth="1.7"/>
      </pattern>
      <g id={uid+'cut'}><SubjectShape subject={subject} base={ink} detail={paper}/></g>
    </defs>
    <path fill="#f7e9ca" d="M0 0H320V180H0Z"/>
    {table?<TablePrint uid={uid}/>:subject==='nature'?<MountainPrint uid={uid}/>:<>
    <path fill={brick} d="M-2 0H73L-2 117ZM116 184L321 79V184Z"/>
    <path fill={'url(#'+uid+'dots)'} opacity=".45" d="M32 180L100 75L113 180ZM206 0H320V66L266 114Z"/>
    <circle cx="151" cy="91" r="76" fill={brick}/>
    <circle cx="151" cy="91" r="76" fill={'url(#'+uid+'lines)'} opacity=".5"/>
    <path d="M0 164Q63 78 164 94T320 22V71Q272 136 143 116Q60 105-1 203Z" fill={paper}/>
    <path d="M0 163Q63 77 164 93T320 21M16 180Q59 100 146 115T320 70" fill="none" stroke={ink} strokeWidth="1.3"/>
    <g fill={ink}>
      <path d={jewel} transform="translate(255 41) scale(2.5)"/>
      <path d={jewel} transform="translate(275 18) scale(.83)"/>
      <path d={jewel} transform="translate(59 139) scale(1.45)"/>
      <path d="M-4 175L77 155L-4 200ZM246 159L324 107V124L252 169Z"/>
    </g>
    <g fill="none" stroke={ink} strokeWidth="1">
      <path d="M28 86L61 16M34 89L70 11M40 92L79 6"/>
      {Array.from({length:5},(_,i)=><ellipse key={i} cx={275+5*i} cy="152" rx="32" ry="11" transform="rotate(-28 275 152)"/>)}
    </g>
    <circle cx="62" cy="53" r="15" fill={ink}/>
    <circle cx="57" cy="49" r="11" fill={paper}/>
    <circle cx="57" cy="49" r="6" fill={brick}/>
    </>}
    <g transform={'translate(161 89) rotate('+(['nature','finance'].includes(subject)?0:-13)+') scale('+(table?1.17:1.32)+')'}>
      <use href={'#'+uid+'cut'} transform="translate(2 5)" stroke={paper} strokeWidth="5" strokeLinejoin="round"/>
      <use href={'#'+uid+'cut'} stroke={paper} strokeWidth="4" strokeLinejoin="round"/>
      <use href={'#'+uid+'cut'}/>
    </g>
  </>
}

function Float({uid,subject}:Paint){
  const paint=(s:string)=>'url(#'+uid+s+')'
  const disc=['food','coffee','pet','heart','orbit','music'].includes(subject)
  const folded=subject==='nature'||subject==='study'||subject==='note'
  return <>
    <defs>
      <linearGradient id={uid+'lilac'} x1=".12" y1="0" x2=".72" y2="1">
        <stop stopColor="#f7f4ff"/><stop offset=".56" stopColor="#ddd3ff"/><stop offset="1" stopColor="#b3a6ff"/>
      </linearGradient>
      <linearGradient id={uid+'edge'} x1="0" y1=".5" x2="1" y2=".5">
        <stop stopColor="#b698ff"/><stop offset=".11" stopColor="#8166fc"/><stop offset=".76" stopColor="#4027c6"/><stop offset="1" stopColor="#8460ff"/>
      </linearGradient>
      <linearGradient id={uid+'face'} x1=".14" y1="0" x2=".85" y2=".98">
        <stop stopColor="#e3d7ff"/><stop offset=".28" stopColor="#ab8dff"/><stop offset=".7" stopColor="#7b55fc"/><stop offset="1" stopColor="#4826d9"/>
      </linearGradient>
      <linearGradient id={uid+'cream'} x1=".3" y1="0" x2=".7" y2="1">
        <stop stopColor="white"/><stop offset=".62" stopColor="#faf7ff"/><stop offset="1" stopColor="#dfd6ff"/>
      </linearGradient>
      <radialGradient id={uid+'purple'} cx=".34" cy=".22" r=".8">
        <stop stopColor="white"/><stop offset=".2" stopColor="#c6b6ff"/><stop offset=".84" stopColor="#633aff"/><stop offset="1" stopColor="#a887ff"/>
      </radialGradient>
      <radialGradient id={uid+'coral'} cx=".3" cy=".16" r=".85">
        <stop stopColor="#fff9dc"/><stop offset=".26" stopColor="#ffe09a"/><stop offset=".83" stopColor="#fc6f35"/><stop offset="1" stopColor="#ffbe6c"/>
      </radialGradient>
      <radialGradient id={uid+'shade'}>
        <stop stopColor="#4421c7" stopOpacity=".58"/><stop offset="1" stopColor="#5536b6" stopOpacity="0"/>
      </radialGradient>
      <g id={uid+'symbol'}><SubjectShape subject={subject} base={paint('cream')} detail="#7042ea"/></g>
    </defs>
    <path fill={paint('lilac')} d="M0 0H320V180H0Z"/>
    <path d="M-12 176Q110 14 340 52M-20 163Q123 9 340 46" stroke="#fff" strokeWidth="1" fill="none" opacity=".75"/>
    <ellipse fill={paint('shade')} cx="166" cy="153" rx="99" ry="25"/>
    <circle fill={paint('coral')} cx="237" cy="45" r="24"/>
    <circle fill={paint('purple')} cx="90" cy="40" r="9"/>
    <circle fill={paint('purple')} cx="311" cy="176" r="39"/>
    <circle fill={paint('shade')} cx="70" cy="141" r="34" transform="translate(0 110) scale(1 .3)"/>
    <path d="M19 73Q55 62 84 83" fill="none" stroke="white" strokeWidth="16" strokeLinecap="round" opacity=".42"/>
    <g transform={'translate(161 85) rotate('+(folded?10:-14)+') skewX(6) scale(1 .87)'}>
      {disc?<g>
        <ellipse cx="2" cy="11" rx="76" ry="77" fill={paint('edge')}/>
        <circle r="76" fill={paint('face')} stroke="#e5d9ff" strokeWidth="2"/>
        <circle r="65" fill="none" stroke="#dac5ff" strokeWidth="2" opacity=".65"/>
        <path d="M-65-23Q-48-67-8-68" stroke="white" strokeLinecap="round" strokeWidth="2.5" fill="none" opacity=".9"/>
      </g>:folded?<g>
        <rect x="-68" y="-52" width="136" height="134" rx="19" fill={paint('edge')}/>
        <rect x="-68" y="-59" width="136" height="134" rx="19" fill={paint('cream')}/>
        <rect x="-68" y="-68" width="136" height="134" rx="19" fill={paint('face')} stroke="#c6b4ff" strokeWidth="1.8"/>
        <path d="M21 66V33Q21 19 35 19H68L68 48Q68 66 50 66Z" fill={paint('edge')}/>
        <path d="M21 66V33Q21 19 35 19H68Z" fill={paint('cream')}/>
        <path d="M-62 51V-45Q-62-62-44-62H24" fill="none" stroke="white" strokeWidth="2" opacity=".6"/>
      </g>:<>
      <rect x="-68" y="-56" width="136" height="134" rx="37" fill={paint('edge')}/>
      <rect x="-68" y="-68" width="136" height="134" rx="37" fill={paint('face')} stroke="#d8c6ff" strokeWidth="1.6"/>
      <path d="M-62-28Q-63-62-30-62H25" fill="none" stroke="white" strokeWidth="2" opacity=".64" strokeLinecap="round"/>
      </>}
      <g transform={folded?'translate(-9 -12) scale(.85)':'translate(-1 -3) scale(.94)'}>
        <use href={'#'+uid+'symbol'} transform="translate(3 7)" stroke="#5020c8" strokeWidth="5" strokeLinejoin="round" opacity=".55"/>
        <use href={'#'+uid+'symbol'} transform="translate(2 4)" stroke="#b4a4fa" strokeWidth="3" strokeLinejoin="round"/>
        <use href={'#'+uid+'symbol'}/>
      </g>
    </g>
    <circle fill={paint('coral')} cx="71" cy="120" r="18"/>
    <g transform="translate(246 122) rotate(22)">
      <rect x="-22" y="-22" width="48" height="49" rx="14" fill={paint('edge')}/>
      <rect x="-23" y="-25" width="48" height="48" rx="14" fill={paint('cream')} stroke="#fff"/>
      <path d={jewel} fill={paint('purple')} transform="scale(1.43)"/>
    </g>
    <path fill="white" d={jewel} transform="translate(45 45) rotate(-10) scale(1.25)"/>
    <path fill="white" d={jewel} transform="translate(277 77) rotate(12) scale(.88)"/>
  </>
}

function Radar({uid,subject}:Paint){
  const paint=(s:string)=>'url(#'+uid+s+')'
  const line='M-160 0Q-138-8-123 5C-90 52-87-61-66 1S14-47 38 2S88-58 121-13Q143 15 160 0'
  const bars=['music','finance','heart','chat'].includes(subject)
  return <>
    <defs>
      <radialGradient id={uid+'halo'}>
        <stop stopColor="#0a7860"/><stop offset=".66" stopColor="#064a44"/><stop offset="1" stopColor="#09141b" stopOpacity="0"/>
      </radialGradient>
      <linearGradient id={uid+'glass'} x1=".2" y1="0" x2=".8" y2="1">
        <stop stopColor="#23f6c6"/><stop offset=".22" stopColor="#12675c"/>
        <stop offset=".54" stopColor="#082e36"/><stop offset=".86" stopColor="#08242c"/><stop offset="1" stopColor="#20726d"/>
      </linearGradient>
      <linearGradient id={uid+'light'} x1=".2" y1="0" x2=".78" y2="1">
        <stop stopColor="white"/><stop offset=".5" stopColor="#7affcd"/><stop offset="1" stopColor="#07e8a4"/>
      </linearGradient>
      <pattern id={uid+'mesh'} width="12" height="12" patternUnits="userSpaceOnUse">
        <circle r=".7" cx="6" cy="6" fill="#84ffdd" opacity=".38"/>
      </pattern>
      <g id={uid+'wire'}><path d={line} fill="none" stroke="#3ff4c9" strokeWidth=".65"/></g>
    </defs>
    <path fill="#09141b" d="M0 0H320V180H0Z"/>
    <path fill={paint('mesh')} d="M0 0H320V180H0Z"/>
    <g transform="translate(160 90)">
      <circle r="122" fill={paint('halo')}/>
      {bars?[-1,1].map(n=><g key={n} transform={'scale('+n+' 1)'}>
        {[19,14,9,13,27,31,18,8,15,23,14,6,3,8,4,6,19].map((h,i)=>
          <rect key={i} x={75+5*i} y={-h} width="3" height={2*h} rx="1.5" fill={paint('light')} opacity={.32+h/50}/>
        )}
      </g>):Array.from({length:14},(_,i)=><use key={i} href={'#'+uid+'wire'} transform={'translate(0 '+(i-7)*2+') scale(1 '+(i*.09+.65)+')'} opacity={(i+1)/20}/>)}
      <g stroke="#68ffcf" fill="none">
        <ellipse rx="111" ry="36" transform="rotate(-26)" strokeWidth=".7"/>
        <circle r="78" strokeOpacity=".46" strokeWidth="1" strokeDasharray="1 4"/>
        <circle r="71" strokeOpacity=".3"/>
        <circle r="64" strokeWidth="3.5" strokeOpacity=".48" strokeDasharray="1 3"/>
        <circle r="69" strokeWidth="3" strokeDasharray="105 61 16 92 103 60" transform="rotate(-75)" strokeLinecap="round" />
        <circle r="54" fill={paint('glass')} strokeWidth="1.3"/>
        <path d="M-54 0H54M0-54V54" strokeOpacity=".14"/>
        <circle r="44" strokeOpacity=".25" strokeWidth=".5"/>
      </g>
      <g transform="scale(.8)"><SubjectShape subject={subject} base={paint('light')} detail="#0f4b40"/></g>
      <g fill="#8dffdd">
        <circle cx="95" cy="-55" r="10" opacity=".15"/><circle cx="95" cy="-55" r="4"/>
        <path d={jewel} transform="translate(-78 49) scale(.9)"/>
        <path d={jewel} transform="translate(-100 -56) scale(.55)"/>
        <path d={jewel} transform="translate(81 40) scale(.52)"/>
      </g>
      <path d="M-141-61V-72H-130M141-61V-72H130M-141 61V72H-130M141 61V72H130" stroke="#61ffcf" fill="none" opacity=".8"/>
    </g>
  </>
}

export function ConceptArt({p,concept}:{p:ArtInput;concept:Concept}){
  const uid='up-art-'+useId().replace(/[^a-z0-9_-]/gi,'')+'-'
  const subject=subjectFor(p)
  return <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 180" width="100%" height="100%" preserveAspectRatio="xMidYMid slice"
    style={{display:'block',overflow:'hidden',pointerEvents:'none'}} aria-hidden="true" focusable="false">
    {concept==='folio'?<Print uid={uid} subject={subject}/>:concept==='grid'?<Float uid={uid} subject={subject}/>:
      concept==='pulse'?<Radar uid={uid} subject={subject}/>:<StoryArt p={p} uid={uid} subject={subject}/>}
  </svg>
}
