import type {ExtensionProps} from '../types'
import {useState} from 'react'
import {MapPin} from 'lucide-react'
export default function Widget({variant,items=[],value='',label,disabled,busy,onAction}:ExtensionProps){
 const pick=(key:string)=>{if(!disabled&&!busy)onAction('select',key)}

 const [at,move]=useState(Math.max(0,items.findIndex(t=>t.id===value)))
 const i=Math.min(at,items.length-1)
 if(i<0)return <p className="empty">등록된 위치가 없어요.</p>
 const map=<div className="up-map">
 <svg viewBox="0 0 300 190" aria-hidden preserveAspectRatio="none">
  <path d="M-10 130L100 155L185 120L320 161" stroke="#8fbaca" strokeWidth="26" fill="none"/>
  <path d="M20 5h100v69H20zM190 21h80v53h-80zM108 86h65v45h-65z" fill="#c3d6b9"/>
  <path d="M-5 74H310M32 -6L104 200M154 -8V200M300 18L3 175M209 0L264 192" stroke="white" strokeWidth="10" fill="none"/>
  {variant===3&&<path d="M67 46L207 102L135 149" stroke="var(--p-ac)" strokeWidth="3" strokeDasharray="5 4" fill="none"/>}
 </svg>
 {items.map((t,j)=><button key={t.id} className="strong" aria-label={t.label} aria-pressed={t.id===value}
   style={{left:[22,69,45][j%3]+'%',top:[24,54,78][j%3]+'%'}}
   onClick={()=>{move(j);pick(t.id)}}>{j+1}</button>)}</div>
 const list=items.map((t,j)=><button key={t.id} className="row" aria-pressed={t.id===value} onClick={()=>{move(j);pick(t.id)}}><MapPin size={17}/>{j+1}. {t.label}<small>{t.detail}</small></button>)
 const detail=<div className="stack block"><b>{items[i].label}</b>{items[i].detail}</div>
 return <div className="stack"><small>가상 약도 · 내 위치 권한 없이 탐색</small>
 {variant===2&&list}{map}
 {variant===1&&detail}
 {variant===3&&<><div className="between"><button disabled={i===0} onClick={()=>move(i-1)}>이전</button>{i+1} / {items.length}<button disabled={i===items.length-1} onClick={()=>move(i+1)}>다음</button></div>{detail}<button className="strong" onClick={()=>pick(items[i].id)}>경유지 선택</button></>}
 </div>
}
