import type {ExtensionProps} from '../types'
import {useState} from 'react'
import {UserRound} from 'lucide-react'
export default function Widget({variant,items=[],value='',label,disabled,busy,onAction}:ExtensionProps){
 const pick=(key:string)=>{if(!disabled&&!busy)onAction('select',key)}

 const [at,move]=useState(Math.max(0,items.findIndex(t=>t.id===value)))
 const i=Math.min(at,items.length-1)
 if(i<0)return <p className="empty">프로필이 없습니다.</p>
 const people=items.map(t=><button className={variant===1?'column block':'row'} key={t.id} aria-pressed={value===t.id} onClick={()=>pick(t.id)}>
   <span className="tile rounded"><UserRound size={21}/></span>
   <span><b>{t.label||'이름 없음'}</b><small>{t.detail}</small></span></button>)
 if(variant===3)return <div className="stack"><div className="between"><button disabled={!i} onClick={()=>move(i-1)}>이전</button><small>{i+1} / {items.length}</small><button disabled={i===items.length-1} onClick={()=>move(i+1)}>다음</button></div>{people[i]}</div>
 return <div className={variant===1?'tiles':'stack'}>{people}</div>
}
