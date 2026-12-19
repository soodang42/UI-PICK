import type {ReactNode} from 'react'
import {shadeColor} from './pigment'

export const editions=['studio','paper','etch','facet','screen','cel','enamel','nocturne','wash'] as const
type Face={fill:string;stroke:string;width:string;d:string;points:number[];prob:number;hidden:boolean;mat:boolean;w:number;h:number}

export function editionFor(style:number|undefined,material:string,moving:boolean,layers:Face[]){
 if(style===undefined||!Number.isInteger(style)||style<1||style>=editions.length||
   moving||material==='flat'||material==='metal'||layers.length>16)return 0
 return layers.some(face=>broad(face))?style:0
}
const broad=({fill,d,w,h,hidden,mat}:Face)=>!hidden&&!mat&&/^#[a-f\d]{6}$/i.test(fill)&&
 d.includes('Z')&&Math.min(w,h)>=10&&Math.max(w,h)>=21&&w*h>=430

// Light and shadow come from each surface's own pigment. Work in sRGB so
// neutrals stay neutral and small ink marks keep their original contrast.
function mix(a:string,b:string,t:number){
 return '#'+[1,3,5].map(k=>Math.round(parseInt(a.slice(k,k+2),16)*(1-t)+parseInt(b.slice(k,k+2),16)*t)
  .toString(16).padStart(2,'0')).join('')
}
const white='#ffffff'
const url=(key:string)=>'url(#'+key+')'

// Use successive path endpoints for a cut rim. Curves remain intact because
// the result is clipped by the authored contour, including any cut-outs.
function facets(face:Face,x:number,y:number){
 if(face.d.indexOf('M',1)!==-1)return null
 const corners=[...face.d.matchAll(/([MLCQ])([^MLCQZ]+)/g)].map(m=>(m[2].match(/-?[\d.]+/g)||[]).slice(-2).map(Number))
 if(corners.length<3||corners.length>24||corners.some(a=>a.length!==2||!a.every(Number.isFinite)))return null
 const pivot=[x+face.w*.42,y+face.h*.38]
 return corners.map(([a,b],i)=>{
  const [c,d]=corners[(i+1)%corners.length]
  const toward=(x:number,y:number)=>[.72*x+.28*pivot[0],.72*y+.28*pivot[1]]
  const normal=((d-b)*.73-(c-a)*.68)/Math.max(1,Math.hypot(d-b,c-a))
  return <path key={i} d={'M'+a+','+b+'L'+c+','+d+'L'+toward(c,d)+'L'+toward(a,b)+'Z'}
   fill={normal<0?white:'#000'} opacity={.08+Math.abs(normal)*(normal<0?.5:.29)} />
 })
}

type Stop=[number,string]
function ramp(id:string,stops:Stop[],radial=false,tilt=.5){
 const body=stops.map(([offset,stopColor],i)=><stop key={i} offset={offset} stopColor={stopColor}/>)
 return radial?<radialGradient id={id} cx=".36" cy=".18" r=".95">{body}</radialGradient>:
 <linearGradient id={id} x1={.5-tilt/2} x2={.5+tilt/2} y1="0" y2="1">{body}</linearGradient>
}

