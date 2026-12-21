import type {ExtensionProps} from '../types'

export default function Widget({variant,items=[],value='',label,disabled,busy,onAction}:ExtensionProps){
 const pick=(key:string)=>{if(!disabled&&!busy)onAction('select',key)}

 const n=Math.round(Math.max(0,Math.min(5,Number(value)||0)))
 if(variant===1)return <div className="between block"><button aria-label="하나 빼기" disabled={!n} onClick={()=>pick(String(n-1))}>−</button><b className="big">{n}개</b><button aria-label="하나 추가" disabled={n===5} onClick={()=>pick(String(n+1))}>＋</button></div>
 if(variant===2)return <div className="week">{[0,1,2,3,4,5].map(i=><button key={i} aria-pressed={n===i} onClick={()=>pick(String(i))}>{i}개</button>)}</div>
 return <div className="stack"><b className="big">{n}개</b><input type="range" aria-label={label} min="0" max="5" value={n} onChange={e=>pick(e.target.value)}/><div className="between">0개<small>최대 5개</small></div></div>
}
