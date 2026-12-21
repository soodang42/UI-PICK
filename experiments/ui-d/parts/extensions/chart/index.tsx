import {useId} from 'react'
import type {ExtensionProps} from '../types'

export default function Chart({variant,items=[],value='',label,disabled,busy,onAction}:ExtensionProps){
 const fill=useId()
 if(!items.length)return <div className="empty">표시할 기록이 없습니다.</div>
 const pick=(j:number)=>{if(!disabled&&!busy)onAction('select',items[j].id)}
 const counts=items.map(t=>Number.isFinite(Number(t.detail))?Math.max(0,Number(t.detail)):0)
 const max=Math.max(1,...counts)
 const current=items.findIndex(t=>t.id===value)
 const index=Math.max(0,current)
 const x=(j:number)=>items.length===1?140:10+260*j/(items.length-1)
 const y=(j:number)=>130-110*counts[j]/max
 const path=counts.map((_,j)=>(j?'L':'M')+x(j)+' '+y(j)).join(' ')
 return <div className="up-activity">
   <div className="between">
    <span>{current<0?'전체 기록':items[current].label}</span>
    <small>{items.length}개 항목</small>
   </div>
   <strong>{current<0?counts.reduce((a,b)=>a+b,0):counts[current]}<small>회</small></strong>
   {variant===3?<div className="stack">
     <svg viewBox="0 0 280 145" role="img" aria-label={items.map((t,j)=>t.label+' '+counts[j]+'회').join(', ')}>
      <defs><linearGradient id={fill} x2="0" y2="1">
       <stop stopColor="var(--p-ac)" stopOpacity=".28"/>
       <stop offset="1" stopColor="var(--p-ac)" stopOpacity="0"/>
      </linearGradient></defs>
      {[20,75,130].map(h=><path key={h} d={'M10 '+h+'H270'} stroke="var(--p-line)" strokeDasharray="3 4"/>)}
      <path d={path+'V136H10Z'} fill={'url(#'+fill+')'}/>
      <path d={path} stroke="var(--p-ac)" strokeLinejoin="round" fill="none" strokeWidth="3"/>
      {counts.map((_,j)=><circle key={j} cx={x(j)} cy={y(j)} r={index===j?7:4}
        fill={index===j?'var(--p-ac)':'var(--p-s)'} stroke={index===j?'var(--p-s)':'var(--p-ac)'} strokeWidth="2"/>)}
     </svg>
     <input type="range" aria-label={label} min={0} max={items.length-1} value={index}
       aria-valuetext={items[index].label+' '+counts[index]+'회'} onChange={e=>pick(+e.target.value)}/>
     <button aria-pressed={index===current} onClick={()=>pick(index)}>{items[index].label} · {counts[index]}회{current<0?' 선택':''}</button>
   </div>:<div className={variant===1?'rail up-columns':'stack up-lines'}>
    {items.map((t,j)=><button type="button" key={t.id} aria-pressed={j===current} onClick={()=>pick(j)}>
     {variant===1?<><b>{counts[j]}</b><span className="up-well"><i style={{height:100*counts[j]/max+'%'}}/></span>{t.label}</>:
       <><span>{t.label}</span><span className="up-well"><i style={{width:100*counts[j]/max+'%'}}/></span><b>{counts[j]}회</b></>}
    </button>)}
   </div>}
 </div>
}
