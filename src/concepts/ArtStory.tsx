import type {ArtInput} from './ArtSubject'
import {Avatar} from '../character/Avatar'
import {SubjectShape,type Subject} from './ArtSubject'

const sparkle='M0-10Q1-1 9 0Q1 1 0 10Q-1 1-9 0Q-1-1 0-10'
const cloud='M0 0Q-4-13 12-14Q16-36 35-34Q49-33 53-20Q71-25 72-11Q87-11 85 0Z'
const ink='#54302b',cream='#fff4d6',red='#fa5e44'

function Mascot({uid,subject}:{uid:string;subject:Subject}){
  const chef=subject==='food'||subject==='coffee'
  const explorer=subject==='quest'||subject==='nature'
  const bear=subject==='pet'||subject==='heart'
  const headphones=subject==='music'
  const body='url(#'+uid+'fur)'
  return <g transform="translate(158 94) rotate(-7)" stroke={ink} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round">
    <path fill="#e65a2b" d="M-14 21Q-58 3-84 20L-72 24L-79 35Q-49 27-28 37Z"/>
    <path d="M-72 23Q-57 17-41 22" fill="none" stroke="#ffbc5e" strokeWidth="3"/>
    <path fill={ink} d="M-15 46Q-36 64-41 49Q-44 41-31 40L-24 37M17 44Q27 62 37 53Q44 46 28 38"/>
    <path fill={body} d="M-32 11C-44 28-41 47-20 49Q15 56 31 44Q49 34 31 11Z"/>
    <path fill={body} d="M-29 33Q-42 46-51 36Q-60 26-38 19M33 22Q45-1 52 9Q64 22 40 32"/>
    <path fill={red} d="M-38 14Q-4 28 34 14Q47 19 34 28Q4 39-36 26Q-45 24-38 14Z"/>
    <g fill="#ffbe43" transform="translate(7 32)">
      <circle r="8"/><path d={sparkle} fill={cream} stroke="none" transform="scale(.57)"/>
    </g>
    {bear&&[-36,36].map(x=><g key={x}>
      <circle cx={x} cy="-37" r="18" fill={body}/><circle cx={x} cy="-37" r="10" fill="#fca082" stroke="none"/>
    </g>)}
    <path fill={body} d="M-48-9Q-44-54-1-53Q39-55 47-12C58 5 49 28 5 27C-45 29-60 14-48-9Z"/>
    <path fill="none" stroke="white" strokeWidth="4" opacity=".85" d="M-39-19Q-36-30-29-33"/>
    {chef?<g transform="translate(-5 -43) scale(1 .85)">
      <path fill="#fffef2" d="M-29 7L-31-8C-58-21-34-44-15-32Q-5-53 13-33C36-45 55-21 30-9L32 6Q2 1-29 7Z"/>
      <path d="M-15-8L-13 1M12-10L10 0" fill="none" strokeWidth="3" stroke="#f4c791"/>
    </g>:explorer?<g transform="translate(2 -42) rotate(6)">
      <path d="M-37 2Q-34-26-8-26Q27-29 38 4Z" fill="#ff6c43"/>
      <path fill="#ffd84c" d="M-10-26Q9-21 12 0L33 2Q20-24-10-26Z"/>
      <path d="M-35-2Q15-8 53 2Q63 9 39 10Q-5 4-38 9Q-46 7-35-2Z" fill="#f96037"/>
      <path d="M-31 2Q5-2 40 4" stroke="#ffbe7e" fill="none" strokeWidth="3"/>
      <ellipse cx="-7" cy="-27" rx="6" ry="3.5" fill={red}/>
    </g>:headphones?<g>
      <path d="M-50-8Q-52-62 1-63Q47-62 50-8" strokeWidth="10" stroke={ink} fill="none"/>
      {[-49,49].map(x=><rect key={x} x={x-9} y="-20" width="18" height="33" rx="8" fill={red}/>)}
    </g>:!bear?<path fill="#8cdd55" d="M2-48Q-30-42-29-68Q-9-71 1-52Q0-71 27-73Q28-49 2-48Z"/>:null}
    <g transform="translate(3 -5)" stroke="none">
      {[-22,22].map(x=><g key={x}>
        <ellipse cx={x} cy="0" rx="4.4" ry="6" fill={ink}/>
        <circle cx={x-1.5} cy="-2" r="1.6" fill="white"/>
        <ellipse cx={x*1.4} cy="10" rx="9" ry="5" fill="#ff9982"/>
      </g>)}
      <path d="M-7 4Q0 6 7 4Q7 15 1 15Q-6 15-7 4Z" fill={ink} stroke={ink} strokeWidth="2"/>
      <path d="M-4 11Q0 8 5 11Q1 18-4 11" fill="#ff8575"/>
    </g>
  </g>
}

