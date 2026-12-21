import type {ExtensionProps} from '../types'

export default function Widget({variant,items=[],value='',label,disabled,busy,onAction}:ExtensionProps){
 const pick=(key:string)=>{if(!disabled&&!busy)onAction('select',key)}

 const [a,b]=(value||'0-60').split('-').map(Number)
 const start=Math.min(59,Math.max(0,Math.floor(a)||0)),end=Math.min(60,Math.max(start+1,Math.floor(b)||60))
 const wave=<div className="up-wave" aria-hidden>{Array.from({length:60},(_,i)=><i key={i} style={{height:15+65*Math.abs(Math.sin(i*.7)*Math.cos(i*.13))+'%',background:i>=start&&i<end?'var(--p-ac)':'var(--p-line)'}}/>)}</div>
 return <div className="stack"><small>가상 파형 · 소리 없이 구간만 선택</small>
 {variant===1&&wave}
 <div className="between"><b>{start}초 ~ {end}초</b><small>길이 {end-start}초</small></div>
 {variant===3&&<div className="week">{['0-15','15-30','30-60'].map(r=><button aria-pressed={value===r} key={r} onClick={()=>pick(r)}>{r}초</button>)}</div>}
 <div className={variant===2?'tiles':'stack'}>{['시작','종료'].map((t,j)=>{
 const n=j?end:start,min=j?start+1:0,max=j?60:end-1
 const change=(next:number)=>{if(next>=min&&next<=max)pick(j?start+'-'+next:next+'-'+end)}
 return variant===3?<div key={t} className="between"><button disabled={n===min} onClick={()=>change(n-1)} aria-label={t+' 줄이기'}>−</button>{t} {n}초<button disabled={n===max} onClick={()=>change(n+1)} aria-label={t+' 늘리기'}>＋</button></div>:
 <label key={t}>{t} {n}초{variant===2?<select value={n} onChange={e=>change(+e.target.value)}>{Array.from({length:max-min+1},(_,i)=><option key={i} value={min+i}>{min+i}초</option>)}</select>:<input type="range" min={min} max={max} value={n} onChange={e=>change(+e.target.value)}/>}</label>
 })}</div></div>
}
