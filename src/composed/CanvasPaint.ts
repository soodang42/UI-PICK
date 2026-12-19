import {lighting} from './vectorLighting'
import {shadeColor} from './pigment'
import type {Plane} from './CanvasModel'

// Derive a small tonal range from the geometry of a single filled shape.
// Fine strokes, flat artwork requests and explicit gradients are left intact.
const flat=/플랫|평면|단색|그라[데디]이션\s*없이|그림자\s*없이|flat\b|solid colo[u]?r|no gradient/i
export const keepFlat=(s:string)=>flat.test(s)
export function litPaint(layer:Plane,d:string,fill:string,i:number){
 if(!/^#[0-9a-f]{6}$/i.test(fill)||layer.paths.length<4||layer.size||layer.w<60||
    layer.h<60||!/[zZ]\s*$/.test(d)||/[ahvstmlqc]/.test(d))return fill
 const rgb=[1,3,5].map(i=>parseInt(fill.slice(i,i+2),16))
 const saturation=Math.max(...rgb)-Math.min(...rgb)
 if(saturation<17)return fill
 const points=(d.match(/-?(?:\d+(?:\.\d+)?|\.\d+)/g)||[]).map(Number)
 if(points.length<6||points.length%2)return fill
 const span=(axis:number,bound:number)=>{
  const v=points.filter((_,j)=>j%2===axis)
  return (Math.max(...v)-Math.min(...v))/bound
 }
 const w=span(0,layer.w),h=span(1,layer.h)
 if(w>.96&&h>.94||Math.min(w,h)<.065)return fill
 const rank=lighting({width:w,height:h,order:i/(layer.paths.length-1)})
 if(rank<.16)return fill
 const white=Math.min(.28,rank*.28)
 const bright='#'+rgb.map(v=>Math.round(v+(255-v)*white).toString(16).padStart(2,'0')).join('')
 return bright+':'+shadeColor(fill,rank*.9)
}
