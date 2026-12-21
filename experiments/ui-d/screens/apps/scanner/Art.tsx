import {useId} from 'react'
const inks=['#123d32','#812d26','#223872']
export const templates=['인쇄소 영수증','봄 전시 포스터','기획 노트']
export function Paper({n}:{n:number}){
 const color=inks[n]
 return <svg width="100%" height="100%" viewBox="0 0 216 298" preserveAspectRatio="none" style={{display:'block',fontFamily:'Pretendard, sans-serif'}} aria-label={templates[n]}>
  <rect width="216" height="298" fill={['#faf8ed','#ffeed3','#fffff9'][n]}/>
  {n===0?<g fill={color}>
   <rect x="13" y="15" width="21" height="21" rx="5" fill={color}/><path d="M17 30L23 21L30 30Z" fill="#f6d259"/>
   <text x="39" y="30" fontSize="11" fontWeight="810">PAPER WORKS</text>
   <path d="M14 48H202M14 128H202M14 198H202" stroke={color} strokeWidth=".8"/>
   <text x="14" y="76" fontSize="18" fontWeight="780">거래 내역서</text>
   <text x="14" y="93" fontSize="8">다정 인쇄 공방　·　5월 16일</text>
   <text x="14" y="120" fontSize="7">품목</text>
   <text x="138" y="120" fontSize="7">수량</text>
   <text x="199" y="120" fontSize="7" textAnchor="end">금액</text>
   {['미색 모조지 · A5','두꺼운 표지 · A4','무선 제본'].map((s,i)=><g key={s} transform={`translate(14 ${145+19*i})`} fontSize="8.4">
    <text>{s}</text><text x="125">{[60,3,3][i]}</text><text x="185" textAnchor="end">{['6,000','4,500','9,000'][i]}</text>
   </g>)}
   <text x="14" y="218" fontSize="11" fontWeight="700">합계</text><text x="199" y="218" fontSize="14" fontWeight="760" textAnchor="end">19,500원</text>
   <text x="14" y="285" fontSize="6.7" letterSpacing="1">PAPER WORKS　/　NO. 009</text>
   <g transform="translate(168 255) rotate(-19)" fill="#bd4233" opacity=".8">
    <circle r="20" fill="none" stroke="#bd4233"/><circle r="17" fill="none" stroke="#bd4233" strokeWidth=".5"/>
    <text y="4" textAnchor="middle" fontSize="10.5" fontWeight="810">완납</text>
   </g>
   {Array.from({length:24},(_,k)=><path key={k} d={`M${15+k*3} 248v20`} stroke={color} strokeWidth={1+(k%3)/2}/>)}
  </g>:n===1?<g>
   <rect x="9" y="9" width="198" height="280" stroke={color} fill="none"/>
   <text x="19" y="45" fontSize="27" fill={color} fontWeight="870" letterSpacing="-2">찬란한 봄</text>
   <text x="20" y="59" fontSize="7" letterSpacing="1.4" fill={color}>BLOOMING SEASON</text>
   <circle cx="107" cy="157" r="81" fill="#ffcb64"/>
   <path d="M95 244L100 134" stroke="#215647" strokeWidth="4"/>
   <path d="M97 217Q55 232 45 186Q93 175 97 217M99 230Q114 182 173 198Q157 244 99 230Z" fill="#215647"/>
   {Array.from({length:11},(_,i)=><ellipse key={i} cx="107" cy="95" rx="13" ry="33" transform={`rotate(${i*360/11} 107 131)`} fill="#e34d29"/>)}
   <circle cx="107" cy="131" r="26" fill="#3a3022"/>
   <text x="19" y="270" fill={color} fontSize="15" fontWeight="730">04.06 — 04.29</text><text x="141" y="270" fill={color} fontSize="8">북쪽 전시관</text>
  </g>:<g>
   {Array.from({length:15},(_,i)=><path key={i} d={`M4 ${20+i*19}h212`} stroke="#c1d6ee" strokeWidth=".8"/>)}
   <path d="M23 0V298" stroke="#e8a6a7"/>
   <path d="M32 47H170" stroke="#e1f486" strokeWidth="11"/>
   <g fill={color} transform="rotate(-2 100 100)">
    <text x="33" y="48" fontSize="16" fontWeight="750">작은 전시 기획 노트</text>
    <text x="34" y="89" fontSize="10">하나. 계절의 색을 정하기</text><text x="34" y="108" fontSize="10">둘. 공간에 어울리는 화분 찾기</text>
    <path d="M52 147L42 214H128L126 145ZM45 189L76 169L98 187L124 163M62 242Q74 198 129 220L124 211M129 220L118 227" stroke={color} strokeWidth="2" fill="none"/>
    <circle cx="91" cy="160" r="8" fill="#fca454"/>
    <text x="140" y="193" fontSize="9" transform="rotate(-14 140 193)">첫 시안</text>
    <text x="73" y="265" fontSize="11" fontWeight="650">금요일에 다시 보기!</text>
   </g>
  </g>}
 </svg>
}
export function Art({v}:{v:number}){
 const id='dsr'+useId().replace(/\W/g,'')
 return <svg viewBox="0 0 320 260" aria-hidden="true" width="100%" height="100%" style={{display:'block',background:['#24323f','#e6efe1','#ffbfa3'][v]}}>
 <defs>
  <linearGradient id={id+'d'} x2="1" y2="1"><stop stopColor="#344353"/><stop offset=".7" stopColor="#182b36"/><stop offset="1" stopColor="#07141a"/></linearGradient>
  <linearGradient id={id+'s'} x2="0" y2="1"><stop stopColor="#eeeeec"/><stop offset="1" stopColor="#add7b1"/></linearGradient>
  <filter id={id+'shadow'} x="-70%" y="-70%" width="250%" height="250%"><feDropShadow dx="5" dy="8" stdDeviation="5" floodColor="#311826" floodOpacity=".23"/></filter>
 </defs>
 {v===0?<><rect x="-90" y="-100" width="500" height="460" fill={`url(#${id}d)`}/>
   <path d="M-50 -10L147 -10L65 270L-80 275Z" fill="#fff" opacity=".04"/>
   <g transform="translate(161 128) rotate(-9) scale(.72) translate(-108 -149)" filter={`url(#${id}shadow)`}><svg width="216" height="298"><Paper n={0}/></svg>
   <path d="M-5 23V-5H23 M194 -5H221V23 M221 274V303H194 M22 303H-5V274" stroke="#a2fff5" strokeWidth="5" fill="none"/>
   <rect y="151" width="216" height="3" fill="#50d9cd"/><rect width="216" height="151" fill="#27dacc" opacity=".12"/>
   </g>
   <g transform="translate(269 60) rotate(12)"><path d="M0 0V127" stroke="#d7c4a0" strokeWidth="9" strokeLinecap="round"/><path d="M-4 127L0 142L4 127Z" fill="#f9c393"/><path d="M-1 139L0 144L1 139Z" fill="#1c1727"/></g>
  </>:v===1?<>
   <g filter={`url(#${id}shadow)`}>
   <path d="M45 69Q45 55 59 55H110L126 70H259Q276 70 276 87V218H45Z" fill="#29674b"/>
   <g transform="translate(95 27) rotate(-9 60 80) scale(.63)"><svg width="216" height="298"><Paper n={2}/></svg></g>
   <g transform="translate(133 49) rotate(8 65 68) scale(.6)"><svg width="216" height="298"><Paper n={0}/></svg></g>
   <path d="M33 131Q30 115 49 115H123L146 134H275Q291 134 287 149L271 220Q268 231 256 231H63Q52 231 49 218Z" fill={`url(#${id}s)`}/>
   <rect x="68" y="162" width="102" height="35" fill="#fefde5" rx="5"/><path d="M80 175H153 M80 183H124" stroke="#448060" strokeWidth="3"/>
   <circle cx="229" cy="184" r="26" fill="#206449"/><path d="M218 184L226 192L242 175" fill="none" stroke="#fafee4" strokeWidth="5"/>
   </g>
  </>:<>
   {[0,2,1].map((n,i)=><g key={n} transform={`translate(${41+i*49} ${36-i*6}) rotate(${i*14-16} 66 113) scale(.67)`} filter={`url(#${id}shadow)`}>
    <svg width="216" height="298"><Paper n={n}/></svg>
   </g>)}
   <path d="M241 54L247 80Q251 99 236 101Q220 105 218 88L207 42Q204 30 216 27Q226 25 229 34L241 81Q243 90 235 91Q229 93 228 86L221 57" stroke="#4533b9" strokeWidth="4.5" fill="none" strokeLinecap="round"/>
  </>}
 </svg>
}
