import type {ExtensionProps} from '../types'
import {useState} from 'react'
import {ChevronLeft,ChevronRight} from 'lucide-react'
export default function Widget({variant,items=[],value='',label,disabled,busy,onAction}:ExtensionProps){
 const pick=(key:string)=>{if(!disabled&&!busy)onAction('select',key)}

 const [at,move]=useState(Math.max(0,items.findIndex(t=>t.id===value)))
 const [error,warn]=useState(false)
 if(!items.length)return <div className="empty">선택 가능한 시간이 없습니다.</div>
 const j=Math.min(at,items.length-1)
 if(variant===3)return <div className="stack"><label>{label}<input type="time" value={value} min={items[0].id} max={items.at(-1)?.id} step={1800} onChange={e=>{
  const id=e.target.value
  const ok=items.some(t=>t.id===id)
  warn(!ok);if(ok)pick(id)
 }}/></label><small>가능 범위　{items[0].label} ~ {items.at(-1)?.label}</small>{error&&<div role="alert">목록에서 가능한 시간을 선택하세요.</div>}</div>
 if(variant===2)return <div className="block stack"><div className="between"><button aria-label="이전" disabled={!j} onClick={()=>move(j-1)}><ChevronLeft size={18}/></button><b className="big">{items[j].label}</b><button aria-label="다음" disabled={j===items.length-1} onClick={()=>move(j+1)}><ChevronRight size={18}/></button></div><button className="strong" onClick={()=>pick(items[j].id)}>선택</button></div>
 return <div className="week">{items.map(t=><button className="" key={t.id} aria-pressed={value===t.id} onClick={()=>pick(t.id)}>{t.label}{t.detail&&<small>{t.detail}</small>}</button>)}</div>
}
