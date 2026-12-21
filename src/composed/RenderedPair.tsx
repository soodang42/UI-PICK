import {useState,type RefObject,type ReactNode} from 'react'
import {Columns2} from 'lucide-react'
import type {Variant} from './schema'
import './rendered-pair.css'

// Compare visible geometry in the user's browser after font fitting and
// responsive navigation. Deliberately insensitive to colour or photo subject.
// Keep the small masks in memory only for the duration of the comparison.
type Layout={areas:Set<number>[];menu:string}
const columns=24,rows=40
function measure(scene:HTMLElement):Layout|undefined{
 const phone=scene.querySelector<HTMLElement>('.ph-frame.ph-sample[data-composed]')
 const canvas=phone?.querySelector<HTMLElement>('.ph-scroll[data-canvas]')
 if(!canvas||!phone||!phone.closest('[inert]'))return
 const view=canvas.getBoundingClientRect()
 if(view.width<10||view.height<10)return
 const areas=Array.from({length:4},()=>new Set<number>())
 function mark(slot:number,box:DOMRect){
  const x=(px:number)=>(px-view.left)*columns/view.width
  const y=(px:number)=>(px-view.top)*rows/view.height
  for(let i=Math.max(0,Math.floor(x(box.left)));i<Math.min(columns,x(box.right));i++)
   for(let j=Math.max(0,Math.floor(y(box.top)));j<Math.min(rows,y(box.bottom));j++)areas[slot].add(j*columns+i)
 }
 const copy:DOMRect[]=[]
 for(const el of canvas.querySelectorAll<HTMLElement>('.canvas-layer')){
  const rect=el.getBoundingClientRect()
  if(el.querySelector('.uip-photo,.canvas-ink'))mark(0,rect)
  if(el.tagName==='BUTTON')mark(1,rect)
  const label=el.querySelector('.canvas-copy')
  if(label){
   const r=document.createRange()
   r.selectNodeContents(label)
   for(const box of r.getClientRects()){
    if(!box.width||!box.height||box.bottom<=view.top||box.top>=view.bottom)continue
    copy.push(box)
    mark(2,box)
   }
  }
 }
 if(!copy.length)return
 const max=Math.max(...copy.map(r=>r.height))
 for(const r of copy)if(r.height>=max*.94)mark(3,r)
 const nav=phone.querySelector<HTMLElement>('.uip-ribbon')
 const menu=nav?[nav.dataset.ribbon,nav.dataset.format,nav.dataset.floating].join('/'):''
 return {areas,menu}
}
function gap(a:Set<number>,b:Set<number>){
 if(a.size+b.size===0)return 0
 let overlap=0
 for(const cell of a)if(b.has(cell))overlap++
 return 1-overlap/(a.size+b.size-overlap)
}
export function distinctPair(frames:(Layout|undefined)[]){
 let score=.15,pair:number[]=[]
 frames.forEach((a,i)=>{
  if(!a)return
  for(let j=0;j<i;j++){
   const b=frames[j]
   if(!b)continue
   const d=a.areas.reduce((s,v,k)=>s+gap(v,b.areas[k])*[.32,.28,.12,.22][k],0)+Number(a.menu!==b.menu)*.06
   if(d>score){score=d;pair=[j,i]}
  }
 })
 return pair
}
type Props={grid:RefObject<HTMLDivElement|null>;variants:Variant[];show:(i:number)=>ReactNode;open:(i:number)=>void}
export function RenderedPair({grid,variants,show,open}:Props){
 const [pair,set]=useState<number[]|null>(null)
 function check(){
  if(pair!==null){set(null);return}
  const scenes=grid.current?.querySelectorAll<HTMLElement>('.cg-option>.cg-scene')
  if(!scenes||scenes.length!==variants.length)return
  set(distinctPair([...scenes].map(measure)))
 }
 return <div className="fp-wrap" data-open={pair!==null}>
  <button type="button" className="fp-button" aria-expanded={pair!==null} onClick={check}>
   <Columns2 size={15}/>{pair===null?'구성이 다른 두 안 비교':'비교 접기'}</button>
  {pair!==null&&<p role="status">{pair.length?'현재 화면에서 그림, 글자, 누르는 영역과 메뉴 위치가 가장 다른 두 안이에요.':'지금 화면에서는 뚜렷하게 다른 두 안을 찾기 어려워요.'}</p>}
  {!!pair?.length&&<div className="fp-sides">{pair.map(i=><div key={i}>
    <b>{variants[i].title}</b>{show(i)}
    <button type="button" className="fp-button" onClick={()=>open(i)}>{variants[i].title} 체험</button>
  </div>)}</div>}
 </div>
}
