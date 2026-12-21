import {Heart,MessageCircle} from 'lucide-react'
const paper=['#ffd8ab','#b2dbf2','#fbc2c7','#c9e1b6','#ffdc68','#c9b8f3','#ffb461','#89dad2']
const fur=['#f6f3eb','#e7a259','#fff5e8','#a3be69','#fff','#70605a','#fff5df','#e7b376']
export function Face({n}:{n:number}){
 const i=n%8
 return <svg viewBox="0 0 100 100" className="cq-face" aria-hidden>
  <rect width="100" height="100" fill={paper[i]}/>
  <g transform={i%2?'rotate(-8 50 50)':'rotate(7 50 50)'} fill={fur[i]}>
   <ellipse cx="50" cy="103" rx="32" ry="27" fill={['#e0643a','#28457f','#a04969','#3c7961'][i%4]}/>
   {[0,1].map(k=><g key={k} transform={k?'translate(100) scale(-1 1)':''}>
    {i===0||i===5?<><ellipse cx="35" cy="29" rx="11" ry="24" transform="rotate(-13 35 29)"/><ellipse cx="35" cy="29" rx="5" ry="17" fill="#f8b6b3" transform="rotate(-13 35 29)"/></>:i===1||i===4?<path d="M19 53L21 22Q22 16 27 20L48 39Z"/>:<circle cx="26" cy="39" r="14"/>}
    {i===3&&<><circle cx="26" cy="36" r="10" fill="#fff9da"/><circle cx="29" cy="36" r="4" fill="#293419"/></>}
   </g>)}
   <ellipse cx="50" cy="61" rx="37" ry="29"/>
   {i===6&&<path d="M15 58 Q16 31 42 32Q48 48 31 61Z" fill="#934d38"/>}
   {[0,1].map(k=><g key={k} transform={k?'translate(100) scale(-1 1)':''}>
    <ellipse cx="26" cy="68" rx="7" ry="4.5" fill="#f98178" opacity=".64"/>
    {i===3?null:i===2?<path d="M28 59q5 -6 10 0" fill="none" stroke="#412c22" strokeWidth="3" strokeLinecap="round"/>:<ellipse cx="34" cy="58" rx="3.5" ry="5" fill="#322422"/>}
    {i===4&&<circle cx="34" cy="58" r="13" stroke="#242531" strokeWidth="2.7" fill="none"/>}
   </g>)}
   {i===1||i===5?<path d="M43 65q3 6 7 0q4 6 7 0" fill="none" stroke="#36211d" strokeWidth="2.5" strokeLinecap="round"/>:i===3?<path d="M31 54Q50 72 69 54" stroke="#435829" strokeWidth="3" fill="none"/>:<path d="M43 63Q50 65 57 63Q56 75 50 75Q44 75 43 63" fill="#662e2d"/>}
   {i===4&&<path d="M47 55h6" stroke="#242531" strokeWidth="2.7"/>}
   {i===2&&<path d="M49 35Q27 15 50 14Q65 1 69 22Q80 35 57 37Z" fill="#cf3759"/>}
  </g>
 </svg>
}
export function Art({v}:{v:number}){
 return <div className={'cq-art cq-art'+v} aria-hidden>
  {[0,1,2,3].map(i=><div key={i}><Face n={(v*2+i)%8}/></div>)}
  <i>{v===1?<MessageCircle size={31} fill="currentColor"/>:<Heart size={31} fill="currentColor"/>}</i>
 </div>
}
