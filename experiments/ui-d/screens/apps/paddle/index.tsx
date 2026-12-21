import {FlowLink} from '../../account'
import {useAppNav} from '../../AppNav'
import {useState} from 'react'
import {ArrowLeft,ArrowRight,CalendarDays,Check,ChevronRight,CloudRain,CloudSun,MapPin,Minus,Plus,Sun,Ticket,Users,Wind,Waves} from 'lucide-react'
import {MyEntry} from '../../account'
import {Art} from './Art'
import './paddle.css'
export {Art}

const shared={font:'Pretendard, sans-serif',duration:'200ms',gap:'16px'}
const steps=['날씨와 코스','동행자 명단','예약 확인','탑승권','취소']
export const specs=[
 {id:'sj-paddle-01',title:'비밀의 만',action:'물길 일러스트에서 코스 고르기',layout:'섬 풍경과 물길별 카탈로그',nav:'코스 전환과 예약',steps:['추천 물길',...steps],theme:{...shared,bg:'#FAF8EF',ink:'#103C36',surface:'#FFFFFF',muted:'#516D65',accent:'#076452',onAccent:'#FFFFFF',line:'#D0DFD8',radius:'19px'}},
 {id:'sj-paddle-02',title:'바다의 시간',action:'시간대별 풍속을 보고 날짜 정하기',layout:'야간 조타계와 해상 예보표',nav:'기상표에서 날짜 선택',steps:['해상 예보',...steps],theme:{...shared,bg:'#062532',ink:'#F3FBFE',surface:'#103847',muted:'#ACCDD5',accent:'#87F2DB',onAccent:'#0A303D',line:'#2A515D',radius:'12px'}},
 {id:'sj-paddle-03',title:'파도 친구들',action:'동행 인원에 맞는 잔여 좌석 찾기',layout:'패들 그래픽과 동행자 수 조절기',nav:'인원 설정과 코스별 잔여석',steps:['인원 맞추기',...steps],theme:{...shared,bg:'#FFEDCF',ink:'#34301F',surface:'#FFF9EC',muted:'#73583F',accent:'#AD391D',onAccent:'#FFFFFF',line:'#E7CFAC',radius:'7px'}}
]
const courses=[
 {name:'솔섬 안쪽 물길',level:'입문',length:'2.4 km',min:70,price:32000,hour:'09:30',spot:'솔섬 선착장',copy:'잔잔한 만을 따라 솔섬의 작은 해변까지 가이드와 함께 노를 저어요.'},
 {name:'달바위 동굴',level:'중급',length:'4.8 km',min:120,price:49000,hour:'14:00',spot:'등대 앞 수상센터',copy:'노를 저어 본 분을 위한 코스예요. 두 개의 바위 아치와 깊은 동굴을 지나요.'},
 {name:'노을빛 포구',level:'초급',length:'3.1 km',min:90,price:44000,hour:'17:30',spot:'노을항 잔교',copy:'수평선에 해가 닿는 순간, 물 위에서 서쪽 해안을 바라봐요.'}
]
const forecast=[
 {day:'토',weather:'맑음',temp:24,wind:2.6,wave:.3,seats:[7,3,4],Icon:Sun},
 {day:'일',weather:'구름 조금',temp:23,wind:3.9,wave:.5,seats:[4,5,0],Icon:CloudSun},
 {day:'월',weather:'강풍',temp:19,wind:12.2,wave:1.8,seats:[0,0,0],Icon:CloudRain},
 {day:'화',weather:'맑음',temp:26,wind:2.2,wave:.3,seats:[2,5,7],Icon:Sun},
 {day:'수',weather:'흐림',temp:22,wind:4.8,wave:.7,seats:[5,0,3],Icon:CloudSun}
]
type Spot={id:number,day:number,course:number,names:string[]}
type Page='home'|'tour'|'party'|'review'|'ticket'|'remove'
const label={home:'',tour:'코스와 날짜',party:'탑승자 정보',review:'예약 확인',ticket:'내 예약',remove:'예약 취소'}
const date=(day:number)=>'7월 '+(11+day)+'일 ('+forecast[day].day+')'
const won=(sum:number)=>sum.toLocaleString('ko-KR')+'원'
export default function App({variant:v,os}:{variant:number,os:'ios'|'android',slot:any}){
 const [page,go]=useState<Page>('home'),[day,D]=useState(0),[course,C]=useState(0),[count,N]=useState(2)
 const [names,update]=useState(['나','서현','정민','','','']),[bookings,save]=useState<Spot[]>([]),[target,focus]=useState(-1),[serial,bump]=useState(1)
 const [notice,show]=useState(''),[agreed,confirm]=useState(false)
 const chosen=courses[course],w=forecast[day],clash=(i:number,d:number)=>bookings.find(b=>b.day===d&&b.course===i)
 const remaining=(i:number,d:number)=>forecast[d].seats[i]-(clash(i,d)?.names.length||0)
 const ready=(i:number,d:number)=>remaining(i,d)>=count&&!clash(i,d)
 const valid=ready(course,day),crew=names.slice(0,count).map(s=>s.trim()),total=chosen.price*count
 const setDay=(d:number)=>{D(d);if(!ready(course,d)){const alt=courses.findIndex((_,i)=>ready(i,d));if(alt>-1)C(alt)}}
 const home=()=>{go('home');show('');confirm(false)}
 const back=()=>{if(page==='tour'||page==='ticket')home();else go(page==='remove'?'ticket':page==='review'?'party':'tour')}
 const start=()=>{if(v===2&&!valid)setDay(day);go('tour')}
 const select=(i:number,d=day)=>{D(d);C(i);go('tour')}
 const checkSlots=(i:number,d:number)=>clash(i,d)?'예약함':d===2?'운휴':remaining(i,d)===0?'마감':remaining(i,d)+'석'
 useAppNav({
   visible:['home','tour','ticket'].includes(page),
   home:['물길','일정','날씨'][v],onHome:home,
   tabs:[
     {label:'코스 선택',icon:'route',active:page==='tour',go:()=>go('tour')},
     {label:'탑승권',icon:'ticket',active:page==='ticket',go:()=>{show('');go('ticket')}}
   ],
   search:{hint:'코스, 선착장, 난이도, 출발일',items:forecast.flatMap((f,d)=>courses.map((c,i)=>({
     title:c.name+' · '+(11+d)+'일 '+c.hour,detail:c.level+' · '+c.spot+' · '+checkSlots(i,d),
     keywords:[date(d),f.weather,c.length,c.copy].join(' '),go:()=>select(i,d)
   })))}
 })
 const schedule=<div className="ky-dates">{forecast.map((f,d)=><button aria-pressed={day===d} key={d} onClick={()=>setDay(d)}><small>{f.day}</small><strong>{d+11}</strong><f.Icon size={18}/></button>)}</div>
 const counter=<div className="ky-counter"><button aria-label="인원 줄이기" onClick={()=>N(count-1)} disabled={count===1}><Minus size={18}/></button><strong>{count}명</strong><button aria-label="인원 늘리기" onClick={()=>N(count+1)} disabled={count===6}><Plus size={18}/></button></div>
 const weather=<div className="ky-weather"><span><w.Icon size={19}/> {w.weather} {w.temp}°</span><span><Wind size={17}/> {w.wind} m/s</span><span><Waves size={17}/> {w.wave} m</span></div>
 const options=<section className="ky-options">{courses.map((c,i)=><button key={i} onClick={()=>select(i)} aria-pressed={i===course&&page==='tour'}>
   <span className="ky-time">{c.hour}</span><span><b>{c.name}</b><small>{c.level} · {c.min}분 · {won(c.price)}</small></span>
   <em>{checkSlots(i,day)}</em>{page==='home'?<ChevronRight size={16}/>:course===i?<Check size={16}/>:<i/>}
 </button>)}</section>
 const info=(r:Spot)=>{
  const c=courses[r.course]
  return <section className="ky-panel ky-detail">
   <small>TOUR　/　0{r.course+1}　·　{c.level}</small>
   <h1>{c.name}</h1><div className="ky-location"><MapPin size={16}/> {c.spot}</div>
   <div className="ky-row"><small>출발</small><b>{date(r.day)}　{c.hour}</b></div>
   <div className="ky-row"><small>소요</small>{c.length} · {c.min}분</div>
   <div className="ky-row"><small>{r.names.length}명</small><span>{r.names.join(' · ')}</span></div>
   <div className="ky-row"><small>현장 결제</small><strong>{won(c.price*r.names.length)}</strong></div>
  </section>
 }
 return <div className={'ky-app ky-v'+v} data-system={os}><div key={page} className="ky-body">
 {page==='home'?<>
  <header><b>{v===1?<Wind size={23}/>:<Waves size={24}/>} {['물마중','SEA LOG','파도클럽'][v]}</b><aside>
   <button data-my-record="" onClick={()=>{show('');go('ticket')}}><Ticket size={17}/> 내 예약{bookings.length?" "+bookings.length:''}</button><MyEntry/>
  </aside></header>
  {v===0?<><div className="ky-photo" data-art={course}><Art v={0}/><span><MapPin size={13}/> 다도해 · 여름 코스</span></div>
   <div className="ky-tabs">{['아침','한낮','해질녘'].map((x,i)=><button key={i} aria-pressed={course===i} onClick={()=>C(i)}>{x}</button>)}</div>
   <div className="ky-row"><h1>{chosen.name}</h1><span className="ky-level">{chosen.level}</span></div>
   <p>{chosen.copy}</p>
   <div className="ky-three"><div><small>출발</small>{chosen.hour}</div><div><small>거리</small>{chosen.length}</div><div><small>소요 시간</small>{chosen.min}분</div></div>
   <div className="ky-row"><small>가이드 · 장비 포함</small><span>1인 <b>{won(chosen.price)}</b></span></div>
  </>:v===1?<><div className="ky-row"><h1>해상 예보</h1><small>솔섬　/　7월</small></div>
   <div className="ky-gauge"><Art v={1}/><div><span><w.Icon size={22}/> {w.temp}°</span><small>풍속</small><strong>{w.wind}<i> m/s</i></strong><small>파고</small><strong>{w.wave}<i> m</i></strong></div></div>
   <p className="ky-sim">가상 기상 정보 · 실제 운항에 사용할 수 없어요.</p>
   <section className="ky-board">{forecast.map((f,d)=><button key={d} aria-pressed={day===d} onClick={()=>setDay(d)}>
    <b>{11+d}일 {f.day}</b><f.Icon size={17}/><span>{f.wind} m/s</span><i><b style={{width:Math.min(100,Math.round(f.wind*8))+'%'}}/></i>
    <em>{d===2?'강풍 운휴':courses.filter((_,i)=>ready(i,d)).length+'개 코스'}</em></button>)}</section>
  </>:<>
   <div className="ky-duo"><Art v={2}/><div><b>함께 타는<br/>여름</b><span>JULY　/　07</span></div></div>
   <section className="ky-count"><div><h2>몇 명이 떠나요?</h2><small>나를 포함해 최대 6명</small></div>{counter}</section>
   <div className="ky-row"><h2>출발할 수 있는 코스</h2><button aria-label="날짜 변경" onClick={()=>go('tour')}><CalendarDays size={15}/>{date(day)}</button></div>
   {options}
   <p>{courses.filter((_,i)=>ready(i,day)).length}개 코스에 {count}명이 함께 탈 수 있어요.</p>
  </>}
  <footer><button data-qa="start" className="ky-main" onClick={start}>{v===0?'날짜 고르기':v===1?date(day)+' 운항 보기':count+'명 자리 찾기'}<ArrowRight size={19}/></button></footer>
 </>:<>
 <header className="ky-nav"><button data-qa="back" aria-label="이전 화면" onClick={back}><ArrowLeft size={22}/></button><b>{label[page]}</b></header>
 {page==='tour'&&<>
  <div className="ky-row"><h1>7월</h1><small>솔섬 · 가상 예보</small><FlowLink to="routeType" label="선착장 가는 길" subject="솔섬 카약 선착장"/></div>
  {schedule}{weather}
  {day===2?<p className="ky-alert">강풍으로 모든 투어가 쉬어요. 다른 날짜를 골라 주세요.</p>:null}
  <div className="ky-row"><h2>코스 선택</h2><small>1인 기준</small></div>
  {options}
  <p className="ky-description">{chosen.copy}</p>
  <div className="ky-count"><div><b>탑승 인원</b><p>나를 포함해 1~6명</p></div>{counter}</div>
  {!valid&&day!==2&&<p className="ky-alert">{clash(course,day)?'이미 같은 투어를 예약했어요.':'좌석이 부족해요. 다른 코스나 날짜를 골라 주세요.'}</p>}
  <footer><button className="ky-main" disabled={!valid} data-qa="party" onClick={()=>go('party')}>{valid?won(total)+'　탑승자 입력':'다른 일정 선택 필요'}</button></footer>
 </>}
 {page==='party'&&<>
  <h1>함께 탈 {count}명의 이름</h1><p>{date(day)} {chosen.hour} · {chosen.name}</p>
  <div className="ky-names">{crew.map((_,i)=><label key={i}>{i?'동행 '+i:'예약자'}<input placeholder="이름 또는 별명" value={names[i]} onChange={e=>update(names.map((n,j)=>i===j?e.target.value:n))}/></label>)}</div>
  <footer><button className="ky-main" disabled={!crew.every(Boolean)} data-qa="review" onClick={()=>{confirm(false);go('review')}}>예약 내용 확인</button></footer>
 </>}
 {page==='review'&&<>
  {info({day,course,names:crew,id:serial})}
  <p>가이드와 카약, 패들, 구명조끼 이용료가 포함돼요. 가상 일정으로 실제 예약과 결제는 진행되지 않아요.</p>
  <button className="ky-consent" data-qa="agree" aria-pressed={agreed} onClick={()=>confirm(!agreed)}><i>{agreed&&<Check size={16}/>}</i> 코스 난이도와 인원을 확인했어요</button>
  <footer><button disabled={!valid||!agreed} data-qa="confirm" className="ky-main" onClick={()=>{save([{day,course,names:crew,id:serial},...bookings]);bump(serial+1);go('ticket');show('탑승권이 준비됐어요.')}}>예약 확정</button></footer>
 </>}
 {page==='ticket'&&<>
  {notice&&<p role="status" className="ky-alert">{notice}</p>}
  {bookings.length?bookings.map(r=><article className="ky-ticket" key={r.id}>
   <div className="ky-row"><b><Ticket size={16}/>　탑승권 　K{String(r.id).padStart(4,'0')}</b><button onClick={()=>{focus(r.id);go('remove')}}>예약 취소</button></div>
   {info(r)}
   <FlowLink to="talk" label="투어 가이드에게 문의" subject={courses[r.course].name+' · 투어 가이드'}/>
  </article>):<div className="ky-empty"><Waves size={38}/><h2>예정된 투어가 없어요</h2><p>코스와 일정을 고르면 탑승권이 여기에 생겨요.</p></div>}
  <footer><button data-qa="home" className="ky-main" onClick={home}>홈으로</button></footer>
 </>}
 {page==='remove'&&<><h1>예약을 취소할까요?</h1><p>동행자까지 모두 취소되고 좌석이 돌아가요.</p>{info(bookings.find(x=>x.id===target)!)}
  <footer><button className="ky-alt" onClick={back}>유지하기</button><button data-qa="remove" className="ky-main" onClick={()=>{save(bookings.filter(x=>x.id!==target));show('예약을 취소했어요.');go('ticket')}}>네, 취소할게요</button></footer>
 </>}
 </>}
 </div></div>
}
