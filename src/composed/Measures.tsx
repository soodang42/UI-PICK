import {useState} from 'react'
import './measures.css'

type Point={name:string;value:number;caption:string;unit:string}

export function Trend({rows,scale}:{rows:Point[];scale:number}){
 const [pos,choose]=useState(-1)
 const active=pos>=0&&pos<rows.length?pos:rows.length-1
 const xs=rows.map((_,i)=>10+i*260/(rows.length-1)),ys=rows.map(r=>106-r.value/scale*96)
 const points=xs.map((x,i)=>x+','+ys[i]).join(' ')
 const row=rows[active]
 return <div className="measure-trend">
  <div aria-live="polite"><span>{row.name}</span><b>{row.caption}</b></div>
  <svg viewBox="0 0 280 118" preserveAspectRatio="none" aria-hidden>
   {[10,42,74,106].map(y=><path key={y} stroke="var(--co-line)" strokeDasharray="3 4" d={'M 0 '+y+' H 280'}/>)}
   <polygon fill="var(--co-accent)" opacity={.09} points={'10,106 '+points+' 270,106'}/>
   <polyline fill="none" stroke="var(--measure-ink)" strokeWidth={2.5} strokeLinejoin="round" points={points}/>
   {xs.map((x,i)=><circle key={i} cx={x} cy={ys[i]} r={i===active?5.4:3.2}
    fill={i===active?'var(--measure-ink)':'var(--co-bg)'} stroke="var(--measure-ink)" strokeWidth={1.8}/>)}
  </svg>
  <div className="measure-axis">{rows.map(({name,caption},i)=>
   <button type="button" key={i} aria-label={name+' '+caption} aria-pressed={i===active}
    onClick={()=>choose(i)}>{name}</button>)}</div>
 </div>
}

export function Goal({value,unit}:{value:number;unit:string}){
 return <div className="measure-goal" role="meter" aria-valuenow={value} aria-valuemin={0} aria-valuemax={100} aria-label={unit}>
  <svg viewBox="0 0 120 120" aria-hidden>
   <circle cx="60" cy="60" r="52" stroke="var(--co-line)" strokeWidth={9} fill="none"/>
   {!!value&&<circle cx="60" cy="60" r="52" transform="rotate(-90 60 60)" fill="none"
     stroke="var(--measure-ink)" strokeWidth={9} strokeLinecap="round" pathLength={100} strokeDasharray={value+' 100'}/>}
  </svg>
  <b>{value}<small>%</small></b>
 </div>
}
