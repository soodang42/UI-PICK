import type {ExtensionProps} from '../types'
import type {CSSProperties} from 'react'
export default function Widget({variant,items=[],value='',label,disabled,busy,onAction}:ExtensionProps){
 const pick=(key:string)=>{if(!disabled&&!busy)onAction('select',key)}

 const n=Math.min(5,Math.max(0,Math.trunc(Number(value)||0)))
 const controls=<div className="cols"><button disabled={!n} onClick={()=>pick(String(n-1))}>하나 취소</button><button disabled={n===5} className="strong" onClick={()=>pick(String(n+1))}>하나 완료</button></div>
 return <div className="stack block">
 <div className="between"><h4>이번 주 목표</h4><b>{n} / 5회</b></div>
 {variant===1?<><progress aria-label={label} value={n} max={5}/><small>{5-n}회 남음</small></>:variant===2?<div className="dial" style={{'--percent':20*n+'%'} as CSSProperties}><span>{20*n}%</span></div>:
 <div className="cols">{[1,2,3,4,5].map(i=><button key={i} aria-pressed={n>=i} onClick={()=>pick(String(i===n?i-1:i))}>{i}</button>)}</div>}
 {controls}</div>
}
