import {useId} from 'react'
export function Art({v}:{v:number}){
 const id='lib'+useId().replace(/[^a-zA-Z0-9]/g,'')
 return <svg viewBox="0 0 320 225" width="100%" height="100%" aria-hidden="true">
 <defs><clipPath id={id}><path d="M61 169V95A98 90 0 0 1 257 95V169Z"/></clipPath>
 <linearGradient id={id+'sky'} x1=".5" x2=".5" y1="0" y2="1"><stop stopColor="#92c5d3"/><stop offset=".92" stopColor="#feedb8"/></linearGradient></defs>
 {v===0?<g>
 <g clipPath={'url(#'+id+')'}><rect width="320" height="175" fill={'url(#'+id+'sky)'}/><circle cx="203" cy="68" r="28" fill="#fff3ba"/>
 <path d="M41 95Q91 61 157 100Q223 138 277 91V188H41Z" fill="#85ab79"/>
 <path d="M36 109Q94 144 174 102Q237 69 282 104V188H36Z" fill="#38785e"/>
 <path d="M42 131Q135 103 247 141L266 177H42Z" fill="#144f45"/>
 <path d="M157 0V170M55 90H265" stroke="#fff6e1" strokeWidth="7"/></g>
 <rect x="20" y="159" width="280" height="15" fill="#b3784c" rx="4"/>
 <path d="M35 174V217M284 174V217" stroke="#835335" strokeWidth="12"/>
 {[0,1,2].map(i=><g key={i} transform={'translate('+(56+4*i)+' '+(147-12*i)+')'}><rect width={78-5*i} height="12" fill={['#355768','#d77a40','#eabc52'][i]} rx="3"/><path d={'M7 6H'+(70-5*i)} stroke="#fff3ce" strokeWidth="5"/></g>)}
 <path d="M239 156L261 98L231 82M222 155H259" stroke="#4e4332" strokeWidth="7" fill="none" strokeLinecap="round"/>
 <path d="M198 107Q186 89 201 74Q215 59 236 78Z" fill="#e78735"/>
 <path d="M149 216V168Q149 145 171 145H205Q225 145 225 168V216" fill="#e2a34e"/><path d="M165 215V174H209V215" fill="#ffe1a4"/></g>:v===1?
 <g transform="translate(32 22)"><rect width="256" height="182" rx="18" fill="#213e77"/>
 {[0,1,2].map(j=><g key={j} transform={'translate(16 '+(19+j*51)+')'}>{[0,1,2,3,4,5].map((i)=><g key={i} transform={'translate('+(i*36+(i>2?14:0))+' 0)'}><rect width="29" height="29" rx="6" fill={i===j?'#ffbe55':(i+j)%3===0?'#6882b2':'#d4e6fc'}/><rect x="5" y="31" width="20" height="6" rx="3" fill="#91b5fa"/></g>)}</g>)}
 <path d="M200 190Q164 146 164 122A36 36 0 0 1 236 122Q236 146 200 190Z" fill="#ff8544" stroke="#fff" strokeWidth="3"/>
 <circle cx="200" cy="121" r="15" fill="#fff5db"/></g>:
 <g transform="rotate(-10 160 112)"><rect width="237" height="151" x="37" y="39" rx="20" fill="#283a31"/><rect width="237" height="151" x="37" y="33" rx="20" fill="#bcf298"/>
 <circle cx="87" cy="81" r="22" fill="#1a3025"/>
 <path d="M76 71L87 77L98 71V92L87 97L76 92Z" fill="#d5faab"/>
 <path d="M129 75H230M129 86H205" stroke="#416147" strokeWidth="6" strokeLinecap="round"/>
 {Array.from({length:41},(_,i)=><rect key={i} x={69+i*4.1} y="121" width={[1,3,2,1.75][i%4]} height="31" fill="#1b3325"/>)}
 <circle cx="250" cy="163" r="39" fill="#145639"/><path d="M233 165L244 176L267 149" stroke="#f6ffe4" strokeWidth="7" fill="none" strokeLinecap="round"/></g>}
 </svg>
}