function Hometown(){
  return <>
    <g fill="#88c9ce">
      <path d="M0 63H31V86H38V45H64V62H85V102H0ZM209 88H242V54H264V20H283V60H315V43H320V104H209Z"/>
      <path d="M46 51H56V59H46ZM46 64H56V71H46ZM270 29H276V39H270ZM270 44H276V54H270Z" fill="#fff6cb"/>
    </g>
    {[0,1].map(i=><g key={i} transform={i?'translate(326 4) scale(-1 1)':'translate(-2 0)'}>
      <path d="M0 71H76V131H0Z" fill="#ffedbd"/>
      <rect x="10" y="84" width="40" height="31" rx="3" fill="#8dd4da"/>
      <path d="M19 109L33 90M31 109L44 90" stroke="white" strokeWidth="4" strokeLinecap="round"/>
      <rect x="56" y="84" width="15" height="40" rx="3" fill="#cc8669"/>
      {Array.from({length:6},(_,n)=><path key={n} transform={'translate('+n*14+' 57)'} fill={n%2?'#fff9ec':'#ff694e'}
        d={'M'+(5-n*2)+' 0h12L14 17a7 7 0 0 1-14 0Z'}/>)}
    </g>)}
    <path d="M0 120Q86 122 162 97T320 117V180H0Z" fill="#ffd889"/>
    <path d="M0 151Q105 136 175 150T320 136V180H0Z" fill="#ffb26c"/>
    <path d="M0 138Q150 123 320 139" stroke="#fff1cd" strokeWidth="4" strokeDasharray="16 11" fill="none"/>
    <path d="M0 113Q22 102 37 120Q52 112 77 134L24 154L0 165ZM320 115Q294 99 286 122Q267 118 263 139L320 160Z" fill="#95d96a"/>
  </>
}

export function StoryArt({p,uid,subject}:{p:ArtInput;uid:string;subject:Subject}){
  const noMascot=/(캐릭터|마스코트|아바타)\s*(?:는|가|를)?\s*(없|제외|빼|넣지)/.test(p.idea)
  const town=subject==='food'||subject==='coffee'||subject==='bag'||subject==='finance'
  return <>
    <defs>
      <linearGradient id={uid+'sky'} x1="0" y1="0" x2="0" y2="1">
        <stop stopColor="#77d8ff"/><stop offset=".74" stopColor="#ddf8ff"/>
      </linearGradient>
      <radialGradient id={uid+'fur'} cx=".41" cy=".22" r=".79">
        <stop stopColor="#fffde9"/><stop offset=".74" stopColor="#fff5d7"/><stop offset="1" stopColor="#ffce87"/>
      </radialGradient>
    </defs>
    <path fill={'url(#'+uid+'sky)'} d="M0 0H320V180H0Z"/>
    <circle cx="265" cy="49" r="32" fill="#fff2a5"/>
    <g fill="#fffdf7">
      <path d={cloud} transform="translate(-15 75) scale(1.45)"/>
      <path d={cloud} transform="translate(209 86) scale(1.48)"/>
      <path d={cloud} transform="translate(69 29) scale(.34)"/>
    </g>
    {town?<Hometown/>:<>
    {subject==='nature'&&<>
      <path d="M-12 108L70 14L129 84L177 111L280 12L333 108Z" fill="#489eae"/>
      <path d="M37 52L70 14L98 47L80 39L73 51L63 40ZM253 38L280 12L301 50L283 38L277 44L272 36Z" fill="white"/>
    </>}
    <path d="M0 66Q54 63 97 96T183 101Q249 57 321 95V180H0Z" fill="#4cbe97"/>
    <path d="M0 93Q70 79 138 113T268 101Q300 88 320 90V180H0Z" fill="#b7ea61"/>
    <path d="M0 155Q164 75 320 140V180H0Z" fill="#e2f771"/>
    <path d="M0 166Q94 126 167 150T320 139V180H0Z" fill="#b3e85a"/>
    <path d="M0 169Q84 134 151 158Q226 185 320 151" stroke="#98d850" strokeWidth="4" fill="none"/>
    <ellipse cx="159" cy="151" rx="54" ry="8" fill="#79af51" opacity=".51"/>
    <g stroke="#428e55" strokeWidth="3" strokeLinecap="round" fill="none">
      <path d="M14 134L10 130M18 133L21 128M88 159L85 155M92 158L94 153M227 165L225 160M231 164L234 160M292 121L290 115M297 119L300 113"/>
    </g>
    </>}
    {[[42,132,1],[70,110,.54],[266,144,.78],[297,134,1.1],[108,164,.62],[216,125,.6]].map(([x,y,s],i)=>
      <g key={x} transform={'translate('+x+' '+y+') scale('+s+')'}>
        {[0,72,144,216,288].map(a=><circle key={a} cy="-6.5" r="5.2" transform={'rotate('+a+')'} fill={i%3?'white':'#ff7757'}/>)}
        <circle r="5" fill="#ffcb36"/>
      </g>)}
    {noMascot?<g transform="translate(160 90) rotate(-8) scale(1.22)">
      <SubjectShape subject={subject} base="#146556" detail={cream}/>
    </g>:p.avatar?<svg x="88" y="17" width="144" height="144"><Avatar spec={p.avatar}/></svg>:<Mascot subject={subject} uid={uid}/>}
    <g transform="translate(237 55) rotate(14)">
      <path d="M-18 10L-22 27L-4 17" fill="#fff" stroke={ink} strokeWidth="2.4" strokeLinejoin="round"/>
      <circle r="24" fill="white" stroke={ink} strokeWidth="2.4"/>
      <path fill="white" d="M-20 13L-19 21L-7 16"/>
      <g transform="scale(.35)"><SubjectShape subject={subject} base={red} detail="#fff"/></g>
    </g>
    <path d={sparkle} fill="#ffcc33" transform="translate(90 78) scale(1.35)" stroke="#e99a21" strokeWidth="1.4"/>
    <path d={sparkle} fill="#ffcc33" transform="translate(228 100) scale(.95)" stroke="#e99a21" strokeWidth="1.4"/>
    <path d={sparkle} fill="white" transform="translate(205 22) scale(.68)"/>
    <path d="M74 69L61 65M82 58L76 46" fill="none" stroke={red} strokeWidth="4" strokeLinecap="round"/>
  </>
}
