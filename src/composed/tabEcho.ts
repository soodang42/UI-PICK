import type {Block,MenuTab,Page,Plane} from './schema'

type Layer=Block&{plane:Plane}
const drawn=(block:Block):block is Layer=>!!block.plane
const center=(p:Plane)=>p.y+p.h/2
const name=(text:string)=>text.replace(/\s+/g,'').toLowerCase()

// The fixed navigation is already rendered by Phone. Some drawings include
// a second imitation, sometimes truncated after the active destination.
// Filter a derived view only. Keep the source response and real actions intact.
export function withoutTabEcho(page:Page,tabs:MenuTab[],height:number):Page{
 if(tabs.length<2)return page
 const layers=page.blocks.filter(drawn)
 const candidates=layers.flatMap(b=>{
  const p=b.plane
  if(p.w>180||p.h>84||p.size>19||p.photo||p.paths.length||
     p.y>72&&p.y+p.h<height-88)return []
  const index=tabs.findIndex(t=>name(t.label)===name(b.label)&&(!p.icon||p.icon===t.icon))
  if(index<0||b.items.some(item=>item!==tabs[index].target))return []
  return [{b,p,index}]
 })
 const skip=new Set<Block>()
 for(const {b,p,index} of candidates){
  const row=candidates.filter(a=>Math.abs(center(a.p)-center(p))<=12).sort((a,b)=>a.p.x-b.p.x)
  const last=row[row.length-1].p
  const complete=row.length===tabs.length&&row.every((item,i)=>item.index===i)&&
   last.x+last.w-row[0].p.x>=220
  // If the only label is also the current destination, require an exact
  // glyph match and a collision with larger display text before hiding it.
  const clipped=tabs[index].target===page.name&&p.icon&&b.items.length===0&&layers.some(({plane:q})=>
   q.size>p.size+4&&q.x<p.x+p.w&&q.x+q.w>p.x&&q.y<p.y+p.h&&q.y+q.h>p.y)
  if(!complete&&!clipped)continue
  skip.add(b)
  for(const frame of layers){
   const q=frame.plane
   if(q.w<260||q.h>90||q.h<30||q.size||q.icon||q.photo||q.paths.length||frame.items.length)continue
   if(Math.abs(center(q)-center(p))<=18&&(complete||q.edge&&q.fill==='none'))skip.add(frame)
  }
 }
 if(!skip.size||skip.size>=page.blocks.length)return page
 return {...page,blocks:page.blocks.filter(b=>!skip.has(b))}
}
