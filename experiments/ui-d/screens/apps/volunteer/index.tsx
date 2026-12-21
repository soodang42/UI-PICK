import {FlowLink} from '../../account'
import {useAppNav} from '../../AppNav'
import {useLayoutEffect,useRef,useState,type CSSProperties} from 'react'
import {ArrowLeft,ArrowUpRight,Award,CalendarDays,Check,ChevronRight,Clock3,Heart,History,Leaf,MapPin,ScanLine,Stamp,UsersRound} from 'lucide-react'
import {MyEntry} from '../../account'
import farm from '../../assets/green0.webp'
import pet from '../../assets/dog1.webp'
import shore from '../../assets/glass4.webp'
import books from '../../assets/book0.webp'
import {Art} from './Art'
import './volunteer.css'
export {Art} from './Art'
const basic={font:'Pretendard, sans-serif',gap:'14px',duration:'240ms'}
const steps=['활동 탐색','관심 활동','일정과 지원','대기 순서','현장 출석','시간 인증서']
export const specs=[
 {id:'sj-volunteer-01',title:'곁을 나누는 마을',action:'가까운 봉사 모집 살펴보기',layout:'활동 풍경이 담긴 오늘의 추천과 지역 봉사 카드',nav:'추천과 관심, 내 참여 기록',theme:{...basic,bg:'#f5f8f0',surface:'#ffffff',ink:'#103d2c',muted:'#507161',accent:'#0e674d',onAccent:'#ffffff',line:'#d8e7d6',radius:'22px'},steps},
 {id:'sj-volunteer-02',title:'일주일의 약속',action:'참여할 수 있는 날짜 찾기',layout:'달력과 활동 시간에 맞춘 매거진형 시간표',nav:'날짜 선택과 내 일정',theme:{...basic,bg:'#fffaf0',surface:'#fffefb',ink:'#321d19',muted:'#816153',accent:'#bc341e',onAccent:'#ffffff',line:'#ebd9c4',radius:'13px'},steps},
 {id:'sj-volunteer-03',title:'시간을 모으는 배지',action:'나의 봉사 시간과 다음 활동 확인',layout:'입체 메달, 누적 기록과 참여권',nav:'기록과 인증서 바로가기',theme:{...basic,bg:'#f0f4ff',surface:'#ffffff',ink:'#17254b',muted:'#586787',accent:'#3748b5',onAccent:'#ffffff',line:'#d9e3f8',radius:'18px'},steps}
]
const brands=['우리 곁','하루 봉사','시간배지']
const events=[
 {name:'마을 텃밭에 초록 더하기',pic:farm,category:'환경',org:'햇살 마을정원',where:'온실 정문',day:22,time:'10:00',hrs:2,seats:3,total:8,desc:'이웃과 함께 어린 모종을 옮겨 심고 텃밭에 이름표를 달아요.',needs:'작업 장갑과 편한 신발'},
 {name:'보호견과 숲길 산책',pic:pet,category:'동물',org:'다정 보호센터',where:'센터 안내 데스크',day:23,time:'14:00',hrs:3,seats:0,total:6,desc:'보호소 선생님과 한 팀이 되어 산책하고 강아지들의 쉬는 자리를 정돈해요.',needs:'긴 바지와 운동화'},
 {name:'해변을 걷는 아침',pic:shore,category:'환경',org:'물결 지킴이',where:'남쪽 해변 입구',day:22,time:'08:00',hrs:1,seats:7,total:18,desc:'모래사장에 남은 쓰레기를 줍고 종류별로 나눠 함께 기록해요.',needs:'개인 물통과 모자'},
 {name:'그림책 읽어 주는 오후',pic:books,category:'교육',org:'솔숲 작은도서관',where:'어린이 자료실',day:26,time:'15:00',hrs:2,seats:2,total:4,desc:'아이들에게 그림책을 읽어 주고 책 속 인물을 그리는 시간을 함께해요.',needs:'낭독할 그림책 한 권'}
]
const date=(day:number)=>'12월 '+day+'일 ('+'월화수목금토일'[day-21]+')'
const pages={home:'',detail:'활동 상세',saved:'관심 활동',apply:'참여 신청',wait:'참여 대기',booked:'신청 내역',cancel:'참여 취소',check:'출석 확인',active:'활동 중',proof:'봉사 시간 인증서',records:'나의 활동',all:'모집 중인 활동'}
type Page=keyof typeof pages
type Status='대기 중'|'참여 확정'|'출석 완료'|'활동 완료'
export default function Volunteer({variant:v}:{variant:number,os:'ios'|'android',slot:any}){
 const style=Object.fromEntries(Object.entries(specs[v].theme).map(([k,x])=>['--vl-'+k,x])) as CSSProperties
 const [selected,select]=useState(0),[day,choose]=useState(22),[like,mark]=useState<number[]>([2])
 const [progress,setProgress]=useState<Partial<Record<number,Status>>>({}),[trail,path]=useState<Page[]>(['home'])
 const [ok,agree]=useState(false),[memo,write]=useState(''),[saved,save]=useState<Record<number,string>>({})
 const [filter,filterBy]=useState('전체')
 const pg=trail.at(-1)!,cur=events[selected]??events[0],state=progress[selected],root=useRef<HTMLDivElement>(null)
 const ids=[0,1,2,3],today=ids.filter(i=>events[i].day===day).sort((a,b)=>events[a].time.localeCompare(events[b].time))
 const completed=ids.filter(i=>progress[i]==='활동 완료'),pending=ids.filter(i=>progress[i]&&progress[i]!=='활동 완료')
 const hours=4+completed.reduce((h,n)=>h+events[n].hrs,0),next=pending[0]??ids.find(i=>!progress[i])??0
 const open=(p:Page)=>path(t=>[...t,p]),replace=(p:Page)=>path(['home',p]),back=()=>path(t=>t.slice(0,-1)),home=()=>path(['home'])
 useLayoutEffect(()=>{root.current?.scrollTo(0,0)},[pg])
 function update(status:Status|undefined){setProgress({...progress,[selected]:status})}
 function show(i:number){select(i);open('detail')}
 function openRecord(i:number){select(i);open(progress[i]==='대기 중'?'wait':progress[i]==='참여 확정'?'booked':progress[i]==='출석 완료'?'active':'proof')}
 function toggle(i:number){mark(like.includes(i)?like.filter(n=>n!==i):[...like,i])}
 useAppNav({
   visible:pg==='home'||pg==='records'||pg==='saved',
   home:['모집','일정','배지'][v],onHome:home,
   tabs:[
     {label:'관심 활동',icon:'heart',active:pg==='saved',go:()=>replace('saved')},
     {label:'나의 활동',icon:'history',active:pg==='records',go:()=>replace('records')}
   ],
   search:{hint:'활동명, 장소, 기관, 날짜',items:events.map((e,i)=>({
     preview:()=><img src={e.pic} alt=""/>,title:e.name,detail:date(e.day)+' · '+e.time+' · '+sub(i),
     keywords:[e.category,e.org,e.where,e.desc,e.needs].join(' '),go:()=>show(i)
   }))}
 })
 const title=<header><strong>{v===0?<Leaf/>:v===1?<CalendarDays/>:<Award/>}{brands[v]}</strong>
 <button aria-label="관심 활동" onClick={()=>open('saved')}><Heart size={21}/></button><MyEntry/></header>
 const noteText=<p className="vl-note">가상 일정으로 진행해요. 실제 지원과 시간 인증은 이뤄지지 않아요.</p>
 function heart(i:number){return <button className="vl-heart" aria-label={like.includes(i)?'관심 해제':'관심 등록'} aria-pressed={like.includes(i)} onClick={()=>toggle(i)}><Heart size={20} fill={like.includes(i)?'currentColor':'none'}/></button>}
 function sub(i:number){return progress[i]??(events[i].seats?'모집 중':'대기 가능')}
 function row(i:number,start=false,mode:'list'|'record'|'time'='list'){
   const e=events[i]
   return <button key={i} className={'vl-line vl-'+mode} data-qa={start?'start':undefined} data-vid={i} onClick={()=>mode==='record'?openRecord(i):show(i)}>
   {mode==='time'?<span className="vl-timebox"><b>{e.time}</b><small>{e.hrs}시간</small></span>:<img alt="" src={e.pic}/>}
   <span><em>{sub(i)}</em><b>{e.name}</b><small>{mode==='time'?e.org:date(e.day)+' · '+e.time}</small></span>
   {mode==='time'?<img src={e.pic} alt=""/>:<ChevronRight size={17}/>}</button>
 }
 const all=<button onClick={()=>{filterBy('전체');open('all')}}>모두 보기<ChevronRight size={15}/></button>
 const records=<button className="vl-records" data-my-record="" onClick={()=>open('records')}><History size={17}/>나의 활동</button>
 const badges=<div className="vl-totals"><div><small>인증한 시간</small><strong>{hours}<b> 시간</b></strong><span>활동 {completed.length+1}회</span></div><Art v={2}/></div>
 const details=<div className="vl-card"><p><CalendarDays/>{date(cur.day)}</p><p><Clock3/>{cur.time} 시작 · {cur.hrs}시간</p><p><MapPin/>{cur.org} · {cur.where}</p><p><UsersRound/>정원 {cur.total}명 · {state??(cur.seats?cur.seats+'자리 남음':'대기 신청 가능')}</p></div>
 const confirm=(s:string)=><button className="vl-tick" aria-pressed={ok} onClick={()=>agree(!ok)}><i>{ok&&<Check size={15}/>}</i>{s}</button>
 const submit=<button className="vl-primary" onClick={()=>{if(state){openRecord(selected);return}write('');agree(false);open('apply')}}>{state?(state==='활동 완료'?'인증서 보기':'신청 내역 보기'):cur.seats?'참여 신청':'대기 신청'}<ArrowUpRight size={17}/></button>
 const cancel=<button className="vl-aside" onClick={back}>취소</button>
 const cancelApply=<button className="vl-aside" onClick={()=>open('cancel')}>신청 취소</button>
 const finish=<button className="vl-aside" onClick={home}>홈으로</button>
 const prior=selected===-1
 const proof=prior?{name:'골목 정원 가꾸기',org:'온마을센터',when:'12월 12일 (토)',hrs:4}:{name:cur?.name,org:cur?.org,when:date(cur?.day),hrs:cur?.hrs}
 return <div className={'vl-root vl-v'+v} style={style}>
 {pg!=='home'&&<header><button aria-label="뒤로" data-qa="back" onClick={back}><ArrowLeft size={22}/></button><b>{pages[pg]}</b></header>}
 <div className={'vl-page vl-'+pg} ref={root}>
 {pg==='home'&&<>
 {title}
 {v===0?<><div className="vl-intro"><h1>가까운 곳에서<br/>작은 변화를 만들어요.</h1>{records}</div>
 <div className="vl-big"><img src={farm} alt=""/><button data-qa="start" onClick={()=>show(0)}><em>{sub(0)} · 2시간</em><strong>{events[0].name}</strong><small>12월 22일 · 햇살 마을정원</small><span><ArrowUpRight/></span></button>{heart(0)}</div>
 <div className="vl-head"><h2>눈여겨볼 봉사</h2>{all}</div>
 {row(1)}{row(2)}</>:v===1?
 <><section className="vl-month"><div className="vl-head"><h1>12월 <span>넷째 주</span></h1>{records}</div>
 <div className="vl-week">{[21,22,23,24,25,26,27].map(d=><button key={d} aria-pressed={day===d} onClick={()=>choose(d)}><small>{'월화수목금토일'[d-21]}</small><b>{d}</b><span>{events.filter(e=>e.day===d).map(e=><i key={e.name}/>)}</span></button>)}</div></section>
 <div className="vl-head"><h2>{day}일의 모집 <em>{today.length}</em></h2>{all}</div>
 <div className="vl-agenda">{today.map((id,n)=>row(id,n===0,'time'))}
 {!today.length&&<div className="vl-none"><p>이날은 모집 일정이 없어요.</p><button data-qa="start" onClick={()=>choose(22)}>활동 있는 날짜 보기</button></div>}</div>
 <button className="vl-next" onClick={()=>show(3)}><img src={books} alt=""/><span><small>이번 주말에는</small><b>그림책 함께 읽기</b></span><ArrowUpRight/></button></>:
 <><section className="vl-hero">{badges}<div><button onClick={()=>{select(-1);open('proof')}}><Stamp size={18}/>인증서</button>{records}</div></section>
 <div className="vl-head"><h2>{pending.length?'예정된 활동':'다음 한 걸음'}</h2>{all}</div>
 <section className="vl-pass"><div className="vl-head"><span><em>{sub(next)}</em><b>{events[next].name}</b><small>{date(events[next].day)} · {events[next].time}</small></span><img src={events[next].pic} alt=""/></div>
 <button className="vl-primary" data-qa="start" onClick={()=>show(next)}>활동 살펴보기<ArrowUpRight size={17}/></button></section>
 <div className="vl-head"><h2>나에게 맞는 활동</h2></div>{row(next===2?0:2)}</>}
 {noteText}</>}
 {pg==='all'&&<><h1>모집 둘러보기</h1><div className="vl-filters">{['전체','환경','동물','교육'].map(cat=><button aria-pressed={cat===filter} key={cat} onClick={()=>filterBy(cat)}>{cat}</button>)}</div>{ids.filter(i=>filter==='전체'||events[i].category===filter).map(i=>row(i))}</>}
 {pg==='saved'&&<><h1>관심 활동 {like.length}개</h1>{like.map(i=>row(i))}{!like.length&&<p>마음에 드는 활동에 하트를 눌러 보세요.</p>}{all}</>}
 {pg==='detail'&&<><div className="vl-picture"><img src={cur.pic} alt=""/>{heart(selected)}</div><h1>{cur.name}</h1><p>{cur.desc}</p>{details}<p>챙길 것 · {cur.needs}</p>
 <FlowLink to="routeType" label="활동 장소 찾아가기" subject={cur.where}/>{submit}{noteText}</>}
 {pg==='apply'&&<><h1>{cur.name}</h1>{details}<label>한마디 남기기 · 선택<textarea aria-label="한마디" rows={3} value={memo} placeholder="개인 정보는 제외해 주세요." onChange={e=>write(e.target.value)}/></label>{noteText}
 {confirm('활동 시간과 준비물을 확인했어요')}<button className="vl-primary" disabled={!ok} onClick={()=>{update(cur.seats?'참여 확정':'대기 중');save({...saved,[selected]:memo.trim()});replace(cur.seats?'booked':'wait')}}>{cur.seats?'신청 확정':'대기 등록'}</button>{cancel}</>}
 {pg==='wait'&&<><Art v={1}/><h1>대기 1번째예요.</h1><p>한 자리가 나면 참여할 수 있어요.</p><h2>{cur.name}</h2>{details}
 <button className="vl-primary" onClick={()=>{update('참여 확정');replace('booked')}}>빈자리 발생 체험</button>{cancelApply}{finish}</>}
 {pg==='booked'&&<><em>참여 확정</em><h1>{cur.name}</h1>{details}<p>준비물 · {cur.needs}</p>
 <FlowLink to="talk" label="담당자에게 문의" subject={cur.name+' · 담당자'}/>
 {saved[selected]&&<p>남긴 말 · {saved[selected]}</p>}{noteText}<button className="vl-primary" onClick={()=>{agree(false);open('check')}}>출석 확인</button>{cancelApply}{finish}</>}
 {pg==='cancel'&&<><h1>신청을 취소할까요?</h1><h2>{cur.name}</h2>{details}<p>대기 중이면 현재 순서를 잃게 돼요.</p><button className="vl-primary" onClick={()=>{update(undefined);home()}}>신청 취소 확정</button><button className="vl-aside" onClick={back}>신청 유지</button></>}
 {pg==='check'&&<><div className="vl-scan"><ScanLine size={66}/><b>현장 확인 · 가상</b></div><h1>{cur.where}</h1>{details}{confirm('활동 장소와 시간을 확인했어요')}
 <button className="vl-primary" disabled={!ok} onClick={()=>{update('출석 완료');replace('active')}}>가상 출석하기</button>{cancel}</>}
 {pg==='active'&&<><Art v={0}/><h1>출석을 마쳤어요.</h1><h2>{cur.name}</h2><p>예정된 {cur.hrs}시간이 지나고 담당자가 활동을 확인하는 과정을 체험해요.</p>
 <button className="vl-primary" onClick={()=>{update('활동 완료');replace('proof')}}>활동 종료와 인증 체험</button>{finish}</>}
 {pg==='records'&&<>{badges}<h2>내 신청 {pending.length}건</h2>{pending.length?pending.map(i=>row(i,false,'record')):<p>신청한 활동이 없어요.</p>}
 <h2>인증서 {completed.length+1}개</h2>{completed.map(i=>row(i,false,'record'))}
 <button className="vl-line vl-old" onClick={()=>{select(-1);open('proof')}}><Stamp/><span><b>골목 정원 가꾸기</b><small>12월 12일 · 4시간</small></span><ChevronRight size={17}/></button>{finish}</>}
 {pg==='proof'&&<><div className="vl-print"><Art v={2}/><small>체험용 · 공식 효력 없음</small><h1>봉사 활동 인증서</h1><strong>{proof.hrs}시간</strong><h2>{proof.name}</h2><p>{proof.when}</p><p>{proof.org}</p></div>
 <FlowLink to="review" label="활동 후기 쓰기" subject={proof.name}/>
 <button className="vl-primary" onClick={()=>replace('records')}>전체 활동 내역</button>{finish}</>}
 </div></div>
}
