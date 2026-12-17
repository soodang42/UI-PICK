import type {Kind} from '../types'
import {art} from '../visual'
import {BookOpen,Coffee,Compass,GraduationCap,Leaf,PawPrint,Sparkles,Sun} from 'lucide-react'

const palettes=[
  ['#ffe0c6','#ffeedd','#bd7444','#49271f'],
  ['#b4ddff','#fff7e1','#c48a53','#4d3022'],
  ['#d8efbb','#7b4a35','#492a23','#291a15'],
  ['#f8d4e9','#fbf6f2','#d5bbb0','#452e2a'],
  ['#fece96','#e7a56b','#ac5833','#472c20'],
  ['#dcd9fc','#f2ecdf','#272834','#181a27']
]
function Puppy({i,before}:{i:number;before:boolean}){
  const [,fur,ear,ink]=palettes[i]
  return <svg viewBox="0 0 200 160" className="vd-puppy" aria-hidden="true">
    <g transform={'rotate('+[0,-7,4,-4,5,0][i]+' 100 90)'}>
      <path fill={fur} d="M48 168 Q53 112 100 117 Q145 113 151 168Z"/>
      {i%2?<><path d="M47 75Q30 4 52 14L85 40M153 75Q171 4 148 14L115 40" fill={ear}/>
        <path d="M52 47 46 27 71 48M147 47 154 27 130 48" fill="#f4a29a"/></>:
        <><ellipse fill={ear} cx="47" cy="81" rx="24" ry="46" transform="rotate(16 47 81)"/>
          <ellipse fill={ear} cx="153" cy="81" rx="24" ry="46" transform="rotate(-16 153 81)"/></>}
      <path fill={fur} d="M42 90C39 42 63 26 100 26C138 26 161 45 158 90C163 131 127 137 100 137C73 137 37 131 42 90Z"/>
      {Array.from({length:before?21:12},(_,n)=>{
        const a=(n/(before?21:12))*Math.PI*2
        return <circle key={n} cx={100+Math.cos(a)*51} cy={82+Math.sin(a)*46} r={before?15+n%6:10+n%3} fill={fur}/>
      })}
      {i===5&&<ellipse cx="128" cy="77" rx="25" ry="30" fill={ear}/>}
      <ellipse fill="#fff6e7" cx="100" cy="104" rx="31" ry="23"/>
      <g fill={ink}>{[74,126].map(x=><g key={x}><ellipse cx={x} cy="81" rx="7" ry="8"/><circle cx={x-2} cy="78" r="2.4" fill="white"/></g>)}</g>
      <g fill="#f5a199" opacity=".7"><ellipse cx="64" cy="97" rx="9" ry="4"/><ellipse cx="136" cy="97" rx="9" ry="4"/></g>
      {!before&&<path d="M91 108V119C91 131 109 131 109 119V108Z" fill="#ed8073"/>}
      <path d="M90 96C90 90 110 90 110 96Q100 111 90 96" fill={ink}/>
      <path d="M100 101Q94 116 86 107M100 101Q106 116 114 107" fill="none" stroke={ink} strokeWidth="3" strokeLinecap="round"/>
      {before?<g fill={fur}>{[31,51,72,92,112,132,153].map((x,n)=><ellipse key={x} cx={x+8} cy={51+(n%2)*5} rx="16" ry={23+n%4*3}/>)}</g>:
        <g transform="rotate(-13 78 37)"><path d="M74 38Q46 16 56 46Q61 53 74 38Q101 52 94 31Q91 22 74 38" fill={i%2?'#f35860':'#225cde'}/><circle cx="74" cy="38" r="6" fill="#ffe074"/></g>}
      <path d="M65 138Q100 152 135 138" fill="none" stroke={before?'#bc855e':i%2?'#f35860':'#225cde'} strokeWidth="7" strokeLinecap="round"/>
      <circle cx="100" cy="149" r="7" fill="#ffc756"/>
    </g>
  </svg>
}
export function Art({kind,i,before=false}:{kind:Kind;i:number;before?:boolean}){
  const n=i%palettes.length,Logo={pet:PawPrint,book:BookOpen,study:GraduationCap,cafe:Coffee,other:Compass}[kind]
  const original=(kind==='pet'||kind==='book'||kind==='study')&&n===0
  const symbol=[Leaf,Sun,Sparkles][n%3]
  const Mark=symbol
  return <span className="vd-art" style={{background:palettes[n][0]}} aria-hidden="true">
    {original?<img src={art(kind)} alt="" draggable={false}/>:kind==='pet'?<Puppy i={n} before={before}/>:<span className={'vd-object vd-object-'+kind} style={{background:before?'#997053':['#16594c','#214ccf','#bd4844','#5b5a9f','#267680','#111f2e'][n],transform:'rotate('+(n%2?-6:5)+'deg)'}}>
      <b>{['01','02','03','04','05','06'][n]}</b><Logo size={28} strokeWidth={1.6}/><i/>
    </span>}
    <Mark size={16} strokeWidth={2}/>
  </span>
}
