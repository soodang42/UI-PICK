import {useLayoutEffect,useRef,useState} from 'react'
import {ChevronLeft,ChevronRight} from 'lucide-react'
import {Phone} from '../Phone'
import type {Project,Screen} from '../types'

type Props={p:Project;screens:Screen[];current:string;back:()=>void}
const number=(n:number)=>String(n).padStart(2,'0')

export function StylePreview({p,screens,current,back}:Props){
 const rail=useRef<HTMLDivElement>(null)
 const count=Math.min(3,screens.length),last=screens.length-count
 // Browsing the strip must not change the editor's page or layer selection.
 const [offset,setOffset]=useState(()=>Math.max(0,Math.min(last,screens.findIndex(s=>s.id===current)-1)))
 const start=Math.min(last,offset)
 useLayoutEffect(()=>{
  const node=rail.current
  if(!node||!count)return
  const fit=()=>{
   const {clientWidth:w,clientHeight:h}=node
   if(!w||!h)return
   const gap=Math.min(32,Math.round(w*.03))
   const header=node.querySelector('figcaption')!
   const caption=header.offsetHeight+parseFloat(getComputedStyle(header).marginBottom)
   const scale=Math.min(1,(w-gap*(count+1))/(318*count),(h-caption-16)/612)
   node.style.setProperty('--sample-gap',gap+'px')
   node.style.setProperty('--sample-scale',String(Math.max(.1,scale)))
  }
  fit()
  const observer=new ResizeObserver(fit)
  observer.observe(node)
  return ()=>observer.disconnect()
 },[count])
 return <section className="style-preview" aria-label="스타일 미리보기">
  <button className="style-back" type="button" onClick={back}><ChevronLeft size={16}/>편집으로</button>
  <h2>스타일 미리보기</h2>
  <div className="style-samples" ref={rail}>
   {screens.slice(start,start+count).map((s,i)=>
    <figure key={s.id}>
     <figcaption title={s.name}><span>{number(start+i+1)}</span>{s.name}</figcaption>
     <div inert aria-hidden="true"><Phone p={p} screen={s}/></div>
    </figure>
   )}
  </div>
  {last>0&&<div className="style-pager">
   <button type="button" disabled={!start} aria-label="미리보기 이전 화면" onClick={()=>setOffset(start-1)}><ChevronLeft size={17}/></button>
   <span aria-live="polite" aria-atomic="true">{number(start+1)} – {number(start+count)} <span>/ {screens.length}</span></span>
   <button type="button" disabled={start===last} aria-label="미리보기 다음 화면" onClick={()=>setOffset(start+1)}><ChevronRight size={17}/></button>
  </div>}
 </section>
}
