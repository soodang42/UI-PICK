import {FlowLink} from '../../account'
import {useAppNav} from '../../AppNav'
import React,{useState} from 'react'
import {ArrowLeft,ArrowRight,CalendarDays,Check,ChevronRight,Clock,CloudSun,Ticket,Users} from 'lucide-react'
import {MyEntry} from '../../account'
import {Art,courts,Field} from './Art'
import './court.css'
export {Art}
const shared={font:'Pretendard, sans-serif',duration:'200ms',gap:'16px'}
const steps=['날짜와 빈 시간','이용 시간·인원','예약 검토','내 예약','취소']
export const specs=[
 {id:'sj-court-01',title:'공원 한 바퀴',action:'가장 빨리 비는 코트 찾기',layout:'정원 코트 조감도와 이른 시간 추천',nav:'요일 선택과 추천 시간',steps:['코트 추천',...steps],theme:{...shared,bg:'#EDF6E5',ink:'#163927',surface:'#FFFFFF',muted:'#50684E',accent:'#126043',onAccent:'#FFFFFF',line:'#D2E4CF',radius:'18px'}},
 {id:'sj-court-02',title:'바로 예약',action:'전체 시간표에서 코트와 시간을 함께 선택',layout:'세 코트의 교차 표와 날짜 띠',nav:'시간표 직접 선택',steps:['시간표',...steps],theme:{...shared,bg:'#112549',ink:'#F4F8FF',surface:'#203861',muted:'#BDD1EA',accent:'#D5EE4F',onAccent:'#172649',line:'#30466C',radius:'11px'}},
 {id:'sj-court-03',title:'클럽 매거진',action:'원하는 바닥과 실내 여부로 코트 선택',layout:'테니스 클럽 삽화와 코트 색인',nav:'코트별 상세 예약',steps:['코트별 선택',...steps],theme:{...shared,bg:'#FFEFDB',ink:'#53251D',surface:'#FFFBED',muted:'#825646',accent:'#AF321A',onAccent:'#FFFFFF',line:'#E9CDB2',radius:'5px'}}
]
const dayNames=['월','화','수','목','금','토','일']
const dayText=(d:number)=>'6월 '+(d+8)+'일 '+dayNames[d]+'요일'
const hours=[9,10,11,12,13,14,15,16,17,18,19,20]
const time=(h:number)=>String(h).padStart(2,'0')+':00'
type Spot={d:number;i:number;h:number;len:number;size:number}
type Page='home'|'choose'|'review'|'tickets'|'cancel'
const labels={home:'',choose:'예약 조건',review:'예약 확인',tickets:'내 예약',cancel:'예약 취소'}
const cost=(a:Spot)=>(courts[a.i].price*a.len).toLocaleString('ko-KR')+'원'
const clash=(a:Spot,b:Spot)=>b.d===a.d&&b.h<a.h+a.len&&a.h<b.h+b.len
function FieldIcon({i}:{i:number}){return <svg width="86" viewBox="0 0 240 126" aria-hidden><Field i={i}/></svg>}
export default function App({variant:v,os}:{variant:number;os:'ios'|'android';slot:any}){
 const [day,changeDay]=useState(0),[page,go]=useState<Page>('home')
 const [bookings,save]=useState<Spot[]>([]),[cancel,setCancel]=useState(0)
 const [spot,set]=useState<Spot>({d:0,i:0,h:9,len:1,size:2})
 const [result,notice]=useState('')
 const can=(x:Spot)=>{
   if(x.h<9||x.h+x.len>21||bookings.some(b=>clash(x,b)))return false
   return Array.from({length:x.len},(_,n)=>x.h+n).every(h=>(x.d*5+x.i*3+h*2+4)%7>1)
 }
 const slot=(d:number,i:number,h:number,size=2)=>({d,i,h,len:1,size})
 const choices=hours.flatMap(h=>courts.map((_,i)=>slot(day,i,h))).filter(can)
 const first=choices[0]
 function open(x:Spot){set(x);notice('');go('choose')}
 function swap(d:number,i:number){
  const h=hours.find(h=>can(slot(d,i,h)))??0
  set(slot(d,i,h,spot.size))
 }
 useAppNav({
   visible:page==='home'||page==='tickets',
   home:['코트','시간표','테니스'][v],onHome:()=>go('home'),
   tabs:[
     ...(first?[{label:'빠른 예약',icon:'clock',go:()=>open(first)}]:[]),
     {label:'내 예약',icon:'ticket',active:page==='tickets',go:()=>{notice('');go('tickets')}}
   ],
   search:{hint:dayText(day)+' · 코트 또는 시간',items:choices.map(s=>({
     title:courts[s.i].name+' · '+time(s.h),detail:courts[s.i].type+' · '+cost(s)+' / 시간',
     keywords:(courts[s.i].in?'실내':'야외 실외')+' '+dayText(day)+' '+s.h+'시',go:()=>open(s)
   }))}
 })
 const datebar=(current:number)=><div className="ct-days">{dayNames.map((s,d)=><button key={s} aria-pressed={current===d} onClick={()=>page==='home'?changeDay(d):swap(d,spot.i)}><small>{s}</small><b>{8+d}</b></button>)}</div>
 const record=<aside><button aria-label="내 예약" data-my-record="" onClick={()=>{notice('');go('tickets')}}><Ticket size={20}/>{v!==1?'내 예약':''}</button><MyEntry/></aside>
 const back=()=>go(page==='review'?'choose':page==='cancel'?'tickets':'home')
 function summary(s:Spot){return <section className="ct-summary">
    <div className="ct-row"><b>{courts[s.i].name} 코트</b><FieldIcon i={s.i}/></div><h2>{dayText(s.d)}</h2>
    <p>{time(s.h)} – {time(s.h+s.len)} · {s.len}시간 · {s.size}명</p>
    <div className="ct-row"><span>{courts[s.i].type}</span><b>{cost(s)}</b></div></section>}
 const vars=Object.fromEntries(Object.entries(specs[v].theme).map(([k,val])=>['--ui-'+k.replace('onAccent','on-accent'),val]))
 return <div className={'ct-app ct-v'+v} style={vars} data-os={os}><div key={page} className={'ct-body ct-'+page}>
 {page==='home'&&v===0&&<>
   <header><b><CloudSun size={22}/>코트 산책</b>{record}</header>
   <div className="ct-heading"><small>한들 테니스 공원</small><h1>가볍게 한 게임?</h1></div>
   <div className="ct-park"><Art v={0}/></div>
   <div className="ct-tray">
    <div className="ct-row"><h2>6월</h2><small>이번 주</small></div>{datebar(day)}
    {first?<><div className="ct-soon"><span>가장 빠른 코트<b>{courts[first.i].name} · {time(first.h)}</b></span><strong>{cost(first)} <small>/ 시간</small></strong></div>
    <button className="ct-main" data-qa="start" onClick={()=>open(first)}>빈 시간 보기 <ArrowRight size={19}/></button></>:<p>오늘은 마감됐어요. 다른 날을 골라 주세요.</p>}
   </div>
 </>}
 {page==='home'&&v===1&&<>
  <header><b><i/>PLAY SLOT</b>{record}</header>
  <div className="ct-row"><h1>6월 코트 현황</h1><small>한들 테니스 공원</small></div>
  {datebar(day)}
  <div className="ct-key"><span>● 예약 가능</span><span>— 마감</span></div>
  <div className="ct-board">
   <small>시간</small>{courts.map(a=><b key={a.name}>{a.name}</b>)}
   {hours.map(h=><React.Fragment key={h}><time>{time(h)}</time>{courts.map((c,i)=>{
    const x=slot(day,i,h),ok=can(x)
    return <button key={i} disabled={!ok} aria-label={c.name+' '+time(h)} data-qa={first?.h===h&&first.i===i?'start':undefined} onClick={()=>open(x)}>{ok?(c.price/1000)+'천원':'—'}</button>
   })}</React.Fragment>)}
  </div>
 </>}
 {page==='home'&&v===2&&<>
  <header><b>COURTSIDE</b>{record}</header>
  <div className="ct-cover"><div><small>HANDEUL CLUB</small><h1>오늘은<br/>어떤 코트?</h1></div><div><Art v={2}/></div></div>
  <div className="ct-row"><b>코트 선택</b><small>시간당 요금</small></div>
  {courts.map((x,i)=><button className="ct-club" key={i} data-qa={i===0?'start':undefined} onClick={()=>{swap(day,i);go('choose')}}>
   <FieldIcon i={i}/><span><b>{x.name}</b><small>{x.in?'실내':'야외'} · {x.type.replace('실내 ','')}</small></span><strong>{x.price.toLocaleString('ko-KR')}원</strong><ChevronRight size={17}/>
  </button>)}
  <div className="ct-foot">TENNIS　•　06 / 08 – 14</div>
 </>}
 {page!=='home'&&<header className="ct-nav"><button data-qa="back" aria-label="뒤로" onClick={back}><ArrowLeft size={22}/></button><b>{labels[page]}</b></header>}
 {page==='choose'&&<>
  <div className="ct-row"><h2>6월</h2><small>한들 테니스 공원</small></div>{datebar(spot.d)}
  <div className="ct-pick">{courts.map((x,i)=><button key={i} onClick={()=>swap(spot.d,i)} aria-pressed={spot.i===i}>{x.name}</button>)}</div>
  <div className="ct-row"><b>시작 시간</b><small>{courts[spot.i].type} · {courts[spot.i].price.toLocaleString('ko-KR')}원 / 시간</small></div>
  <div className="ct-times">{hours.map(h=><button key={h} aria-pressed={spot.h===h} disabled={!can({...spot,h,len:1})} onClick={()=>set({...spot,h,len:1})}>{time(h)}</button>)}</div>
  {!spot.h&&<p>예약 가능한 시간이 없어요.</p>}
  <div className="ct-row ct-option"><b><Clock size={16}/>이용 시간</b><div className="ct-pick">{[1,2].map(n=><button key={n} disabled={!can({...spot,len:n})} aria-pressed={spot.len===n} onClick={()=>set({...spot,len:n})}>{n}시간</button>)}</div></div>
  <div className="ct-row ct-option"><b><Users size={16}/>인원</b><div className="ct-pick">{[2,3,4].map(n=><button key={n} aria-pressed={spot.size===n} onClick={()=>set({...spot,size:n})}>{n}명</button>)}</div></div>
  <FlowLink to="routeType" label="테니스장 길찾기" subject="한들 테니스 공원"/>
  <footer><button className="ct-main" data-qa="review" disabled={!can(spot)} onClick={()=>go('review')}>{cost(spot)} · 예약 검토 <ArrowRight size={18}/></button></footer>
 </>}
 {page==='review'&&<>
  <h1>이 시간으로 할까요?</h1>{summary(spot)}<p>가상의 코트예요. 실제 예약이나 결제는 진행되지 않아요.</p>
  <footer><button className="ct-main" data-qa="confirm" disabled={!can(spot)} onClick={()=>{save([spot,...bookings]);changeDay(spot.d);notice('예약을 기록했어요.');go('tickets')}}>예약 확정 <Check size={18}/></button></footer>
 </>}
 {page==='tickets'&&<>
  {result&&<div className="ct-result" role="status">{result}</div>}
  <h1>예정된 경기 {bookings.length}건</h1>
  {!bookings.length?<div className="ct-empty"><CalendarDays size={39}/><p>예약한 코트를 여기에서 확인할 수 있어요.</p></div>:bookings.map((x,j)=><div className="ct-booked" key={j}>{summary(x)}<FlowLink to="talk" label="경기 대화방" subject={courts[x.i].name+' 코트 · '+dayText(x.d)+' '+time(x.h)}/><button className="ct-alt" aria-label="예약 취소" onClick={()=>{setCancel(j);go('cancel')}}>예약 취소</button></div>)}
  <footer><button className="ct-main" data-qa="home" onClick={()=>go('home')}>홈으로</button></footer>
 </>}
 {page==='cancel'&&<>
  <h1>예약을 취소할까요?</h1>{summary(bookings[cancel])}<p>취소하면 이 시간의 코트를 다시 예약할 수 있어요.</p>
  <footer><button className="ct-alt" onClick={back}>유지하기</button><button className="ct-main" data-qa="remove" onClick={()=>{save(bookings.filter((_,j)=>j!==cancel));notice('예약을 취소했어요.');go('tickets')}}>취소 확정</button></footer>
 </>}
 </div></div>
}
