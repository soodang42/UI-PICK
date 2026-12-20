import {paintPrint,type Print} from './Printmaking'
import type {Plan,Variant} from './schema'
import {apiFetch} from '../ai/connection'
import {splitArtwork,artId} from './ProjectArt'

export type Painting={image:string;palette:string[]}
export function subjectsFor(plan:Plan,brief:string){
 if(/사진\s*(?:금지|없이|빼|쓰지|제외)|일러스트만|no photos?|(?:이미지|그림)\s*(?:금지|없이|빼|쓰지|제외)|텍스트만/i.test(brief))return
 const subjects=plan.sketches?.map(s=>Array.from(s?.art?.trim()||'').slice(0,78).join(''))
 return subjects?.length===9&&subjects.every(Boolean)?subjects:undefined
}

// Estimate highlight, dark and chromatic accents from the actual commission.
// The text model sees three colours only. No camera, upload or pixel data.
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
 return centers.map(c=>'#'+c.map(v=>Math.round(v).toString(16).padStart(2,'0')).join(''))
}
export async function commission(project_id:string,token:string,subjects:string[],signal:AbortSignal,account:(remaining:number)=>void){
 const response=await apiFetch('/api/plates',{method:'POST',signal,
  headers:{'X-UI-Pick':token,'Content-Type':'application/json'},
  body:JSON.stringify({project_id,consent:true,subjects})})
 const data=await response.json()
 if(Number.isFinite(data.remaining_krw))account(data.remaining_krw)
 if(!response.ok||data.source!=='ai'||typeof data.image!=='string')throw Error(
  ['image_permission','organization_verification','image_model','auth'].includes(data.error)?data.error:'art'
 )
 const images=await splitArtwork(data.image)
 if(images.length!==9)throw Error('art')
 return Promise.all(images.map(async image=>({image,palette:await tones(image)})))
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
