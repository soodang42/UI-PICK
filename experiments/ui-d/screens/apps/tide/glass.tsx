import {useId} from 'react'
import sunset from '../../assets/glass6.webp'
import moon from '../../assets/glass7.webp'
export const colors=[
 {name:'바다 비취',hex:'#4f987b'},
 {name:'코발트 블루',hex:'#2649ad'},
 {name:'물빛 하늘',hex:'#6facc1'},
 {name:'우윳빛 진주',hex:'#e1d4b8'},
 {name:'황금 호박',hex:'#d58229'},
 {name:'이끼 초록',hex:'#6b883c'},
]
export type Piece={name:string,color:number,date:string,beach:string,note:string,src:string,crop?:number[]}
export type Panel={name:string,path:string}
export const art=[
 {title:'바다가 노을을 품을 때',label:'해 질 무렵',src:sunset,panels:[
   {name:'하늘',path:'M20 185L418 185V0H20Z'},
   {name:'노을',path:'M113 185C123 105 234 98 245 185Z'},
   {name:'수평선',path:'M20 185H418V360H20Z'},
   {name:'푸른 파도',path:'M36 273C88 209 135 186 189 221C162 225 111 244 160 314Q122 295 67 313Z'},
   {name:'물거품',path:'M141 258Q141 231 189 221Q206 221 247 250C231 249 205 276 188 269Q168 259 141 258Z'},
   {name:'잔물결',path:'M140 257Q165 257 188 269C264 338 326 283 383 296L321 356Q198 351 160 314Q135 281 140 257Z'},
   {name:'모래사장',path:'M48 317Q124 289 168 322C199 348 249 345 319 357L317 408H48Z'},
   {name:'포말',path:'M218 290C297 304 325 231 401 246L382 291Q345 308 287 303Q242 313 218 290Z'}
 ]},
 {title:'달빛을 건너는 파도',label:'별이 뜬 밤',src:moon,panels:[
   {name:'밤하늘',path:'M0 0H438V438H0Z'},
   {name:'달',path:'M255 75A68 66 0 1 0 391 75A68 66 0 1 0 255 75Z'},
   {name:'구름',path:'M0 135Q52 119 75 168Q94 166 102 175Q134 165 155 204Q196 204 211 226Q175 249 111 232Q65 249 0 239ZM255 260Q257 246 298 240Q312 209 352 213Q359 186 400 178L438 157V274Q395 278 355 270Q274 267 255 260Z'},
   {name:'먼 물결',path:'M2 293Q156 202 247 309Q275 335 347 344H190Q145 308 120 292Q74 264 2 293Z'},
   {name:'가장자리',path:'M0 378Q67 289 166 331Q216 356 288 397Q233 412 211 417Q84 347 0 378Z'},
   {name:'파도',path:'M0 378Q87 357 205 416L179 438H0Z'},
   {name:'별빛',path:'M265 329Q363 281 438 286V418Q393 411 378 406C314 387 291 393 254 379Q345 387 399 306Q360 361 265 329Z'},
   {name:'아래 물결',path:'M155 438Q300 369 405 419L370 438Z'}
 ]},
]

// The masks follow the solder of the two bundled reference photographs.
// Each pane receives pigment, grain and reflections from its assigned find.
export function WindowArt({work,pieces,links,brightness,selected=-1,onSelect}:{work:number,pieces:Piece[],links:number[],brightness:number,selected?:number,onSelect?:(i:number)=>void}){
 const id='ti'+useId().replace(/\W/g,'')
 const which=art[work]
 const url=(k:string)=>'url(#'+id+k+')'
 const circle=work===0?<circle cx="217" cy="213" r="176"/>:<circle cx="219" cy="219" r="207"/>
 const region=work?'7 7 424 424':'31 27 372 372'
 return <svg className="ti-art" aria-label={which.title} viewBox={region} style={{filter:'brightness('+(.72+brightness*.0046)+')'}}>
   <defs>
    <clipPath id={id+'clip'}>{circle}</clipPath>
    <radialGradient id={id+'shade'} cx={.2+brightness*.005} cy=".32" r=".75">
     <stop stopColor="#ffedbc" stopOpacity={brightness*.0018}/><stop offset=".74" stopColor="#fffcec" stopOpacity="0"/><stop offset="1" stopColor="#1b1225" stopOpacity=".18"/>
    </radialGradient>
    <linearGradient id={id+'metal'} x1=".1" y1="0" x2=".8" y2="1">
     {['#3f2615','#c3814a','#ffefd4','#885129','#492c1c','#c99d69','#fff7e0','#673815','#edac59','#382216'].map((stopColor,i)=><stop key={i} offset={i/9} stopColor={stopColor}/>)}
    </linearGradient>
    {which.panels.map((pane,i)=><clipPath id={id+'p'+i} key={i}><path d={pane.path}/></clipPath>)}
   </defs>
   <g clipPath={url('clip')} style={{isolation:'isolate'}}>
    <image href={which.src} width="438" height="438"/>
    {which.panels.map((pane,i)=>{
      const item=pieces[links[i]]
      return <g key={i} clipPath={url('p'+i)} pointerEvents="none">
       <image href={which.src} width="438" height="438"/>
       {item&&<>
         <rect width="438" height="438" fill={colors[item.color].hex} style={{mixBlendMode:'color'}} opacity=".92"/>
         <image href={item.src} width="514" height="514" x="-41" y="-36" style={{mixBlendMode:'soft-light'}} opacity=".42"/>
         <rect width="438" height="438" fill={colors[item.color].hex} opacity=".18"/>
       </>}
      </g>
    })}
    <rect width="438" height="438" fill={url('shade')} pointerEvents="none"/>
    {onSelect&&which.panels.map((p,i)=><path key={i} d={p.path} fill="transparent" onClick={()=>onSelect(i)}
      stroke={i===selected?'#fff8d4':'transparent'} strokeDasharray="5 4" strokeWidth="2.8" style={{cursor:'pointer'}}/>)}
   </g>
   <g stroke={url('metal')} strokeWidth={work?7:5} fill="none" pointerEvents="none">{circle}</g>
 </svg>
}

export function Mark(){
 return <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true">
   <circle cx="14" cy="14" r="14" fill="#116a5f"/>
   <g fill="none" stroke="#f6faf3" strokeWidth="1.8" strokeLinecap="round">
    <path d="M-1 15C6 15 13 9 13 -1M12 6Q15 15 29 14M0 20Q9 21 14 15Q18 20 28 20M6 25Q12 25 14 22Q18 25 22 25"/>
   </g>
 </svg>
}
