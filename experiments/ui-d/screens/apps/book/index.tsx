import {FlowLink} from '../../account'
import {useAppNav} from '../../AppNav'
import {MyEntry} from '../../account'; import {useLayoutEffect, useRef, useState} from 'react'
import {ArrowLeft, ArrowRight, ArrowUpRight, BookOpen, Bookmark, CalendarDays, Check, ChevronLeft, ChevronRight, Clock3, Heart, House, Layers, MailOpen, MapPin, MoveRight, TicketCheck, X} from 'lucide-react'
import a from '../../assets/book0.webp'
import b from '../../assets/book1.webp'
import c from '../../assets/book2.webp'
import d from '../../assets/book3.webp'
import './book.css'

const font='Pretendard, sans-serif'
const themes=[
  {bg:'#F8F8F6',surface:'#FFFFFF',ink:'#161D20',muted:'#616C6C',accent:'#164EC1',onAccent:'#FFFFFF',line:'#DBDEDE',radius:'16px',font,gap:'16px',duration:'240ms'},
  {bg:'#F6F1E3',surface:'#FEFAEF',ink:'#2D2923',muted:'#675E50',accent:'#A53719',onAccent:'#FFFFFF',line:'#BDB4A4',radius:'5px',font,gap:'14px',duration:'180ms'},
  {bg:'#132D28',surface:'#203F38',ink:'#FCF9ED',muted:'#BDD3C9',accent:'#E2EEA8',onAccent:'#173329',line:'#47675E',radius:'22px',font,gap:'18px',duration:'280ms'}
]
export const specs=[
  {id:'sj-book-01',title:'한 권의 바다',action:'표지를 넘겨 교환할 책 고르기',layout:'입체 표지 선반과 한 권의 정보',nav:'하단 책장과 찜·약속',theme:themes[0],steps:['동네 책장','책 소개','교환할 책 선택','약속 시간','일정 확정','철회']},
  {id:'sj-book-02',title:'골목 책보',action:'주간 발행목록에서 새 교환 소식 읽기',layout:'제호와 활자 중심의 호별 목차',nav:'상단 책보 분류와 기사 목록',theme:themes[1],steps:['책보 최신호','책 상세','교환 제안','시간 선택','일정 확정','철회']},
  {id:'sj-book-03',title:'다정한 문장',action:'이웃이 남긴 한 문장으로 책 발견하기',layout:'전면 그림과 독자 편지 묶음',nav:'다음 편지와 상단 보관함·약속',theme:themes[2],steps:['도착한 편지','편지에 담긴 책','교환 제안','일정 선택','약속 확인','철회']}
]

const titles=[
  {name:'여름의 반대편',creator:'이해진',type:'여행 에세이',art:a,series:'THE OTHER SUMMER',note:'떠나고 싶던 날마다 이 책을 꺼냈어요. 마지막 장에 바닷바람이 남아 있어요.',owner:'파도',shop:'물결책방',distance:'260m',condition:'접힌 곳 없이 깨끗해요',pages:'224쪽'},
  {name:'귤이 익는 집',creator:'유림',type:'단편소설',art:b,series:'ORANGE DAYS',note:'오래된 집을 천천히 고치는 이야기예요. 겨울 볕 드는 창가에서 읽어 보세요.',owner:'도담',shop:'산책서점',distance:'420m',condition:'첫 장에 날짜를 적었어요',pages:'186쪽'},
  {name:'우리는 철새처럼',creator:'나정원',type:'독립 시집',art:c,series:'A BIRD IN FLIGHT',note:'출근길에 한 편씩 아껴 읽던 시집이에요. 다음 계절은 다른 사람과 보냈으면 해요.',owner:'지수',shop:'모퉁이 책방',distance:'510m',condition:'뒤표지에 작은 구김이 있어요',pages:'112쪽'},
  {name:'고양이의 오후',creator:'최서우',type:'그림 에세이',art:d,series:'AN HOUR OF SUN',note:'서두르지 않아도 되는 오후가 그리운 날, 이 책을 펼쳐 보세요.',owner:'보리',shop:'초록책방',distance:'180m',condition:'책갈피도 함께 드려요',pages:'156쪽'}
]
const mine=[['유월의 산책','산문','산뜻한 초록'],['해 질 녘 연습','소설','노을빛 주황'],['빛이 머무는 곳','사진','짙은 바다']]
const days=['12.23 수','12.24 목','12.26 토','12.27 일']
const hours=['13:00','15:30','17:00']
const order=[[0,1,2,3],[1,2,0,3],[3,0,1,2]]
type Page='home'|'detail'|'offer'|'time'|'ticket'
type Shelf='all'|'saved'|'meet'
type Plan={idx:number,own:number,day:number,time:number}
type Props={variant:number,os:'ios'|'android',slot:any}
function Cover({i,mini=false}:{i:number,mini?:boolean}){
  const t=titles[i]
  return <span key={i} className={'bk-cover bk-v'+i+(mini?' bk-mini':'')} aria-hidden>
    <img src={t.art} alt="" draggable={false}/>
    <span className="bk-print"><span>{t.name}</span><small>{t.creator} 지음</small></span>
    <span className="bk-pub"><i/>{t.series}</span>
  </span>
}
function Mark(){
  return <svg width="29" height="26" viewBox="0 0 29 26" fill="currentColor" aria-hidden><path d="M1 2q7-2 12 4v18Q7 19 1 21zM28 2q-7-2-13 4v18q7-5 13-3z"/><path fill="#fff" d="M7 2h2v10l-1-1-1 1zm12 1h1v8l-1 1z"/></svg>
}

