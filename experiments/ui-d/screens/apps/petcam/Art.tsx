import {useId} from 'react'
import d0 from '../../assets/dog0.webp'
import d1 from '../../assets/dog1.webp'
import d2 from '../../assets/dog2.webp'
import d3 from '../../assets/dog3.webp'
export const pics=[d0,d1,d2,d3]
export function Art({v}:{v:number}){
 const id='petphoto'+useId().replace(/[^a-zA-Z0-9]/g,'')
 return <svg viewBox="0 0 320 248" width="100%" height="100%" aria-hidden="true">
 <defs><clipPath id={id+'a'}><rect x="24" y="23" width="272" height="197" rx="31"/></clipPath>
 <clipPath id={id+'b'}><circle cx="155" cy="110" r="84"/></clipPath></defs>
 {v===0?<><rect x="18" y="17" width="284" height="209" rx="37" fill="#202d38"/><image x="24" y="23" width="272" height="197" href={d3} preserveAspectRatio="xMidYMid slice" clipPath={'url(#'+id+'a)'}/>
 <path d="M44 74V47H71M249 47H276V74M44 169V196H71M249 196H276V169" stroke="white" strokeWidth="4" strokeLinecap="round" fill="none"/>
 <circle cx="68" cy="68" r="7" fill="#fc6662"/></>:v===1?
 <>{[1,0].map((n,i)=><g key={n} transform={'translate('+(i?114:29)+' '+(i?49:41)+') rotate('+(i?11:-14)+' 75 98)'}><rect x="0" y="4" width="160" height="185" fill="#af926d" rx="4"/><rect width="160" height="185" fill="#fffdf7" stroke="#ede1cd" rx="4"/><image x="9" y="9" width="142" height="142" href={pics[n]} preserveAspectRatio="xMidYMid slice"/><path d="M16 166H78M91 166H98" stroke="#a98a6a" strokeWidth="3"/><rect x="50" y="-10" width="64" height="25" fill="#f3d073" opacity=".85"/></g>)}</>:
 <><circle cx="155" cy="110" r="97" fill="#c1b2ff"/><image x="71" y="26" width="168" height="168" clipPath={'url(#'+id+'b)'} href={d0}/><rect x="48" y="165" height="63" width="220" rx="31" fill="#3e326d"/>
 {[4,8,11,7,16,28,18,7,4,12,24,16,10,4,11,19,11,8,4].map((h,i)=><rect key={i} x={75+i*9} y={196-h*.74} height={h*1.48} width="5" rx="2.5" fill={i===5?'#eff28b':'#cebfff'}/>)}</>}
 </svg>
}
