import type {CSSProperties} from 'react'
import type {El,Project} from '../types'
import {drawingOrigin,paintOrder,photoId,type Plane} from './CanvasModel'
import {artId,validArtwork} from './ProjectArt'

// Keep the original editable data and stacking order intact.
type Row={p:Plane;id:string;target?:string;left:number;right:number;cy:number;space:number;custom:boolean;chart?:boolean;textUnits?:number}
const rowFor=(e:El):Row[]=>{
 const p=e.block?.plane
 if(!p)return []
 const text=Array.from(e.label).reduce((sum,c)=>sum+(/\s/.test(c)?.25:/[A-Za-z0-9]/.test(c)?.59:/[\x00-\x7f]/.test(c)?.35:.94),0)
 const w=Math.min(p.w,(text+(p.icon?1.6:0))*p.size)
 const left=p.x+(p.w-w)*(p.align==='l'?0:p.align==='r'?1:.5)
 return [{p,id:e.id,target:e.block?.items[0],left,right:left+w,textUnits:text,cy:p.y+p.h/2,space:Math.max(0,(p.h-1.16*p.size)/2),
  custom:!!(e.style?.x||e.style?.y||e.style?.boxH||e.style?.scale||e.style?.width||e.style?.size||e.style?.pad)}]
}

type Rect={l:number;r:number;t:number;b:number}
const rect=(p:Plane):Rect=>({l:p.x,r:p.x+p.w,t:p.y,b:p.y+p.h})
const overlap=(a:Rect,b:Rect,pad=0)=>Math.min(a.r,b.r)-Math.max(a.l,b.l)>-pad&&Math.min(a.b,b.b)-Math.max(a.t,b.t)>-pad
const textRect=(row:Row):Rect=>({l:row.left,r:row.right,t:row.cy-row.p.size*.54,b:row.cy+row.p.size*.54})
const bounds=(row:Row)=>row.p.fill==='none'?textRect(row):rect(row.p)

// Move a short label only when a later opaque layer covers its actual glyphs.
// Seek the closest clear edge without obstructing the other controls. The hit
// target and the text travel together and the source design stays editable.
function clearLabel(rows:Row[],i:number){
 const row=rows[i],{p}=row
 if(p.w>260||p.h>92||p.paths.length||p.size>25)return
 const glyph=textRect(row),start=bounds(row)
 const walls:Rect[]=[]
 let covered=false
 rows.forEach((other,j)=>{
  if(i===j)return
  const q=other.p
  if(j>i&&q.fill!=='none'){
   const area=rect(q)
   walls.push(area)
   if(overlap(glyph,area,-Math.min(4,p.size*.25)))covered=true
  }else if(q.size)walls.push(bounds(other))
  else if(other.target&&q.w<130&&q.h<100)walls.push(rect(q))
 })
 if(!covered)return
 const horizontal=new Set([0]),vertical=new Set([0])
 for(const w of walls){
  for(const d of [w.l-start.r-6,w.r-start.l+6])if(Math.abs(d)<=210)horizontal.add(Math.round(d))
  for(const d of [w.t-start.b-5,w.b-start.t+5])if(Math.abs(d)<=140)vertical.add(Math.round(d))
 }
 let choice:{dx:number;dy:number;cost:number}|undefined
 for(const dx of horizontal)for(const dy of vertical){
  if(!dx&&!dy||dx+p.x<0||dx+p.x+p.w>360||dy+p.y<0)continue
  const candidate={l:start.l+dx,r:start.r+dx,t:start.t+dy,b:start.b+dy}
  if(candidate.l<4||candidate.r>356||candidate.t<3||candidate.b>1800)continue
  if(walls.some(w=>overlap(candidate,w,3)))continue
  const cost=Math.hypot(dx,dy*1.3)+(dx&&dy?9:0)
  if(!choice||choice.cost>cost)choice={dx,dy,cost}
 }
 if(!choice)return
 const {dx,dy}=choice
 row.p={...p,x:p.x+dx,y:p.y+dy}
 row.left+=dx;row.right+=dx;row.cy+=dy
 return {'--layer-move-x':dx/3.6+'cqw','--layer-move-y':dy/3.6+'cqw'}
}