function treatment(f:Face,edition:number,key:string,pattern:string,clear:boolean,isLarge:boolean){
 const {d,fill,w,h,points,prob,stroke,width}=f
 const x=Math.min(...points.filter((_,i)=>!(i%2))),y=Math.min(...points.filter((_,i)=>i%2))
 const light=(v:number)=>mix(fill,white,v)
 const dark=(v:number)=>mix(shadeColor(fill,Math.min(1,v*1.6)),'#000000',v*.63)
 const edge=Math.min(1.5,.036*Math.min(w,h))
 const tint=.25+.25*prob
 let stops:Stop[]=[]
 let radial=false,tilt=.35
 let behind:ReactNode=null,inside:ReactNode=null,extra:ReactNode=null
 const line=(ink:string,weight:number,opacity:number,offset='')=>
  <path d={d} fill="none" stroke={ink} strokeWidth={weight} opacity={opacity} transform={offset||undefined}/>
 const body=(ink:string,opacity:number,dx=0,dy=0)=>
  <path d={d} fill={ink} opacity={opacity} transform={dx||dy?'translate('+dx+' '+dy+')':undefined}/>
 const texture=(opacity:number)=><path d={d} fill={url(pattern)} opacity={opacity}/>
 const spot=(cx:number,cy:number,rx:number,ry:number,opacity:number)=>
  <ellipse cx={x+w*cx} cy={y+h*cy} rx={w*rx} ry={h*ry} fill={white} opacity={opacity}
   transform={'rotate(-27 '+(x+w*cx)+' '+(y+h*cy)+')'}/>
 switch(edition){
  case 1:{ // folded paper, with a distinct bevel and a short, offset contact shadow
   const drop=edge*(isLarge?2.9:1.55)
   behind=<>{body(dark(.85),.12,drop*.75,drop*1.4)}{body(dark(.67),.82,drop*.52,drop)}</>
   stops=[[0,light(.28)],[.63,fill],[1,dark(.16)]]
   inside=<>{line(white,edge*2,.74,'translate(.35 .65)')}{clear&&spot(.27,.27,.35,.08,.25)}</>
   break
  }
  case 2: // engraving with sparse white ground and a dense hatched shadow
   stops=[[0,light(.92)],[.45,light(.52)],[1,fill]]
   inside=<>{texture(.78)}{body(url(key+'fade'),.86)}</>
   extra=line(dark(.7),edge*.95,.85)
   break
  case 3:
   tilt=-.8
   stops=[[0,light(.6)],[.27,fill],[.28,dark(.22)],[.57,light(.06)],[.58,light(.44)],[.83,fill],[1,dark(.55)]]
   inside=<>{facets(f,x,y)}{line(white,edge*2,.69)}</>
   extra=line(dark(.31),edge*.6,.65)
   break
  case 4: // ink registration offset and screened shadows
   behind=body(dark(.65),.57,-edge*1.7,edge*1.65)
   stops=[[0,light(.12)],[.56,fill],[1,dark(.16)]]
   inside=<>{texture(.74)}{body(url(key+'fade'),.67)}</>
   extra=line(dark(.54),edge*.6,.68)
   break
  case 5:
   stops=[[0,light(.21)],[.38,light(.21)],[.38,fill],[.73,fill],[.73,dark(.42)],[1,dark(.42)]]
   extra=line(dark(.91),edge*(isLarge?2.46:1.25),.97)
   if(clear)inside=<>{spot(.28,.23,.12,.037,.85)}{spot(.435,.158,.035,.018,.72)}</>
   break
  case 6:
   radial=true
   behind=body(dark(.82),.75,0,edge*2.4)
   stops=[[0,light(.53)],[.4,fill],[.74,dark(.18)],[.88,dark(.38)],[1,light(.26)]]
   inside=<>{line(dark(.6),edge*4.2,.39)}{line(light(.78),edge*1.6,.92)}
    {spot(.36,.215,.176,.049,.57)}{spot(.57,.124,.044,.028,.75)}</>
   extra=line(dark(.69),edge*.86,.77)
   break
  case 7: // coloured core with an emissive, double-contour rim
   tilt=.86
   stops=[[0,light(.62)],[.24,dark(.37)],[.58,dark(.76)],[.82,dark(.18)],[1,light(.24)]]
   inside=<>{line(light(.45),edge*12,.15)}{line(fill,edge*6,.44)}{line(light(.76),edge*2.15,.96)}
    {clear&&spot(.29,.37,.127,.012,.9)}</>
   extra=line(light(.44),edge,.88)
   break
  default: // watery pigment pools; a broken pencil line follows each contour
   radial=true
   stops=[[0,light(.83)],[.48,light(.32)],[.79,fill],[1,dark(tint)]]
   inside=<>{texture(.32)}{line(dark(.48),edge*3,.3)}{body(url(key+'bleed'),.43)}</>
   extra=<>{line(dark(.7),edge*.69,.8)}<path d={d} stroke={dark(.78)} strokeWidth=".67" strokeDasharray="11 4 8 1 3 6"
    fill="none" transform="translate(-1.1 .9)" opacity=".58"/></>
 }
 return <g key={key}>
  <defs>
   {ramp(key,stops,radial,tilt)}
   {edition===8&&<radialGradient id={key+'bleed'} cx=".7" cy=".84" r=".55">
     <stop stopColor={dark(.7)}/><stop offset=".48" stopColor={fill}/>
     <stop offset=".53" stopColor={light(.8)} stopOpacity=".75"/><stop offset="1" stopColor={fill} stopOpacity="0"/>
   </radialGradient>}
   <clipPath id={key+'cut'}><path d={d}/></clipPath>
   {(edition===2||edition===4)&&<linearGradient id={key+'fade'} x1=".25" x2=".6" y1="0" y2="1">
    <stop stopColor={edition===2?white:fill}/><stop offset=".38" stopColor={edition===2?light(.78):fill}/>
    <stop offset=".76" stopColor={fill} stopOpacity="0"/>
   </linearGradient>}
  </defs>
  {behind}
  <path d={d} fill={url(key)}/>
  {inside&&<g clipPath={url(key+'cut')}>{inside}</g>}
  {extra}
  {stroke!=='none'&&<path d={d} fill="none" stroke={stroke} strokeWidth={width}/>}
 </g>
}

