import type {ExtensionProps} from '../types'
import {Bell,Check} from 'lucide-react'
export default function Widget({variant,items=[],value='',label,disabled,busy,onAction}:ExtensionProps){
 const pick=(key:string)=>{if(!disabled&&!busy)onAction('select',key)}

 let ids:string[]=[]
 try{const a=JSON.parse(value);if(Array.isArray(a))ids=items.map(t=>t.id).filter(id=>a.includes(id))}catch{}
 if(!items.length)return <div className="empty">알림이 없습니다.</div>
 const line=items.map(t=>{
  const on=ids.includes(t.id)
  const btn=<button aria-pressed={on} onClick={()=>pick(JSON.stringify(on?ids.filter(x=>x!==t.id):[...ids,t.id]))}>{on?<Check size={17}/>:<Bell size={17}/>}{on?'읽음':'안 읽음'}</button>
  if(variant===3)return <details key={t.id}><summary>{t.label} · {on?'읽음':'새 알림'}</summary><div className="between">{t.detail}{btn}</div></details>
  return <div className="between ruled" key={t.id}><span>{t.label}<small>{t.detail}</small></span>{btn}</div>
 })
 return <div className="stack"><h4>새 알림 {items.length-ids.length}개</h4>{variant===2&&<button className="strong" onClick={()=>pick(JSON.stringify(items.map(t=>t.id)))}>모두 읽기</button>}{line}</div>
}
