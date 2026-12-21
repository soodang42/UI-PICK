import {useId} from 'react'
export function Linen({i}:{i:number}){
 return <g>
  {i===0?<><path d="M-34 5L-15 -2Q-1 11 15 -2L34 5L50 38L31 46L28 30V94H-31L-29 30L-33 46L-50 38Z" fill="#fffdef"/>
   <path d="M-30 53H28M-30 66H28M-30 79H28M-15 2Q-1 16 15 2" stroke="#2e80a7" fill="none" strokeWidth="6"/>
   <path d="M6 21H21V32L14 36L6 32Z" fill="#ffb23a"/></>:i===1?<><path d="M-33 0H30V103Q14 96 -33 103Z" fill="#f57a42"/>
   <path d="M-34 87H30M-34 79H30" stroke="#ffe89e" strokeWidth="4"/>
   <path d="M-21 7H18V23H-21Z" fill="#ef6138"/></>:<>
   <path d="M-57 0H56Q51 57 81 115L-39 105Q-64 62 -57 0" fill="#fffbd7"/>
   {Array.from({length:9},(_,k)=><path key={k} d={`M${-53+k*13} 1q-4 44 17 102`} stroke="#edbd5a" fill="none" opacity=".6" strokeWidth="4"/>)}
   <path d="M-53 15H52M-48 83L64 87" stroke="#edbd5a" strokeWidth="5"/>
  </>}
  {[-22,22].map(x=><rect x={x} y="-9" width="6" height="19" fill="#653f28" rx="2" key={x}/>)}
 </g>
}
export function Art({v}:{v:number}){
 const id='sx'+useId().replace(/\W/g,'')
 return <svg aria-hidden width="100%" height="100%" viewBox="0 0 320 260" style={{display:'block',background:['#a8dffd','#163445','#feeaa9'][v]}} preserveAspectRatio={v===0?'xMidYMid slice':'xMidYMid meet'}>
 {v===0?<><circle cx="227" cy="61" r="36" fill="#fff7bc"/>
  <path d="M-24 68Q-9 39 9 46Q14 18 41 20Q82 15 81 60Q104 60 113 71Z M227 92Q241 70 252 77Q269 43 294 60Q328 50 331 95Z" fill="#fffff3"/>
  <path d="M-50 194Q9 141 72 173T191 173T354 123V302H-50Z" fill="#86b68b"/>
  <path d="M-13 215Q106 145 196 216T339 171L352 302H-20Z" fill="#478966"/>
  <path d="M-42 212L38 174L93 213V284H-42M102 231L165 184L209 232V283H102Z" fill="#fff0c6"/>
  <path d="M-36 207L39 169L94 207L64 209L39 191L-18 222M106 226L166 178L212 228L146 228Z" fill="#d46c4f"/>
  <rect x="37" y="213" width="20" height="39" fill="#2b736f"/>
  <path d="M-23 56Q155 170 343 51" stroke="#584938" strokeWidth="3" fill="none"/>
  <g transform="translate(39 88) rotate(17) scale(.62)"><Linen i={1}/></g>
  <g transform="translate(122 110) rotate(5)"><Linen i={0}/></g>
  <g transform="translate(235 103) rotate(-9) scale(.82)"><Linen i={2}/></g>
 </>:v===1?<><defs><linearGradient id={id} x2="0" y2="1"><stop stopColor="#fdbb52"/><stop offset=".8" stopColor="#ed875a" stopOpacity=".05"/></linearGradient></defs>
  <path d="M4 226Q163 -140 316 225" stroke="#badfdd" strokeDasharray="2 5" fill="none" strokeWidth="2"/>
  <path d="M4 226Q163 -140 316 225Z" fill={`url(#${id})`}/>
  <circle cx="208" cy="60" r="36" fill="#ffdc7e"/>
  <path d="M0 211L126 126L163 169L212 116L333 217V260H0Z" fill="#387077"/>
  <path d="M0 193L98 172L184 221L329 181V265H0Z" fill="#20535f"/>
  <path d="M0 222H320" stroke="#a7e6e4" strokeWidth="3"/>
 </>:<>
  <path d="M48 20L234 14L280 219L111 253Z" fill="#fff6d8"/>
  <g transform="translate(86 74) rotate(-20) scale(1.24)"><Linen i={0}/></g>
  <g transform="translate(204 50) rotate(17) scale(1.27)"><Linen i={1}/></g>
  <path d="M71 134H251L224 235H94Z" fill="#e85036"/><path d="M73 133H249" stroke="#a53920" strokeWidth="12" strokeLinecap="round"/>
  {[0,1,2,3,4,5,6].map(k=><path key={k} d={`M${108+17*k} 159V210`} stroke="#ffb858" strokeWidth="8" strokeLinecap="round"/>)}
  <path d="M267 65L272 80L287 85L272 91L267 106L261 91L245 85L261 80Z" fill="#fff"/>
 </>}
 </svg>
}