// Keep a glyph on the same button clear of its text. Use only spare inline
// room and never compress type to fit a decoration.
function clearArt(rows:Row[],i:number){
 const row=rows[i],{p}=row
 if(p.fill!=='none'||p.icon||!row.target||p.align==='c')return
 for(let j=i-1;j>=0;j--){
  const other=rows[j],q=other.p
  if(other.target!==row.target||!q.paths.length||q.size||q.h>128||q.h>2*p.h||
     p.x<q.x||p.x+p.w>q.x+q.w||p.y<q.y||p.y+p.h>q.y+q.h)continue
  const side=p.align==='l'?1:-1
  const x0=(side===1?row.left:row.right)-q.x
  const painted=(d:number)=>[0,-p.size*.35,p.size*.35].some(y=>{
   const tone=sample(q,x0+d*side,row.cy+y-q.y)
   return tone&&tone!==q.fill
  })
  if(!painted(0)&&!painted(2))continue
  const room=p.w-(row.right-row.left)
  let amount=2
  while(amount+4<=room&&(painted(amount)||painted(amount+2)))amount+=2
  if(amount+4>room||amount>p.w*.44)return
  amount+=4
  row.left+=side*amount;row.right+=side*amount
  return {[side===1?'--layer-before':'--layer-after']:amount/3.6+'cqw'}
 }
}

function nudge(rows:Row[],i:number){
 const row=rows[i]
 const {p,cy,left,right,space}=row
 if(!space||row.custom)return 0
 let top=-Infinity,bottom=Infinity
 for(let j=0;j<rows.length;j++){
  if(i===j||rows[j].custom)continue
  const {p:q,left:a,right:b,cy:y,space:room}=rows[j]
  if(q.x>=right||q.x+q.w<=left)continue
  if(j<i&&q.fill!=='none'&&q.h<=3&&p.fill==='none'&&Math.abs(y-cy)<p.size*.52){
   if(y<=cy)top=Math.max(top,q.y+q.h+p.size*.53+2)
   else bottom=Math.min(bottom,q.y-p.size*.53-2)
  }
  // Later opaque objects sometimes cover the last few pixels of a label.
  if(j>i&&q.fill!=='none'){
   if(q.y>cy)bottom=Math.min(bottom,q.y-p.size*.55-3)
   else if(q.y+q.h<cy)top=Math.max(top,q.y+q.h+p.size*.55+3)
  }
  if(!q.size||a>=right||b<=left||cy===y)continue
  const needed=.53*(p.size+q.size)+4-Math.abs(y-cy)
  if(needed>0){
   const shift=needed*space/(space+room)
   if(y<cy)top=Math.max(top,cy+shift)
   else bottom=Math.min(bottom,cy-shift)
  }
 }
 if(top>bottom)return 0
 return Math.max(-space,Math.min(space,Math.max(top,Math.min(bottom,cy))-cy))
}

// A clickable sparkline can have its own caption and separate text layers
// inside the same card. Reserve a column for the plot and stack the labels
// in their free block padding, without moving or changing any click targets.
function chartColumns(rows:Row[]){
 const fits=new Map<Row,Record<string,string>>()
 for(const row of rows){
  const {p}=row
  if(row.custom||!p.paths.length||p.photo||p.w<140||p.h<34||p.h>165)continue
  const line=p.paths.every(d=>d.startsWith('none|'))
  if(!line&&p.icon!=='chart')continue
  const labels=rows.filter(({p:q})=>q.size&&(q===p||q.fill==='none'&&!q.paths.length&&
   q.x>=p.x&&q.x+q.w<=p.x+p.w&&q.y>=p.y&&q.y+q.h<=p.y+p.h))
  if(!labels.length||labels.length>4||labels.some(a=>a.custom||fits.has(a)||a.p.size>24))continue
  const side=labels[0].p.align
  if(side==='c'||labels.some(a=>a.p.align!==side))continue
  const left=side==='l'
  const widths=labels.map(a=>{
   const inset=a===row&&p.fill!=='none'?Math.min(15,p.w*.08,p.h*.32):0
   const margin=left?a.p.x-p.x:p.x+p.w-a.p.x-a.p.w
   return margin+inset+(a.right-a.left)*1.06+(a.p.icon?8:0)
  })
  const reserve=Math.ceil(Math.max(...widths)+9)
  if(p.w-reserve<Math.max(55,p.w*.24))continue
  if(p.icon!=='chart'&&!labels.some(a=>{
   for(let x=a.left;x<=a.right;x+=3)for(let y=-a.p.size*.5;y<=a.p.size*.5;y+=3){
    if(sample(p,x-p.x,a.cy+y-p.y))return true
   }
   return false
  }))continue
  labels.sort((a,b)=>a.cy-b.cy)
  const gap=Math.max(...labels.map(a=>a.p.size))*1.16+5
  if(gap*labels.length>p.h)continue
  const stack=labels.some((a,i)=>i&&a.cy-labels[i-1].cy<gap-1)
  const shifts=labels.map((a,i)=>stack?Math.round(row.cy+(i-(labels.length-1)/2)*gap-a.cy):0)
  if(shifts.some((dy,i)=>Math.abs(dy)>labels[i].space+1))continue
  labels.forEach((a,i)=>{
   const dy=shifts[i]
   fits.set(a,dy?{[dy<0?'--layer-below':'--layer-above']:Math.abs(dy*2)/3.6+'cqw'}:{})
   a.cy+=dy
  })
  row.chart=true
  fits.set(row,{...fits.get(row),'--chart-x':left?reserve/p.w*100+'%':'0%',
   '--chart-width':(p.w-reserve)/p.w*100+'%'})
 }
 return fits
}

