// Read only the same 30×30 sample used for palette estimation. This is an
// occupancy check, not subject recognition. Faint or flat art is ambiguous.
type Cell='paper'|'drawn'|'unclear'
export function cellContent(rgba:Uint8ClampedArray):Cell{
 if(rgba.length!==30*30*4)return 'unclear'
 const light:number[]=[]
 let strong=0,tinted=0
 for(let i=0;i<900;i++){
  const r=rgba[i*4],g=rgba[i*4+1],b=rgba[i*4+2]
  if(rgba[i*4+3]!==255)return 'unclear'
  const y=r*.2126+g*.7152+b*.0722
  if(i%30&&Math.abs(y-light[i-1])>25)strong++
  if(i>=30&&Math.abs(y-light[i-30])>25)strong++
  if(Math.max(r,g,b)-Math.min(r,g,b)>50)tinted++
  light.push(y)
 }
 light.sort((a,b)=>a-b)
 const spread=light[810]-light[90]
 // A light, near-neutral field may still contain paper fibres and JPEG noise.
 if(light[450]>=180&&spread<=22&&light[899]-light[0]<=55&&strong<=6&&tinted<=4)return 'paper'
 // Require both broad tonal range and local structure. A gradient is not enough.
 return spread>=60&&strong>=80?'drawn':'unclear'
}

// Repair only one unambiguous displacement in a newly commissioned sheet.
// Every existing match must keep its reading-order rank. Exchange whole cells
// so a palette and its pixels never diverge, and never duplicate a source.
export function artOrder(requested:readonly boolean[],content:readonly Cell[]){
 const order=Array.from({length:9},(_,i)=>i)
 if(requested.length!==9||content.length!==9||!order.every(i=>
  typeof requested[i]==='boolean'&&(content[i]==='drawn'||content[i]==='paper')))return order
 const wanted=order.filter(i=>requested[i]),actual=order.filter(i=>content[i]==='drawn')
 if(wanted.length===9||wanted.length!==actual.length)return order
 const missing=wanted.filter(i=>content[i]==='paper')
 const extra=actual.filter(i=>!requested[i])
 const run=(indexes:number[])=>indexes.every((n,i)=>n===indexes[0]+i)
 if(missing.length<2||!run(missing)||!run(extra))return order
 if(wanted.some((n,i)=>content[n]==='drawn'&&actual[i]!==n))return order
 missing.forEach((n,i)=>{
  order[n]=extra[i]
  order[extra[i]]=n
 })
 return order
}
