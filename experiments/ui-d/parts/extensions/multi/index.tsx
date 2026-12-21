import type {ExtensionProps} from '../types'
import {Minus,Plus} from 'lucide-react'
export default function Widget({variant,items=[],value='',label,disabled,busy,onAction}:ExtensionProps){
 const pick=(key:string)=>{if(!disabled&&!busy)onAction('select',key)}

 const ids=items.map(t=>t.id)
 let picked:string[]=[]
 try{const raw=JSON.parse(value);if(Array.isArray(raw))picked=ids.filter(id=>raw.includes(id))}catch{}
 function toggle(id:string){pick(JSON.stringify(ids.filter(x=>x===id?!picked.includes(x):picked.includes(x))))}
 if(!items.length)return <p className="empty">선택할 항목이 없습니다.</p>
 const lines=items.map(t=>{
   const on=picked.includes(t.id)
   if(variant===1)return <label className="checkline" key={t.id}><input type="checkbox" checked={on} onChange={()=>toggle(t.id)}/>{t.label}</label>
   return <button key={t.id} className={variant===2?'pill':'row'} aria-pressed={on} onClick={()=>toggle(t.id)}>{variant===3&&(on?<Minus size={16}/>:<Plus size={16}/>)}{t.label}</button>
 })
 return <div className="stack"><div className="between"><b>{picked.length}개 선택</b><button className="link" onClick={()=>pick('[]')}>전체 해제</button></div>
 {variant===3?[false,true].map(on=><div className="block stack" key={String(on)}><small>{on?'선택됨':'추가 가능'}</small>{lines.filter((_,i)=>picked.includes(ids[i])===on)}</div>):<div className={variant===2?'wrap':'stack'}>{lines}</div>}</div>
}
