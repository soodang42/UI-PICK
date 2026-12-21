import type {ExtensionProps} from '../types'
import {useState} from 'react'
import {Search,X} from 'lucide-react'
export default function Widget({variant,items=[],value='',label,disabled,busy,onAction}:ExtensionProps){
 const pick=(key:string)=>{if(!disabled&&!busy)onAction('select',key)}

 const [draft,edit]=useState(value)
 const q=variant===2?draft:value
 const results=items.filter(t=>t.label.toLowerCase().includes(value.trim().toLowerCase()))
 const clear=()=>{edit('');pick('')}
 return <div className="stack">
  <form className="line" onSubmit={e=>{e.preventDefault();if(variant===2)pick(q)}}>
    <input type="search" aria-label={label} value={q} placeholder="이름 검색" onChange={e=>variant===2?edit(e.target.value):pick(e.target.value)}/>
    {variant===2?<button type="submit" aria-label="검색 실행" className="strong"><Search size={18}/></button>:<button type="button" aria-label="검색 지우기" onClick={clear}><X size={16}/></button>}
  </form>
  {variant===3&&<div className="wrap">{items.map(t=><button className="pill" key={t.id} onClick={()=>pick(t.label)}>{t.label}</button>)}</div>}
  <small role="status">검색 결과 {results.length}건</small>
  {results.map(t=><p key={t.id} className="ruled">{t.label}<small>{t.detail}</small></p>)}
  {(!results.length||variant===2&&value)&&<button onClick={clear}>전체 보기</button>}
 </div>
}
