import {useId} from 'react'
import dog from '../../assets/dog0.webp'

// Illustrative park only. No location or network APIs. Neither pin nor route
// is drawn if a family member is only allowed to see the park name.
export function Park({precise=false}:{precise?:boolean}){
 const id='wo'+useId().replace(/\W/g,'')
 const route='M118 340C35 323 12 215 104 205C152 198 83 112 174 108C218 106 209 156 274 151C349 146 360 239 310 279C265 313 215 345 154 342'
 return <svg className="wo-map" viewBox="0 0 390 460" aria-label={precise?'이번 산책 경로':'공원 위치'} role="img" preserveAspectRatio="xMidYMid slice">
   <defs>
    <pattern patternUnits="userSpaceOnUse" id={id+'grass'} width="98" height="79" patternTransform="rotate(-7)">
      <rect width="98" height="79" fill="#dcecae"/>
      <path d="M13 20L10 16M16 19L18 15M63 44L66 50L71 43M42 71L46 68" fill="none" strokeLinecap="round" stroke="#b8ce87" strokeWidth="2.7"/>
      <circle cx="39" cy="33" r="1.7" fill="#fffbe0"/><circle cx="88" cy="12" r="2" fill="#b4d486"/>
    </pattern>
    <clipPath id={id+'clip'}><circle r="25" cx="154" cy="298"/></clipPath>
    <filter id={id+'grain'}><feTurbulence type="fractalNoise" baseFrequency=".6" numOctaves="3"/></filter>
   </defs>
   <rect width="390" height="460" fill={`url(#${id}grass)`}/>
   <path fill="#c2dc84" d="M0 134Q70 84 120 132Q120 156 96 177Q18 235 0 210ZM228 0H390V207Q334 149 277 131T228 0M0 299Q110 400 260 363L390 309V460H0Z"/>
   <g stroke="#f8e6b5" strokeWidth="28" fill="none"><path d={route}/><path d="M115 340Q208 352 262 372L331 460M78 211Q28 213 -8 186M166 108Q125 64 157 -9M329 172Q357 142 405 144M113 340L158 342"/></g>
   <g fill="none" stroke="#fffae0" strokeWidth="11" opacity=".97"><path d={route}/><path d="M115 340Q208 352 262 372L331 460M78 211Q28 213 -8 186M166 108Q125 64 157 -9M329 172Q357 142 405 144M113 340L158 342"/></g>
   <path d="M251 460Q189 381 137 384T-23 340M242 -10Q349 19 414 91" stroke="#fff9db" strokeWidth="51" fill="none"/>
   <path d="M251 460Q189 381 137 384T-23 340M242 -10Q349 19 414 91" stroke="#99d8ce" strokeWidth="42" fill="none"/>
   <path d="M20 376h32M96 390h33M62 384h12M202 419h14M333 32h29M360 57h14" stroke="#d6ffff" strokeWidth="3" strokeLinecap="round"/>
   <ellipse cx="231" cy="230" rx="81" ry="54" fill="#bfd888"/>
   <ellipse cx="231" cy="225" rx="81" ry="51" fill="#e7f0a7" stroke="#fff8d4" strokeWidth="4" strokeDasharray="6 3"/>
   <g fill="#f3deb2" stroke="#9a643c" strokeWidth="2">
    <path d="M200 232L226 207L245 214L272 240H248L224 220L211 235Z" fill="#e8834c"/>
    <path d="M264 198V225M252 199H275M248 206H279M184 211V230M171 212H198M168 219H198"/>
   </g>
   <g transform="translate(208 190) rotate(-8)"><path d="M0 0Q-7 -9 -11 -3Q-15 1 -11 4Q-15 11 -9 12Q-5 15 -3 8H11Q14 15 19 12Q24 9 20 5Q24 1 20 -3Q16 -7 12 0Z" fill="#fff6dc" stroke="#9a643c" strokeWidth="1.5"/></g>
   {[[12,153,1.1],[80,118,.83],[47,146,1.31],[273,108,.78],[313,123,1.1],[42,324,.82],[23,330,1.1],[355,334,1.3],[320,342,1],[375,365,.82],[365,282,1],[265,352,.74],[13,205,.95],[116,61,1],[160,202,.7],[107,262,.82],[80,279,1.03],[228,95,.75],[376,105,1]].map(([x,y,s],i)=><g key={i} transform={`translate(${x} ${y}) scale(${s})`}>
     <ellipse rx="17" ry="6" cx="-6" cy="2" fill="#9eb56a" opacity=".62"/>
     <path d="M0 -23L1 1" stroke="#92603c" strokeWidth="5" strokeLinecap="round"/>
     <ellipse rx="17" ry="20" cy="-22" fill={i%2?'#508950':'#689e50'}/>
     <ellipse rx="15" ry="16" cx="-3" cy="-27" fill={i%2?'#71ad65':'#8dbd54'}/>
     <path d="M-9 -30Q-8 -35 -5 -36" stroke="#b7dc78" fill="none" strokeWidth="3.5" strokeLinecap="round"/>
   </g>)}
   {Array.from({length:25},(_,i)=>{
     const x=[72,232,16,280,205][i%5]+Math.sin(i*82)*26,y=[153,333,290,67,137][i%5]+Math.cos(i*287)*22
     return <g key={i} transform={`translate(${x} ${y})`}><circle r="3.6" fill={i%2?'#fffdee':'#ff984d'}/><circle r="1.5" fill="#f6d23d"/></g>
   })}
   <rect width="390" height="460" opacity=".12" filter={`url(#${id}grain)`} style={{mixBlendMode:'multiply'}}/>
   <text x="228" y="262" fill="#473f23" fontSize="14" textAnchor="middle" fontWeight="770">강아지 놀이터</text>
   {precise?<>
    <path stroke="#dd6424" strokeWidth="8" fill="none" d={route} strokeDasharray="4 12" strokeLinecap="round"/>
    <circle cx="118" cy="340" r="8" stroke="#ae4112" fill="#fffad6" strokeWidth="3.5"/>
    <path d="M154 342L142 320H166Z" fill="#fffdfa"/>
    <circle r="29" cx="154" cy="298" fill="#fffdfa"/>
    <image x="129" y="273" height="50" width="50" href={dog} clipPath={`url(#${id}clip)`}/>
   </>:null}
 </svg>
}
