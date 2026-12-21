import {useId} from 'react'
export function Sample({n}:{n:number}){
 const id='material'+useId().replace(/[^a-z0-9]/gi,'')
 return <svg width="100%" height="100%" viewBox="0 0 160 200" aria-hidden="true">
 <defs><linearGradient id={id}><stop stopColor="#84c2be"/><stop offset=".23" stopColor="#f8ffff"/><stop offset=".57" stopColor="#afe4d9"/><stop offset=".92" stopColor="#5baeae"/><stop offset="1" stopColor="#a8d9d4"/></linearGradient>
 <linearGradient id={id+'can'}><stop stopColor="#b35015"/><stop offset=".21" stopColor="#ffa35f"/><stop offset=".47" stopColor="#fa7831"/><stop offset=".94" stopColor="#e45310"/><stop offset="1" stopColor="#ff985c"/></linearGradient></defs>
 <ellipse cx="80" cy="184" rx="61" ry="9" fill="#123427" opacity=".12"/>
 {n===0?<g transform="rotate(9 80 100)"><path d="M62 29H98V49Q117 62 117 78V167Q117 186 104 184L95 180Q80 191 67 180Q43 191 43 168V78Q43 62 62 49Z" fill={'url(#'+id+')'} stroke="#63aba7" strokeWidth="1.5"/>
 <rect x="59" y="14" rx="5" width="42" height="23" fill="#154236"/>
 {[63,69,75,81,87,93,99].map(x=><path key={x} d={'M'+x+' 17v17'} stroke="#47766a" strokeWidth="2"/>)}
 <path d="M46 73Q80 80 114 73M43 145Q80 154 117 145M43 158Q80 166 117 158" stroke="#588889" strokeOpacity=".5" strokeWidth="3" fill="none"/>
 <path d="M43 82Q80 89 117 82V133Q80 141 43 133Z" fill="#13654e"/><path d="M72 113Q66 95 93 94Q91 116 75 116L68 124" stroke="#c5f78e" fill="#c5f78e" strokeWidth="2"/>
 <path d="M58 65Q56 69 56 75M54 143V163" stroke="white" strokeWidth="4" strokeLinecap="round"/></g>:n===1?<g transform="rotate(-8 80 100)">
 <rect x="35" y="31" width="90" height="154" rx="18" fill="#9ca1a9"/><rect x="33" y="37" width="94" height="143" rx="15" fill={'url(#'+id+'can)'}/>
 <ellipse cx="80" cy="34" rx="41" ry="7" fill="#bbc5cf" stroke="#e3e6df" strokeWidth="4"/><ellipse cx="81" cy="34" rx="10" ry="3" fill="#4a4942"/>
 <circle cx="80" cy="102" r="34" fill="#ffffd4"/><circle cx="80" cy="102" r="28" fill="#ffc654"/>
 {[0,60,120].map(a=><path key={a} d="M80 74V130" transform={'rotate('+a+' 80 102)'} stroke="#ffffd4" strokeWidth="3"/>)}
 <path d="M47 154Q76 160 113 154" stroke="#fffacf" strokeWidth="4" fill="none"/></g>:n===2?<g>
 <path d="M30 57L62 31H129L135 65V176L108 188L30 178Z" fill="#a7b3e5"/>
 <path d="M30 57L109 64V188L30 178Z" fill="#fffaf1"/>
 <path d="M30 57L60 29L127 34L109 64Z" fill="#5978db"/>
 <path d="M30 123L109 131V188L30 178Z" fill="#3568cc"/>
 <path d="M30 120Q52 145 67 126T109 132" fill="#fffaf1"/>
 <path d="M60 30V16L127 20V34Z" fill="#344b94"/>
 <path d="M73 83C58 100 54 111 72 115C93 114 82 93 73 83Z" fill="#446ad2"/></g>:<g transform="rotate(-6 80 100)">
 <path d="M55 18H105V55Q126 64 126 99V169Q126 183 114 183H46Q34 183 34 169V99Q34 65 55 55Z" fill="#539271"/>
 <path d="M49 86V161" stroke="#96caa3" strokeWidth="7" strokeLinecap="round"/>
 <rect x="51" y="15" width="58" height="19" fill="#f6c158" rx="5"/>
 <path d="M34 90H126V154H34Z" fill="#fff8da"/><circle cx="80" cy="123" r="24" fill="#ffb939"/>
 <path d="M76 100Q79 81 97 88Q96 103 76 100Z" fill="#205c32"/></g>}
 </svg>
}
export function Art({v}:{v:number}){
 return <svg viewBox="0 0 320 245" width="100%" height="100%" aria-hidden="true">
 {v===0?<><circle cx="161" cy="126" r="108" fill="#e6f6bf"/><g transform="translate(60 2)"><svg width="200" height="238"><Sample n={0}/></svg></g>
 <path d="M84 45H51V78M51 167V200H84M234 45H267V78M267 167V200H234" fill="none" stroke="#1d6547" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round"/></>:v===1?
 <>{[1,2,3].map((n,i)=><g key={n} transform={'translate('+(i*87+14)+' '+(i===1?3:40)+') rotate('+((i-1)*9)+' 58 85)'}><svg width="120" height="190"><Sample n={n}/></svg></g>)}</>:
 <g><path d="M14 205H305" stroke="#5d76ad" strokeWidth="3" strokeLinecap="round"/>
 <rect x="26" y="55" width="172" height="125" rx="13" fill="#2458bb"/><path d="M196 90H256L285 136V181H196Z" fill="#98d9f0"/><path d="M211 102H248L267 135H211Z" fill="#244372"/>
 <path d="M16 170H293V186H16Z" fill="#2d3c5e"/>{[74,236].map(x=><g key={x}><circle cx={x} cy="181" r="24" fill="#162d4e"/><circle cx={x} cy="181" r="11" fill="#ebf5ff"/></g>)}
 <path d="M82 123Q71 88 145 82Q140 137 87 131L69 151" stroke="#ceff77" strokeWidth="6" fill="#ceff77"/>
 <rect x="218" y="80" width="18" height="10" rx="4" fill="#ffb43a"/><path d="M228 67V54M204 66L198 54M250 66L256 54" stroke="#ffac24" strokeWidth="6" strokeLinecap="round"/>
 </g>}
 </svg>
}