export function IllustrationStyles({layers,edition,id,clear}:{layers:Face[];edition:number;id:string;clear:boolean}){
 const pattern=id+'paper'
 const strongest=layers.filter(broad).sort((a,b)=>b.w*b.h-a.w*a.h)[0]
 const ink=mix(strongest.fill,'#000000',.67)
 return <g data-illustration={editions[edition]}>
  <defs>
   {edition===2&&<pattern id={pattern} patternUnits="userSpaceOnUse" width="5" height="5" patternTransform="rotate(33)">
    <path d="M1 0V5 M3 0V5" stroke={ink} strokeWidth=".65"/><path d="M4 0V5" stroke="white" strokeWidth=".7"/>
   </pattern>}
   {edition===4&&<pattern id={pattern} patternUnits="userSpaceOnUse" width="5" height="5" patternTransform="rotate(20)">
    <circle cx="2.5" cy="2.5" r="1.14" fill={ink}/>
   </pattern>}
   {edition===8&&<pattern id={pattern} patternUnits="userSpaceOnUse" width="27" height="21" patternTransform="rotate(-14)">
    <path d="M1 1L2 4M7 3L8 6M4 7L5 10M23 13L22 16M16 5L15 8M12 16L11 19" stroke={ink} strokeWidth=".65" opacity=".42"/>
    <path d="M9 1L10 3M1 6L2 10M5 2L6 6M18 13L19 16M8 17L8 19M20 4L22 8" stroke="white" strokeWidth="1.1" opacity=".71"/>
   </pattern>}
  </defs>
  {layers.map((layer,i)=>{
   const {fill,stroke,width,d,hidden,mat}=layer
   if(mat&&edition===6)return null
   if(mat)return <rect key={i} width={200} height={140} rx={17} fill={fill} stroke={stroke} strokeWidth={width}/>
   if(hidden)return <path key={i} data-glaze="" d={d} fill={fill} fillOpacity=".075" stroke={stroke} strokeWidth={width}/>
   if(!broad(layer))return <path key={i} d={d} fill={fill} stroke={stroke} strokeWidth={width}/>
   return treatment(layer,edition,id+'plate'+i,pattern,clear,layer.w*layer.h>strongest.w*strongest.h*.65)
  })}
 </g>
}