export default function App({variant}:Props){
  const style=themes[variant],sequence=order[variant]
  const [pos,setPos]=useState(0)
  const [page,setPage]=useState<Page>('home')
  const [shelf,setShelf]=useState<Shelf>('all')
  const [active,select]=useState(sequence[0])
  const [saved,save]=useState<number[]>([])
  const [own,choose]=useState(0)
  const [day,date]=useState(0)
  const [time,at]=useState(1)
  const [plans,setPlans]=useState<Plan[]>([])
  const [confirm,toggle]=useState(false)
  const [feedback,tell]=useState('')
  const main=useRef<HTMLDivElement>(null),top=useRef(0),swipe=useRef(0)
  const idx=sequence[pos],current=titles[idx],book=titles[active]
  const plan=plans.find(p=>p.idx===active)
  const clash=(dy:number,tm:number)=>plans.some(p=>p.day===dy&&p.time===tm)
  const ownTaken=(x:number)=>plans.some(p=>p.own===x)
  const first=mine.findIndex((_,i)=>!ownTaken(i))
  useLayoutEffect(()=>{if(main.current)main.current.scrollTop=page==='home'?top.current:0},[page,shelf])
  function flip(dir:number){setPos(p=>(p+dir+sequence.length)%sequence.length)}
  function navigate(s:Shelf){top.current=0;setShelf(s);setPage('home');tell('');toggle(false)}
  function open(i:number,asTicket=false){
    top.current=main.current?.scrollTop??0
    select(i);choose(first);date(0);at(clash(0,1)?-1:1)
    setPage(asTicket?'ticket':'detail')
    toggle(false);tell('')
  }
  function back(){
    if(confirm){toggle(false);return}
    if(page==='time')setPage('offer')
    else if(page==='offer')setPage('detail')
    else setPage('home')
  }
  function favorite(i:number){
    const liked=saved.includes(i)
    return <button type="button" className={'bk-ico bk-like'+(liked?' bk-liked':'')} aria-pressed={liked} aria-label={titles[i].name+(liked?' 찜 해제':' 찜하기')} onClick={()=>save(a=>liked?a.filter(v=>v!==i):[...a,i])}><Heart size={21} fill={liked?'currentColor':'none'}/></button>
  }
  const change={onTouchStart:(e:React.TouchEvent)=>{swipe.current=e.touches[0].clientX},onTouchEnd:(e:React.TouchEvent)=>{
    const dx=e.changedTouches[0].clientX-swipe.current
    if(Math.abs(dx)>48)flip(dx<0?1:-1)
  }}
  const list=(indices:number[],numbered=false)=><div className="bk-rows">{indices.map((i,j)=>{
    const t=titles[i],p=plans.find(x=>x.idx===i)
    return <div className="bk-row" key={i}>
      <button className="bk-rowtext" data-qa={!numbered&&j===0?'start':undefined} onClick={()=>open(i,shelf==='meet')}>
        {numbered&&<span className="bk-number">0{j+1}</span>}
        <Cover i={i} mini/>
        <span><small>{t.type} · {t.creator}</small><b>{t.name}</b>
        {p?<small>{days[p.day]} · {hours[p.time]} 확정</small>:<small>{t.shop} · {t.distance}</small>}</span>
      </button>{shelf==='meet'?<button className="bk-ico" aria-label={t.name+' 약속'} onClick={()=>open(i,true)}><ChevronRight size={18}/></button>:favorite(i)}
    </div>
  })}</div>
  const otherShelf=shelf!=='all'&&<div className="bk-pad bk-alt"><h2>{shelf==='saved'?'찜한 책':'교환 약속'}</h2>
    {(shelf==='saved'?saved:plans).length===0?<div className="bk-blank">
      {shelf==='saved'?<Heart/>:<CalendarDays/>}
      <b>{shelf==='saved'?'아직 찜한 책이 없어요':'아직 정한 약속이 없어요'}</b>
      <p>{shelf==='saved'?'다시 보고 싶은 책의 하트를 눌러 보세요.':'마음에 드는 책을 골라 교환을 제안해 보세요.'}</p>
      <button className="bk-minor" onClick={()=>navigate('all')}>책 보러 가기 <ArrowRight size={17}/></button></div>:list(shelf==='saved'?saved:plans.map(p=>p.idx))}
  </div>
  const gallery=<>
    <div className="bk-mast"><strong><Mark/>판형</strong><span className="bk-loc" style={{gap:9}}><MapPin size={14}/>연남동<MyEntry/></span></div>
    <div className="bk-scroll" ref={main}>
      {otherShelf||<div className="bk-gallery">
        <div className="bk-galhead"><h2>오늘 펼칠 한 권</h2><span>0{pos+1}<i/>04</span></div>
        <div className="bk-stage" {...change}>
          {[-1,0,1].map(delta=>{
            const i=sequence[(pos+delta+4)%4]
            return <button className={'bk-place bk-place'+(delta+1)} key={i} data-qa={!delta?'start':undefined}
              aria-label={delta?(delta<0?'이전 책':'다음 책'):titles[i].name+' 상세 보기'} onClick={()=>delta?flip(delta):open(i)}>
              <Cover i={i}/>
            </button>
          })}
        </div>
        <div className="bk-dots">{sequence.map((i,j)=><button aria-label={titles[i].name} className={pos===j?'bk-lit':''} key={i} onClick={()=>setPos(j)}><i/></button>)}</div>
        <div className="bk-label"><div><h3>{current.name}</h3><p>{current.creator} 지음 <span>·</span> {current.type}</p></div>{favorite(idx)}</div>
        <div className="bk-info"><MapPin size={16}/>{current.shop}에서 교환<span>{current.distance}</span></div>
        <button className="bk-major" onClick={()=>open(idx)}>책 살펴보기 <ArrowRight size={19}/></button>
      </div>}
    </div>
  </>
  const gazette=<>
    <div className="bk-news">
      <div className="bk-stamp"><span>제 21호</span><span>연남동 · 월요일 발행</span><span>12. 21.</span></div>
      <div className="bk-newsbrand" style={{position:'relative'}}><b>골목 책보</b><span>책방<br/>교환소</span><MyEntry style={{position:'absolute',right:0}}/></div>
    </div>
    <div className="bk-scroll" ref={main}>
      {otherShelf||<div className="bk-gazette">
        <div className="bk-columnhead"><b>이 주의 책</b><span>독자의 한마디</span></div>
        <div className="bk-feature">
          <button onClick={()=>open(1)} aria-label="귤이 익는 집 소개" data-qa="start"><Cover i={1}/></button>
          <div><b>{titles[1].name}</b><p>“{titles[1].note}”</p>
          <div className="bk-feature-controls"><button className="bk-read" onClick={()=>open(1)}>교환글 읽기 <ArrowUpRight size={17}/></button>{favorite(1)}</div></div>
        </div>
        <div className="bk-rule"><span>새로 들어온 책</span><em>03</em></div>
        {list(sequence.slice(1),true)}
      </div>}
    </div>
  </>
  const letter=<>
    <div className="bk-mailhead"><button onClick={()=>navigate('all')}><MailOpen size={21}/> 한 줄 편지</button><MyEntry/></div>
    <div className="bk-scroll" ref={main}>
      {otherShelf||<div className="bk-letter">
        <div className="bk-scene" {...change}>
          <img src={current.art} key={idx} alt=""/>
          <div className="bk-lettercount"><i/>연남에서 온 편지<span>{pos+1} / 4</span></div>
          <button className="bk-lettertext" aria-label="편지에 담긴 책 보기" onClick={()=>open(idx)} data-qa="start">
            <span>“{current.note}”</span>
            <small>보낸 이 · {current.owner}<MoveRight size={20}/></small>
          </button>
        </div>
        <div className="bk-mailfoot">
          <button className="bk-ico" aria-label="이전 편지" onClick={()=>flip(-1)}><ChevronLeft/></button>
          {favorite(idx)}
          <button className="bk-major" onClick={()=>open(idx)}>책 열어보기 <BookOpen size={18}/></button>
          <button className="bk-ico" aria-label="다음 편지" onClick={()=>flip(1)}><ChevronRight/></button>
        </div>
      </div>}
    </div>
  </>
  const goTime=()=>{
    if(time<0||clash(day,time)||own<0||ownTaken(own)||plan)return
    setPlans(p=>[...p,{idx:active,own,day,time}]);setPage('ticket')
  }
  const next=()=>{
    if(page==='detail'){setPage(plan?'ticket':'offer')}
    else if(page==='offer')setPage('time')
    else if(page==='time')goTime()
    else navigate('meet')
  }
  const cancel=()=>{
    setPlans(p=>p.filter(r=>r.idx!==active));navigate('meet');tell('약속을 철회했어요. 내 책도 다시 제안할 수 있어요.')
  }
  const screens=page!=='home'&&<>
    <div className="bk-head" inert={confirm}>
      <button className="bk-ico" aria-label="뒤로" data-qa="back" onClick={back}><ArrowLeft size={21}/></button>
      <b>{page==='detail'?'이웃의 책':page==='offer'?'내 책 고르기':page==='time'?'약속 정하기':'교환 약속'}</b>
      {page==='detail'?favorite(active):<button className="bk-ico" aria-label="처음으로" onClick={()=>navigate('all')}><X size={20}/></button>}
    </div>
    <div className="bk-scroll bk-pad" ref={main} key={page} inert={confirm}>
      {page==='detail'&&<div className="bk-detail">
        <div className="bk-solo"><Cover i={active}/></div>
        <h2>{book.name}</h2><p>{book.creator} 지음 · {book.type} · {book.pages}</p>
        <div className="bk-panel"><b>{book.owner} 님의 한마디</b><p>{book.note}</p></div>
        <div className="bk-line"><BookOpen size={17}/>{book.condition}</div>
        <div className="bk-line"><MapPin size={17}/>{book.shop} · {book.distance} · 책방에서 직접 교환</div>
        <FlowLink to="talk" label={book.owner+' 님과 대화'} subject={book.owner+' · '+book.name}/>
        {first===-1&&!plan&&<p>내 책이 모두 약속에 있어요. 약속을 확인해 주세요.</p>}
      </div>}
      {page==='offer'&&<>
        <div className="bk-line"><Layers size={18}/>받을 책 · {book.name}</div>
        <h2>어떤 책과 바꿀까요?</h2><p>내 책장에 등록한 책 중 한 권을 고르세요.</p>
        <div className="bk-choices">{mine.map((m,i)=><button key={m[0]} aria-pressed={i===own} disabled={ownTaken(i)} onClick={()=>choose(i)}>
          <span className={'bk-mine bk-m'+i} aria-hidden>{m[0]}</span><span><b>{m[0]}</b><small>{ownTaken(i)?'다른 약속에 사용 중':m[1]+' · 교환 가능'}</small></span>
          {i===own&&<Check size={19}/>}
        </button>)}</div>
        <p>체험 중에는 이웃에게 알림이 전송되지 않아요.</p>
      </>}
      {page==='time'&&<>
        <div className="bk-tag"><Check size={16}/>제안 수락 · 모의 응답</div>
        <h2>언제 만날까요?</h2><p>두 사람이 모두 가능한 시간을 골라요.</p>
        <div className="bk-panel"><b>{book.shop}</b><p>{mine[own]?.[0]} ↔ {book.name}</p></div>
        <b className="bk-line"><CalendarDays size={17}/>날짜</b>
        <div className="bk-dates">{days.map((d,i)=><button key={d} disabled={hours.every((_,t)=>clash(i,t))} aria-pressed={i===day} onClick={()=>{date(i);if(clash(i,time))at(-1)}}>{d}</button>)}</div>
        <b className="bk-line"><Clock3 size={17}/>시간</b>
        <div className="bk-times">{hours.map((h,i)=><button key={h} disabled={clash(day,i)} aria-pressed={i===time} onClick={()=>at(i)}>{h}{clash(day,i)&&<small>약속 있음</small>}</button>)}</div>
      </>}
      {page==='ticket'&&plan&&<div className="bk-ticket">
        <TicketCheck size={38}/><h2>교환 일정이 정해졌어요</h2><p>{book.owner} 님과 책을 바꾸기로 했어요.</p>
        <div className="bk-panel"><b>{days[plan.day]} · {hours[plan.time]}</b><p>{book.shop} 앞에서 만나요</p>
          <div className="bk-pair"><Cover i={active} mini/><div><p>받을 책</p><b>{book.name}</b><p>건넬 책</p><b>{mine[plan.own][0]}</b></div></div>
        </div>
        <FlowLink to="talk" label="약속 장소 조율하기" subject={book.owner+' · '+book.name}/><button className="bk-minor" onClick={()=>toggle(true)}>약속 철회</button>
      </div>}
    </div>
    <div className="bk-sticky" inert={confirm}><button className="bk-major" disabled={page==='time'&&time<0} onClick={page==='detail'&&first<0&&!plan?()=>navigate('meet'):next}>
      {page==='detail'?(plan?'잡혀 있는 약속 보기':first<0?'내 약속 보기':'교환 제안하기'):page==='offer'?'이 책으로 제안하기':page==='time'?'일정 확정하기':'내 약속 보기'}<ArrowRight size={19}/>
    </button></div>
    {confirm&&<div className="bk-shade" onKeyDown={e=>{if(e.key==='Escape')toggle(false)}}>
      <div className="bk-question" role="alertdialog" aria-label="교환 약속 철회" aria-modal="true">
        <h2>약속을 철회할까요?</h2><p>{book.name} 교환 일정이 사라져요.</p>
        <button className="bk-major" onClick={cancel}>약속 철회하기</button>
        <button className="bk-minor" autoFocus onClick={()=>toggle(false)}>그대로 두기</button>
      </div></div>}
  </>
  useAppNav({
    visible:page==='home',home:['책장','이번 호','편지함'][variant],onHome:()=>navigate('all'),
    tabs:[
      {label:'찜한 책',icon:'heart',active:shelf==='saved',go:()=>navigate('saved')},
      {label:variant===0?'내 약속':'교환 약속',icon:'calendar',active:shelf==='meet',record:true,go:()=>navigate('meet')}
    ],
    search:{hint:'책 제목, 지은이, 교환 책방',items:sequence.map(i=>{
      const t=titles[i]
      return {preview:()=><img src={t.art} alt=""/>,title:t.name,detail:t.creator+' · '+t.shop,keywords:[t.owner,t.note,t.type,t.series].join(' '),go:()=>open(i)}
    })}
  })
  const vars=Object.fromEntries(Object.entries(style).map(([k,v])=>['--bk-'+k,v])) as React.CSSProperties
  return <div className={'bk-root bk-app'+variant} style={vars}>
    {feedback&&<button className="bk-msg" role="status" onClick={()=>tell('')}>{feedback}<X size={15}/></button>}
    {page==='home'?[gallery,gazette,letter][variant]:screens}
  </div>
}
