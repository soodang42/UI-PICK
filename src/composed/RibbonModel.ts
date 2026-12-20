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

// Estimate a compact label's advance in em. Leave room for accented Latin
// names, Hangul and the slightly heavier current destination.
const advance=(s:string)=>Array.from(s,ch=>/\s/.test(ch)?.28:ch.charCodeAt(0)<128?.62:.93).reduce((a,b)=>a+b,0)

/** Resolve a single rhythm for peer destinations. When the author specifies a
 * special creation action, it may still take a wider slot or higher baseline.
 * The current destination never changes any of these measurements. */
export function ribbonLayout(r:Ribbon,labels:string[],viewport:number,allowSymbols:boolean,custom=false){
 const n=labels.length,scale=viewport/360
 const px=(v:number)=>Math.round(scale*v*100)/100
 const modes=labels.map((_,i)=>!r.icons[i]?'text':!r.labels[i]?'symbol':r.inline[i]?'inline':'stack')
 const vote=(type:string)=>modes.filter(m=>m===type).length
 const symbols=allowSymbols&&vote('symbol')===n
 const words=!custom&&(vote('text')===n||vote('text')>n/2||r.top&&r.height<=56&&vote('text')>0&&!symbols)
 const widths=labels.map(advance)
 const goal=words?Math.max(12,Math.min(15,px(Math.max(15,r.size)))):Math.max(11,Math.min(13,px(Math.max(13,r.size))))
 const inset=Math.min(px(r.inset),Math.max(0,(viewport-widths.reduce((sum,w)=>sum+Math.max(44,w*goal+9),0))/2))
 const slots=ribbonPositions({...r,inset:scale?inset/scale:0},n,viewport)
 const usable=viewport-2*inset
 // Split open space at the midpoint of neighbouring tap regions. If a tab is
 // removed and leaves a hole, share residual space instead of stretching one
 // arbitrary button across it. The visual order and width differences remain.
 const surplus=usable-slots.reduce((sum,s)=>sum+s.width,0)
 const gaps=slots.map((s,i)=>s.left-(i?slots[i-1].left+slots[i-1].width:inset))
 gaps.push(viewport-inset-slots[n-1].left-slots[n-1].width)
 const spread=Math.max(...gaps)>.4*usable/n
 let edge=inset
 for(const [i,slot] of slots.entries()){
  slot.left=edge
  slot.width+=spread?surplus/n:gaps[i]/(i?2:1)+gaps[i+1]/(i===n-1?1:2)
  edge+=slot.width
 }
 let size=Math.max(10,Math.min(goal,...slots.map(s=>(s.width-6)/Math.max(1,widths[s.index]))))
 const icon=Math.max(19,Math.min(28,px(Math.max(symbols?25:23,r.icon))))
 // On a compact inline strip use one leading emblem and a row of titles
 // instead of squeezing the words or mixing tall and short tabs arbitrarily.
 const horizontal=vote('inline')>n/2
 const inline=horizontal&&slots.every(({index:i,width:w})=>w>=widths[i]*size+icon+14)
 const emblem=horizontal&&!inline&&!custom?slots.find(({index:i,width:w})=>modes[i]==='inline'&&w>=widths[i]*size+icon+12)?.index:undefined
 const format=words?'text':symbols?'symbol':inline||emblem!=null?'inline':'stack'
 if(emblem!=null)size=Math.max(size,Math.min(13,...slots.map(s=>(s.width-(s.index===emblem?icon+12:8))/Math.max(1,widths[s.index]))))
 const gap=format==='inline'?Math.max(4,Math.min(6,px(r.gap))):Math.max(2,Math.min(4,px(r.gap)))
 const height=Math.max(44,Math.min(76,px(r.height)),format==='stack'?Math.ceil(icon+size*1.16+gap+14):0)
 return {format,slots,inset,size,icon,gap,height,emblem}
}