const paths=new WeakMap<Plane,{path:Path2D;fill:string;stroke:string;width:number}[]>()
let ctx:CanvasRenderingContext2D|null|undefined
function sample(p:Plane,x:number,y:number){
 if(typeof Path2D==='undefined'||!p.paths.length)return
 if(ctx===undefined)ctx=document.createElement('canvas').getContext('2d')
 if(!ctx)return
 let shapes=paths.get(p)
 if(!shapes){
  shapes=paintOrder(p.paths,p.w,p.h,drawingOrigin(p)).map(line=>{
   const [fill,stroke,width,d]=line.split('|')
   return {path:new Path2D(d),fill,stroke,width:+width}
  }).reverse()
  paths.set(p,shapes)
 }
 const origin=drawingOrigin(p)
 x+=origin.x
 y+=origin.y
 for(const shape of shapes){
  if(shape.stroke!=='none'&&shape.width>0){
   ctx.lineWidth=Math.max(2.5,shape.width)
   if(ctx.isPointInStroke(shape.path,x,y))return shape.stroke
  }
  if(shape.fill!=='none'&&ctx.isPointInPath(shape.path,x,y))return shape.fill
 }
}

const rgb=(hex:string)=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255)
const mix=(a:number[],b:number[],k:number)=>a.map((c,i)=>c*(1-k)+b[i]*k)
const hex=(a:number[])=>'#'+a.map(c=>Math.round(c*255).toString(16).padStart(2,'0')).join('')
const light=(a:number[])=>a.reduce((s,c,i)=>s+(.04045>=c?c/12.92:((c+.055)/1.055)**2.4)*[.2126,.7152,.0722][i],0)

