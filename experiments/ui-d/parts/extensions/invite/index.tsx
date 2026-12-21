import type {ExtensionProps} from '../types'
import {useState} from 'react'
import {UserPlus} from 'lucide-react'
export default function Widget({variant,items=[],value='',label,disabled,busy,onAction}:ExtensionProps){
 const pick=(key:string)=>{if(!disabled&&!busy)onAction('select',key)}

 const [q,query]=useState('')
 const [who,select]=useState('')
 const visible=items.filter(t=>t.label.includes(q))
 return <div className="stack"><small>모의 초대이며 실제 메시지를 보내지 않아요.</small>
 {variant===2&&<input type="search" placeholder="친구 검색" aria-label="친구 검색" value={q} onChange={e=>query(e.target.value)}/>}
 {visible.map(t=><button key={t.id} className="row" aria-pressed={(variant===3?who:value)===t.id} onClick={()=>variant===3?select(t.id):pick(t.id)}>
   <UserPlus size={19}/>{t.label||'이름 없음'}<small className="end">{value===t.id?'초대 체험 완료':variant===3?'선택':'초대'}</small></button>)}
 {!visible.length&&<p className="empty">검색 결과가 없어요.</p>}
 {variant===3&&<button className="strong" disabled={!who} onClick={()=>pick(who)}>초대 확인</button>}</div>
}
