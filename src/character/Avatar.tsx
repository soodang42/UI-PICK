import {useId} from 'react'
import type {AvatarSpec} from './model'

const valid=(c:string,other:string)=>/^#[\da-f]{6}$/i.test(c)?c:other
function mix(a:string,b:string,k:number){
  const channel=(c:string,i:number)=>parseInt(c.slice(i,i+2),16)
  return '#'+[1,3,5].map(i=>Math.round(channel(a,i)*(1-k)+channel(b,i)*k).toString(16).padStart(2,'0')).join('')
}
const mirror=['','translate(200 0) scale(-1 1)']
const spark='M0-12 Q2-2 11 0 Q2 2 0 12 Q-2 2-11 0 Q-2-2 0-12'
const star='M0-17 Q2-18 7-7 L17-5 Q20-3 12 4 L10 6 Q14 21 7 16 L0 12-9 17 Q-13 18-11 6 L-18-2 Q-20-6-7-7Z'
const baseHead='M100 40C64 40 40 59 36 96C32 129 54 147 100 147C146 147 168 129 164 96C160 59 136 40 100 40Z'
const plushHead='M100 40Q82 35 73 44Q53 43 51 60Q32 64 37 87Q23 98 34 112Q28 130 53 135Q59 150 82 145Q97 154 116 146Q140 151 147 136Q170 132 166 112Q178 98 163 87Q167 67 150 60Q144 41 128 44Q113 36 100 40Z'
const starHead='M91 34Q100 19 110 35L130 64L168 71Q188 76 172 94L150 118L155 149Q158 170 136 161L100 146L63 162Q42 170 45 147L50 118L27 94Q12 76 32 71L70 64Z'
const robotHead='M65 47H135Q166 47 166 78V113Q166 143 137 143H63Q34 143 34 113V78Q34 47 65 47Z'
const ghostHead='M38 112C34 58 64 34 100 34S169 57 163 111Q159 143 173 156Q163 181 140 163Q122 190 101 168Q78 189 61 167Q36 184 25 158Q40 146 38 112Z'

