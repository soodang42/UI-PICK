import model from './space-model.json'
import type {Variant} from './schema'

const {rows,cols,transform,threshold}=model
const dimensions=rows*cols+3

// Average the triangular basis across the whole interval instead of rounding
// the box to a cell. A one-pixel move across a grid line stays a small change.
function coverage(start:number,end:number,cells:number){
 const cdf=(x:number)=>{
  const u=Math.min(1,Math.max(-1,x))
  return u<0 ? .5*(1+u)**2 : 1-.5*(1-u)**2
 }
 const a=start*(cells-1),b=end*(cells-1)
 return Array.from({length:cells},(_,j)=>(cdf(b-j)-cdf(a-j))/(b-a))
}

function embedding(variant:Variant){
 if(!variant.canvas)return
 const home=variant.pages.find(p=>p.blocks.some(b=>b.plane))
 if(!home)return
 // Same channels as training/space_distance.py. No words, colours, nav
 // decoration, path coordinates, artwork styles or user identifiers.
 const feature=Array.from({length:4},()=>new Float64Array(dimensions))
 const seen=new Set<string>()
 let total=0
 for(const block of home.blocks){
  const p=block.plane
  if(!p)continue
  const x=p.x/360,y=p.y/560,r=(p.x+p.w)/360,b=Math.min(1,(p.y+p.h)/560)
  const w=r-x,h=b-y
  if(w<.02||h<.01||w*h>.90)continue
  const role=p.photo||p.paths.length?0:block.kind==='button'?1:p.size>0?2:p.icon?3:-1
  if(role<0)continue
  const key=[role,p.x,p.y,p.w,p.h].join(',')
  if(seen.has(key))continue
  seen.add(key)
  const mass=Math.sqrt(w*h)
  total+=mass
  const channel=feature[role]
  const ox=coverage(x,r,cols),oy=coverage(y,b,rows)
  for(let j=0;j<rows;j++){
   for(let i=0;i<cols;i++)channel[j*cols+i]+=mass*oy[j]*ox[i]
  }
  channel[dimensions-3]+=mass*.45*w
  channel[dimensions-2]+=mass*.45*h
  channel[dimensions-1]+=mass*.45*(1-w*h)
 }
 // Insufficient evidence should not trigger a regeneration.
 if(seen.size<3||!Number.isFinite(total))return
 return feature.map(channel=>transform.map(row=>{
  let s=0
  for(let k=0;k<dimensions;k++)s+=row[k]*channel[k]
  return s/total
 }))
}

// Continuous geometric distance, not a probability or an aesthetic score.
export function spaceDistance(a:Variant,b:Variant):number{
 const left=embedding(a),right=embedding(b)
 if(!left||!right)return 1
 let square=0
 for(let i=0;i<left.length;i++){
  for(let j=0;j<dimensions;j++)square+=(left[i][j]-right[i][j])**2
 }
 return Math.min(1,4*Math.sqrt(square))
}

export function similarSpaces(a:Variant,b:Variant):boolean{
 return spaceDistance(a,b)<=threshold
}
