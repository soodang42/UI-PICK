import {FlowLink} from '../../account'
import {useAppNav} from '../../AppNav'
import {useState} from 'react'
import type {CSSProperties} from 'react'
import {ArrowLeft,ArrowRight,ArrowRightLeft,CalendarDays,Check,ChevronDown,ChevronRight,Clock,MapPin,Ticket,TrainFront,UserRound,X} from 'lucide-react'
import {MyEntry,usePayment} from '../../account'
import './rail.css'
const font='Pretendard, sans-serif'
const palette=[
 {bg:'#F3F7FF',surface:'#FFFFFF',ink:'#142844',muted:'#526884',accent:'#1856C8',onAccent:'#FFFFFF',line:'#DFE6F0',radius:'20px',font,gap:'15px',duration:'240ms'},
 {bg:'#191A1C',surface:'#27292B',ink:'#FAFBF7',muted:'#ABB1B9',accent:'#FFCB53',onAccent:'#251D0E',line:'#393D40',radius:'9px',font,gap:'14px',duration:'170ms'},
 {bg:'#F7F5EC',surface:'#FFFFFC',ink:'#203F3D',muted:'#536B61',accent:'#007767',onAccent:'#FFFFFF',line:'#D8DDD2',radius:'16px',font,gap:'18px',duration:'200ms'}]
export const specs=[
 {id:'sj-rail-01',title:'파란 선로',action:'출발역과 도착역으로 열차 검색',layout:'고속열차 풍경과 한 장의 여행 카드',nav:'여정 카드와 상단 승차권 보관함',theme:palette[0],steps:['구간 선택','날짜·열차 조회','좌석 지정','승차권 확인','취소']},
 {id:'sj-rail-02',title:'출발 전광판',action:'출발 시각에서 좌석까지 바로 선택',layout:'시간대별 전광판과 공석 수',nav:'출발 날짜 띠와 바로 타는 열차 목록',theme:palette[1],steps:['열차 시각표','구간·출발일','좌석 지정','승차권 확인','취소']},
 {id:'sj-rail-03',title:'노선 산책',action:'노선도에서 내려 볼 역 고르기',layout:'지형과 경로 위 역 표식, 아래 예약 창',nav:'지도와 출발·도착 선택기',theme:palette[2],steps:['노선 따라가기','승하차역 지정','좌석 선택','승차권 확인','취소']}]
