import type {ExtensionProps} from '../types'
import {useState} from 'react'
import {Bell,BellOff} from 'lucide-react'
export default function Widget({variant,items=[],value='',label,disabled,busy,onAction}:ExtensionProps){
 const pick=(key:string)=>{if(!disabled&&!busy)onAction('select',key)}

 const [draft,edit]=useState(value==='on')
 const on=value==='on'
 const title=items[0]?.label||'일정 알림'
 if(variant===1)return <div className="between block">{title}<button role="switch" aria-checked={on} aria-label={items[0]?.label||"알림"} className={'pill '+(on?'strong':'')} onClick={()=>pick(on?'off':'on')}>{on?<Bell size={18}/>:<BellOff size={18}/>}{on?'켜짐':'꺼짐'}</button></div>
 if(variant===2)return <div className="stack"><b>{title}</b><div className="cols">{[true,false].map(t=><button aria-pressed={on===t} key={String(t)} onClick={()=>pick(t?'on':'off')}>{t?'받기':'받지 않기'}</button>)}</div></div>
 return <div className="stack"><label className="checkline"><input type="checkbox" checked={draft} onChange={()=>edit(!draft)}/>{title} 받기</label><button className="strong" disabled={on===draft} onClick={()=>pick(draft?'on':'off')}>설정 적용</button></div>
}
