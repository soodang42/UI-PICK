import {useId} from 'react'
export function Art({v}:{v:number}){
 const id='shift'+useId().replace(/[^a-zA-Z0-9]/g,'')
 return <svg width="100%" height="100%" viewBox="0 0 320 250" fill="none" aria-hidden="true">
 <defs>
 <linearGradient id={id+'cup'} x1=".1" x2=".9" y1=".6" y2=".4"><stop stopColor="#c9d2b3"/><stop offset=".63" stopColor="#fff8d8"/><stop offset="1" stopColor="#fffef4"/></linearGradient>
 <linearGradient id={id+'coffee'} x1="0" x2=".8" y1=".25" y2="1"><stop stopColor="#6a321f"/><stop offset="1" stopColor="#c57639"/></linearGradient>
 <linearGradient id={id+'schedule'} x1="0" x2="1" y1="0" y2=".8"><stop stopColor="#c5c3ff"/><stop offset="1" stopColor="#8171f4"/></linearGradient>
 </defs>
 {v===0?<g>
 <ellipse cx="149" cy="200" rx="135" ry="35" fill="#103d2b" opacity=".25"/>
 <ellipse cx="159" cy="190" rx="132" ry="36" fill="#b4bc90"/>
 <ellipse cx="159" cy="184" rx="132" ry="36" fill={'url(#'+id+'cup)'}/>
 <ellipse cx="161" cy="182" rx="96" ry="25" stroke="#97a283" strokeWidth="4"/>
 <path d="M217 100C282 51 294 137 225 151" stroke="#c9d4b7" strokeWidth="22"/>
 <path d="M214 96C283 52 284 131 225 148" stroke="#fff6d9" strokeWidth="14"/>
 <path d="M57 83C61 131 64 193 141 194C223 195 224 137 230 83Z" fill={'url(#'+id+'cup)'}/>
 <path d="M62 104Q145 160 226 103L224 121Q153 184 65 123ZM68 139Q146 198 220 139L216 151Q149 205 75 154Z" fill="#165239"/>
 <ellipse cx="143" cy="83" rx="87" ry="41" fill="#fffaf0"/>
 <ellipse cx="143" cy="82" rx="78" ry="35" fill="#582f23"/>
 <ellipse cx="143" cy="88" rx="74" ry="29" fill={'url(#'+id+'coffee)'}/>
 <path d="M132 68C125 60 112 66 111 72Q110 83 152 99Q180 77 163 69Q148 64 140 76Z" fill="#ffebc3"/>
 <path d="M97 76Q79 86 148 106M177 69Q202 81 158 103" stroke="#ffebc3" strokeWidth="5" strokeLinecap="round"/>
 <path d="M136 84L162 109" stroke="#fff0cb" strokeWidth="4" strokeLinecap="round"/>
 <ellipse cx="227" cy="200" rx="44" ry="22" fill="#94502c"/>
 <ellipse cx="227" cy="194" rx="44" ry="22" fill="#e3a352"/>
 {[[197,190],[213,184],[249,195],[228,199],[238,184],[207,200],[235,208]].map(([x,y],i)=><ellipse key={i} cx={x} cy={y} rx={5+i%2} ry={3+i%3} fill="#653120"/>)}
 </g>:v===1?<g transform="rotate(-9 160 125)">
 <rect x="58" y="40" width="214" height="175" rx="20" fill="#5449af"/>
 <rect x="52" y="33" width="214" height="175" rx="20" fill={'url(#'+id+'schedule)'}/>
 <rect x="65" y="72" width="188" height="122" rx="10" fill="#242232"/>
 {[0,1,2,3].map(i=><g key={i}><rect x={80+44*i} y="18" width="10" height="37" rx="5" fill="#34265a"/><rect x={83+44*i} y="19" width="3" height="27" rx="1.5" fill="#beb4eb"/></g>)}
 {[0,1,2].map(i=><g key={i} transform={'translate(81 '+(97+i*36)+')'}><circle r="6" fill={['#b6ef7a','#bcb3fa','#ffaf90'][i]}/><path d="M16 0H154" stroke="#494656" strokeWidth="14" strokeLinecap="round"/><rect x={16+i*27} y="-7" width={60+i*9} height="14" rx="7" fill={['#b6ef7a','#bcb3fa','#ffaf90'][i]}/></g>)}
 <circle cx="247" cy="171" r="44" fill="#97bc38"/>
 <circle cx="247" cy="166" r="44" fill="#cef978"/>
 <path d="M247 137V167L266 177" stroke="#283520" strokeWidth="6" strokeLinecap="round"/><circle cx="247" cy="166" r="5" fill="#283520"/>
 </g>:<g>
 <rect x="27" y="29" width="143" height="137" rx="40" fill="#2257d4" transform="rotate(-9 100 100)"/>
 <rect x="151" y="83" width="143" height="137" rx="40" fill="#ffc557" transform="rotate(10 222 152)"/>
 <path d="M111 148L51 157Q55 120 82 115Q115 109 127 146Z" fill="#d7eeff"/>
 <circle cx="82" cy="87" r="35" fill="#ffcea1"/>
 <path d="M38 88Q28 57 63 54Q80 22 109 53Q128 59 117 82Q104 82 95 66Q88 88 59 82Q56 105 38 88" fill="#1c2744"/>
 <path d="M72 92V97M98 88V93M83 105Q88 108 92 102" stroke="#3c2c31" strokeWidth="4.4" strokeLinecap="round"/>
 <path d="M189 188Q192 105 229 109Q287 106 270 197Z" fill="#713a30"/>
 <path d="M195 202Q197 173 224 175Q257 177 259 212Z" fill="#f4fdff"/>
 <circle cx="228" cy="151" r="32" fill="#f49968"/>
 <path d="M196 143Q197 98 236 105Q269 113 258 155Q235 142 224 127Q210 146 196 143" fill="#713a30"/>
 <path d="M215 150V155M236 153V158M216 165Q222 171 228 166" stroke="#462524" strokeWidth="4.4" strokeLinecap="round"/>
 <g stroke="#1b4589" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round"><path d="M200 43Q248 37 268 68L269 47M268 68L248 67M127 209Q77 213 55 185L56 207M55 185L78 184"/></g>
 </g>}
 </svg>
}
