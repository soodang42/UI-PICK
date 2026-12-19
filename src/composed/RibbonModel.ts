/** An authored navigation strip in the same 360-unit coordinates as the drawing.
 * Arrays are keyed by the outline's tab index, never by an untrusted URL. */
export type Ribbon={
 height:number;inset:number;bottom:number;radius:number;top:boolean
 fill:string;stroke:string;active:string;ink:string;selected:string
 size:number;icon:number;gap:number;weight:number
 positions:number[];widths:number[];lifts:number[];corners:number[]
 labels:boolean[];icons:boolean[];inline:boolean[]
 glyphs?:string[]
}
const bounded=(n:unknown,low:number,high:number)=>typeof n==='number'&&Number.isFinite(n)&&n>=low&&n<=high
const hex=(s:unknown)=>typeof s==='string'&&/^#[a-f\d]{6}$/i.test(s)

export function validRibbon(value:unknown):value is Ribbon{
 if(!value||typeof value!=='object'||Array.isArray(value))return false
 const n=value as Ribbon
 if(!Array.isArray(n.positions)||n.positions.length>5)return false
 const length=n.positions.length
 const list=(a:unknown,test:(x:unknown)=>boolean)=>Array.isArray(a)&&a.length===length&&Array.from(a).every(test)
 return typeof n.top==='boolean'&&bounded(n.height,44,84)&&bounded(n.inset,0,40)&&bounded(n.bottom,0,24)
  &&bounded(n.radius,0,50)&&bounded(n.size,9,16)&&bounded(n.icon,14,32)&&bounded(n.gap,0,12)
  &&bounded(n.weight,400,900)&&hex(n.ink)&&hex(n.selected)
  &&[n.fill,n.stroke,n.active].every(s=>s==='none'||hex(s))
  &&list(n.positions,x=>bounded(x,0,360))&&list(n.widths,x=>bounded(x,44,360))
  &&list(n.lifts,x=>bounded(x,0,26))&&list(n.corners,x=>bounded(x,0,48))
  &&(n.glyphs===undefined||list(n.glyphs,s=>typeof s==='string'&&s.length<=300&&(s===''||/^M[0-9 .MLCQHVASTZ,-]+$/i.test(s))))
  &&[n.labels,n.icons,n.inline].every(a=>list(a,x=>typeof x==='boolean'))
}

/** Preserve the supplied coordinates when usable. If a touch region is too
 * small or collides, shrink only the space in excess of minimum touch widths,
 * then project each position into the interval left by its neighbours. */
export function ribbonPositions(nav:Ribbon,count:number,viewport:number){
 const scale=viewport/360
 const inset=Math.min(scale*nav.inset,Math.max(0,(viewport-count*44)/2))
 const usable=viewport-2*inset
 const min=Math.min(44,usable/count)
 const wanted=Array.from({length:count},(_,i)=>Math.max(min,(nav.widths[i]??360/count)*scale))
 const extra=wanted.reduce((sum,w)=>sum+w-min,0)
 const ratio=extra>0?Math.min(1,Math.max(0,usable-count*min)/extra):1
 const widths=wanted.map(w=>min+(w-min)*ratio)
 const anchors=widths.map((_,i)=>nav.positions[i]??i*360/count)
 const starts=widths.map((width,i)=>anchors[i]*scale+((nav.widths[i]??360/count)*scale-width)/2)
 // The order in the design may differ from the outline. Keep the original
 // index with the geometry so every label and link follows its control.
 const order=Array.from({length:count},(_,i)=>i).sort((a,b)=>anchors[a]-anchors[b])
 let edge=inset,remaining=widths.reduce((sum,w)=>sum+w,0)
 return order.map(index=>{
  const width=widths[index]
  const left=Math.max(edge,Math.min(starts[index],viewport-inset-remaining))
  edge=left+width
  remaining-=width
  return {index,left,width}
 })
}
