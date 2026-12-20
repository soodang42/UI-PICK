import {lighting} from './vectorLighting'
import {shadeColor} from './pigment'
import type {Plane} from './CanvasModel'

// Derive a small tonal range from the geometry of a single filled shape.
// Fine strokes, flat artwork requests and explicit gradients are left intact.
const flat=/플랫|평면|단색|선화|라인\s*아트|무광|그라[데디]이션\s*없|그림자\s*없|\bflat\b|solid colo[u]?r|no (?:gradient|shadow|lighting|texture|gloss)|line art/i
export const keepFlat=(s:string)=>flat.test(s)
export function litPaint(layer:Plane,fill:string,response:ReturnType<typeof materialResponse>){
 if(!response||!/^#[0-9a-f]{6}$/i.test(fill)||layer.paths.length<4)return fill
 const {rank}=response
 const rgb=[1,3,5].map(i=>parseInt(fill.slice(i,i+2),16))
 const white=Math.min(.28,rank*.28)
 const bright='#'+rgb.map(v=>Math.round(v+(255-v)*white).toString(16).padStart(2,'0')).join('')
 return bright+':'+shadeColor(fill,rank*.9)
}

// Use only closed contours with unambiguous point pairs. Leave authored
// paths intact for strokes, controls, thin data marks and full-bleed fields.
export function materialResponse(layer:Plane,d:string,fill:string,i:number){
 if(layer.photo||layer.paths.length<2||layer.size||layer.icon||layer.w<60||layer.h<60||
    !/^#[0-9a-f]{6}(?::#[0-9a-f]{6})?$/i.test(fill)||!/^M[0-9 .LCQST,-]+[zZ]\s*$/.test(d))return
 const rgb=[1,3,5].map(i=>parseInt(fill.slice(i,i+2),16))
 if(Math.max(...rgb)-Math.min(...rgb)<17)return
 const points=(d.match(/-?(?:\d+(?:\.\d+)?|\.\d+)/g)||[]).map(Number)
 if(points.length<6||points.length%2)return
 const span=(axis:number,bound:number)=>{
  const v=points.filter((_,j)=>j%2===axis)
  return (Math.max(...v)-Math.min(...v))/bound
 }
 const w=span(0,layer.w),h=span(1,layer.h)
 const short=Math.min(w*layer.w,h*layer.h)
 if(w>.96&&h>.94||Math.min(w,h)<.065||short<24||w>1.22||h>1.22)return
 const rank=lighting({width:w,height:h,order:i/(layer.paths.length-1)})
 if(rank<.16)return
 return {rank,rim:Math.min(7,short*.068),curved:/[QCTS]/.test(d),area:w*h}
}

// A small repeatable fiber texture. No random values at render time, bitmap
// fetches or continuously evaluated turbulence filters on the gallery grid.
function specks(seed:number){
 let s=seed,marks=''
 const next=()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)>>>12)/1048576
 for(let i=0;i<118;i++)marks+='M'+(.5+next()*30).toFixed(1)+' '+(.5+next()*30).toFixed(1)+'l.3 .1'
 return marks
}
export const fibers=[specks(87),specks(194)]
