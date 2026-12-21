import type {ExtensionProps} from '../types'

export default function Widget({variant,items=[],value='',label,disabled,busy,onAction}:ExtensionProps){
 const pick=(key:string)=>{if(!disabled&&!busy)onAction('select',key)}

 const [a,b]=(value||'0-10').split('-').map(Number)
 const lo=Math.max(0,Math.min(10,Math.floor(a)||0)),hi=Math.max(lo,Math.min(10,Number.isFinite(b)?Math.floor(b):10))
 const step=(low:boolean)=>{const n=low?lo:hi,from=low?0:lo,to=low?hi:10
 function update(v:number){pick(low?v+'-'+hi:lo+'-'+v)}
 return <div className="stack" key={String(low)}><b>{low?'최소':'최대'} {n}만 원</b>
 {variant===1?<input type="range" aria-label={low?'최소':'최대'} min={from} max={to} value={n} onChange={e=>update(+e.target.value)}/>:variant===2?<select aria-label={low?'최소':'최대'} value={n} onChange={e=>update(+e.target.value)}>{Array.from({length:to-from+1},(_,j)=><option key={j} value={from+j}>{from+j}만 원</option>)}</select>:
 <div className="cols"><button disabled={n===from} aria-label={(low?'최소':'최대')+' 줄이기'} onClick={()=>update(n-1)}>−</button><button aria-label={(low?'최소':'최대')+' 늘리기'} disabled={n===to} onClick={()=>update(n+1)}>＋</button></div>}
 </div>}
 return <div className="stack"><small>선택한 범위　{lo} ~ {hi}만 원</small>{variant===3&&<div className="wrap">{['0-3','3-7','7-10'].map(r=><button className="pill" key={r} onClick={()=>pick(r)}>{r}만 원</button>)}</div>}<div className={variant===1?'stack':'tiles'}>{step(true)}{step(false)}</div></div>
}
