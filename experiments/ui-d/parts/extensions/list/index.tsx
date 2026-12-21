import type {ExtensionProps} from '../types'
import {useState} from 'react'
import {ArrowRight,ChevronLeft,ChevronRight} from 'lucide-react'
export default function Widget({variant,items=[],value='',label,disabled,busy,onAction}:ExtensionProps){
 const pick=(key:string)=>{if(!disabled&&!busy)onAction('select',key)}

 const [at,move]=useState(Math.max(0,items.findIndex(t=>t.id===value)))
 const i=Math.min(items.length-1,at)
 const item=items[i]
 if(!item)return <div className="empty">목록이 비어 있습니다.</div>
 const box=<div className="block stack up-enter" key={item.id}><small>{i+1} / {items.length}</small><h4>{item.label}</h4><p>{item.detail}</p><button className="strong" onClick={()=>pick(item.id)}>선택</button></div>
 if(variant===2)return <div className="stack">{box}<div className="between"><button disabled={!i} onClick={()=>move(i-1)}><ChevronLeft size={16}/>이전</button><button disabled={i>=items.length-1} onClick={()=>move(i+1)}>다음<ChevronRight size={16}/></button></div></div>
 if(variant===3)return <div className="split"><div className="stack">{items.map((t,j)=><button aria-pressed={i===j} key={t.id} onClick={()=>move(j)}>{j+1}번</button>)}</div>{box}</div>
 return <div className="stack">{items.map((t,j)=><button key={t.id} className="row" aria-pressed={value===t.id} onClick={()=>pick(t.id)}><span className="tile">0{j+1}</span><span>{t.label}<small>{t.detail}</small></span><ArrowRight className="end" size={16}/></button>)}</div>
}
