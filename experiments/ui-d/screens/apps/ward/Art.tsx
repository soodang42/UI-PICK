import {AlarmClock,Bone,Heart,PawPrint,Footprints,Sun} from 'lucide-react'
import resting from '../../assets/dog3.webp'
import play from '../../assets/dog1.webp'
import lead from '../../assets/dog2.webp'
export const photos=[resting,play,lead]
export function Pup(){
 return <svg className="wd-pup" viewBox="0 0 270 212" aria-hidden>
  <ellipse cx="140" cy="197" rx="110" ry="10" fill="#4a2324" opacity=".16"/>
  <path d="M164 158Q200 191 214 151Q220 121 239 140Q253 163 225 186Q203 203 162 181Z" fill="#cc642c" stroke="#50271e" strokeWidth="3"/>
  <path d="M207 164Q216 132 225 133Q251 134 242 168L226 160L222 167Z" fill="#fff4dc"/>
  <path d="M87 88Q171 78 189 118Q217 166 184 191Q143 203 90 189Q66 167 87 88Z" fill="#f19033" stroke="#50271e" strokeWidth="3"/>
  <ellipse cx="163" cy="179" rx="28" ry="18" fill="#fff0d5" stroke="#50271e" strokeWidth="3"/>
  <path d="M90 103Q119 94 156 110Q131 134 138 165L142 185H85Q68 170 88 129Z" fill="#fff6df"/>
  <path d="M82 149Q88 160 86 171Q59 168 61 190Q75 201 103 195Q114 181 109 161M137 154Q143 169 139 177Q119 168 116 189Q125 201 154 196Q172 189 161 164" fill="#fff6df" stroke="#50271e" strokeWidth="3" strokeLinecap="round"/>
  <path d="M70 190L72 184M83 194L85 187M124 191L127 185M137 195L139 189" stroke="#a06744" strokeWidth="2.5" strokeLinecap="round"/>
  <path d="M76 109L153 100L160 127Q124 148 76 134Z" fill="#146b58" stroke="#50271e" strokeWidth="3"/>
  <circle cx="107" cy="144" r="9" fill="#ffd665" stroke="#50271e" strokeWidth="3"/>
  <g transform="rotate(-7 116 96)">
   <path d="M53 64Q32-4 61 10Q90 23 96 40Q116 34 144 42Q151 23 176 12Q199-1 187 71Q210 119 151 128Q87 143 53 121Q20 104 53 64Z" fill="#f08a2f" stroke="#50271e" strokeWidth="3.4"/>
   <path d="M59 59Q46 3 85 45M156 45Q184 6 179 61" fill="#f9afa0" stroke="#b5532d" strokeWidth="3" strokeLinecap="round"/>
   <path d="M106 40Q102 85 81 94Q50 111 43 106Q57 134 117 130Q181 125 187 103Q132 100 120 62L115 39Z" fill="#fff4db"/>
   <ellipse cx="75" cy="78" rx="6" ry="8" fill="#331e20"/><ellipse cx="143" cy="78" rx="6" ry="8" fill="#331e20"/>
   <path d="M99 87Q109 82 119 87Q120 94 110 97Q97 95 99 87Z" fill="#352023"/>
   <path d="M94 102Q102 108 110 100Q116 108 125 102Q123 128 109 126Q97 126 94 102" fill="#50271e"/>
   <path d="M102 115Q107 109 119 115Q118 126 110 126Q102 126 102 115Z" fill="#fa8074"/>
   <g fill="#ff8d79"><ellipse cx="60" cy="96" rx="11" ry="6"/><ellipse cx="162" cy="96" rx="11" ry="6"/></g>
   <path d="M72 59q6 -3 9 0M138 59q4 -3 9 0" fill="none" stroke="#fff0c9" strokeWidth="6" strokeLinecap="round"/>
  </g>
 </svg>
}
export function Art({v}:{v:number}){
 return v===0?<div className="wd-smile" aria-hidden><Bone/><Heart/><Pup/></div>:v===1?
 <div className="wd-family" aria-hidden>{photos.map(src=><img key={src} src={src} alt=""/>)}<PawPrint/></div>:
 <div className="wd-clock" aria-hidden><span><img src={resting} alt=""/></span><AlarmClock/><Sun/><Footprints/></div>
}
