import {paintPrint,type Print} from './Printmaking'
import type {Plan,Variant} from './schema'
import {apiFetch} from '../ai/connection'
import {splitArtwork,artId} from './ProjectArt'
import {artOrder,cellContent} from './ArtPlacement'

export type Painting={image:string;palette:string[]}
export function useDrawingOnly(brief:string){
 return /(?:일러스트|손그림|삽화|수채화|유화|드로잉|판화|만화|그림책|illustration|drawings? only)/i.test(brief)&&
   !/(?:일러스트|삽화|그림|만화).{0,4}(?:없이|쓰지|제외|금지|빼|말고)|no illustrations?/i.test(brief)
}
export const needsPicture=(scene?:string)=>!!scene?.trim()&&!/^(none|없음)$/i.test(scene.trim())
export function subjectsFor(plan:Plan,brief:string,count=9){
 if(/(?:이미지|그림|원화|삽화).{0,4}(?:금지|없이|빼|쓰지|제외|없게)|텍스트만|글씨만|no (?:images?|artwork|illustrations?)/i.test(brief))return
 if(!useDrawingOnly(brief)&&/사진.{0,4}(?:금지|없이|빼|쓰지|제외)|no photos?/i.test(brief))return
 if(!plan.sketches?.slice(0,count).some(s=>needsPicture(s.art)))return
 const subjects=plan.sketches?.map(s=>Array.from(s?.art?.trim()||'').slice(0,78).join(''))
 return subjects?.length===9&&subjects.every(Boolean)?subjects.map(s=>needsPicture(s)?s:'none'):undefined
}

// Estimate highlight, dark and chromatic accents from the actual commission.
// Older backends and non-visual requests use these three colours only.
async function tones(image:string){
 const img=new Image()
 img.src=image
 await img.decode()
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=30
 const ctx=canvas.getContext('2d')!
 ctx.drawImage(img,0,0,30,30)
 const raw=ctx.getImageData(0,0,30,30).data
 const pixels=Array.from({length:900},(_,i)=>[raw[4*i],raw[4*i+1],raw[4*i+2]])
 const y=([r,g,b]:number[])=>r*.2126+g*.7152+b*.0722
 const chroma=(p:number[])=>Math.max(...p)-Math.min(...p)
 const distance=(a:number[],b:number[])=>a.reduce((n,c,i)=>n+(c-b[i])**2,0)
 pixels.sort((a,b)=>y(a)-y(b))
 let centers=[pixels[50],pixels[850],pixels.reduce((a,b)=>chroma(a)>chroma(b)?a:b)]
 for(let j=0;j<6;j++){
  const sums=centers.map(()=>[0,0,0,0])
  for(const rgb of pixels){
   const d=centers.map(c=>distance(rgb,c))
   const bucket=sums[d.indexOf(Math.min(...d))]
   rgb.forEach((v,i)=>bucket[i]+=v)
   bucket[3]++
  }
  centers=sums.map(([r,g,b,n],i)=>n?[r/n,g/n,b/n]:centers[i])
 }
 const palette=centers.map(c=>'#'+c.map(v=>Math.round(v).toString(16).padStart(2,'0')).join(''))
 return {palette,content:cellContent(raw)}
}
export async function commission(project_id:string,token:string,subjects:string[],signal:AbortSignal,account:(remaining:number)=>void,illustrated=false){
 const response=await apiFetch('/api/plates',{method:'POST',signal,
  headers:{'X-UI-Pick':token,'Content-Type':'application/json'},
  body:JSON.stringify({project_id,consent:true,subjects,...(illustrated?{illustrated:true}:{})})})
 const data=await response.json()
 if(Number.isFinite(data.remaining_krw))account(data.remaining_krw)
 if(!response.ok||data.source!=='ai'||typeof data.image!=='string')throw Error(
  ['image_permission','organization_verification','image_model','auth'].includes(data.error)?data.error:'art'
 )
 const images=await splitArtwork(data.image)
 if(images.length!==9)throw Error('art')
 const samples=await Promise.all(images.map(tones))
 const order=artOrder(subjects.map(needsPicture),samples.map(s=>s.content))
 return order.map(i=>({image:images[i],palette:samples[i].palette}))
}
export function withArt(v:Variant,painting?:Painting){
 return {...v,pages:v.pages.map(page=>({...page,blocks:page.blocks.map(b=>{
  if(!b.plane||!artId(b.plane.photo))return b
  const {print,...plane}=b.plane as typeof b.plane&{print?:Print}
  if(print){
   const artwork=paintPrint(print,plane)
   return {...b,plane:{...plane,artwork,technique:print.technique}}
  }
  return painting?{...b,plane:{...plane,artwork:painting.image}}:b
 })}))}
}
