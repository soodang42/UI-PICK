import {FlowLink} from '../../account'
import {useAppNav} from '../../AppNav'
import {useRef,useState,type CSSProperties,type ReactNode} from 'react'
import {ArrowLeft,ArrowRight,CheckCircle2,ChevronDown,ChevronLeft,ChevronRight,Circle,Clapperboard,Film,House,Projector,Ticket,TicketCheck} from 'lucide-react'
import {MyEntry} from '../../account'
import train from '../../assets/scene1.webp'
import desert from '../../assets/scene2.webp'
import sea from '../../assets/scene0.webp'
import './cinema.css'

const font='Pretendard, sans-serif'
const palette=[
 {bg:'#101214',surface:'#1E2023',ink:'#FFF9EF',muted:'#BCB7B0',accent:'#FFD084',onAccent:'#271F13',line:'#353735',radius:'13px',font,gap:'17px',duration:'200ms'},
 {bg:'#F7F4E9',surface:'#FBFAF4',ink:'#25211B',muted:'#6D6253',accent:'#B4371A',onAccent:'#FFFFFF',line:'#D8D3C6',radius:'5px',font,gap:'14px',duration:'150ms'},
 {bg:'#F5F7FF',surface:'#FFFFFF',ink:'#131F41',muted:'#546282',accent:'#2B46C1',onAccent:'#FFFFFF',line:'#D6DDED',radius:'19px',font,gap:'17px',duration:'240ms'}
]
const steps=['좌석 선택','쿠폰 적용','결제 수단','결제 확인','모바일 티켓','예매 취소']
export const specs=[
 {id:'sj-cinema-01',title:'바다 극장',action:'오늘의 추천작을 골라 줄거리 읽기',layout:'영화 속 장면과 시네마 타이틀, 회차와 다음 작품',nav:'좌우 작품 이동과 하단 예매',theme:palette[0],steps:['작품 선택','시놉시스','일정',...steps]},
 {id:'sj-cinema-02',title:'상영 시간표',action:'관람 날짜와 회차를 고르고 바로 좌석 선택',layout:'활자 중심 시간표와 필름 사진을 묶은 소식지',nav:'날짜 띠와 시간별 예매 목록',theme:palette[1],steps:['관람일','상영 회차',...steps]},
 {id:'sj-cinema-03',title:'두 사람의 좌석',action:'인원을 먼저 정해 좌석이 남은 영화를 찾아보기',layout:'인원 선택과 영화별 상영 카드, 남은 좌석 표시',nav:'인원 필터와 포스터별 회차 버튼',theme:palette[2],steps:['관람 인원','작품과 회차',...steps]}
]
const films=[
 {title:'너의 정거장',en:'THE LAST TRAM',by:'우지원',pic:train,minutes:102,genre:'드라마',story:'매일 같은 시간 바닷가를 지나는 전차. 문을 닫는 마지막 역에서 두 친구가 십 년 전에 묻어 둔 편지를 찾는다.'},
 {title:'모래의 안쪽',en:'S A N D',by:'이규영',pic:desert,minutes:87,genre:'다큐멘터리',story:'바람이 불 때마다 새로운 길이 생기는 모래 언덕. 소리를 기록하는 두 사람이 발자국을 따라 사라지는 풍경을 좇는다.'},
 {title:'한낮의 우편함',en:'LETTERS AT NOON',by:'차은수',pic:sea,minutes:98,genre:'로맨스',story:'한낮의 작은 항구에 오래된 엽서 한 장이 도착한다. 다정과 해준은 엽서에 적힌 수수께끼 같은 주소를 찾아 나선다.'}
]
const names=['미광시네마','오후극장','시네메이트']
const dates=['23 수','24 목','25 금','26 토','27 일']
const hours=['10:30','12:30','14:20','16:10','18:30','20:30']
const payments=['간편결제','카드 •• 2310']
const couponNames=['사용 안 함','첫 관람 2천 원','둘 이상 15%']
const seq=(n:number)=>Array.from({length:n},(_,k)=>k)
const seats=seq(36).map(i=>'ABCDEF'[Math.floor(i/6)]+(1+i%6))
const money=(n:number)=>n.toLocaleString('ko-KR')+'원'
const display=(day:number)=>'12월 '+dates[day].slice(0,2)+'일 ('+dates[day].slice(-1)+')'
const show=(day:number,h:number)=>(day+h)%3
const sessions=(day:number,k:number)=>seq(6).filter(i=>show(day,i)===k)
const unavailable=(day:number,h:number,i:number)=>((i*13+day*7+h*3)%37)<(h===4?34:13+day+h)
type Phase='홈'|'작품 소개'|'상영 일정'|'좌석 선택'|'주문 확인'|'입장권'|'예매 내역'|'예매 취소'
type Reservation={id:number,day:number,h:number,places:string[],price:number,coupon:number,pay:number,voided:boolean}
function Poster({i}:{i:number}){
 const f=films[i]
 return <div className={'mvr-poster mvr-p'+i}><img src={f.pic} alt=""/><div><span>{f.en}</span><b>{f.title}</b></div></div>
}
export function Art({v}:{v:number}){
 return <div className={'mvr-art mvr-a'+v} aria-hidden>
  {v===0?<><img src={train} alt=""/><i/><i/></>:v===1?<><Poster i={1}/><span><Ticket size={36}/><i/></span></>:<>{[0,1,2].map(i=><Poster key={i} i={i}/>)}</>}
 </div>
}
export default function Cinema({variant:v}:{variant:number,os:'ios'|'android',slot:any}){
 const [stack,move]=useState<Phase[]>(['홈']),[day,date]=useState(0),[film,choose]=useState(v),[hour,time]=useState(0),[head,size]=useState(v===2?2:1)
 const [chosen,select]=useState<string[]>([]),[coupon,apply]=useState(0),[method,pay]=useState(0),[agree,accept]=useState(false)
 const [list,save]=useState<Reservation[]>([]),[target,focus]=useState(0)
 const intros=useRef<HTMLHeadingElement>(null)
 const theme=Object.fromEntries(Object.entries(palette[v]).map(([k,x])=>['--mvr-'+k,x])) as CSSProperties
 const page=stack.at(-1)!,go=(p:Phase)=>move(a=>[...a,p]),back=()=>move(a=>a.length>1?a.slice(0,-1):a),home=()=>move(['홈'])
 const f=films[film],ticket=list.find(t=>t.id===target),count=list.filter(t=>!t.voided).length
 const subtotal=head*12000,discount=coupon===2?subtotal*.15:coupon===1?2000:0,total=subtotal-discount
 function busy(h:number,i:number){return unavailable(day,h,i)||list.some(t=>!t.voided&&t.day===day&&t.h===h&&t.places.includes(seats[i]))}
 const left=(h:number)=>seats.filter((_,i)=>!busy(h,i)).length
 function start(h:number){
   if(left(h)<head)return
   choose(show(day,h));time(h);select([]);apply(0);accept(false);go('좌석 선택')
 }
 function pick(i:number){choose(i);go('작품 소개')}
 function toggle(s:string){
   if(chosen.includes(s))select(chosen.filter(i=>i!==s))
   else if(chosen.length<head)select([...chosen,s])
   else select([...chosen.slice(1),s])
 }
 function confirm(){
   if(!agree||chosen.length!==head||chosen.some(x=>busy(hour,seats.indexOf(x))))return
   const id=list.length+1
   save([{id,day,h:hour,places:chosen,price:total,coupon,pay:method,voided:false},...list])
   focus(id);accept(false);select([]);move(['홈','입장권'])
 }
 useAppNav({
   visible:['홈','상영 일정','예매 내역'].includes(page),
   home:['추천작','상영표','영화'][v],onHome:home,
   tabs:[
     {label:'예매하기',icon:'calendar',active:page==='상영 일정',go:()=>move(['홈','상영 일정'])},
     {label:'내 티켓',icon:'ticket',active:page==='예매 내역',go:()=>move(['홈','예매 내역'])}
   ],
   search:{hint:'영화 제목, 감독, 장르, 상영 시각',items:[
     ...films.map((m,i)=>({preview:()=><img src={m.pic} alt=""/>,title:m.title,detail:m.by+' 감독 · '+m.genre+' · '+m.minutes+'분',keywords:m.en,go:()=>pick(i)})),
     ...hours.flatMap((title,h)=>left(h)<head?[]:[{title:title+' · '+films[show(day,h)].title,detail:display(day)+' · '+left(h)+'석 남음',go:()=>start(h)}])
   ]}
 })
 const nav=<div className="mvr-header"><b className="mvr-brand">{!v?<Projector size={24}/>:v===1?<Film size={21}/>:<Clapperboard size={21}/>}{names[v]}</b><button data-my-record aria-label="예매 내역" onClick={()=>go('예매 내역')}><Ticket size={19}/>내 티켓{count>0?' '+count:''}</button><MyEntry/></div>
 const primary=(s:string,onClick:()=>void,off=false)=><button className="mvr-fill" onClick={onClick} disabled={off}>{s}<ArrowRight size={17}/></button>
 const secondary=(s:string,onClick:()=>void)=><button className="mvr-alt" onClick={onClick}>{s}</button>
 const days=<div className="mvr-days">{dates.map((s,i)=><button aria-pressed={day===i} aria-label={display(i)} onClick={()=>date(i)} key={i}><small>{s.slice(-1)}</small><b>{s.slice(0,2)}</b></button>)}</div>
 const people=<div className="mvr-people">{[1,2,3].map(n=><button key={n} aria-pressed={head===n} disabled={page==='좌석 선택'&&left(hour)<n} onClick={()=>{size(n);select(chosen.slice(0,n));apply(0);accept(false)}}>{n}명</button>)}</div>
 const showtime=(h:number,qa=false)=><button key={h} aria-label={hours[h]+' 예매'} disabled={left(h)<head} data-qa={qa?'start':undefined} className="mvr-show" onClick={()=>start(h)}>
    <b>{hours[h]}</b><small>{left(h)<head?'좌석 부족':left(h)+'석'}</small></button>
 const row=(s:string,x:string)=><div className="mvr-row"><span>{s}</span><b>{x}</b></div>
 const meta=(k:number)=><small>{films[k].by} 감독 · {films[k].genre} · {films[k].minutes}분</small>
 const note=<span className="mvr-note">예매 데모 · 실제 결제 및 발권은 없어요.</span>
 let body:ReactNode,foot:ReactNode
 if(page==='홈'&&v===0){
   body=<div className="mvr-lead">
   <button data-qa="start" onClick={()=>pick(film)}><img src={f.pic} alt=""/><span>오늘의 영화　0{film+1} / 03</span><b>{f.title}</b><small>{f.en}</small></button>
   <div className="mvr-flex"><button aria-label="이전 작품" onClick={()=>choose((film+2)%3)}><ChevronLeft size={22}/></button>{meta(film)}<button aria-label="다음 작품" onClick={()=>choose((film+1)%3)}><ChevronRight size={22}/></button></div>
   <div className="mvr-main"><div className="mvr-flex"><h2>가까운 상영</h2><button className="mvr-link" onClick={()=>pick(film)}>작품 소개<ChevronRight size={14}/></button></div><div className="mvr-sessions">{sessions(day,film).map(h=>showtime(h))}</div></div></div>
   foot=primary('상영 일정과 예매',()=>go('상영 일정'))
 }else if(page==='홈'&&v===1){
   body=<div className="mvr-main"><section className="mvr-table"><div className="mvr-flex">
    <h1><b>2026</b> 12월 상영표</h1>
    <button className="mvr-link" onClick={()=>intros.current?.focus()}>작품 소개<ChevronDown size={15}/></button>
   </div>{days}
    <div className="mvr-flex"><small>시작</small><small>상영작 · 전체 관람가</small><small>잔여석</small></div>
    {hours.map((x,h)=>{const i=show(day,h);return <div key={x} className="mvr-item"><button disabled={left(h)<head} data-qa={h===0?'start':undefined} onClick={()=>start(h)}><strong>{x}</strong><img src={films[i].pic} alt=""/><span><b>{films[i].title}</b><small>{films[i].genre} · {films[i].minutes}분</small></span><em>{left(h)}석</em><ChevronRight size={14}/></button></div>})}
   </section>
    <h2 className="mvr-sub" ref={intros} tabIndex={-1}>이번 주 작품 소개</h2>{films.map((a,i)=><button key={i} className="mvr-row" onClick={()=>pick(i)}>{a.title}<ChevronRight size={15}/></button>)}</div>
 }else if(page==='홈'){
   body=<div className="mvr-main mvr-friends"><h1>몇 분이 함께 보세요?</h1>{people}<div className="mvr-flex"><h2>{display(day)}</h2><button className="mvr-link" onClick={()=>date((day+1)%5)}>다음 날<ChevronRight size={15}/></button></div>
    {[2,0,1].map((i,index)=><div className="mvr-card" key={i}>
     <button data-qa={!index?'start':undefined} onClick={()=>pick(i)}><Poster i={i}/><span><b>{films[i].title}</b>{meta(i)}<strong>작품 정보 <ChevronRight size={14}/></strong></span></button>
     <div className="mvr-sessions">{sessions(day,i).map(h=>showtime(h))}</div>
    </div>)}</div>
 }else if(page==='작품 소개'){
   body=<><img className="mvr-wide" src={f.pic} alt=""/><div className="mvr-main"><small>{f.en}</small><h1>{f.title}</h1>{meta(film)}<h2 className="mvr-sub">줄거리</h2><p>{f.story}</p><div className="mvr-info">{row('관람 등급','전체 관람가')}{row('일반 1인','12,000원')}</div>
    <FlowLink to="reviews" label="관람평 보기" subject={f.title}/></div></>
   foot=primary('상영 일정',()=>go('상영 일정'))
 }else if(page==='상영 일정'){
   body=<div className="mvr-main"><h1>{f.title}</h1>{meta(film)}<h2 className="mvr-sub">12월 관람일 선택</h2>{days}<h2>인원</h2>{people}<h2 className="mvr-sub">상영 시작 시각</h2>
    <div className="mvr-sessions">{sessions(day,film).map(h=>showtime(h))}</div><p>선택한 인원보다 남은 자리가 적은 회차는 예매할 수 없어요.</p></div>
 }else if(page==='좌석 선택'){
   body=<div className="mvr-main"><h2>{f.title}</h2><p>{display(day)}　{hours[hour]} · 1관</p>{people}
     <div className="mvr-screen">SCREEN</div>
     <div className="mvr-chairs">{seats.map((s,i)=><button key={s} disabled={busy(hour,i)} aria-label={s} aria-pressed={chosen.includes(s)} onClick={()=>toggle(s)}>{s}</button>)}</div>
     <div className="mvr-key"><span>선택 가능</span><span>선택함</span><span>예매 완료</span></div><p>{chosen.length?chosen.join(', '):'앉고 싶은 자리를 골라 주세요.'}</p></div>
   foot=primary(chosen.length+' / '+head+'석 · 쿠폰과 결제',()=>go('주문 확인'),chosen.length!==head)
 }else if(page==='주문 확인'){
   body=<div className="mvr-main"><h2>{f.title}</h2><p>{display(day)}　{hours[hour]} · {chosen.join(', ')}</p>
    <h2 className="mvr-sub">할인 쿠폰</h2>
    {couponNames.map((s,i)=><button key={i} aria-pressed={coupon===i} disabled={i===2&&head<2} className="mvr-pick" onClick={()=>{apply(i);accept(false)}}>{i===coupon?<CheckCircle2 size={19}/>:<Circle size={19}/>}{s}</button>)}
    <div className="mvr-info">{row('일반 '+head+'명',money(subtotal))}{row('쿠폰 할인',money(-discount))}{row('합계',money(total))}</div>
    <h2>결제 수단</h2><div className="mvr-people">{payments.map((x,i)=><button key={i} onClick={()=>pay(i)} aria-pressed={i===method}>{x}</button>)}</div>
    <button className="mvr-row" role="checkbox" aria-checked={agree} onClick={()=>accept(!agree)}>{agree?<CheckCircle2 size={21}/>:<Circle size={21}/>}예매 내용과 결제에 동의합니다.</button></div>
   foot=<>{primary(money(total)+' 결제하기',confirm,!agree)}{note}</>
 }else if(page==='입장권'&&ticket){
   body=<div className="mvr-main"><div className="mvr-ticket">
    <div className="mvr-flex"><TicketCheck size={21}/><b>{ticket.voided?'취소됨':'예매 완료'}</b></div><img src={films[show(ticket.day,ticket.h)].pic} alt=""/>
    <h1>{films[show(ticket.day,ticket.h)].title}</h1><p>{display(ticket.day)}　{hours[ticket.h]}</p>
    {row('1관 · '+ticket.places.length+'명',ticket.places.join(', '))}{row(payments[ticket.pay],money(ticket.price))}{row('쿠폰',couponNames[ticket.coupon])}
    {!ticket.voided&&<i/>}<small>DEMO · 00{ticket.id} · 실제 입장 불가</small></div>
    {!ticket.voided&&<FlowLink to="ticketCode" label="입장 코드 열기" subject={films[show(ticket.day,ticket.h)].title+' · '+display(ticket.day)+' '+hours[ticket.h]+' · 1관 '+ticket.places.join(', ')}/>}</div>
   if(!ticket.voided)foot=secondary('예매 취소',()=>go('예매 취소'))
 }else if(page==='예매 내역'){
   body=<div className="mvr-main"><h1>나의 티켓 {count}</h1>
    {!list.length&&<div className="mvr-center"><Ticket size={42}/><h2>예매한 영화가 없어요.</h2></div>}
    {list.map(t=><button className="mvr-row" key={t.id} onClick={()=>{focus(t.id);go('입장권')}}><span><b>{films[show(t.day,t.h)].title}</b><small>{display(t.day)}　{hours[t.h]} · {t.places.join(', ')}</small></span>{t.voided?'취소됨':'티켓 보기'}<ChevronRight size={16}/></button>)}</div>
   foot=primary('영화 찾기',home)
 }else if(page==='예매 취소'&&ticket){
   body=<div className="mvr-main"><h1>예매를 취소할까요?</h1><p>선택한 좌석은 다시 예매할 수 있게 돼요.</p>
   <div className="mvr-info">{row('작품',films[show(ticket.day,ticket.h)].title)}{row('좌석',ticket.places.join(', '))}{row('취소 금액',money(ticket.price))}</div>{note}</div>
   foot=<div className="mvr-actions">{secondary('예매 유지',back)}{primary('취소 확정',()=>{save(list.map(t=>t.id===target?{...t,voided:true}:t));move(['홈','예매 내역'])})}</div>
 }
 return <div className={'mvr-app mvr-v'+v} style={theme}>{page==='홈'?nav:<div className="mvr-bar"><button data-qa="back" aria-label="뒤로" onClick={back}><ArrowLeft size={21}/></button><b>{page}</b><button aria-label="처음으로" onClick={home}><House size={20}/></button></div>}
 <div className="mvr-scroll" key={page}>{body}</div>{foot&&<div className="mvr-foot">{foot}</div>}</div>
}
