import {FlowLink} from '../../account'
import {useAppNav} from '../../AppNav'
import {useRef,useState,useLayoutEffect,type CSSProperties} from 'react'
import {ArrowLeft,ArrowLeftRight,ArrowUpRight,CalendarDays,Check,ChevronRight,Clock3,Coffee,History,Store,UserRound,UsersRound} from 'lucide-react'
import {MyEntry} from '../../account'
import {Art} from './Art'
import './crew.css'
export {Art} from './Art'
const common={font:'Pretendard, sans-serif',gap:'14px',duration:'230ms'}
const steps=['주간 근무표','교대 요청','동료 수락 또는 거절','점주 승인 또는 반려','바뀐 근무표','처리 내역']
export const specs=[
 {id:'sj-crew-01',title:'카페 근무 수첩',action:'다음 출근 시간 확인',layout:'커피잔 일러스트와 주간 출근 카드',nav:'출근 카드와 역할 변경',steps,theme:{...common,bg:'#faf6e9',ink:'#19352b',muted:'#687263',surface:'#fffefa',accent:'#145339',onAccent:'#ffffff',line:'#e1dfcf',radius:'20px'}},
 {id:'sj-crew-02',title:'오늘의 배치도',action:'가로 시간표에서 근무 구간 선택',layout:'요일별 타임라인과 출근자 범례',nav:'팀 근무표와 처리 기록',steps,theme:{...common,bg:'#1e1d29',ink:'#faf9ff',muted:'#b9b6cc',surface:'#2c2a39',accent:'#ccf583',onAccent:'#223022',line:'#433f54',radius:'12px'}},
 {id:'sj-crew-03',title:'교대 우편함',action:'역할별 응답과 대체 근무 확인',layout:'상태별 교대 카드와 동료 프로필',nav:'교대 진행 단계와 직원별 보기',steps,theme:{...common,bg:'#eef5fc',ink:'#17345d',muted:'#5a6f8a',surface:'#ffffff',accent:'#1b52c9',onAccent:'#ffffff',line:'#d9e5f3',radius:'24px'}}
]
const titles={home:'',roster:'전체 근무표',detail:'근무 상세',request:'교대 요청',status:'요청 진행 상황',confirm:'대체 근무 확인',approve:'점주 검토',decline:'사유 남기기',roles:'역할 바꾸기',history:'교대 내역',cancel:'요청 취소'}
type Page=keyof typeof titles
const staff=['하린','미소','유진','점주'],shifts=['오픈','오후','마감'],times=['08:00–12:00','12:00–16:00','16:00–20:00']
const calendar=['21일 월','22일 화','23일 수','24일 목','25일 금','26일 토','27일 일']
const schedule=[[0,1],[2,2],[1,1],[0,0],[2,0],[0,2],[1,2]]
const brands=['모카 시프트','팀타임','교대해요']
const reasons=['개인 일정','학교 일정','다른 근무','기타']
const stepsText=['동료 응답 대기','점주 승인 대기','승인 완료','동료 거절','점주 반려','요청 취소']
type Request={src:number,dest:number,num:number,state:number,reason:string,why:string}
export default function Crew({variant:v}:{variant:number,os:'ios'|'android',slot:any}){
 const style=Object.fromEntries(Object.entries(specs[v].theme).map(([k,t])=>['--cw-'+k,t])) as CSSProperties
 const [staffing,assign]=useState(schedule.map(t=>t[0])),[role,switchTo]=useState(0)
 const [pick,mark]=useState(0),[to,setTo]=useState(1),[why,setWhy]=useState(0),[memo,type]=useState(''),[reply,write]=useState('')
 const [req,change]=useState<Request|null>(null),[log,record]=useState<string[]>([]),[trail,path]=useState<Page[]>(['home'])
 const view=useRef<HTMLDivElement>(null),pg=trail.at(-1)!
 useLayoutEffect(()=>{view.current?.scrollTo(0,0)},[pg])
 const home=()=>path(['home']),go=(page:Page)=>path(t=>[...t,page]),back=()=>path(t=>t.slice(0,-1)),replace=(page:Page)=>path(['home',page])
 const requestActive=req&&req.state<2,own=staffing.map((s,n)=>s===role?n:-1).filter(n=>n>=0)
 const closest=own[0]??0,focus=requestActive?req.num:closest,owner=staffing[pick]
 const date=(i:number)=>'12월 '+calendar[i]+'요일'
 const shift=(i:number)=>times[schedule[i][1]]
 function show(i:number){mark(i);go('detail')}
 function start(){if(requestActive)go('status');else show(closest)}
 function startForm(){setTo((owner+1)%3);setWhy(0);type('');go('request')}
 function send(r:Request){
   if(r.state===2)assign(list=>list.map((who,n)=>n===r.num?r.dest:who))
   change(r);record(t=>[stepsText[r.state]+'|'+date(r.num)+' · '+staff[r.src]+' → '+staff[r.dest]+' · '+(r.why||r.reason),...t])
   replace('status')
 }
 const label=(i:number)=>i===3?'점주':staff[i]+' · 직원'
 const roles=<button className="cw-role" onClick={()=>go('roles')}><UserRound size={15}/>{label(role)}<ChevronRight size={13}/></button>
 const brand=<header><strong>{v===0?<Coffee/>:v===1?<Clock3/>:<ArrowLeftRight/>}{brands[v]}</strong>{roles}{v!==1&&<button data-my-record="" aria-label="교대 내역" onClick={()=>go('history')}><History size={19}/></button>}<MyEntry/></header>
 const history=<button data-my-record="" onClick={()=>go('history')}><History size={18}/>교대 내역</button>
 const disclaimer=<p className="cw-note">가상 매장이에요. 상단에서 역할을 바꿀 수 있고 실제 요청은 전송되지 않아요.</p>
 const cancel=<button className="cw-secondary" onClick={back}>취소</button>
 const finish=<button className="cw-secondary" onClick={home}>홈으로</button>
 const avatar=(i:number)=><i className={'cw-ava cw-ava'+i}>{staff[i].slice(0,1)}</i>
 function row(i:number){
  const who=staffing[i]
  return <button key={i} className="cw-row" data-work={i} onClick={()=>show(i)}>
   <span className="cw-date">{calendar[i].split(' ')[1]}<b>{21+i}</b></span>
   <span><b>{shift(i)}</b><small>{shifts[schedule[i][1]]} · {staff[who]}{who===role?' (나)':''}</small></span>
   {req?.num===i?<em>{stepsText[req.state]}</em>:avatar(who)}<ChevronRight size={16}/></button>
 }
 const formInfo=(i:number)=><section className="cw-card"><small>{date(i)} · {shifts[schedule[i][1]]}</small><h1>{shift(i)}</h1><p><Store size={16}/>다정 카페 · 1호점</p><p><UsersRound size={16}/>근무자 {staff[staffing[i]]}</p></section>
 const flag=req&&<button className="cw-flag" onClick={()=>go('status')}><ArrowLeftRight size={18}/><b>{staff[req.src]} → {staff[req.dest]}</b><em>{stepsText[req.state]}</em><ChevronRight size={16}/></button>
 const exchange=req&&<section className="cw-card"><div className="cw-exchange">{avatar(req.src)}<b>{staff[req.src]}</b><ArrowLeftRight size={17}/>{avatar(req.dest)}<b>{staff[req.dest]}</b></div>
 <p>{date(req.num)} · {shift(req.num)}</p><p>요청 사유 · {req.reason}</p>{req.why&&<p>답변 · {req.why}</p>}</section>
 const primary=requestActive?'교대 진행 확인':role===3?'근무 상세 보기':'근무 확인하기'
 useAppNav({
   visible:['home','roster','history','roles'].includes(pg),home:['내 근무','이번 주','교대함'][v],onHome:home,my:false,
   tabs:[
     {label:'근무표',icon:'calendar',active:pg==='roster',go:()=>replace('roster')},
     {label:'역할',icon:'users',active:pg==='roles',go:()=>replace('roles')},
     {label:'교대 기록',icon:'history',active:pg==='history',go:()=>replace('history')}
   ],
   search:{hint:'근무자, 요일 또는 시간대',items:staffing.map((who,i)=>({
     title:staff[who]+' · '+shifts[schedule[i][1]],detail:date(i)+' · '+shift(i),keywords:who===role?'내 근무':'',
     go:()=>show(i)
   }))}
 })
 return <div className={'cw-root cw-v'+v} style={style}>
 {pg!=='home'&&<header><button data-qa="back" aria-label="뒤로" onClick={back}><ArrowLeft size={21}/></button><b>{titles[pg]}</b></header>}
 <div className={'cw-page cw-'+pg} ref={view}>
 {pg==='home'&&<>{brand}
 {v===0?<><div className="cw-greet"><small>다정 카페 · 1호점</small><h1>{role===3?'우리 매장의 한 주':staff[role]+'님의 한 주'}</h1></div>
 <button className="cw-coffee" data-qa="start" onClick={start}>
 <span>{requestActive?'진행 중인 교대':role===3||!own.length?'오늘 근무':'다음 근무'} · {shifts[schedule[focus][1]]}</span>
 <b>{date(focus)}</b><strong>{shift(focus)}</strong>
 <Art v={0}/><small>{primary}<ArrowUpRight size={17}/></small></button>
 {flag}<div className="cw-head"><h2>{role===3?'근무 예정':'내 출근일'}</h2><b>{(role===3?7:own.length)*4}시간</b></div>
 {role!==3&&!own.length?<p>이번 주에 배정된 근무가 없어요.</p>:<div className="cw-sheet">{(role===3?[0,1,2]:own).map(row)}</div>}</>:v===1?
 <><div className="cw-head"><h1>12.21 – 27</h1><b>다정 카페</b></div>
 <section className="cw-chart"><div className="cw-scale"><span>12월</span><span>08</span><span>12</span><span>16</span><span>20</span></div>
 {staffing.map((s,i)=><button key={i} data-qa={i===focus?'start':undefined} onClick={()=>requestActive&&i===focus?go('status'):show(i)}><span>{21+i} <small>{calendar[i].slice(-1)}</small></span>
 <span className="cw-track"><b style={{gridColumn:schedule[i][1]+1}} className={'cw-ava'+s}>{staff[s]}{s===role?' · 나':''}</b></span></button>)}</section>
 {flag}<div className="cw-head"><small>막대를 눌러 교대할 근무를 선택해요.</small>{history}</div>
 <button className="cw-primary" onClick={start}>{primary}<ArrowUpRight size={17}/></button></>:
 <><h1>{role===3?'교대 승인함':'우리 팀 교대함'}</h1>
 <button className="cw-request" data-qa="start" onClick={start}><Art v={2}/><span>{requestActive?'답변이 필요해요.':'지금 교대가 필요하세요?'}</span><strong>{requestActive?stepsText[req.state]:role===3?'담당 근무 보기':'근무 교대 시작'}<ArrowUpRight size={21}/></strong></button>{flag}
 <div className="cw-head"><h2>함께 일하는 사람들</h2><small>역할 선택</small></div>
 <div className="cw-people">{staff.map((s,i)=><button aria-pressed={role===i} key={s} onClick={()=>switchTo(i)}>{avatar(i)}{s}</button>)}</div></>}
 {disclaimer}</>}
 {pg==='roles'&&<><h1>누구의 화면을 볼까요?</h1><p>역할을 바꾸면 같은 요청에 직원과 점주로 응답할 수 있어요.</p><div className="cw-sheet">
 {staff.map((s,i)=><button key={i} className="cw-row" onClick={()=>{switchTo(i);home()}}>{avatar(i)}<b>{label(i)}</b>{role===i?<Check size={18}/>:<ChevronRight size={17}/>}</button>)}</div>{cancel}</>}
 {pg==='roster'&&<><h1>12월 넷째 주</h1><p>다정 카페 1호점 · 하루 4시간</p><div className="cw-sheet">{staffing.map((_,i)=>row(i))}</div>{role===3&&<FlowLink to="teamSpace" label="근무팀 관리" subject="다정 카페 1호점"/>}{finish}</>}
 {pg==='detail'&&<>{formInfo(pick)}<p>현재 역할 · {label(role)}</p>
 {requestActive?<><p>진행 중인 교대가 있어요. 먼저 응답을 마쳐 주세요.</p>{flag}</>:role===owner?
 <button className="cw-primary" onClick={startForm}>교대 요청하기</button>:
 <button className="cw-primary" onClick={()=>switchTo(owner)}>{staff[owner]} 역할로 전환</button>}
 <FlowLink to="talk" label="근무팀 대화방" subject="다정 카페 1호점"/>
 <button className="cw-secondary" onClick={()=>go('roster')}>주간 근무표</button>{finish}</>}
 {pg==='request'&&<>{formInfo(pick)}<h2>대신 일할 동료</h2>
 <div className="cw-options">{staff.slice(0,3).map((s,i)=>i!==owner&&<button key={i} aria-pressed={to===i} onClick={()=>setTo(i)}>{avatar(i)}{s}</button>)}</div>
 <h2>교대 사유</h2><div className="cw-options">{reasons.map((reason,i)=><button key={i} aria-pressed={i===why} onClick={()=>setWhy(i)}>{reason}</button>)}</div>
 <textarea rows={3} aria-label="요청 메모" placeholder="동료에게 전할 말" value={memo} onChange={e=>type(e.target.value)}/>
 <button className="cw-primary" disabled={why===3&&!memo.trim()} onClick={()=>send({src:owner,dest:to,num:pick,state:0,reason:reasons[why]+(memo.trim()?' · '+memo.trim():''),why:''})}>동료에게 요청</button>{cancel}</>}
 {pg==='status'&&req&&<><div className="cw-head"><h1>{stepsText[req.state]}</h1>{roles}</div>{exchange}
 <section className="cw-progress">{['교대 요청','동료 수락','점주 승인'].map((s,i)=><span key={i} data-done={i===0||i===1&&[1,2,4].includes(req.state)||i===2&&req.state===2}><i>{i+1}</i>{s}</span>)}</section>
 {req.state===0&&<>{role===req.dest?<button className="cw-primary" onClick={()=>go('confirm')}>대체 근무 확인</button>:<button className="cw-primary" onClick={()=>switchTo(req.dest)}>{staff[req.dest]} 역할로 전환</button>}</>}
 {req.state===1&&(role===3?<button className="cw-primary" onClick={()=>go('approve')}>교대 검토</button>:<button className="cw-primary" onClick={()=>switchTo(3)}>점주 역할로 전환</button>)}
 <FlowLink to="talk" label="교대 관련 대화" subject={date(req.num)+' · '+staff[req.src]+', '+staff[req.dest]}/>
 {requestActive&&role===req.src&&<button className="cw-secondary" onClick={()=>go('cancel')}>요청 취소</button>}
 {!requestActive&&<><p>{req.state===2?'대체 근무자로 시간표를 변경했어요.':'기존 근무자를 유지했어요.'}</p>
 <button className="cw-primary" onClick={()=>go('roster')}>근무표 확인</button>
 {req.state!==2&&<button className="cw-secondary" onClick={()=>{switchTo(req.src);mark(req.num);replace('detail')}}>다시 요청하기</button>}</>}
 {finish}</>}
 {pg==='confirm'&&req&&<><h1>대신 근무할까요?</h1>{exchange}<p>{staff[role]}님이 수락하면 점주의 최종 검토를 거쳐 근무표가 바뀌어요.</p>
 <button className="cw-primary" onClick={()=>send({...req,state:1})}>대체 근무 수락</button><button className="cw-secondary" onClick={()=>{write('');go('decline')}}>거절하기</button>{cancel}</>}
 {pg==='approve'&&req&&<><h1>교대를 승인할까요?</h1>{exchange}<p>대체 근무자 {staff[req.dest]}님이 수락했어요. 승인하면 근무표에 반영돼요.</p>
 <button className="cw-primary" onClick={()=>send({...req,state:2})}>점주 승인</button><button className="cw-secondary" onClick={()=>{write('');go('decline')}}>반려하기</button>{cancel}</>}
 {pg==='decline'&&req&&<><h1>{role===3?'반려':'거절'} 사유</h1>{exchange}
 <textarea rows={4} aria-label="답변" value={reply} onChange={e=>write(e.target.value)} placeholder="사유를 작성해 주세요."/>
 <button className="cw-primary" disabled={!reply.trim()} onClick={()=>send({...req,state:role===3?4:3,why:reply.trim()})}>답변 확정</button>{cancel}</>}
 {pg==='cancel'&&req&&<><h1>이 요청을 취소할까요?</h1>{exchange}
 <button className="cw-primary" onClick={()=>send({...req,state:5})}>요청 취소 확정</button>{cancel}</>}
 {pg==='history'&&<><h1>처리 내역 {log.length}건</h1>{flag}{log.map((text,i)=><div key={i} className="cw-card"><b>{text.split('|')[0]}</b><small>{text.slice(text.indexOf('|')+1)}</small></div>)}{!log.length&&<p>교대를 요청하면 진행 내역이 여기에 남아요.</p>}{finish}</>}
 </div></div>
}