// A live backdrop can change after the image was sampled. Only guard a
// complete, unedited camera overlay: photo, open white brackets and caption.
// Never infer that a title or line drawing alone needs this treatment.
function focusFrame(p:Plane){
 if(p.photo||p.size||p.icon||p.fill!=='none'||p.end!=='none'||!p.paths.length||
    p.w<80||p.h<72||p.w/p.h<.5||p.w/p.h>2)return false
 let moves=0
 for(const path of p.paths){
  const [fill,stroke,width,d]=path.split('|')
  if(fill!=='none'||!/^#[\da-f]{6}$/i.test(stroke)||light(rgb(stroke))<.84||
     +width<1||+width>5||!d||/[zZ]/.test(d))return false
  moves+=d.match(/[mM]/g)?.length||0
 }
 return moves>=4
}
function cameraHint(p:Plane){
 return !p.photo&&!p.icon&&!p.paths.length&&p.fill==='none'&&p.end==='none'&&p.align==='c'&&
  p.size>=12&&p.size<=21&&p.w>=80&&p.h<=58&&light(rgb(p.color))>=.84
}
// Short near-white annotations on a photo need only a highlight roll-off.
// Exclude badges, icons, multi-line panels and drawings.
function photoAnnotation(p:Plane){
 return !p.photo&&!p.icon&&!p.paths.length&&p.fill==='none'&&p.end==='none'&&!p.edge&&
  p.size>=11&&p.size<=38&&p.w>=36&&p.h>=p.size&&p.h<=Math.min(64,p.size*2.5)&&
  rgb(p.color).every(c=>c>=248/255)
}
export function viewfinder(project:Project,el:El):'focus'|'caption'|'annotation'|undefined{
 const candidate=el.block?.plane,state=project.composed
 if(!candidate||!state||!el.id.startsWith('co-a-'))return
 const fine=photoAnnotation(candidate)
 if(!fine&&!cameraHint(candidate)&&!focusFrame(candidate))return
 const screen=project.screens.find(s=>s.elements.some(e=>e.id===el.id))
 const page=state.design.variants[state.index]?.pages.find(page=>page.name===screen?.name)
 if(!screen||!page)return
 const photos=screen.elements.filter(e=>e.block?.plane?.photo)
 if(!photos.length)return
 const untouched=(e:El)=>{
  const b=e.block
  if(!b?.plane||b.plane.manualShade||e.label!==b.label||e.locked||e.frozen||e.platformStyle||
     Object.values(e.locks||{}).some(Boolean)||Object.values(e.style||{}).some(v=>v!==undefined))return false
  // The editor can replace paths directly without an element style override.
  return page.blocks.some(source=>source===b||source.label===b.label&&
    source.kind===b.kind&&JSON.stringify(source)===JSON.stringify(b))
 }
 const inside=(p:Plane,q:Plane)=>q.x>=p.x&&q.y>=p.y&&q.x+q.w<=p.x+p.w&&q.y+q.h<=p.y+p.h
 for(const photo of photos){
  const p=photo.block!.plane!
  if(p.w<80||p.h<64||!inside(p,candidate)||!photoId(p.photo)||
     (artId(p.photo)&&!validArtwork(p.artwork))||!untouched(photo))continue
  const above=screen.elements.slice(screen.elements.indexOf(photo)+1)
  const layers=above.filter(e=>e.block?.plane&&inside(p,e.block.plane))
  const frame=layers.find(e=>focusFrame(e.block!.plane!))
  if(!frame){
   if(!fine||!untouched(el)||!layers.some(e=>e.id===el.id)||el.label.includes('\n')||
      (rowFor(el)[0].textUnits||0)*candidate.size>candidate.w)continue
   // A second surface or illustration could be the actual background.
   if(above.some(e=>{
    const r=e.block?.plane
    return e.id!==el.id&&r&&(r.photo||r.fill!=='none'||r.paths.length)&&overlap(rect(r),rect(candidate))
   }))continue
   return 'annotation'
  }
  if(p.w<160||p.h<135||!untouched(frame))continue
  const q=frame.block!.plane!
  const hint=layers.find(e=>{
   const r=e.block!.plane!
   return cameraHint(r)&&(r.y>=q.y+q.h||r.y+r.h<=q.y)&&Math.abs(r.x+r.w/2-q.x-q.w/2)<p.w*.12
  })
  if(!hint||!untouched(hint)||!untouched(el))continue
  if(el.id===frame.id)return 'focus'
  if(el.id===hint.id)return 'caption'
 }
}

function behind(rows:Row[],i:number,x:number,y:number,paper:string){
 for(let j=i;j>=0;j--){
  const q=rows[j].p
  const u=x-q.x,v=y-q.y
  if(u<0||v<0||u>q.w||v>q.h)continue
  const paint=rows[j].chart?undefined:sample(q,u,v)
  const [first,last]=paint?paint.split(':'):[q.fill,q.end]
  if(first==='none')continue
  return last&&last!=='none'?light(mix(rgb(first),rgb(last),.35*u/q.w+.65*v/q.h)):light(rgb(first))
 }
 return light(rgb(paper))
}

// The center of the backdrop can have a very different value from its edge.
// Probe the actual path fills under the type instead of trusting the page color.
function ink(rows:Row[],i:number,dy:number,paper:string){
 const {p,left,right,cy}=rows[i]
 const values=Array.from({length:11},(_,k)=>behind(rows,i,left+(right-left)*(.02+.096*k),cy+dy,paper))
 const score=(a:number[])=>{
  const y=light(a)
  const ratios=values.map(v=>(Math.max(v,y)+.05)/(Math.min(v,y)+.05)).sort((a,b)=>a-b)
  return ratios[0]
 }
 const original=rgb(p.color),min=p.size>=22?3:4.5
 if(score(original)>=min)return {}
 const dark=[.02,.025,.035],pale=[1,1,1]
 const target=values.slice().sort((a,b)=>a-b)[5]>.2?dark:pale
 for(let j=1;j<=10;j++){
  const candidate=mix(original,target,j/10)
  if(score(candidate)>=min&&Math.abs(light(candidate)-light(original))<.28)return {'--layer-ink':hex(candidate)}
 }
 // Multi-tone artwork. Give fine type a quiet opposing halo only where neither
 // black nor white works over all of the sampled area.
 const darkText=target===dark
 if(p.fill==='none'&&!p.paths.length&&p.size<=18&&p.h<=44&&p.w<=220&&
    Math.max(...values)-Math.min(...values)>.38&&rows[i].target){
  return {'--layer-ink':darkText?'#08121c':'#ffffff','--layer-plate':darkText?'#fffffff5':'#132333ed','--layer-round':'999px'}
 }
 const glow=darkText?'#ffffffdc':'#000000b8'
 return {'--layer-ink':hex(darkText?dark:pale),'--layer-halo':'0 0 1px '+glow+',0 0 2px '+glow+',0 0 4px '+glow}
}

