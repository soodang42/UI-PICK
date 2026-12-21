import {FlowLink} from '../../account'
import {useLayoutEffect,useState,useRef,type CSSProperties} from 'react'
import {ArrowLeft,ChevronRight,Search,X,House,Armchair,Ticket,BookOpen,History,Clock3,Check,MapPin,ScanLine,ArrowUpRight,CalendarDays,Library,Bookmark} from 'lucide-react'
import {MyEntry} from '../../account'
import {Art} from './Art'
import './shelter.css'

export {Art} from './Art'
const steps=["좌석 배치도","조건 검색","좌석 예약","가상 체크인","연장","반납과 기록"]
export const specs=[
 {"id":"sj-shelter-01","title":"창가의 열람실","action":"창가와 일반실 중 고르기","layout":"아치형 창문 아래 도서관과 열람실 목록","nav":"열람실·찾기·이용권·내역","theme":{"bg":"#f9f6ea","surface":"#fffef9","ink":"#1c423b","muted":"#5a7167","accent":"#195646","onAccent":"#ffffff","line":"#e0dfcf","font":"Pretendard, sans-serif","radius":"19px","gap":"14px","duration":"210ms"},steps},
 {"id":"sj-shelter-02","title":"열람실 도면","action":"평면도에서 즉시 좌석 선택","layout":"청색 도면과 사용 가능한 좌석 강조","nav":"지도와 조건 검색","theme":{"bg":"#edf3ff","surface":"#ffffff","ink":"#182d51","muted":"#4d6487","accent":"#254fa3","onAccent":"#ffffff","line":"#d2dff2","font":"Pretendard, sans-serif","radius":"14px","gap":"14px","duration":"210ms"},steps},
 {"id":"sj-shelter-03","title":"오늘의 이용권","action":"자주 찾는 좌석으로 바로 예약","layout":"라임색 도서관 이용 카드와 관심 좌석","nav":"이용 카드 중심","theme":{"bg":"#1a271f","surface":"#25342b","ink":"#f8fff2","muted":"#bfceb9","accent":"#c0f693","onAccent":"#172b20","line":"#39483f","font":"Pretendard, sans-serif","radius":"23px","gap":"14px","duration":"210ms"},steps}
]
const brands=["쉼표 도서관","자리 지도","읽는 시간"]
const titles={"home":"","map":"좌석 배치도","search":"좌석 찾기","seat":"좌석 정보","pass":"내 이용권","check":"체크인","extend":"이용 연장","release":"좌석 반납","history":"이용 내역","done":"처리 완료"}
type Page=keyof typeof titles

