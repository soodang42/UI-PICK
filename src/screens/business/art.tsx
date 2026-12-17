import {BookOpen,CodeXml,Feather,MessageCircle,Palette,PawPrint,Scissors,Sparkles,Waves} from 'lucide-react'
import {art} from '../../visual'

const tones=[
 ['#e8efff','#4465c1','#1e397b','#f9d670'],
 ['#fff2d8','#da7250','#87352f','#ffce70'],
 ['#dff5ec','#3b987c','#19584b','#ffc8bd'],
 ['#f6e6ff','#9266ca','#563479','#ffb0c9']
]
function Shop({i}:{i:number}){
 const [,base,deep,spot]=tones[i]
 return <svg viewBox="0 0 116 98" aria-hidden="true" className="bx-shop">
  <ellipse cx="57" cy="88" rx="53" ry="5" fill={deep} opacity=".15"/>
  <path fill={deep} d="M20 36H100V88H20Z"/>
  <path fill="#fff6e5" d="M18 36H93V88H18Z"/>
  <rect x="24" y="52" width="35" height="28" rx="3" fill={deep}/>
  <path d="M28 55H55V76H28Z" fill="#bbe3ef"/>
  <path d="M29 68 40 55M33 76 51 55" stroke="#fff" strokeWidth="3" opacity=".75"/>
  <rect x="65" y="51" width="21" height="37" rx="2" fill={base}/>
  <path fill={spot} d="M69 55H82V69H69Z"/><circle cx="70" cy="74" r="2" fill="#fff"/>
  <path d="M18 28Q18 22 25 22H92Q99 22 99 28V35H18Z" fill={deep}/>
  <path d="M18 26H94L103 39H9Z" fill={base}/>
  {Array.from({length:7},(_,n)=><path key={n} d={'M'+(9+13.4*n)+' 39l'+(9-2.6*n)+' -13h10.8l'+(-6.4+2.6*n)+' 13v3a6.7 6.7 0 0 1 -13.4 0Z'} fill={n%2?'#fff6dd':base}/>)}
  <circle cx="56" cy="21" r="15" fill="#fffefa" stroke={deep} strokeWidth="2"/>
  <PawPrint x="47" y="12" width="18" height="18" stroke={deep} fill={spot}/>
  <path d="M97 67v21" stroke={deep} strokeWidth="3"/>
  <ellipse cx="97" cy="65" rx="10" ry="14" fill="#50ad84"/>
  <path d="M89 78h16l-2 11H91Z" fill="#bd6444"/>
 </svg>
}
export function Cover({i}:{i:number}){
 const [,base,deep,spot]=tones[i]
 return <svg viewBox="0 0 95 104" className="bx-book" aria-hidden="true">
  <g transform="rotate(-8 47 52)">
   <rect x="18" y="11" width="63" height="84" rx="3" fill={deep}/>
   <rect x="18" y="8" width="61" height="84" rx="3" fill="#fff"/>
   <rect x="15" y="5" width="62" height="85" rx="2" fill={base}/>
   <path d="M21 5v85" stroke={deep} opacity=".5" strokeWidth="2"/>
   <path d="M23 5v85" stroke="#fff" opacity=".25"/>
   <path d="M29 17h33M29 22h21" stroke="#fff" strokeWidth="3"/>
   {i===0?<><circle cx="47" cy="51" r="18" fill={spot}/><rect x="42" y="48" width="28" height="28" fill="#ff754b"/></>:
    i===1?<>{[0,1,2,3].map(n=><rect x={29+n*10} key={n} y={58-n*9} height={17+n*9} width="8" fill={n%2?spot:'#ffdfcd'}/>)}</>:
    i===2?<><circle cx="43" cy="46" r="15" fill="#f699a8"/><circle cx="56" cy="53" r="15" fill="#ffcc66"/><circle cx="44" cy="62" r="15" fill="#726eea"/></>:
    <path d="M27 77V50l14 10V45l13 10V34l17 13v30Z" fill={spot}/>}
   <path d="M28 83h12" stroke="#fff" strokeWidth="1.5"/>
  </g>
 </svg>
}
export function Avatar({i}:{i:number}){
 const [bg,hair,deep,top]=tones[i%4]
 const skin=['#ffcba6','#ffe0bc','#c88b6e','#ffd5c2'][i%4]
 return <svg className="bx-face" viewBox="0 0 80 80" aria-hidden="true">
  <rect width="80" height="80" rx="40" fill={bg}/>
  {i%2===1?<rect x="14" y="9" width="52" height="61" rx="24" fill={deep}/>:null}
  <path d="M12 80q6-24 28-24t28 24" fill={hair}/>
  <path d="M34 54h12v9q-6 7-12 0Z" fill={skin}/>
  <ellipse cx="40" cy="38" rx="21" ry="22" fill={skin}/>
  <circle cx="19" cy="41" r="4.6" fill={skin}/><circle cx="61" cy="41" r="4.6" fill={skin}/>
  {i%2===0?<path d="M18 39Q10 21 24 13Q33 2 52 11Q71 17 61 39L56 27Q45 37 35 30Q23 37 22 29Z" fill={deep}/>:<path d="M19 37Q12 17 36 10Q64 6 62 37Q39 31 37 18Q34 30 19 37" fill={deep}/>}
  <circle cx="32" cy="40" r="1.9" fill="#392927"/><circle cx="48" cy="40" r="1.9" fill="#392927"/>
  <path d="M36 48q4 4 8 0" stroke="#7e392f" strokeWidth="1.9" fill="none" strokeLinecap="round"/>
  {i%3===0&&<g stroke="#26243a" strokeWidth="1.8" fill="none"><circle cx="31" cy="40" r="6"/><circle cx="49" cy="40" r="6"/><path d="M37 40h6"/></g>}
  {i%3===2&&<path d="M15 29Q20 4 43 9Q62 11 62 29H15Z" fill={top}/>}
  <path d="M34 72h12" stroke={top} strokeWidth="3" strokeLinecap="round"/>
 </svg>
}
export function Visual({kind,i,cover=i}:{kind:string;i:number;cover?:number}){
 const [bg,base,deep,spot]=tones[cover%4]
 const Icon=(kind==='services'?[Scissors,Waves,PawPrint,Sparkles]:[MessageCircle,BookOpen,CodeXml,Palette])[i%4]
 return <span className={'bx-art bx-art-'+kind} style={{backgroundColor:bg,color:deep}} aria-hidden="true">
  {kind==='salon'?<Shop i={i}/>:kind==='market'?<Cover i={cover}/>:kind==='members'?<Avatar i={i}/>:
   <><i style={{backgroundColor:spot}}/><em style={{backgroundColor:base}}/>
    {kind==='services'||i===0?<img alt="" src={art(kind==='services'?'pet':'study')} style={{transform:'rotate('+[0,-9,8,-6][i%4]+'deg)'}}/>:<Icon className="bx-art-big" strokeWidth={1.7}/>}
    {kind==='services'||i===0?<b><Icon size={14}/></b>:<Feather className="bx-art-mark" size={16}/>}</>}
 </span>
}
export function MapArt({place}:{place:number}){
 return <svg className="bx-map" viewBox="0 0 276 96" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
  <rect width="276" height="96" fill="#e8ebdf"/>
  <path fill="#bfdcb8" d="M0 0h67L42 33 0 24Zm0 49 68 19-3 28H0Zm178-49h53l-9 34-58-4Z"/>
  <path fill="none" stroke="#9cd5eb" strokeWidth="16" d="M264-5Q191 90 83 113"/>
  <path fill="none" stroke="white" strokeWidth="5" d="M-7 24L320 84M68-10 40 100M12-8l100 111M103-4l44 104M219-11l-33 121M0 72l300-39M157-7 121 100"/>
  <path fill="none" stroke="white" strokeWidth="10" d="M-10 44Q139 43 204 88L303 110"/>
  <path fill="none" stroke="#375fcc" strokeWidth="3" strokeDasharray="4 4" d={['M42 44L105 48L138 58L151 22','M42 44L90 46L126 40L184 20','M42 44L75 44L90 64L75 77'][place]}/>
  <circle cx="42" cy="44" r="6" fill="#375fcc" stroke="white" strokeWidth="3"/>
  <g transform={'translate('+['151 22','184 20','75 77'][place]+')'}>
   <path fill="#e85845" stroke="#fff" strokeWidth="1.5" d="M0 5Q-17-7-7-16Q0-22 7-16Q17-7 0 5"/><circle cy="-10" r="3.2" fill="white"/>
  </g>
 </svg>
}
