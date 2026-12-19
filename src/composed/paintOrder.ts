// A late pale path can unintentionally repaint an entire mosaic. Only soften
// the fill when its geometry repeats the immediately preceding coloured cells.
type Point = [number,number]
type Cell = Point[]

// Transparent objects often get their silhouette repeated at the very end,
// with an opaque fill in the stroke slot's place. Keep the line while revealing
// the original colours. Never infer a contour from a bounding box alone.
export function clearOutline(art:string[]):number{
 if(art.length<6||art.length>16)return -1
 const layers=art.map(line=>line.split('|'))
 const outline=(path:string)=>path?.match(/^M[^MZ]+Z/)?.[0].replace(/\s+/g,' ').trim()
 for(let i=layers.length-1;i>=Math.max(5,layers.length-4);i--){
  const [ink,stroke,,d]=layers[i]
  if(!/^#[\da-f]{6}$/i.test(ink)||stroke!=='none'&&stroke!==ink)continue
  const edge=outline(d)
  if(!edge)continue
  const rgb=[1,3,5].map(k=>parseInt(ink.slice(k,k+2),16))
  const light=Math.max(...rgb)>120
  // A coloured rim may itself be bright. Require a repeated curved path and
  // several different interior facets before treating a light fill as trim.
  if(light&&(!/[CQ]/.test(edge)||Math.max(...rgb)-Math.min(...rgb)<32))continue
  const base=layers.slice(0,2).findIndex(([fill,,,p])=>fill!=='none'&&fill!==ink&&outline(p)===edge)
  if(base<0)continue
  const xy=edge.match(/-?[\d.]+/g)?.map(Number)
  if(!xy||xy.length%2||!xy.every(Number.isFinite))continue
  const box=bounds(Array.from({length:xy.length/2},(_,j)=>[xy[2*j],xy[2*j+1]]))
  if(box.w*box.h<2500)continue
  const colors=new Set(layers.slice(base+1,i).filter(([fill,,,p])=>
   fill!=='none'&&fill!==ink&&p?.includes('Z')&&outline(p)!==edge).map(([fill])=>fill.toLowerCase()))
  if(light){
   let interior=0
   for(const [fill,,,p] of layers.slice(base+1,i)){
    if(!p?.includes('Z')||fill==='none'||outline(p)===edge)continue
    const vals=p.match(/-?[\d.]+/g)?.map(Number)
    if(!vals||vals.length%2||!vals.every(Number.isFinite))continue
    const cell=bounds(Array.from({length:vals.length/2},(_,j)=>[vals[2*j],vals[2*j+1]]))
    if(cell.w*cell.h>.04*box.w*box.h&&cell.x>=box.x&&cell.y>=box.y&&
       cell.x+cell.w<=box.x+box.w&&cell.y+cell.h<=box.y+box.h)interior++
   }
   if(interior<3)continue
  }
  if(colors.size>=3)return i
 }
 return -1
}

function pale(color:string){
 if(!/^#[\da-f]{6}$/i.test(color))return false
 const rgb=[1,3,5].map(i=>parseInt(color.slice(i,i+2),16))
 return Math.min(...rgb)>=224&&Math.max(...rgb)-Math.min(...rgb)<=24
}

// Only explicitly closed, straight-sided outlines and gently curved tile edges
// qualify. Check each control point against its chord, not just the endpoints.
function cell(d:string):Cell{
 if(!/^M[^MZ]+Z$/.test(d))return []
 const points:Point[]=[]
 for(const [,op,args] of d.matchAll(/([MLCQ])([^MLCQZ]+)/g)){
  const xy=args.trim().split(/[ ,]+/).map(Number)
  if(xy.length!==(op==='C'?6:op==='Q'?4:2)||!xy.every(Number.isFinite))return []
  const [x,y]=xy.slice(-2)
  if(xy.length>2){
   const [a,b]=points[points.length-1]
   for(let i=0;i<xy.length-2;i+=2){
    if(Math.abs((x-a)*(xy[i+1]-b)-(y-b)*(xy[i]-a))>3*Math.hypot(x-a,y-b))return []
   }
  }
  points.push([x,y])
 }
 return points.length>=3&&points.length<=8?points:[]
}

function bounds(shape:Cell){
 const xs=shape.map(p=>p[0]),ys=shape.map(p=>p[1])
 const x=Math.min(...xs),y=Math.min(...ys)
 return {x,y,w:Math.max(...xs)-x,h:Math.max(...ys)-y}
}

function fits(mask:Cell,patch:Cell){
 if(!patch.length||mask.length!==patch.length)return false
 const {w,h}=bounds(mask)
 if(Math.min(w,h)<12)return false
 return mask.every(([x,y])=>patch.some(([a,b])=>Math.abs(x-a)<=.23*w&&Math.abs(y-b)<=.23*h))
}

// A stroked rectangle with two crossing, open divider lines describes four
// cells even though the opaque paint is on the outer rectangle alone.
function grid(paths:string[]):Cell[]{
 const outer=cell(paths[0])
 if(outer.length!==4)return []
 const {x,y,w,h}=bounds(outer)
 if(!outer.every(([a,b])=>(a===x||a===x+w)&&(b===y||b===y+h)))return []
 let midX=NaN,midY=NaN
 for(const d of paths.slice(1)){
  if(!/^M[\d., -]+L[\d., -]+$/.test(d))return []
  const nums=d.slice(1).split(/[L ,]+/).map(Number)
  if(nums.length!==4)return []
  const [a,b,c,e]=nums
  if(a===c&&Math.abs(Math.min(b,e)-y)<3&&Math.abs(Math.max(b,e)-y-h)<3)midX=a
  if(b===e&&Math.abs(Math.min(a,c)-x)<3&&Math.abs(Math.max(a,c)-x-w)<3)midY=b
 }
 if(!(midX>x&&midX<x+w&&midY>y&&midY<y+h))return []
 return [[y,midY],[midY,y+h]].flatMap(([t,b])=>[[x,midX],[midX,x+w]].map(([l,r]):Cell=>[[l,t],[r,t],[r,b],[l,b]]))
}

export function hiddenFacets(art:string[]):Set<number>{
 const result=new Set<number>()
 if(art.length<4||art.length>16||art.some(s=>typeof s!=='string'||s.length>600))return result
 for(let i=art.length-1;i>=Math.max(3,art.length-4);i--){
  const [fill,stroke,width,d]=art[i].split('|')
  if(!pale(fill)||!d||!/^M[MLQCZ\d., -]+$/.test(d))continue
  const paths=d.split(/(?=M)/).map(s=>s.trim())
  if(paths.length<3||paths.length>i)continue
  const masks=paths.length===3&&stroke!=='none'&&Number(width)>0&&!paths[1].endsWith('Z')?
   grid(paths):paths.map(cell)
  if(!masks.length||masks.length>i||masks.some(p=>!p.length))continue
  const total=bounds(masks.flat())
  if(total.w*total.h<3200)continue
  // Only small glints, outlines and trim may follow a suspected overpaint.
  if(art.slice(i+1).some(s=>{
   const [color,,,path]=s.split('|')
   if(color==='none'||!path?.includes('Z'))return false
   return path.split(/(?=M)/).some(d=>{
    const xy=d.match(/-?[\d.]+/g)?.map(Number)
    if(!xy||xy.length%2||!xy.every(Number.isFinite))return true
    const b=bounds(Array.from({length:xy.length/2},(_,p)=>[xy[2*p],xy[2*p+1]]))
    return b.w*b.h>total.w*total.h*.25
   })
  }))continue
  const colors=new Set<string>()
  const match=art.slice(i-masks.length,i).every(s=>{
   const [color,,,path]=s.split('|')
   if(!/^#[\da-f]{6}$/i.test(color)||pale(color)||!path)return false
   colors.add(color.toLowerCase())
   const tile=cell(path)
   const index=masks.findIndex(m=>fits(m,tile))
   if(index===-1)return false
   masks.splice(index,1)
   return true
  })
  if(match&&colors.size>=3){result.add(i);break}
 }
 return result
}
