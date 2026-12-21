import type {ExtensionProps} from '../types'
import {Check} from 'lucide-react'
export default function Widget({variant,items=[],value='',label,disabled,busy,onAction}:ExtensionProps){
 const pick=(key:string)=>{if(!disabled&&!busy)onAction('select',key)}

 let ids:string[]=[]
 try{const v=JSON.parse(value);if(Array.isArray(v))ids=items.map(x=>x.id).filter(x=>v.includes(x))}catch{}
 if(!items.length)return <p className="empty">할 일이 없어요.</p>
 const toggle=(id:string)=>pick(JSON.stringify(ids.includes(id)?ids.filter(x=>x!==id):[...ids,id]))
 const lines=items.map(t=><button key={t.id} className="row" aria-pressed={ids.includes(t.id)} onClick={()=>toggle(t.id)}>{ids.includes(t.id)&&<Check size={16}/>}{t.label}</button>)
 const i=items.findIndex(t=>!ids.includes(t.id))
 if(variant===2)return <div className="stack block"><progress aria-label={label} value={ids.length} max={items.length}/>{i<0?<b>모두 완료</b>:<><h4>{items[i].label}</h4><button className="strong" onClick={()=>toggle(items[i].id)}>완료하고 다음</button></>}<button disabled={!ids.length} onClick={()=>toggle(ids[ids.length-1])}>마지막 완료 취소</button></div>
 return <div className="stack"><small>{ids.length} / {items.length}개 완료</small>{variant===1?lines:[false,true].map(on=><div key={String(on)} className="block stack"><b>{on?'완료':'할 일'}</b>{lines.filter((_,i)=>ids.includes(items[i].id)===on)}</div>)}</div>
}
