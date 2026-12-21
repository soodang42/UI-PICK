import type {ExtensionProps} from '../types'
import {Bookmark as Icon} from 'lucide-react'
import {Art} from '../../components/Art'
export default function Widget({variant,items=[],value='',label,disabled,busy,onAction}:ExtensionProps){
 const pick=(key:string)=>{if(!disabled&&!busy)onAction('select',key)}

 let ids:string[]=[]
 try{const data=JSON.parse(value);if(Array.isArray(data))ids=items.filter(t=>data.includes(t.id)).map(t=>t.id)}catch{}
 if(!items.length)return <p className="empty">항목이 없습니다.</p>
 function render(t:typeof items[number],i:number){
   const on=ids.includes(t.id)
   const button=<button className="ghost" aria-label={t.label+' 저장'} aria-pressed={on} onClick={()=>pick(JSON.stringify(on?ids.filter(x=>x!==t.id):[...ids,t.id]))}>
    <Icon size={18} fill={on?'currentColor':'none'}/>{variant===3&&(on?'삭제':'추가')}</button>
   if(variant===2)return <div className="stack block" key={t.id}><Art show={t.id.startsWith('stage')} alt={i%2===1}/><div className="between">{t.label}{button}</div></div>
   return <div key={t.id} className="between ruled"><span className="fill">{t.label}<small>{t.detail}</small></span>{button}</div>
 }
 return <div className="stack"><h4>보관함 {ids.length}개</h4>{variant===3?<><small>추가된 항목</small>{items.filter(t=>ids.includes(t.id)).map(render)}<details><summary>더 추가하기</summary><div className="stack">{items.filter(t=>!ids.includes(t.id)).map(render)}</div></details></>:items.map(render)}</div>
}
