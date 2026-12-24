import {useState} from 'react'
import type {Look} from './schema'
import './seats.css'

// A fixed snapshot for a prototype. Every view uses the same inventory.
const busy=new Set([1,4,6,8,11,14,15,16,20,22,23,26,28,29,32,35])
const zones=['창가','일반석','집중석'].map((name,i)=>{
 const seats=Array.from({length:12},(_,j)=>i*12+j+1)
 return {name,seats,free:seats.filter(n=>!busy.has(n))}
})
export function Seats({label,look,mode}:{label:string;look?:Look;mode?:string}){
 const [zone,switchZone]=useState(0),[pick,choose]=useState<number>()
 const all=mode==='전체'
 const group=zones[zone]
 const visible=all?zones.flatMap(z=>look==='print'?z.free:z.seats):look==='print'?group.free:group.seats
 return <div className="co-box seat-board" data-mode={look} data-view={mode}>
  <div className="seat-title"><strong data-edit-label="label">{label}</strong><small>예시 데이터</small></div>
  <div className="seat-count"><b>빈자리 {36-busy.size}석</b> / 전체 36석</div>
  <div className="seat-zones">{zones.map((z,i)=>all?<span key={z.name}>{z.name} <b>{z.free.length}석</b>
   {look==='orbit'&&<i style={{width:z.free.length/12*100+'%'}}/>}</span>:<button key={z.name} aria-pressed={zone===i} onClick={()=>{switchZone(i);choose(undefined)}}>
   {z.name} <b>{z.free.length}석</b>{look==='orbit'&&<i style={{width:z.free.length/12*100+'%'}}/>}
  </button>)}</div>
  <div className="seat-grid">{visible.map(n=><button key={n} disabled={busy.has(n)}
   aria-label={n+'번 '+(busy.has(n)?'사용 중':'빈자리')} aria-pressed={n===pick} onClick={()=>choose(n===pick?undefined:n)}>
   {String(n).padStart(2,'0')}</button>)}</div>
  <small role="status">{pick?zones[Math.floor((pick-1)/12)].name+' · '+pick+'번 선택됨':look==='print'?'이용 가능한 좌석만 보여요':'연한 회색은 사용 중인 자리예요'}</small>
 </div>
}