export function Avatar({spec}:{spec:AvatarSpec}){
  const {kind:k,mood,accessory,body}=spec
  const unique=useId().replace(/[^a-z0-9_-]/gi,'')
  const id=(key:string)=>'pick-'+unique+'-'+key
  const paint=(key:string)=>'url(#'+id(key)+')'
  const color=valid(spec.color,'#ffcb81'),accent=valid(spec.accent,'#ff6879')
  const outline=mix(color,'#1f1931',.77)
  const black='#31263b',white='#fffcf7'
  const dark=[1,3,5].map(i=>parseInt(color.slice(i,i+2),16)).reduce((v,n,i)=>v+n*[.25,.65,.1][i],0)<93
  const fur=paint('fur'),detail=paint('pop'),cream=paint('vanilla'),gold=paint('gold')
  const robot=k==='robot',ghost=k==='ghost',bird=k==='chick'||k==='penguin',frog=k==='frog'
  const head=robot?robotHead:ghost?ghostHead:k==='star'?starHead:body==='fluffy'?plushHead:baseHead
  const y=frog?72:robot?99:k==='star'?105:100
  const paleEyes=k==='panda'||robot||dark&&!['penguin','fox','hamster'].includes(k)
  const eyes=paleEyes?'#fffdfa':black
  const shades=mood==='cool'&&accessory!=='glasses'
  const standing=body==='tall'
  const fluffy=body==='fluffy'
  const hat=accessory==='hat'||accessory==='wizard'||accessory==='crown'||accessory==='headphones'
  const faceShift=standing?'translate(5 -3) scale(.95 .97)':undefined
  return <svg className="pick-avatar" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="100%" height="100%" aria-hidden="true" focusable="false" style={{display:'block',overflow:'visible'}}>
    <defs>
      {([['fur',color],['pop',accent],['vanilla','#fff4dc'],['gold','#ffcd3d']] as const).map(([name,base])=>
        <radialGradient key={name} id={id(name)} cx="34%" cy="18%" r="83%">
          <stop stopColor={mix(base,'#ffffff',name==='fur'&&dark?.29:.43)}/>
          <stop offset=".58" stopColor={base}/>
          <stop offset=".87" stopColor={mix(base,name==='gold'?'#e47723':'#682a4e',.13)}/>
          <stop offset="1" stopColor={mix(base,'#562344',.28)}/>
        </radialGradient>)}
      <linearGradient id={id('visor')} x2=".2" y2="1">
        <stop stopColor="#21253c"/><stop offset="1" stopColor="#44426a"/>
      </linearGradient>
      <radialGradient id={id('blush')}><stop stopColor="#ff817f"/><stop offset="1" stopColor="#ff9292" stopOpacity="0"/></radialGradient>
      <clipPath id={id('mask')}><path d={head}/></clipPath>
    </defs>
    <ellipse cx="100" cy="184" rx="54" ry="7" fill="#34233f" opacity=".13"/>
    <ellipse cx="103" cy="183" rx="39" ry="4.5" fill="#34233f" opacity=".1"/>
    <g stroke={outline} strokeWidth="3.1" strokeLinejoin="round" strokeLinecap="round" fill={fur}>
      {['fox','cat','dog','tiger','dragon'].includes(k)&&<g transform={k==='cat'?'translate(12 9) scale(.96)':undefined}>
        <path d="M133 165Q167 145 157 128Q147 105 171 96Q191 121 173 151Q160 170 133 165Z"/>
        <path d="M158 129Q147 105 171 96Q187 116 180 133L174 129 170 134 166 126Z" fill={k==='tiger'?outline:cream} stroke="none"/>
      </g>}
      {k==='dragon'&&mirror.map(t=><path key={t} transform={t} d="M67 157Q19 170 12 128L32 135 29 108 52 135Z" fill={detail}/>)}
      {!ghost&&<>
        {mirror.map(t=><g key={t} transform={t}>
          <path d="M69 155C43 171 50 187 69 186Q92 185 89 171Z" fill={bird?gold:k==='panda'?outline:fur}/>
          <path d="M60 176q4-5 9-5" fill="none" stroke="white" opacity=".45" strokeWidth="2.7"/>
        </g>)}
        <path d={standing?'M70 100Q47 168 77 175Q100 185 123 175Q153 169 130 100Z':'M59 117C42 166 61 177 100 177S156 158 142 117Z'}/>
        {robot?<rect x="79" y="137" width="42" height="30" rx="10" fill={paint('visor')}/>:
          <ellipse cx="100" cy="153" rx={standing?21:27} ry="20" fill={cream} stroke="none"/>}
        {mirror.map((t,i)=><g key={t} transform={t}>
          <path d={bird?'M63 131Q43 112 37 154Q34 166 45 161Q57 155 63 131Z':i?'M53 130Q28 144 45 160Q63 169 67 145':'M53 137Q42 128 34 133C19 145 44 169 60 153L65 143'}
            fill={k==='panda'?outline:fur}/>
          {!bird&&<path d="M43 143l2 4" stroke="white" strokeWidth="3" opacity=".45"/>}
        </g>)}
        {robot?<><circle cx="91" cy="155" r="4.5" stroke="none" fill={detail}/><path d="M102 155h9" stroke="#83f1da"/></>:
          <path d={spark} transform="translate(100 159) scale(.66)" stroke="none" fill={accent}/>}
      </>}
      {accessory==='scarf'&&<g fill={detail}>
        <path d="M127 138Q148 156 165 139L162 153 172 157Q143 176 122 147Z"/>
        <path d="M52 129Q42 145 61 150Q102 162 139 149Q159 145 147 127Z"/>
        <path d="M72 147l4 3M83 149l4 3" stroke={white} opacity=".76"/>
      </g>}
      <g transform={faceShift}>
        {mirror.map((t,i)=><g key={t} transform={t}>
          {(k==='cat'||k==='fox')&&<g transform={k==='fox'?'rotate(-9 52 69)':undefined}>
            <path d="M37 97C32 83 30 28 42 26Q50 24 87 56Z"/>
            <path d="M44 74Q39 36 46 40L70 57Z" fill={k==='fox'?outline:'#ffafae'} stroke="none"/>
            {k==='fox'&&<path d="M48 58L45 46Q49 43 61 54Z" fill={cream} stroke="none"/>}
          </g>}
          {k==='rabbit'&&<g transform={i?'rotate(6 66 65)':'rotate(-12 66 65)'}>
            <path d="M60 67C43 27 48 6 62 6C81 5 86 39 80 65Z"/>
            <path d="M62 54Q51 17 63 18Q74 22 72 54Z" fill={mix(accent,'#ff9d95',.65)} stroke="none"/>
          </g>}
          {['bear','hamster','panda','tiger'].includes(k)&&<>
            <circle cx="55" cy="55" r={k==='bear'?24:21} fill={k==='panda'||k==='tiger'?outline:fur}/>
            <circle cx="55" cy="55" r="12.5" fill={k==='tiger'?cream:mix(accent,'#ffd8cb',.6)} stroke="none"/>
          </>}
          {k==='dog'&&<path d="M75 49C29 7 4 94 23 114Q48 141 53 81L75 64Z" fill={i?detail:mix(color,'#733225',.57)}/>}
          {robot&&<rect x="24" y="79" width="30" height="39" rx="12" fill={detail}/>}
          {k==='dragon'&&<>
            <path d="M63 55Q46 47 48 18Q51 12 59 24Q68 36 80 37L84 57Z" fill={gold}/>
            <path d="M53 77L19 54Q20 84 49 96Z" fill={detail}/>
          </>}
        </g>)}
        {robot&&!hat&&<><path d="M100 46V27" strokeWidth="6"/><circle cx="100" cy="21" r="10" fill={detail}/></>}
        {k==='chick'&&!hat&&<path d="M92 47Q70 15 98 30Q116 2 109 40L117 36Q120 48 109 50" fill={fur}/>}
        <path d={head}/>
        <g clipPath={'url(#'+id('mask')+')'} stroke="none">
          {['penguin','hamster','fox'].includes(k)&&<path fill={cream} d={k==='penguin'?'M48 133C39 93 67 41 100 79C133 41 162 93 152 133L128 155H70Z':k==='fox'?'M33 95Q67 92 100 117Q134 92 167 95L150 150H50Z':'M33 109Q70 98 100 119Q130 98 167 109L150 151H50Z'}/>}
          {k==='dog'&&<path d="M44 37Q83 39 82 78T40 119Q25 109 38 55" fill={mix(color,'#883e2c',.32)}/>}
          {(k==='tiger'||k==='cat')&&<g fill={k==='tiger'?outline:mix(color,outline,.23)}>
            <path d="M92 39q7 52 16 0M76 39q5 40 12 0M112 39q5 40 12 0"/>
            {k==='tiger'&&<path d="M30 84q52 5 0 14M30 103q39 0 0 13M170 84q-52 5 0 14M170 103q-39 0 0 13"/>}
          </g>}
          {ghost&&<path d="M39 144Q40 153 57 146T94 150T139 144T174 145L170 187H22Z" fill={accent} opacity=".22"/>}
          {fluffy&&<path d="M60 72Q60 56 78 58Q81 50 94 54" stroke={white} opacity=".36" strokeWidth="7" fill="none"/>}
          {robot?<><rect x="44" y="65" width="112" height="66" rx="24" fill={paint('visor')}/><path d="M60 70h60l-45 55H48V81Z" fill="white" opacity=".09"/></>:<>
            <ellipse cx="67" cy="66" rx="14" ry="6" fill={white} opacity=".52" transform="rotate(-29 67 66)"/>
            <circle cx="83" cy="57" r="3.2" fill={white} opacity=".56"/>
          </>}
        </g>
        {frog&&mirror.map(t=><g key={t} transform={t}><circle cx="72" cy="65" r="26"/><ellipse fill={white} cx="72" cy="69" rx="18" ry="20" stroke="none"/></g>)}
        {['bear','dog','panda','tiger'].includes(k)&&<ellipse cx="100" cy="119" rx="23" ry="17" fill={cream} stroke="none"/>}
        {mirror.map((t,i)=><g transform={t} key={t}>
          {k==='panda'&&<ellipse cx="71" cy={y} rx="18" ry="22" fill={black} stroke="none" transform="rotate(25 71 100)"/>}
          <ellipse cx={robot?64:59} cy={frog?101:y+16} rx={mood==='shy'?19:13} ry="8" fill={paint('blush')} stroke="none"/>
          {mood==='shy'&&<path d="M55 114l-3 5m10-5-3 5m10-5-3 5" stroke="#db6669" strokeWidth="2.3"/>}
          {(['fox','cat','hamster'].includes(k))&&<path d="M49 108l-16-3m17 10-15 3" strokeWidth="2.1"/>}
          {ghost&&<path d="M55 125Q29 110 34 131Q39 143 55 139"/>}
          {!shades&&<g transform={'translate(72 '+y+')'} stroke={frog?black:eyes} fill={frog?black:eyes}>
            {mood==='sleep'?<path d="M-9-2Q0 8 9-2" strokeWidth="4.3" fill="none"/>:
            mood==='happy'||(mood==='wink'&&i)?
              <path d="M-8 2Q0-10 8 2" fill="none" strokeWidth="4.5"/>:
              <><ellipse rx={mood==='shy'?4.3:6.5} ry={mood==='shy'?6:9.1} stroke="none"/>
                <circle cx={i?1.5:-1.5} cy="-3.3" r="2.6" stroke="none" fill={paleEyes&&!frog?robot?'#44ceeb':black:'#fff'}/></>}
          </g>}
        </g>)}
        {bird?<path d="M87 112Q99 101 113 112Q102 130 87 112Z" fill={gold} stroke="#b15e21" strokeWidth="2.1"/>:
          <g transform={'translate(100 '+(frog?104:robot?111:116)+')'} stroke={robot||dark&&!['dog','hamster','fox','panda','tiger','bear'].includes(k)?white:black} strokeWidth="3.5" fill="none">
            {mood==='happy'?<><path d="M-10-2Q0 0 10-2Q8 11 0 11T-10-2Z" fill={black}/><path d="M-4 6Q0 4 4 6" stroke="#ff9a96"/></>:
             mood==='sleep'?<ellipse rx="3" ry="3.8"/>:
             ['cat','bear','fox','panda','dog','hamster','tiger'].includes(k)?
             <><path d="M-11 1q5 7 11 0q6 7 11 0M0 1v-5"/><path d="M-4-7H4Q0 0-4-7Z" strokeWidth="2.6" fill={k==='cat'?'#ffa09f':black}/></>:
             <path d={frog?'M-17-2Q0 14 17-2':'M-7-1Q0 8 7-1'}/>}
          </g>}
        {k==='dragon'&&<path d="M92 104l1 2m14-2-1 2" strokeWidth="3.5"/>}
        {(accessory==='glasses'||shades)&&<g transform={'translate(0 '+y+')'} strokeWidth="4" stroke="#252237">
          {mirror.map(t=><g key={t} transform={t}>
            <path d="M50-14Q69-21 94-13V-2Q94 14 77 16Q48 19 50-14Z" fill={shades?paint('visor'):'#d7f7ff'} fillOpacity={shades?1:.2}/>
            <path d="M59-7l9-3" stroke="white" opacity=".8" strokeWidth="3"/>
          </g>)}
          <path d="M95-5q5-5 10 0" fill="none"/>
        </g>}
        {((k==='sprout'&&!hat)||accessory==='leaf')&&<g transform="translate(101 42)" stroke="#26714d" fill={accessory==='leaf'?detail:'#8ed94a'}>
          <path d="M0 2Q-41 7-34-26Q-5-31 0 2Q1-27 31-34Q41-3 0 2Z"/>
          <path d="M-16-13l16 15 15-19" strokeWidth="2.3" fill="none"/>
        </g>}
        {accessory==='crown'&&<g transform="translate(104 29) rotate(7)">
          <path d="M-30-13L-12-5 0-23 12-5 30-13 23 12Q0 21-23 12Z" fill={gold} stroke="#96521e"/>
          <path d="M-6 1L0-6 6 1 0 8Z" fill={detail} strokeWidth="1.5"/>
        </g>}
        {accessory==='hat'&&<g transform="translate(91 46) rotate(-7)">
          <path d="M-48 10C-41-36 38-40 56 11Q7-2-48 10Z" fill={detail}/>
          <path d="M-14-18Q-32-11-33 7" fill="none" strokeWidth="2" opacity=".36"/>
          <path d="M57 9Q25-1-48 8Q-86 20-56 21L36 13Z" fill={detail}/>
          <ellipse cy="-25" rx="6" ry="3.4" fill={detail}/>
        </g>}
        {accessory==='wizard'&&<g transform="rotate(-7 100 53)">
          <path d="M55 51Q78 8 134 10L119 24 148 50Z" fill={detail}/>
          <path d="M52 43Q98 31 148 42Q180 55 151 59Q110 48 50 59Q12 54 52 43Z" fill={detail}/>
          <path d={spark} transform="translate(96 28) scale(.75)" fill="#ffde61" stroke="none"/>
        </g>}
        {accessory==='bow'&&<g transform="translate(140 53) rotate(25)" fill={detail}>
          <path d="M0 0Q-31-33-30-3T0 0Q31-34 30-3T0 0Z"/>
          <circle r="8"/><path d="M-11-3l-8-4M10-3l7-5" strokeWidth="2"/>
        </g>}
        {accessory==='flower'&&<g transform="translate(137 53)">
          {[0,72,144,216,288].map(a=><ellipse key={a} cy="-13" rx="10" ry="12" transform={'rotate('+a+')'} fill={detail} strokeWidth="2"/>)}
          <circle r="9" fill={gold} strokeWidth="2.4"/>
        </g>}
        {accessory==='star'&&<path transform="translate(143 62) rotate(16) scale(1.2)" d={star} fill={gold} stroke="#b56827" strokeWidth="2"/>}
        {accessory==='headphones'&&<>
          <path d="M29 95C27 4 171 4 171 95" strokeWidth="13" stroke={outline} fill="none"/>
          <path d="M29 95C27 4 171 4 171 95" strokeWidth="7" stroke={accent} fill="none"/>
          {mirror.map(t=><g key={t} transform={t}><rect x="18" y="77" width="26" height="44" rx="11" fill={detail}/><path d="M25 90v14" stroke={white} opacity=".75"/></g>)}
        </>}
      </g>
    </g>
  </svg>
}