const rooms=['빛마루실','고요실','노트북실']
const places=Array.from({length:36},(_,i)=>({id:i,room:Math.floor(i/12),no:'ABC'[Math.floor(i/12)]+'-'+String(i%12+1).padStart(2,'0'),features:[i%4===0?'창가':i%4===3?'통로':'안쪽',i%3===0||i>=24?'콘센트':i%2===0?'독서등':'넓은 책상',rooms[Math.floor(i/12)]],taken:[1,4,6,8,11,14,15,16,20,22,23,26,28,29,32,35].includes(i)}))
const count=(r:number)=>places.filter(s=>!s.taken&&s.room===r).length
export default function Shelter({variant:v}:{variant:number,os:'ios'|'android',slot:any}){
 const style=Object.fromEntries(Object.entries(specs[v].theme).map(([k,x])=>['--shl-'+k,x])) as CSSProperties
 const [trail,path]=useState<Page[]>(['home']),pg=trail.at(-1)!,ref=useRef<HTMLDivElement>(null)
 useLayoutEffect(()=>{ref.current?.scrollTo(0,0)},[pg])
 const home=()=>path(['home']),back=()=>path(t=>t.slice(0,-1)),go=(page:Page)=>path(t=>[...t,page]),replace=(page:Page)=>path(['home',page])
 const finish=<button className="shl-alt" onClick={home}>홈으로</button>
 const cancel=<button className="shl-alt" onClick={back}>취소</button>
 const scroll=useRef<Record<string,number>>({})
 useLayoutEffect(()=>{const n=ref.current;if(!n)return
  n.scrollTop=scroll.current[pg]??0
  const remember=()=>{scroll.current[pg]=n.scrollTop}
  n.addEventListener('scroll',remember);return()=>n.removeEventListener('scroll',remember)
 },[pg])
 const tab=(p:Page,label:string,Icon:typeof Search)=><button aria-current={p===pg?'page':undefined} data-my-record={p==='history'?'':undefined} data-tab={p} onClick={()=>p===pg?ref.current?.scrollTo(0,0):p==='home'?home():replace(p)}><i><Icon size={20}/></i>{label}</button>
 const [q,query]=useState('')
 const find=<form className="shl-find" onSubmit={e=>e.preventDefault()}><Search size={20}/><input aria-label="검색어" placeholder={'좌석 번호, 열람실, 콘센트'} value={q} onChange={e=>query(e.target.value)}/>{q&&<button type="button" aria-label="검색어 지우기" onClick={()=>query('')}><X size={17}/></button>}</form>
 const [room,setRoom]=useState(0),[filter,choose]=useState(-1),[id,pick]=useState(0),[likes,save]=useState([0,12,24])
 const [status,change]=useState(0),[mine,book]=useState(0),[duration,setDuration]=useState(2),[hours,extend]=useState(2)
 const [log,record]=useState(['A-07 · 어제 2시간 이용']),[action,setAction]=useState('반납')
 const seat=places[id],active=places[mine]
 const tabs=<nav className="shl-tabs" aria-label="도서관 메뉴">{tab('home',v===1?'배치도':'홈',v===1?Armchair:House)}{tab('search','좌석 찾기',Search)}{tab('pass','이용권',Ticket)}{tab('history','이용 내역',History)}</nav>
 const matching=places.filter(s=>!s.taken&&(filter===-1||s.room===filter)&&q.toLowerCase().trim().split(/\s+/).every(w=>(s.no+' '+s.features.join(' ')).toLowerCase().includes(w)))
 const note=<p className="shl-note">가상 도서관이에요. 실제 좌석 예약이나 시간 연장은 이뤄지지 않아요.</p>
 const header=<header><strong><Library size={23}/>{brands[v]}</strong>{v!==0&&<button aria-label="좌석 검색" onClick={()=>go('search')}><Search size={21}/></button>}<MyEntry/></header>
 function show(n:number){pick(n);setDuration(2);go(status&&n===mine?'pass':'seat')}
 function toRoom(n:number){setRoom(n);go('map')}
 const countFree=(n:number)=>count(n)-(status&&active.room===n?1:0)
 const roomTabs=<div className="shl-opts">{rooms.map((r,i)=><button key={i} onClick={()=>setRoom(i)} aria-pressed={room===i}>{r}</button>)}</div>
 const plan=<section className="shl-plan"><div className="shl-head"><b>{rooms[room]}</b><small>이용 가능 {countFree(room)} / 12</small></div><div className="shl-seats">{places.filter(p=>p.room===room).map(p=>
  <button key={p.id} data-seat={p.id} data-qa={v===1&&pg==='home'&&p.id===room*12?'start':undefined} aria-pressed={!!status&&mine===p.id} disabled={p.taken} onClick={()=>show(p.id)}>{p.no}</button>)}</div>
 <div className="shl-key"><i/>빈자리<i/>사용 중<i/>내 좌석</div></section>
 function row(i:number,start=false){const p=places[i]
 return <button className="shl-line" key={i} data-qa={start?'start':undefined} onClick={()=>show(i)}><b>{p.no}</b><span>{rooms[p.room]}<small>{status&&mine===i?'내 이용권 · ':''}{p.features.slice(0,2).join(' · ')}</small></span><ChevronRight size={17}/></button>}
 const ticket=<button className="shl-ticket" onClick={()=>go('pass')}><small>{status===1?'체크인 대기':status?'이용 중':'도서관 회원증'}</small>
 <strong>{status?active.no:'읽는 시간'}<ArrowUpRight size={22}/></strong><span>{status?rooms[active.room]+' · '+hours+'시간':'오늘의 좌석을 골라 보세요.'}</span>
 <i/><BookOpen size={46}/></button>
 const brief=<section className="shl-card"><h1>{active.no} · {rooms[active.room]}</h1><p>{active.features.slice(0,2).join(' · ')}</p>
 <div className="shl-row"><Clock3 size={18}/>{'09:00 – '+(9+hours)+':00 · 총 '+hours+'시간'}</div></section>
 function bookNow(){book(id);extend(duration);change(1);record([seat.no+' · '+duration+'시간 예약',...log]);replace('pass')}
 function end(){setAction(status===1?'예약 취소':'반납');record([active.no+(status===1?' · 예약 취소':' · 반납 완료'),...log]);change(0);replace('done')}
 const activeBar=!!status&&v!==2&&<button className="shl-main" onClick={()=>go('pass')}>내 좌석 {active.no} · {status===1?'체크인하기':'이용 중'}</button>
 return <div className={'shl-root shl-v'+v} style={style}>
 {pg!=='home'&&<header><button aria-label="뒤로" data-qa="back" onClick={back}><ArrowLeft size={22}/></button><b>{titles[pg]}</b></header>}
 <div ref={ref} className={'shl-page shl-'+pg}>
 {pg==='home'&&<>{header}
 {v===0?<><section className="shl-welcome"><h1>오늘은 어디서 읽을까요?</h1><Art v={0}/></section>
 {activeBar}<button className="shl-go" onClick={()=>go('search')}><Search size={18}/>번호, 창가, 콘센트로 찾기</button>
 <div className="shl-group">{rooms.map((r,i)=><button key={i} className="shl-line" data-qa={i===0?'start':undefined} onClick={()=>toRoom(i)}><Armchair size={20}/><span>{r}</span><small>{countFree(i)}자리</small><ChevronRight size={16}/></button>)}</div></>:v===1?
 <><h1>열람실 현황</h1>{roomTabs}{plan}{activeBar}</>:
 <>{ticket}<div className="shl-head"><h2>관심 좌석</h2><button onClick={()=>toRoom(room)}>배치도<ChevronRight size={14}/></button></div>
 <div className="shl-group">{likes.map((i,k)=>row(i,k===0))}</div>{!likes.length&&<button className="shl-main" data-qa="start" onClick={()=>toRoom(room)}>좌석 고르기</button>}</>}{note}</>}
 {pg==='map'&&<>{roomTabs}{plan}{note}</>}
 {pg==='search'&&<>{find}<div className="shl-quick">{['창가','콘센트','독서등','통로'].map(s=><button key={s} onClick={()=>query(s)}>{s}</button>)}</div>
 <div className="shl-quick">{['전체',...rooms].map((s,i)=><button key={s} aria-pressed={filter===i-1} onClick={()=>choose(i-1)}>{s}</button>)}</div>
 <div className="shl-head"><h2 aria-live="polite">검색 결과 {matching.length}개</h2><button onClick={()=>{query('');choose(-1)}}>조건 초기화</button></div>
 {matching.length?<div className="shl-group">{matching.map(s=>row(s.id))}</div>:<p>찾는 좌석이 없어요. 다른 열람실을 선택해 보세요.</p>}</>}
 {pg==='seat'&&<><div className="shl-head"><h1>{seat.no}</h1><button aria-label="관심 좌석" aria-pressed={likes.includes(id)} onClick={()=>save(likes.includes(id)?likes.filter(n=>n!==id):[...likes,id])}><Bookmark size={22} fill={likes.includes(id)?'currentColor':'none'}/></button></div>
 <section className="shl-card"><div className="shl-row"><MapPin size={18}/>{rooms[seat.room]}</div><p>{seat.features.slice(0,2).join(' · ')}</p></section>
 <FlowLink to="routeType" label="열람실 가는 길" subject={rooms[seat.room]}/>
 {status?<><p>한 번에 한 자리만 예약할 수 있어요.</p><button className="shl-main" onClick={()=>go('pass')}>내 이용권 보기</button></>:<>
 <h2>이용 시간</h2><div className="shl-opts">{[1,2,3].map(n=><button key={n} aria-pressed={duration===n} onClick={()=>setDuration(n)}>{n}시간</button>)}</div>
 <p>오전 9시부터 · 연장 포함 최대 4시간</p><button className="shl-main" onClick={bookNow}>좌석 예약</button></>}{cancel}{note}</>}
 {pg==='pass'&&<>{status?<><h2>{status===1?'체크인이 필요해요.':'좌석 이용 중'}</h2>{brief}
 {status===1?<button className="shl-main" onClick={()=>go('check')}>체크인하기</button>:<button className="shl-main" disabled={hours>=4} onClick={()=>go('extend')}>{hours>=4?'최대 시간 도달':'시간 연장'}</button>}
 <button className="shl-alt" onClick={()=>go('release')}>{status===1?'예약 취소':'좌석 반납'}</button></>:<><Art v={2}/><h1>아직 예약한 자리가 없어요.</h1><button className="shl-main" onClick={()=>toRoom(room)}>좌석 고르기</button></>}{note}</>}
 {pg==='check'&&<><ScanLine size={55}/><h1>좌석 번호를 확인해요.</h1>{brief}{note}
 <FlowLink to="support" label="체크인이 안 돼요" subject={rooms[active.room]+' '+active.no}/>
 <button className="shl-main" onClick={()=>{change(2);record([active.no+' · 체크인',...log]);replace('pass')}}>가상 체크인</button>{cancel}</>}
 {pg==='extend'&&<><h1>한 시간 더 이용할까요?</h1>{brief}<p>연장 후 · {hours+10}:00까지</p>
 <button className="shl-main" onClick={()=>{record([active.no+' · 1시간 연장',...log]);extend(hours+1);replace('pass')}}>연장 확정</button>{cancel}</>}
 {pg==='release'&&<><h1>{status===1?'예약을 취소할까요?':'자리를 반납할까요?'}</h1>{brief}
 <button className="shl-main" onClick={end}>{status===1?'예약 취소 확정':'반납 확정'}</button>{cancel}</>}
 {pg==='done'&&<><Check size={45}/><h1>{action} 완료</h1>{finish}</>}
 {pg==='history'&&<><h1>내 좌석 이용 내역</h1><div className="shl-group">{log.map((s,i)=><div key={i} className="shl-line"><CalendarDays size={18}/><b>{s}</b></div>)}</div>{note}</>}
 </div>{['home','search','pass','history'].includes(pg)&&tabs}</div>
}
