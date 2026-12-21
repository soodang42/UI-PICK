import type {ExtensionProps} from '../types'

export default function Widget({variant,items=[],value='',label,disabled,busy,onAction}:ExtensionProps){
 const pick=(key:string)=>{if(!disabled&&!busy)onAction('select',key)}

 if(!items.length)return <div className="empty">표시할 기록이 없습니다.</div>
 const n=items.map(t=>Math.max(0,Number(t.detail)||0)),max=Math.max(1,...n)
 const i=Math.max(0,items.findIndex(t=>t.id===value))
 const x=(j:number)=>12+256*j/Math.max(1,n.length-1)
 const y=(j:number)=>110-96*n[j]/max
 if(variant===3)return <div className="stack block">
 <svg viewBox="0 0 280 124" role="img" aria-label={items.map((t,j)=>t.label+' '+n[j]+'회').join(', ')}>
 <path d={n.map((_,j)=>(j?'L':'M')+x(j)+' '+y(j)).join(' ')} stroke="var(--p-ac)" fill="none" strokeWidth="3"/>
 {n.map((_,j)=><circle key={j} cx={x(j)} cy={y(j)} r={i===j?7:4} fill={i===j?'var(--p-ac)':'var(--p-muted)'}/>)}
 </svg>
 <input type="range" aria-label={label} min={0} max={n.length-1} value={i} onChange={e=>pick(items[+e.target.value].id)}/>
 <b>{items[i].label} · {n[i]}회</b></div>
 return <div className={variant===1?'rail':'stack'}>{items.map((t,j)=><button key={t.id} aria-pressed={t.id===value} className={variant===1?'stack center':'row'} onClick={()=>pick(t.id)}>
 {variant===1?<><b>{n[j]}</b><div style={{height:112,display:'flex',alignItems:'end'}}><span className="tally" style={{height:Math.max(2,n[j]/max*110),width:20}}/></div>{t.label}</>:<>{t.label}<div className="ruler fill"><span className="tally" style={{width:n[j]*100/max+'%'}}/></div>{n[j]}회</>}</button>)}</div>
}
