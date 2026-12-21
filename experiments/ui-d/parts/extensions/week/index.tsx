import type {ExtensionProps} from '../types'
import {useState} from 'react'
export default function Widget({variant,items=[],value='',label,disabled,busy,onAction}:ExtensionProps){
 const pick=(key:string)=>{if(!disabled&&!busy)onAction('select',key)}

 const [at,move]=useState(Math.max(0,items.findIndex(t=>t.id===value)))
 const i=Math.min(at,items.length-1)
 if(i<0)return <p className="empty">이번 주에 표시할 날짜가 없어요.</p>
 const t=items[i]
 if(variant===3)return <div className="block stack"><div className="between"><button disabled={i===0} onClick={()=>move(i-1)}>이전</button>{i+1} / {items.length}<button disabled={i===items.length-1} onClick={()=>move(i+1)}>다음</button></div><h4>{t.label}</h4><p>{t.detail}</p><button className="strong" onClick={()=>pick(t.id)}>이날 선택</button></div>
 return <div className="stack"><small>한 주 일정</small><div className={variant===1?'rail':'stack'}>{items.map(t=><button className={variant===1?'column':'between'} key={t.id} aria-pressed={t.id===value} onClick={()=>pick(t.id)}>{t.label}{variant===2&&<small>{t.detail}</small>}</button>)}</div>
 {variant===1&&<p className="block">{items.find(t=>t.id===value)?.detail||'날짜를 골라 일정을 확인하세요.'}</p>}</div>
}