const stations=['서울','광명','천안아산','대전','동대구','부산']
const distance=[0,17,47,72,115,153]
const dates=['12.21 월','12.22 화','12.23 수','12.24 목','12.25 금']
const clocks=[428,507,594,689,773,934,1026,1156]
const seats=Array.from({length:32},(_,i)=>String(Math.floor(i/4)+1)+'ABCD'[i%4])
// A 69-unit gap in this 422-unit map keeps adjacent 44px targets apart at the minimum height.
const stationXY=[[88,39],[95,108],[134,177],[153,246],[236,315],[289,384]]
const time=(n:number)=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0')
type Page='home'|'route'|'list'|'seats'|'review'|'tickets'
type Trip={start:number,end:number,day:number,train:number,seat:string}
function when(t:Trip){return clocks[t.train]+(t.start<t.end?distance[t.start]:153-distance[t.start])}
function duration(t:Trip){return Math.abs(distance[t.start]-distance[t.end])+t.train%3*4}
function price(t:Trip){return ((Math.floor(duration(t)*3.6)+24)*100).toLocaleString('ko-KR')+'원'}
function station(t:Trip){return stations[t.start]+' → '+stations[t.end]}
function service(t:Trip){return '고속 '+(101+2*t.train+(t.start>t.end?1:0))}
function blocked(t:Trip,i:number){return (i*7+t.train*3+t.day*11)%11<3}
function same(a:Trip,b:Trip){
 return a.train===b.train&&a.day===b.day&&(a.start<a.end)===(b.start<b.end)&&
 Math.max(Math.min(a.start,a.end),Math.min(b.start,b.end))<Math.min(Math.max(a.start,a.end),Math.max(b.start,b.end))
}
function Landscape(){
 return <svg className="rl-scene" viewBox="0 0 390 228" preserveAspectRatio="none" aria-hidden>
  <defs><linearGradient id="rlblue" x2="0" y2="1"><stop stopColor="#A9DFFF"/><stop offset="1" stopColor="#E7F4FA"/></linearGradient>
    <linearGradient id="rlside" x2="0" y2="1"><stop stopColor="#FAFFFF"/><stop offset=".57" stopColor="#C8DFEB"/><stop offset="1" stopColor="#779CC0"/></linearGradient></defs>
  <rect width="390" height="228" fill="url(#rlblue)"/>
  <circle cx="296" cy="66" r="37" fill="#FFCD69"/>
  <path d="M-10 43L26 36Q31 24 53 27Q71 9 90 24Q124 23 135 42ZM185 64Q201 55 213 57Q239 38 258 56L310 64Z" fill="#fff" opacity=".92"/>
  <path d="M0 87L64 59L90 78L123 69L178 103L274 82L309 56L336 77L390 49V177H0Z" fill="#7BB7CA"/>
  <path d="M0 95L102 105L176 95L240 111L329 85L374 93L390 80V137H0Z" fill="#438DA7"/>
  <path d="M0 109H390V228H0Z" fill="#74C5E6"/>
  <path d="M160 118H268M294 124H348M312 130H361M278 116H321M210 128H273" stroke="#D9F3F7" strokeWidth="2"/>
  <path d="M0 83L47 79L102 103L155 109L118 119L0 126ZM390 100L337 108L301 119L390 121Z" fill="#367965"/>
  <path d="M0 144L390 182V228H0Z" fill="#406180"/>
  <path d="M0 156L390 193" stroke="#A3BCCD" strokeWidth="4"/>
  <path d="M-10 88L155 101Q218 108 245 119L322 157Q350 174 342 184L321 192L-10 151Z" fill="url(#rlside)"/>
  <path d="M0 97L191 113Q210 115 219 125L250 151L0 124Z" fill="#164899"/>
  <path d="M0 134L253 161Q279 167 306 180L0 141Z" fill="#1B65D3"/>
  {Array.from({length:9},(_,i)=><rect key={i} x={i*23-8} y={102+i*2.2} width="17" height={13+i*.36} rx="4" transform={'rotate(5 '+(i*23)+' '+(102+i*2)+')'} fill="#112E4B"/>)}
  <path d="M202 111Q222 111 242 119L300 147L252 139Q239 137 232 131Z" fill="#183B5C"/>
  <path d="M236 121L269 138L290 143L247 122Z" fill="#5398C1"/>
  <path d="M199 151L182 143L202 145L215 153Z" fill="#FF7C3D"/>
  <path d="M238 163L277 170Q290 173 285 175L258 173Z" fill="#FFF9CC"/>
  <path d="M310 179L339 175Q340 184 332 185Z" fill="#384F65"/>
  <path d="M0 198Q32 174 69 192Q102 179 127 198Q177 188 208 204L390 214V228H0Z" fill="#46986D"/>
  <path d="M0 209L36 187L68 211L118 196L161 214L390 217V228H0Z" fill="#86B84C"/>
  {Array.from({length:31},(_,i)=><circle key={i} cx={i*7} cy={206+8*Math.cos(i*8)} r={i%3+1} fill="#FFD86F"/>)}
 </svg>
}
function Network({trip,choose}:{trip:Trip,choose:(i:number)=>void}){
 const chosen=stationXY.slice(Math.min(trip.start,trip.end),Math.max(trip.start,trip.end)+1)
 return <div className="rl-map"><svg viewBox="0 0 360 422" aria-hidden preserveAspectRatio="none">
   <rect width="360" height="422" fill="#BDE3E4"/>
   <path d="M20 0H275L287 50L313 87L318 167L345 195L323 274L342 321L291 381L255 373L243 402L188 383L157 410L96 392L70 419L25 409L41 349L25 323L54 268L19 224L50 179L24 155L62 146L40 67L6 44Z" fill="#E4EBCF"/>
   <path d="M182 0L264 0L306 123L279 183L309 272L283 311L240 237L184 244L216 153L163 107ZM73 238L89 263L143 282L133 375L98 351L73 382L41 341Z" fill="#C3DCAE"/>
   {Array.from({length:11},(_,i)=><path key={i} d={'M'+(40+12*i)+' 0L'+(70+i*14)+' 94Q'+(135+i*16)+' 173 '+(92+i*14)+' 273L'+(50+i*21)+' 362'} fill="none" stroke="#fffef3" strokeWidth="1.5" opacity=".76"/>)}
   <path d="M44 72L108 52L137 78L212 21M78 326L177 314L239 286L327 224M39 217L145 223L202 141L303 90M75 394L174 351L270 372" fill="none" stroke="#FAFBF4" strokeWidth="4"/>
   <polyline points={stationXY.join(' ')} stroke="#fff" strokeWidth="11" fill="none"/>
   <polyline points={stationXY.join(' ')} stroke="#859B9B" strokeWidth="4" fill="none"/>
   <polyline points={chosen.join(' ')} stroke="#047968" strokeWidth="6" strokeLinejoin="round" fill="none"/>
   {[[249,56],[277,106],[182,283],[104,308],[214,158],[242,196],[119,360]].map(([x,y],i)=><g key={i} fill="#6A9463" transform={'translate('+x+' '+y+')'}><path d="M-9 4L-3-6L2 4ZM0 4L6-9L12 4Z"/></g>)}
  </svg>{stationXY.map(([x,y],i)=><button key={i} className={'rl-station'+(x>180?' rl-west':'')} style={{left:x/3.6+'%',top:y/4.22+'%'}} aria-label={stations[i]+'역'} aria-pressed={trip.start===i||trip.end===i} aria-description={trip.start===i?'출발역':trip.end===i?'도착역':undefined} onClick={()=>choose(i)}>
   <i/><b>{trip.start===i?'출발 · ':trip.end===i?'도착 · ':''}{stations[i]}</b>
  </button>)}</div>
}
export default function Rail({variant:v}:{variant:number,os:'ios'|'android',slot:any}){
 const pay=usePayment()
 const [t,set]=useState<Trip>({start:0,end:5,day:0,train:0,seat:''}),[step,nav]=useState<Page>('home')
 const [tickets,book]=useState<Trip[]>([]),[cancel,ask]=useState<Trip|null>(null)
 const [target,pick]=useState<'start'|'end'>('end'),[draft,change]=useState(t),[notice,say]=useState('')
 const theme=Object.fromEntries(Object.entries(palette[v]).map(([k,val])=>['--rl-'+k,val])) as CSSProperties
 const has=(q:Trip,i:number)=>blocked(q,i)||tickets.some(r=>same(r,q)&&r.seat===seats[i])
 function patch(which:Trip,key:'start'|'end',i:number){
  const other=key==='start'?'end':'start'
  return {...which,[key]:i,[other]:i===which[other]?which[key]:which[other],seat:''}
 }
 function edit(key:'start'|'end'='start'){change(t);pick(key);nav('route')}
 function back(){
   if(step==='review')nav('seats')
   else if(step==='seats'&&v!==1)nav('list')
   else nav('home')
   say('')
 }
 function chooseTrain(i:number){set({...t,train:i,seat:''});nav('seats')}
 useAppNav({
   visible:!cancel&&['home','list','tickets'].includes(step),
   home:['예매','출발표','노선도'][v],onHome:()=>nav('home'),
   tabs:[
     v===1?{label:'노선 설정',icon:'route',go:()=>edit()}:{label:'시간표',icon:'clock',active:step==='list',go:()=>nav('list')},
     {label:'승차권',icon:'ticket',active:step==='tickets',go:()=>{say('');nav('tickets')}}
   ],
   search:{hint:'역 이름, 열차 번호, 출발 시각',items:[
     ...stations.map((title,i)=>({preview:()=><span className="an-nr">{String(i+1).padStart(2,'0')}</span>,title:title+'역',detail:i===t.start?'현재 출발역 · 출발지 변경':stations[t.start]+'역 출발 · 도착역으로 지정',go:()=>{if(i===t.start)return edit('start');set(patch(t,'end',i));nav('list')}})),
     ...clocks.map((_,i)=>{const q={...t,train:i};return {title:service(q)+' · '+time(when(q)),detail:station(q)+' · '+dates[t.day],go:()=>chooseTrain(i)}})
   ]}
 })
 const header=<div className="rl-top"><b><TrainFront size={21}/>{['레일웨이','출발 안내','여행 노선도'][v]}</b><button data-my-record aria-label="내 승차권" onClick={()=>{say('');nav('tickets')}}><Ticket size={18}/>승차권{tickets.length>0&&' '+tickets.length}</button><MyEntry/></div>
 const route=<div className="rl-route">
   <button onClick={()=>edit('start')} aria-label="출발역 선택"><span>출발</span><b>{stations[t.start]}</b></button>
   <button aria-label="출발 도착 전환" className="rl-swap" onClick={()=>set({...t,start:t.end,end:t.start,seat:''})}><ArrowRightLeft size={19}/></button>
   <button onClick={()=>edit('end')} aria-label="도착역 선택"><span>도착</span><b>{stations[t.end]}</b></button>
 </div>
 const datesBar=<div className="rl-days">{dates.map((d,i)=><button key={i} aria-pressed={i===t.day} onClick={()=>set({...t,day:i})}><span>{d.slice(-1)}</span>{d.slice(3,5)}</button>)}</div>
 const day=<button className="rl-day" onClick={()=>edit()}><CalendarDays size={18}/>{dates[t.day]}<ChevronDown size={15}/><span><UserRound size={15}/>어른 1명</span></button>
 const search=<button className="rl-primary" data-qa="start" onClick={()=>nav('list')}>열차 조회<ArrowRight size={18}/></button>
 const trains=<>{datesBar}<div className="rl-trains">
   <div className="rl-caps"><span>출발</span><span>도착</span><span>열차</span><span>4호차</span></div>
   {clocks.map((_,i)=>{
     const q={...t,train:i},n=seats.filter((_,j)=>!has(q,j)).length
     return <button data-qa={i===0?'start':undefined} aria-label={service(q)+' 선택'} disabled={!n} className="rl-depart" key={i} onClick={()=>chooseTrain(i)}>
       <b>{time(when(q))}</b><b>{time(when(q)+duration(q))}</b><span>{service(q)}</span><em>{n?n+'석':'매진'}</em><ChevronRight size={15}/>
     </button>
   })}</div></>
 const poster=<div className="rl-scroll rl-poster">
   <Landscape/>
   <div className="rl-search"><h1>어디로 떠날까요?</h1>{route}{day}{search}</div>
   <p className="rl-hint">예매 체험용 시간표 · 실제 결제 없음</p>
 </div>
 const board=<div className="rl-scroll rl-board">{route}
   <div className="rl-label"><b>12월 출발편</b><span>가상 시간표</span></div>{trains}</div>
 const map=<>
   <div className="rl-mapmode">{(['start','end'] as const).map(a=><button key={a} aria-pressed={target===a} onClick={()=>pick(a)}><MapPin size={14}/>{a==='start'?'출발':'도착'}역 선택</button>)}</div>
   <Network trip={t} choose={i=>{set(patch(t,target,i));pick(target==='start'?'end':'start')}}/>
   <div className="rl-foot">{day}{search}<p className="rl-hint">가상 노선 · 예매 체험</p></div>
 </>
 const setup=<><div className="rl-scroll rl-pad"><h2>어느 역에서 타고 내리나요?</h2>
   <div className="rl-selects">{(['start','end'] as const).map(a=><button key={a} aria-pressed={a===target} onClick={()=>pick(a)}>{a==='start'?'출발':'도착'} · {stations[draft[a]]}</button>)}</div>
   <div className="rl-grid">{stations.map((s,i)=><button key={i} aria-pressed={i===draft[target]} onClick={()=>{change(patch(draft,target,i));if(target==='start')pick('end')}}>{s}</button>)}</div>
   <h3>출발 날짜</h3>
   <div className="rl-days">{dates.map((d,i)=><button key={i} aria-pressed={i===draft.day} onClick={()=>change({...draft,day:i})}><span>{d.slice(-1)}</span>{d.slice(3,5)}</button>)}</div>
 </div><div className="rl-foot"><button className="rl-primary" onClick={()=>{set({...draft,seat:''});nav('home')}}>노선 적용<Check size={17}/></button></div></>
 const summary=(q:Trip)=><>
   <div className="rl-label"><b>{service(q)}</b><span>{dates[q.day]}</span></div>
   <div className="rl-journey"><span><b>{stations[q.start]}</b>{time(when(q))}</span><small>{duration(q)}분<ArrowRight size={17}/></small><span><b>{stations[q.end]}</b>{time(when(q)+duration(q))}</span></div>
 </>
 const ticket=(q:Trip)=><section className="rl-ticket">{summary(q)}
   <div className="rl-stub"><b>4호차 · {q.seat}</b><span>{price(q)}</span></div>
   <div className="rl-demo">체험 승차권 · 실제 탑승 불가</div>
 </section>
 const seating=step==='seats'&&<>
   <div className="rl-scroll rl-pad">{summary(t)}
    <div className="rl-label"><b>4호차</b><span>진행 방향 ↑</span></div>
    <div className="rl-seating">{seats.map((s,i)=><button key={s} disabled={has(t,i)} aria-label={s+' 좌석'} aria-pressed={t.seat===s} onClick={()=>set({...t,seat:t.seat===s?'':s})}>{has(t,i)?'×':s}</button>)}</div>
    <p className="rl-hint">양 끝은 창가 · × 표시는 선택 불가</p>
   </div>
   <div className="rl-foot"><button className="rl-primary" disabled={!t.seat} onClick={()=>nav('review')}>{t.seat&&t.seat+' · '}좌석 확인</button></div>
 </>
 const review=<><div className="rl-scroll rl-pad">{ticket(t)}<p className="rl-hint">다음 화면에서 결제 과정을 체험해요. 실제 청구는 없어요.</p></div>
   <div className="rl-foot"><button className="rl-primary" onClick={()=>pay({label:stations[t.start]+' → '+stations[t.end]+' · 4호차 '+t.seat,amount:Number(price(t).replace(/[^0-9]/g,'')),complete:()=>{if(!tickets.some(q=>same(q,t)&&q.seat===t.seat)){book([t,...tickets]);say('체험 승차권을 발급했어요.')}nav('tickets')}})}>결제하고 발급하기</button></div></>
 const wallet=<div className="rl-scroll rl-pad">
   {notice&&<p role="status" className="rl-notice">{notice}</p>}
   {!tickets.length?<div className="rl-empty"><Ticket size={33}/><h2>승차권이 없어요</h2><button className="rl-alt" onClick={back}>열차 찾기</button></div>:
    tickets.map((q,i)=><div className="rl-booked" key={i}>{ticket(q)}<div style={{display:'flex',gap:8,flexWrap:'wrap'}}><FlowLink to="ticketCode" label="검표 코드" subject={service(q)+' · '+dates[q.day]+' '+time(when(q))+' · 4호차 '+q.seat}/><FlowLink to="support" label="승차권 문의" subject={service(q)+' · '+station(q)+' · '+q.seat}/></div><button className="rl-alt" onClick={()=>ask(q)}>예매 취소</button></div>)}
 </div>
 return <div className={'rl-root rl-v'+v} style={theme}>
  <div className="rl-body" inert={!!cancel}>
   {step==='home'?<>{header}{[poster,board,map][v]}</>:<>
    <div className="rl-nav"><button data-qa="back" aria-label="뒤로" onClick={back}><ArrowLeft size={21}/></button><b>{{route:'노선 설정',list:'열차 선택',seats:'좌석 지정',review:'예약 확인',tickets:'내 승차권'}[step]}</b>
    <button aria-label="처음으로" onClick={()=>nav('home')}><X size={20}/></button></div>
    {({route:setup,list:<div className="rl-scroll rl-pad"><h2>{station(t)}</h2>{trains}</div>,seats:seating,review,tickets:wallet})[step]}
   </>}
  </div>
  {cancel&&<div className="rl-modal"><div role="alertdialog" aria-modal="true" aria-label="취소 확인"><h2>이 승차권을 취소할까요?</h2><p>{station(cancel)} · {cancel.seat}</p>
    <button className="rl-primary" onClick={()=>{book(tickets.filter(q=>q!==cancel));ask(null);say('취소했어요. 좌석을 다시 선택할 수 있어요.')}}>취소 확정</button>
    <button autoFocus className="rl-alt" onClick={()=>ask(null)}>승차권 유지</button>
  </div></div>}
 </div>
}
