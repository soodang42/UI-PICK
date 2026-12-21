import type {ExtensionProps} from '../types'
import {ArrowDownUp,Check} from 'lucide-react'
export default function Widget({variant,items=[],value='',label,disabled,busy,onAction}:ExtensionProps){
 const pick=(key:string)=>{if(!disabled&&!busy)onAction('select',key)}

 if(!items.length)return <div className="empty">정렬할 기준이 없습니다.</div>
 const i=items.findIndex(t=>t.id===value)
 if(variant===1)return <label>{label}<select value={value} onChange={e=>pick(e.target.value)}>{i<0&&<option disabled value="">기준 선택</option>}{items.map(t=><option value={t.id} key={t.id}>{t.label}</option>)}</select></label>
 if(variant===2)return <div className="block stack"><small>현재 순서</small><h4>{items[i]?.label||'기본'}</h4><button onClick={()=>pick(items[(i+1)%items.length].id)}><ArrowDownUp size={16}/>다음 기준 · {items[(i+1)%items.length].label}</button></div>
 return <div className="stack">{items.map(t=><button className="row" key={t.id} aria-pressed={t.id===value} onClick={()=>pick(t.id)}>{t.label}{t.id===value&&<Check size={18} className="end"/>}</button>)}</div>
}
