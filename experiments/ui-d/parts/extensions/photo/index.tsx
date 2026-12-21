import type {ExtensionProps} from '../types'
import {useState} from 'react'
import {Art} from '../../components/Art'
export default function Widget({variant,items=[],value='',label,disabled,busy,onAction}:ExtensionProps){
 const pick=(key:string)=>{if(!disabled&&!busy)onAction('select',key)}

 const [at,move]=useState(Math.max(0,items.findIndex(t=>t.id===value)))
 const i=Math.min(at,items.length-1)
 if(!items[i])return <div className="empty">사진이 없습니다.</div>
 const art=(j:number)=><Art show={items[j].id.startsWith('stage')} alt={!!(j%2)}/>
 const tiles=<div className={variant===1?'rail':'tiles'}>{items.map((t,j)=><button key={t.id} className="column" aria-pressed={i===j} onClick={()=>variant===2?pick(t.id):move(j)}>{art(j)}{t.label}</button>)}</div>
 if(variant===2)return tiles
 return <div className="stack"><div className="up-enter" key={i}>{art(i)}<b>{items[i].label}</b></div>
 {variant===1?tiles:<div className="between"><button onClick={()=>move((i+items.length-1)%items.length)}>이전</button>{i+1} / {items.length}<button onClick={()=>move((i+1)%items.length)}>다음</button></div>}
 <button className="strong" onClick={()=>pick(items[i].id)}>이 사진 선택</button></div>
}
