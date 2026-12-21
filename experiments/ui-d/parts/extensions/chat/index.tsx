import type {ExtensionProps} from '../types'
import {MessageCircle} from 'lucide-react'
import {useState} from 'react'
export default function Widget({variant,items=[],value='',label,disabled,busy,onAction}:ExtensionProps){
 const pick=(key:string)=>{if(!disabled&&!busy)onAction('select',key)}
 const [seen,read]=useState(value===items[1]?.id)

 if(!items.length)return <p className="empty">대화가 없습니다.</p>
 const threads=items.map((t,i)=><button key={t.id} className={variant===3?'column block':'row'} aria-pressed={value===t.id} onClick={()=>{if(i===1)read(true);pick(t.id)}}>
  <MessageCircle size={20}/><span><b>{t.label||'이름 없음'}</b><small>{t.detail}</small></span>
  {i===1&&!seen&&<span className="tag end">새 대화</span>}
 </button>)
 if(variant===2)return <div className="stack"><h4>확인 필요</h4>{!seen&&items[1]?threads[1]:<small>모두 확인했어요.</small>}<details><summary>나머지 대화</summary><div className="stack">{threads.filter((_,i)=>i!==1||seen)}</div></details></div>
 return <div className={variant===1?'stack':'rail'}>{threads}</div>
}