// Expose only the projected text boxes to the underlying artwork. Free
// space between the headlines should remain fully visible. User-edited
// geometry and manually set shades always retain their authored appearance.
function guidePhotos(rows:Row[],elements:(El|undefined)[],hints:Map<string,CSSProperties>){
 rows.forEach(({p,id,custom},i)=>{
  if(!p.artwork||!p.shade||Math.max(...p.shade)<75||p.manualShade||custom)return
  const source=elements.find(el=>el?.id===id)
  if(source?.locked||source?.frozen||Object.values(source?.locks||{}).some(Boolean))return
  const boxes:number[][]=[]
  const pct=(n:number)=>Math.max(0,Math.min(100,Math.round(n*100)))
  for(let j=i+1;j<rows.length;j++){
   const row=rows[j],q=row.p
   if(!q.size||q.fill!=='none'||q.paths.length)continue
   const box=textRect(row)
   if(!overlap(rect(p),box))continue
   const el=elements.find(e=>e?.id===row.id)
   if(row.custom||el?.style?.color||el?.style?.align||el?.locked||el?.frozen)return
   if(rows.slice(i+1,j).some(r=>r.p.fill!=='none'&&r.p.x<=box.l&&r.p.x+r.p.w>=box.r&&
    r.p.y<=box.t&&r.p.y+r.p.h>=box.b))continue
   const style=hints.get(row.id) as Record<string,string>|undefined
   const color=style?.['--layer-ink']||q.color
   const brightness=light(rgb(color))
   if(brightness<.4)continue
   const guide=[pct((box.l-p.x)/p.w),pct((box.t-p.y)/p.h),pct((box.r-p.x)/p.w),pct((box.b-p.y)/p.h),q.size,pct(brightness)]
   // Only pass numeric fit estimates. Edited, clipped or icon-bearing copy
   // retains the original calibration. No label is embedded in CSS.
   if(el&&row.textUnits&&!q.icon&&!el.style?.font&&!el.style?.weight&&el.style?.tracking===undefined&&
      !Object.values(el.locks||{}).some(Boolean)&&!el.label.includes('\n')&&
      q.w>0&&p.h>0&&box.l>=p.x&&box.t>=p.y&&box.r<=p.x+p.w&&box.b<=p.y+p.h){
    guide.push(Math.round(row.textUnits*q.size*100/q.w)/100,Math.round(Math.max(0,q.h-q.size*1.08)*50/p.h))
   }
   boxes.push(guide)
   hints.set(row.id,{...style,'--layer-halo':'0 1px 3px #06091070'} as CSSProperties)
  }
  if(boxes.length)hints.set(id,{'--photo-guides':boxes.map(a=>a.join(' ')).join(',')} as CSSProperties)
 })
}

export function legibility(elements:(El|undefined)[],paper:string){
 const rows=elements.flatMap(el=>el?rowFor(el):[])
 const hints=new Map<string,CSSProperties>()
 const placements=rows.map(({p},i)=>p.size?clearLabel(rows,i):undefined)
 const plots=chartColumns(rows)
 rows.forEach(({id,p,custom},i)=>{
  const plot=plots.get(rows[i])
  if(plot){
   hints.set(id,{...placements[i],...plot,...(p.size?ink(rows,i,0,paper):{})} as CSSProperties)
   return
  }
  if(!p.size)return
  if(custom){
   if(placements[i])hints.set(id,placements[i] as CSSProperties)
   return
  }
  const art=clearArt(rows,i)
  const dy=nudge(rows,i)
  const vars:Record<string,string>=dy?{[dy<0?'--layer-below':'--layer-above']:Math.abs(dy*2)/3.6+'cqw'}:{}
  hints.set(id,{...placements[i],...art,...vars,...ink(rows,i,dy,paper)} as CSSProperties)
 })
 guidePhotos(rows,elements,hints)
 return hints
}
