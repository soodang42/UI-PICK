import type {ExtensionProps} from '../types'
import {useEffect,useState} from 'react'
import {Play,Pause,RotateCcw} from 'lucide-react'

export default function Timer({variant,value='',disabled,busy,onAction}:ExtensionProps){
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
 const label=running?'정지':time===0?'다시 시작':mode==='pause'?'이어서 시작':'시작'
 const pick=(key:string)=>{if(!disabled&&!busy)onAction('select',key)}
 function toggle(){
   const now=Date.now()
   tick(now)
   pick(running&&end>now?'pause:'+Math.ceil((end-now)/1000):'run:'+(now+(time||60)*1000))
 }
 return <div className={'up-focus up-face-'+variant}>
   <div className="up-focus-head"><i data-live={running}/>{!time?'종료':running?'진행 중':mode==='pause'?'일시 정지':'1분 타이머'}</div>
   {variant===1?<button className="up-digital" aria-label={digits+' '+label} onClick={toggle}>
      {digits}<small>숫자를 눌러 {label}</small>
    </button>:variant===2?<div className="up-watch">
      <svg viewBox="0 0 260 260" aria-hidden="true">
       {Array.from({length:60},(_,i)=><line key={i} x1="130" x2="130" y1="7" y2={i%5?15:22}
          transform={'rotate('+i*6+' 130 130)'} stroke={i<time?'var(--p-ac)':'var(--p-line)'} strokeWidth={i%5?2:3} strokeLinecap="round"/>)}
       <circle cx="130" cy="130" r="100" fill="var(--p-s)" stroke="var(--p-line)" />
       <circle cx="130" cy="130" r="100" fill="none" stroke="var(--p-ac)" strokeWidth="3" pathLength="60"
         strokeDasharray={time+' 60'} transform="rotate(-90 130 130)"/>
       <circle cx="130" cy="30" r="8" transform={'rotate('+time*6+' 130 130)'} fill="var(--p-s)" stroke="var(--p-ac)" strokeWidth="4"/>
      </svg>
      <div><small>남은 시간</small><b role="timer">{digits}</b></div>
    </div>:<>
     <b className="up-seconds" role="timer">{digits}</b>
     {[0,1,2].map(i=>{
       const elapsed=Math.min(20,Math.max(0,60-time-20*i))
       return <div className="up-phase" data-active={time>0&&Math.floor((60-time)/20)===i} key={i}>
        <div className="between"><b>0{i+1} 구간</b><span>{elapsed} / 20초</span></div>
        <progress aria-label={(i+1)+'구간'} value={elapsed} max={20}/>
       </div>
     })}
    </>}
   <div className="line"><button onClick={()=>pick('ready')}><RotateCcw size={16}/>재설정</button>
    <button className="strong" onClick={toggle}>{running?<Pause size={17}/>:<Play size={17}/>}{label}</button>
   </div>
 </div>
}
