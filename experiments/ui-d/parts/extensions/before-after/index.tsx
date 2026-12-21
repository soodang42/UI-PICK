import type {ExtensionProps} from '../types'
import {useState} from 'react'
import {Art} from '../../components/Art'
export default function Widget({variant,items=[],value='',label,disabled,busy,onAction}:ExtensionProps){
 const pick=(key:string)=>{if(!disabled&&!busy)onAction('select',key)}

 const [ratio,slide]=useState(50)
 const [after,toggle]=useState(value==='after')
 const art=(v:boolean)=><div style={{filter:v?'none':'grayscale(1) brightness(.8)'}}><Art show={items[0]?.id.startsWith('stage')??false}/></div>
 const choices=<div className="cols">{['before','after'].map((t,i)=><button key={t} className="column" aria-pressed={value===t} onClick={()=>pick(t)}>{variant===1&&art(!!i)}{i?'보정 후':'보정 전'} 선택</button>)}</div>
 if(!items.length)return <div className="empty">비교할 이미지가 없습니다.</div>
 return <div className="stack"><small>예시 삽화 · 실제 촬영 없음</small>
 {variant===2&&<><div style={{position:'relative'}}>{art(true)}<div style={{position:'absolute',inset:0,clipPath:'inset(0 '+(100-ratio)+'% 0 0)'}}>{art(false)}</div></div>
 <input type="range" aria-label="보정 전 비율" value={ratio} onChange={e=>slide(+e.target.value)}/></>}
 {variant===3&&<><button className="column" onClick={()=>toggle(!after)}>{art(after)}{after?'보정 후 · 눌러서 전환':'보정 전 · 눌러서 전환'}</button><button className="strong" onClick={()=>pick(after?'after':'before')}>현재 모습 선택</button></>}
 {variant!==3&&choices}</div>
}
