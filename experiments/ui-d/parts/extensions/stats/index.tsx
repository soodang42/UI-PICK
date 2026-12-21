import type {ExtensionProps} from '../types'

export default function Widget({variant,items=[],value='',label,disabled,busy,onAction}:ExtensionProps){
 const pick=(key:string)=>{if(!disabled&&!busy)onAction('select',key)}

 if(!items.length)return <div className="empty">집계된 기록이 없습니다.</div>
 const numbers=items.map(t=>Number(t.detail)||0)
 const stats=[{id:'sum',label:'합계',n:numbers.reduce((a,b)=>a+b,0)},{id:'avg',label:'하루 평균',n:+(numbers.reduce((a,b)=>a+b,0)/items.length).toFixed(1)},{id:'peak',label:'최대',n:Math.max(...numbers)}]
 const active=stats.find(s=>s.id===value)||stats[0]
 if(variant===3)return <div className="stack block"><select aria-label={label} value={active.id} onChange={e=>pick(e.target.value)}>{stats.map(s=><option key={s.id} value={s.id}>{s.label}</option>)}</select><b className="big">{active.n}회</b></div>
 if(variant===2)return <div className="stack"><small>기간 내 기록</small>{stats.map(s=><button className="between" key={s.id} aria-pressed={value===s.id} onClick={()=>pick(s.id)}>{s.label}<b>{s.n}회</b></button>)}</div>
 return <div className="tiles">{stats.map(s=><button className="column block" key={s.id} aria-pressed={value===s.id} onClick={()=>pick(s.id)}>{s.label}<b className="big">{s.n}회</b></button>)}</div>
}
