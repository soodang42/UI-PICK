import type {ExtensionProps} from '../types'
import {useState} from 'react'
import {Layers} from 'lucide-react'
export default function Widget({variant,items=[],value='',label,disabled,busy,onAction}:ExtensionProps){
 const pick=(key:string)=>{if(!disabled&&!busy)onAction('select',key)}

 const [back,flip]=useState('')
 if(!items.length)return <p className="empty">열 수 있는 카드가 없어요.</p>
 return <div className={variant===3?'rail':'stack'}>{items.map(t=>{
  const content=<div className="stack up-enter"><p>{t.detail||'상세 정보 없음'}</p><button className="strong" onClick={()=>pick(t.id)}>선택</button></div>
  if(variant===2)return <details key={t.id}><summary>{t.label}</summary>{content}</details>
  if(variant===3)return <div className="stack block" style={{width:'74%'}} key={t.id}><Layers size={28}/><h4>{t.label}</h4>{content}</div>
  return <div className="block" key={t.id}>
   {back===t.id?<><button className="link" onClick={()=>flip('')}>앞면 보기</button>{content}</>:<button className="row tall" onClick={()=>flip(t.id)}><Layers size={22}/><b>{t.label}</b><small className="end">뒤집기</small></button>}
  </div>
 })}</div>
}
