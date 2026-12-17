import {MapPin, Navigation} from 'lucide-react'
import {stores} from './state'

const colors=[
  ['#ffdf98','#ff8460','#ce5157','#602b40','#fce4a2','#fff4db'],
  ['#e7f5c7','#a2cf91','#4f917b','#164c4d','#ffd783','#fff7d5'],
  ['#d6ebff','#86c7ec','#2874cb','#243581','#f9c66e','#fffad9']
]
export function Panorama({i}:{i:number}){
  const [sky,far,middle,front,sun,light]=colors[i%3]
  return <svg className="mo-panorama" viewBox="0 0 300 180" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <rect width="300" height="180" fill={sky}/>
    <circle cx={i%2?105:200} cy={i===0?82:58} r={i===0?42:31} fill={sun} stroke={light} strokeWidth="4"/>
    <path fill={light} d="M16 44Q17 34 34 35Q43 16 64 33Q80 33 85 44Z M220 26Q224 19 240 19Q249 6 263 17Q279 18 281 26Z"/>
    <g stroke={front} strokeWidth="2.2" fill="none" strokeLinecap="round"><path d="M125 34q6 -1 9 5q5 -6 11 -4M105 48q4 0 7 4q4 -4 7 -3"/></g>
    <path fill={far} d="M0 60Q49 56 92 90Q122 59 172 83Q215 98 273 65L300 60V180H0Z"/>
    <path fill={middle} d="M0 91L49 74L89 91L128 86L160 103Q233 83 300 95V180H0Z"/>
    {i%3===1?<g>
      <path fill={light} d="M142 112Q144 119 193 132T203 180H98Q200 154 165 142T142 112"/>
      {[9,37,51,75,93,218,244,262,289].map((x,j)=><g key={x} transform={'translate('+x+' '+(82+(j%3)*14)+') scale('+(j%2?1.25:1)+')'}><path d="M0 3V38" stroke={front} strokeWidth="5"/><path d="M0 -32L-15 -2H-8L-23 22H23L8 -2H15Z" fill={front}/></g>)}
      <path fill={front} d="M0 115Q47 131 78 141T135 180H0ZM300 117Q256 144 244 180H300Z"/>
    </g>:<g>
      <path fill={far} d="M0 105H300V180H0Z"/>
      <path fill={light} d="M161 109H240L218 113H171ZM181 118H226L213 122H169ZM148 129H231L227 134H176ZM175 140H250L225 145H151ZM144 157H217L213 162H121Z"/>
      <path fill="none" stroke={light} strokeWidth="2" opacity=".72" d="M56 116h34m-13 14h45m131 -12h33m-184 31h25m135 6h28"/>
      {i%3===0?<g fill={front}>
        <path d="M0 94L300 101V106L0 100Z"/>
        <path fill="none" d="M43 111V65M82 111V66M5 96Q19 97 43 67Q60 96 82 68Q101 94 136 98M139 102V111M220 104V113" stroke={front} strokeWidth="3"/>
        <path d="M0 120Q74 122 150 180H0ZM300 133Q284 128 242 180H300Z"/>
      </g>:<g fill={front}>
        <path d="M107 116H145L137 124H115Z M124 113V77L104 113Z"/><path fill={light} d="M129 85L148 113H129Z"/>
        <path d="M0 114L57 143L87 180H0ZM300 77L263 100L255 130L227 141L209 180H300Z"/>
      </g>}
    </g>}
    <path fill={front} d="M0 180V156Q14 131 33 160Q51 140 67 169Q95 154 107 180ZM300 180V164Q287 131 268 157Q237 150 231 180Z"/>
  </svg>
}
export function Food({i}:{i:number}){
  return <span className={'mo-food mo-food'+i}><svg viewBox="0 0 120 110" aria-hidden="true">
    <ellipse cx="60" cy="92" rx="43" ry="8" fill="#3f2419" opacity=".12"/>
    {i===0?<g transform="rotate(-12 60 55)">
      <path d="M10 64Q14 41 32 39Q50 12 84 32Q105 37 111 65Q114 83 104 87Q94 88 80 76Q60 75 44 78Q12 99 10 64Z" fill="#a9511e"/>
      <path d="M10 67Q6 40 30 36Q53 10 82 25Q106 29 111 62Q115 73 105 80Q87 65 78 67Q56 77 37 67L18 80Q10 81 10 67Z" fill="#f4a443"/>
      <path d="M29 40Q53 17 84 29Q78 53 87 66Q64 81 39 72Q43 56 29 40Z" fill="#d47521"/>
      <path d="M30 40Q53 17 84 29Q73 35 69 55Q44 60 30 40Z" fill="#ffb750"/>
      <path d="M18 56Q19 46 27 45M40 34Q55 25 72 30M91 37Q102 45 102 56" stroke="#ffdc92" strokeWidth="5" fill="none" strokeLinecap="round"/>
      <path d="M49 44l5 -3m9 2l3 4m-8 -12l4 -1m-20 16l4 4m26 1l3 -2" stroke="#fff2c9" strokeWidth="3" strokeLinecap="round"/>
    </g>:i===1?<g>
      <ellipse cx="57" cy="85" rx="47" ry="12" fill="#dce8f9"/>
      <path d="M81 42Q105 31 106 49Q106 69 82 68" stroke="white" strokeWidth="9" fill="none"/>
      <path d="M17 37L23 67Q27 89 55 89Q83 89 86 67L91 37Z" fill="#f9faf9"/>
      <path d="M22 57Q51 72 88 52L86 66Q81 90 55 89Q24 89 22 57" fill="#a6bada"/>
      <ellipse cx="54" cy="36" rx="37" ry="20" fill="#fff"/>
      <ellipse cx="54" cy="36" rx="32" ry="15" fill="#b97138"/>
      <path d="M54 47Q23 35 40 29Q50 25 54 34Q65 23 71 31Q77 40 54 47Z" fill="#ffedcf"/>
    </g>:<g>
      <path d="M15 55L64 21L106 43V82L24 90Z" fill="#ac5936"/>
      <path d="M15 47L106 36V76L19 85Z" fill="#fac674"/>
      <path d="M15 57L106 46V65L19 75Z" fill="#fff1d6"/>
      <path d="M14 47L65 18Q102 17 106 36L106 45L18 57Z" fill="#fff9e7"/>
      {[44,65,86].map(x=><g key={x} transform={'translate('+x+' '+(34-(x-44)*.16)+')'}><path d="M-9 0Q-9 -14 0 -14Q10 -14 9 0Q5 11 0 11Q-4 11 -9 0Z" fill="#e94747"/><path d="M-9 -9L-3 -17L0 -13L5 -19L9 -9Z" fill="#447953"/><circle cx="-3" cy="-4" r="1.7" fill="#fff5bf"/></g>)}
      <path d="M31 62l8 7l7 -9m9 -1l7 8l6 -10m10 0l6 6l7 -9" fill="#ff7461"/>
    </g>}
  </svg></span>
}
const points=[[27,54],[62,28],[77,69]]
export function RoadMap({active,choose,progress}:{active:number;choose?:(i:number)=>void;progress?:number}){
  return <div className="mo-map-art">
    <svg viewBox="0 0 300 172" preserveAspectRatio="none" aria-hidden="true">
      <rect width="300" height="172" fill="#eeece5"/>
      <path fill="#c5e5ca" d="M0 0H119L107 51L54 68L0 43ZM300 172H191L213 118L300 94Z"/>
      <path stroke="#a7d5f4" strokeWidth="23" fill="none" d="M-19 170Q65 126 119 146T309 11"/>
      <path stroke="white" strokeWidth="5" fill="none" d="M28 -10L84 183M87 -10L108 91L142 183M180 -2L124 185M236 0L199 172M249 -2L282 180M0 114L307 23M0 48L305 107M0 122L309 156M122 0L142 171M0 20L163 43L304 10"/>
      <path stroke="#fff" strokeWidth="10" d="M-4 80L300 123M74 180L264 -8"/>
      <path fill="none" stroke="#ffdc85" strokeWidth="5" d="M-4 80L300 123M74 180L264 -8"/>
      <circle cx="154" cy="129" r="16" fill="#5797f453"/><circle cx="154" cy="129" r="6" stroke="#fff" strokeWidth="3" fill="#2860dd"/>
      {progress!==undefined&&<>
        <path d="M70 35L81 90L155 101L154 129" fill="none" stroke="#275cf0" strokeWidth="4" strokeLinecap="round" strokeDasharray="6 6"/>
        <circle cx="70" cy="35" r="6" fill="#2c3743"/>
      </>}
    </svg>
    {progress!==undefined?<span style={{left:[23,27,51,51][progress]+'%',top:[20,52,58,75][progress]+'%'}}><Navigation size={17} fill="currentColor"/></span>:
      points.map(([x,y],i)=><button type="button" aria-label={stores[i].name} aria-pressed={i===active} key={i} style={{left:x+'%',top:y+'%'}} onClick={()=>choose?.(i)}>
        <MapPin size={31} fill="currentColor"/><b>{i+1}</b>
      </button>)}
    <small>예시 지도</small>
  </div>
}
