import type {ExtensionProps} from '../types'
import {useState} from 'react'
import {ChevronLeft,ChevronRight,Clock3} from 'lucide-react'
export default function Widget({variant,items=[],value='',label,disabled,busy,onAction}:ExtensionProps){
 const pick=(key:string)=>{if(!disabled&&!busy)onAction('select',key)}

 const [at,move]=useState(Math.max(0,items.findIndex(t=>t.id===value)))
 const [hour,chooseHour]=useState(value.slice(0,2))
 const [error,warn]=useState(false)
 if(!items.length)return <div className="empty">선택 가능한 시간이 없습니다.</div>
 const j=Math.min(at,items.length-1)
 if(variant===4){
   const first=items[0],last=items[items.length-1]
   const selected=items.findIndex(t=>t.id===value)
   const index=selected<0?0:selected
   return <div className="up-track-time stack">
     <div className="between"><span><Clock3 size={16}/> 가능한 시간</span><small>{items.length}개</small></div>
     <output>{items[index].id}</output>
     <div className="up-ticks" aria-hidden>{items.map((t,i)=><i key={t.id} data-active={index===i}/>)}</div>
     <input type="range" min={0} max={items.length-1} value={index} aria-label={label} aria-valuetext={items[index].id}
       onChange={e=>pick(items[+e.target.value].id)} disabled={items.length===1}/>
     <div className="between"><button aria-pressed={value===first.id} onClick={()=>pick(first.id)}>{first.id}</button>
       {items.length>1&&<button aria-pressed={value===last.id} onClick={()=>pick(last.id)}>{last.id}</button>}</div>
     <small>{selected<0?'눈금을 밀거나 양 끝 시간을 눌러 선택하세요.':'선택됨 · '+items[index].id}</small>
   </div>
 }
 if(variant===5){
   const hours=[...new Set(items.map(t=>t.id.slice(0,2)))]
   const active=hours.includes(hour)?hour:hours[0]
   return <div className="stack up-time-split">
     <h4>시간대</h4>
     <div className="week">{hours.map(h=><button key={h} aria-pressed={h===active}
       onClick={()=>chooseHour(h)}>{h}시</button>)}</div>
     <h4>{active}시 예약 가능 시간</h4>
     {items.filter(t=>t.id.slice(0,2)===active).map(t=><button className="between" key={t.id}
       aria-pressed={value===t.id} onClick={()=>pick(t.id)}>
       <b>{t.id}</b><span>{t.detail||(value===t.id?'선택됨':'선택')}</span>
     </button>)}
   </div>
 }
 if(variant===3)return <div className="stack"><label>{label}<input type="time" value={value} min={items[0].id} max={items.at(-1)?.id} step={60} onChange={e=>{
  const id=e.target.value
  const ok=items.some(t=>t.id===id)
  warn(!ok);if(ok)pick(id)
 }}/></label><small>가능 범위　{items[0].label} ~ {items.at(-1)?.label}</small>{error&&<div role="alert">목록에서 가능한 시간을 선택하세요.</div>}</div>
 if(variant===2)return <div className="block stack"><div className="between"><button aria-label="이전" disabled={!j} onClick={()=>move(j-1)}><ChevronLeft size={18}/></button><b className="big">{items[j].label}</b><button aria-label="다음" disabled={j===items.length-1} onClick={()=>move(j+1)}><ChevronRight size={18}/></button></div><button className="strong" onClick={()=>pick(items[j].id)}>선택</button></div>
 return <div className="week">{items.map(t=><button className="" key={t.id} aria-pressed={value===t.id} onClick={()=>pick(t.id)}>{t.label}{t.detail&&<small>{t.detail}</small>}</button>)}</div>
}
