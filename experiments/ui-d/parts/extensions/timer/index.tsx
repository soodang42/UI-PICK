import type {ExtensionProps} from '../types'
import {useEffect,useState} from 'react'
import type {CSSProperties} from 'react'
export default function Widget({variant,items=[],value='',label,disabled,busy,onAction}:ExtensionProps){
 const pick=(key:string)=>{if(!disabled&&!busy)onAction('select',key)}

 const [clock,tick]=useState(Date.now)
 const [mode,raw]=value.split(':')
 const end=Number(raw)||0
 const time=mode==='run'?Math.max(0,Math.min(60,Math.ceil((end-clock)/1000))):mode==='pause'?Math.max(0,Math.min(60,end)):60
 const running=mode==='run'&&time>0
 useEffect(()=>{
   if(!running)return
   const interval=setInterval(()=>tick(Date.now()),200)
   return ()=>clearInterval(interval)
 },[running])
 const digits=time===60?'01:00':'00:'+String(time).padStart(2,'0')
 const toggle=()=>{tick(Date.now());pick(running?'pause:'+Math.max(0,Math.ceil((end-Date.now())/1000)):'run:'+(Date.now()+(time||60)*1000))}
 return <div className="stack center block">
 <b>{!time?'종료':running?'진행 중':mode==='pause'?'일시 정지':'1분 타이머'}</b>
 {variant===1?<button className="big" onClick={toggle}>{digits}</button>:variant===2?<div className="dial" style={{'--percent':time/60*100+'%'} as CSSProperties}><span>{digits}</span></div>:<div className="stack"><b className="big">{digits}</b>{[0,1,2].map(i=><div className="line" key={i}>{i+1}구간<progress aria-label={(i+1)+'구간'} value={Math.min(20,Math.max(0,60-time-20*i))} max={20}/></div>)}</div>}
 <div className="line"><button onClick={()=>pick('ready')}>재설정</button><button className="strong" onClick={toggle}>{running?'정지':'시작'}</button></div></div>
}
