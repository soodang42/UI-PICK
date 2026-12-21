import type {ExtensionProps} from '../types'
import {useState} from 'react'
import {Send} from 'lucide-react'
export default function Widget({variant,items=[],value='',label,disabled,busy,onAction}:ExtensionProps){
 const pick=(key:string)=>{if(!disabled&&!busy)onAction('select',key)}

 const [text,edit]=useState('')
 function send(){if(text.trim()){pick(text.trim());edit('')}}
 const button=<button className="strong" aria-label="보내기" disabled={!text.trim()}><Send size={17}/>{variant!==1&&'보내기'}</button>
 return <div className="stack">
  {value&&<p className="block up-enter">{value}</p>}
  {variant===3&&<div className="wrap">{items.map(t=><button className="pill" key={t.id} onClick={()=>edit(t.label)}>{t.label}</button>)}</div>}
  <form className={variant===2?'stack':'line'} onSubmit={e=>{e.preventDefault();send()}}>
    {variant===2?<><textarea rows={4} aria-label={label} value={text} onChange={e=>edit(e.target.value)}/><small>{text.length}자</small></>:<input aria-label={label} value={text} placeholder="보낼 내용" onChange={e=>edit(e.target.value)}/>}
    {button}
  </form><small>미리보기 안에서만 표시돼요.</small></div>
}
