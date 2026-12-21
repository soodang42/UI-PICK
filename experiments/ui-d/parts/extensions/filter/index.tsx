import type {ExtensionProps} from '../types'
import {useState} from 'react'
export default function Widget({variant,items=[],value='',label,disabled,busy,onAction}:ExtensionProps){
 const pick=(key:string)=>{if(!disabled&&!busy)onAction('select',key)}

 const [draft,edit]=useState(value)
 const all=[{id:'',label:'전체'},...items]
 if(!items.length)return <p className="empty">필터가 없습니다.</p>
 const choices=all.map(t=><button key={t.id} className={variant===3?'row':'pill'} aria-pressed={value===t.id} onClick={()=>pick(t.id)}>{t.label}</button>)
 if(variant===1)return <div className="wrap">{choices}</div>
 if(variant===3)return <details><summary>조건 · {items.find(t=>t.id===value)?.label||'전체'}</summary><div className="stack">{choices}</div></details>
 return <div className="block stack">{all.map(t=><label key={t.id} className="checkline"><input type="radio" checked={draft===t.id} onChange={()=>edit(t.id)}/>{t.label}</label>)}<button className="strong" onClick={()=>pick(draft)}>필터 적용</button></div>
}
