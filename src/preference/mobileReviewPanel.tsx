import {useEffect,useRef,useState} from 'react'
import {ChevronDown,ScanEye} from 'lucide-react'
import {mobileBoxes,type MobileBox} from '../composed/mobileAppeal'
import {reviewAreas} from './mobileReview'
import './mobile-review.css'

export function MobileReview(){
 const panel=useRef<HTMLDetailsElement>(null)
 const [open,setOpen]=useState(false)
 const [boxes,update]=useState<MobileBox[]>([])
 useEffect(()=>{
  const preview=panel.current?.closest('.cg-try')?.querySelector<HTMLElement>('.cg-preview')
  if(!open||!preview)return
  let timer=0
  const read=()=>{
   const phone=preview.querySelector<HTMLElement>('.ph-frame')
   update(phone?mobileBoxes(phone):[])
  }
  const refresh=()=>{clearTimeout(timer);timer=window.setTimeout(read,180)}
  read()
  const changes=new MutationObserver(refresh)
  changes.observe(preview,{subtree:true,childList:true,characterData:true})
  const size=new ResizeObserver(refresh)
  size.observe(preview)
  preview.addEventListener('scroll',refresh,true)
  return ()=>{
   changes.disconnect();size.disconnect();clearTimeout(timer)
   preview.removeEventListener('scroll',refresh,true)
  }
 },[open])
 const areas=reviewAreas(boxes)
 return <details className="mobile-review" ref={panel} onToggle={e=>setOpen(e.currentTarget.open)}>
  <summary><ScanEye size={17}/>디자인 점검 포인트<ChevronDown size={15}/></summary>
  {open&&<div>
   {areas.map(({box,label,tip})=><div className="mr-check" key={label}>
    <svg viewBox="0 0 999 999" width="30" height="54" preserveAspectRatio="none" aria-hidden>
     {boxes.map(([,l,r,t,b],i)=><rect key={i} x={l} y={t} width={r-l} height={b-t} rx="12" opacity=".12"/>)}
     <rect x={box[1]} y={box[3]} width={box[2]-box[1]} height={box[4]-box[3]} rx="12"
      fill="var(--blue)" stroke="var(--blue)" strokeWidth="22"/>
    </svg>
    <div><strong>{label}</strong>{tip}</div>
   </div>)}
   <small>{areas.length?'사람들이 앱 디자인을 검토한 위치를 학습해, 지금 화면에서 살펴볼 곳을 제안해요.':'지금 보이는 화면에서는 우선 점검할 곳을 구분하기 어려워요.'}</small>
  </div>}
 </details>
}
