import {FlowLink} from '../../account'
import {useState,useRef,useLayoutEffect,type CSSProperties} from 'react'
import {MyEntry} from '../../account'
import {Search,Home,X,ArrowLeft,MapPin,ChevronRight,History,Plus,ArrowUp,Archive,ScanSearch,Clock,MessageCircle,Check,ShieldCheck} from 'lucide-react'
import {Item,RailMap} from './Art'
import './lost.css'
export {Art} from './Art'
const base={font:'Pretendard, sans-serif',gap:'13px',duration:'240ms'}
const steps=['특징·장소 검색','습득 기록 확인','보관소 문의','인수 확인','처리 내역','습득 신고']
export const specs=[
 {id:'sj-lost-01',title:'단서로 찾기',action:'색과 물건 이름을 입력해 검색',layout:'큰 검색창과 최근 습득물 카드',nav:'특징 입력과 내 접수',theme:{...base,bg:'#fafaf5',surface:'#ffffff',ink:'#172d45',muted:'#56687f',accent:'#254aca',onAccent:'#fff',line:'#dfe5ef',radius:'18px'},steps},
 {id:'sj-lost-02',title:'보관소 지도',action:'마지막으로 들른 장소에서 찾기',layout:'노선도에서 고르는 보관소와 최근 접수',nav:'장소 선택과 연락 내역',theme:{...base,bg:'#eef5fc',surface:'#ffffff',ink:'#192e41',muted:'#4d647a',accent:'#166651',onAccent:'#ffffff',line:'#d4e2ed',radius:'23px'},steps},
 {id:'sj-lost-03',title:'습득물 접수처',action:'발견한 물건을 등록하고 인수 확인',layout:'노란 접수 스티커와 일련번호가 있는 목록',nav:'신규 접수와 처리 내역',theme:{...base,bg:'#25251f',surface:'#33352e',ink:'#fffef6',muted:'#c8c9bb',accent:'#ffce4d',onAccent:'#23241e',line:'#545447',radius:'10px'},steps}
]
const kinds=['헤드폰','지갑','열쇠','우산','기타'],locations=['중앙역','시청역','시장역','경기장역']
type Found={id:number,k:number,name:string,color:string,place:number,site:string,time:string,detail:string,owner:boolean,posts:string[],finished:boolean}
const make=(id:number,k:number,name:string,color:string,place:number,site:string,time:string,detail:string):Found=>({id,k,name,color,place,site,time,detail,owner:false,posts:[],finished:false})
const initial=[make(471,0,'무선 헤드폰','파란색',0,'2번 출구 의자','14:20','파랑 파란 블루 · 접이식 이어패드와 검정 안감'),make(470,1,'가죽 반지갑','빨간색',1,'승강장 벤치','13:04','빨강 빨간 레드 · 금색 단추와 흰색 박음질'),make(469,2,'고리 열쇠','금색',2,'개찰구 옆','10:35','파란색 장식이 있는 둥근 열쇠고리'),make(468,3,'어린이 우산','노란색',3,'상행선 출구','09:25','노랑 노란 옐로 · 둥글게 휜 손잡이')]
const title={home:'',search:'분실물 검색',detail:'습득물 상세',register:'습득 신고',review:'신고 내용 확인',posted:'접수 완료',talk:'보관소 문의',receive:'인수 확인',finished:'인수 완료',log:'내 접수',cancel:'신고 취소'}
type Page=keyof typeof title
function Image({n}:{n:number}){return n===4?<Archive className="lf-misc" size={52}/>:<Item n={n}/>}
export default function Lost({variant:v}:{variant:number,os:'ios'|'android',slot:any}){
 const style=Object.fromEntries(Object.entries(specs[v].theme).map(([k,t])=>['--lf-'+k,t])) as CSSProperties
 const [all,update]=useState(initial),[chosen,pick]=useState(471),[trail,path]=useState<Page[]>(['home'])
 const [q,query]=useState(''),[area,zoom]=useState(-1),[active,point]=useState(0),[draft,edit]=useState(initial[0]),[text,type]=useState(''),[checked,verify]=useState(false)
 const composing=useRef(false),scrolls=useRef<Record<string,number>>({}),scrollBox=useRef<HTMLDivElement>(null)
 const next=useRef(472),root=useRef<HTMLDivElement>(null),thread=useRef<HTMLDivElement>(null)
 const page=trail.at(-1)!,current=all.find(i=>i.id===chosen)??all[0],open=all.filter(x=>!x.finished),near=open.filter(x=>x.place===active)
 const records=all.filter(x=>x.owner||x.posts.length||x.finished)
 const matches=open.filter(x=>(page==='home'||area===-1||area===x.place)&&q.toLowerCase().trim().split(/\s+/).every(s=>[x.name,x.detail,x.color,kinds[x.k],locations[x.place],x.site,'#'+x.id].join(' ').toLowerCase().includes(s)))
 const go=(p:Page)=>path(t=>[...t,p]),back=()=>path(t=>t.slice(0,-1)),home=()=>path(['home'])
 useLayoutEffect(()=>{
   const panel=root.current,grid=scrollBox.current
   if(panel)panel.scrollTop=scrolls.current[page]??0
   if(grid)grid.scrollTop=scrolls.current.cards??0
   return ()=>{if(panel)scrolls.current[page]=panel.scrollTop;if(grid)scrolls.current.cards=grid.scrollTop}
 },[page])
 useLayoutEffect(()=>{if(thread.current)thread.current.scrollTop=thread.current.scrollHeight},[page,current.posts.length])
 function detail(item:Found){pick(item.id);type('');verify(false);go('detail')}
 function register(){if(page==='register')return
  if(!composing.current)edit({...make(next.current,0,'','',active,'','12:00',''),owner:true});composing.current=true;path(['home','register'])}
 function create(){
  const item={...draft,id:next.current++,name:draft.name.trim(),color:draft.color.trim(),site:draft.site.trim()}
  composing.current=false;scrolls.current.register=0;update([item,...all]);pick(item.id);point(item.place);type('');path(['home','posted'])
 }
 const patch=(delta:Partial<Found>)=>update(all.map(x=>x.id===chosen?{...x,...delta}:x))
 const send=()=>{if(text.trim()){patch({posts:[...current.posts,text.trim()]});type('')}}
 const find=(at?:number)=>{if(at!==undefined)zoom(at);path(['home','search'])}
 const reset=()=>{query('');zoom(-1);scrolls.current.search=0;root.current?.scrollTo(0,0)}
 const header=<header><strong><ScanSearch/>{['다시, 여기','찾는 역','맡김표'][v]}</strong>
 <button aria-label="분실물 검색" onClick={()=>find()}><Search size={20}/></button><MyEntry/></header>
 const row=(x:Found)=><button key={x.id} className="lf-row" onClick={()=>detail(x)}>
  <div className="lf-tag"><Image n={x.k}/></div>
  <span><b>{x.name}</b><small>{locations[x.place]} · {x.color} · {x.time}</small></span>
  {v===2||x.finished?<em>{x.finished?'인수 완료':'#'+x.id}</em>:<ChevronRight size={17}/>}
 </button>
 const tab=(id:Page,label:string,Icon:typeof Search,action:()=>void)=><button aria-current={page===id?'page':undefined} data-my-record={id==='log'?'':undefined} data-lf-tab={id} onClick={action}><i><Icon size={20} strokeWidth={page===id?2.35:1.85}/></i>{label}</button>
 const nav=<nav className="lf-tabs" aria-label="주요 메뉴">
  {tab('home',v===1?'지도':'홈',v===1?MapPin:Home,home)}
  {tab('search','찾기',Search,()=>find())}
  {tab('register','습득 신고',Plus,register)}
  {tab('log','내 접수',History,()=>path(['home','log']))}
 </nav>
 const notice=<small className="lf-notice">가상 보관소 · 실제 신고, 연락, 인수는 이뤄지지 않아요.</small>
 const bar=(start=false)=><form className="lf-bar" onSubmit={e=>{e.preventDefault();if(start)find(-1);else if(matches.length===1)detail(matches[0])}}>
  <input aria-label="특징 검색" value={q} onChange={e=>query(e.target.value)} placeholder="색상, 물건, 역 이름, 접수 번호"/>
  {q&&<button type="button" className="lf-clear" aria-label="검색어 지우기" onClick={()=>query('')}><X size={16}/></button>}
  <button aria-label="결과 보기" data-qa={start?'start':undefined}><Search size={21}/></button>
 </form>
 const empty=<div className="lf-empty">일치하는 습득물이 없어요.<small>다른 색상이나 장소로 찾아보세요.</small>
 {page==='home'&&q.trim()&&<button className="lf-link" onClick={reset}>조건 초기화</button>}</div>
 const hints=!q.trim()&&<div className="lf-hints">{['파랑','빨간색','열쇠','우산'].map(word=><button key={word} onClick={()=>query(word)}>{word}</button>)}</div>
 const suggestions=q.trim()?matches:open
 const a=<><h2>무엇을<br/>잃어버렸나요?</h2>{bar(true)}{hints}
  <div className="lf-title"><h3 aria-live="polite">{q.trim()?'일치하는 물건 '+matches.length+'건':'최근 들어온 물건'}</h3><button onClick={()=>find(-1)}>모두 보기<ChevronRight size={15}/></button></div>
  <div ref={scrollBox} className="lf-grid lf-scroll">{suggestions.length?suggestions.map(x=><button key={x.id} onClick={()=>detail(x)}>
   <div className={'lf-pic lf-c'+x.k}><Image n={x.k}/></div><b>{x.name}</b><small>{locations[x.place]} · {x.time}</small>
  </button>):empty}</div></>
 const b=<><h2>마지막으로 들른 역은?</h2><div className="lf-transit"><RailMap/>{locations.map((label,i)=>
  <button className={'lf-m'+i} key={i} aria-pressed={active===i} onClick={()=>point(i)}><MapPin size={14}/>{label}</button>)}</div>
  <button data-qa="start" className="lf-office" onClick={()=>{query('');find(active)}}>{locations[active]} 보관소<span>{near.length}건 <ChevronRight size={18}/></span></button>
  <div ref={scrollBox} className="lf-scroll">{near.length?near.map(row):empty}</div></>
 const c=<><button className="lf-yellow" data-qa="start" onClick={register}><small>접수처 · 다음 번호 #{next.current}</small><h2>주인을 찾아요.<br/>습득물 등록</h2>
  <Item n={2}/><span><Plus size={20}/></span></button><h3>보관 중 · {open.length}</h3>
  <div ref={scrollBox} className="lf-scroll">{open.length?open.map(row):empty}</div></>
 const summary=(item:Found)=><><div className={'lf-object lf-c'+item.k}><Image n={item.k}/></div><h2>{item.name}</h2>
  <section className="lf-card"><p><MapPin size={19}/>{locations[item.place]} · {item.site}</p><p><Clock size={19}/>오늘 {item.time} · {item.color}</p>
  <p>{item.owner?item.detail:item.detail.split(' · ').at(-1)}</p></section></>
 const small=<div className="lf-row"><div className="lf-tag"><Image n={current.k}/></div><span><b>{current.name}</b><small>{locations[current.place]} 보관소 · #{current.id}</small></span></div>
 function input(label:string,k:'name'|'color'|'detail'|'site'|'time',placeholder:string){
   return <label>{label}<input type={k==='time'?'time':'text'} value={draft[k]} placeholder={placeholder} onChange={e=>edit({...draft,[k]:e.target.value})}/></label>
 }
 const place=(i:number,set:(n:number)=>void,any=false)=><label>습득한 역<select value={i} onChange={e=>set(+e.target.value)}>
  {any&&<option value={-1}>전체 역</option>}{locations.map((s,i)=><option key={i} value={i}>{s}</option>)}
 </select></label>
 const ready=[draft.name,draft.site,draft.color,draft.time,draft.detail].every(s=>s.trim())
 return <div className={'lf-root lf-'+v} style={style}><div ref={root} className="lf-pane">
  {page==='home'?<div className="lf-home">{header}{[a,b,c][v]}{notice}</div>:<div className={'lf-page'+(page==='talk'?' lf-chat':'')}>
   <header><button aria-label="뒤로" data-qa="back" onClick={back}><ArrowLeft size={22}/></button><strong>{title[page]}</strong></header>
   {page==='search'?<>{bar()}{hints}{place(area,zoom,true)}
    <div className="lf-title"><h3 aria-live="polite">검색 결과 {matches.length}건</h3><button onClick={reset}>조건 초기화</button></div>
    {matches.length?matches.map(row):empty}
   </>:page==='detail'?<>
     {summary(current)}{notice}
     {current.finished?<p>인수가 끝난 물건이에요.</p>:<>
     <FlowLink to="routeType" label="보관소 길찾기" subject={locations[current.place]+' 보관소'}/>
     <button className="lf-main" onClick={()=>go('talk')}><MessageCircle size={18}/>보관소에 문의하기</button>
     {current.owner&&<button className="lf-link" onClick={()=>go('cancel')}>습득 신고 취소</button>}</>}
   </>:page==='register'?<>
     <p>직접 맡긴 물건의 특징만 적어 주세요. 연락처나 신분증 정보는 적지 마세요.</p>
     <label>분류<select value={draft.k} onChange={e=>edit({...draft,k:+e.target.value})}>{kinds.map((s,i)=><option value={i} key={i}>{s}</option>)}</select></label>
     {input('물건 이름','name','헤드폰')}{input('색상','color','파란색')}{input('특징','detail','모양이나 무늬')}{place(draft.place,place=>edit({...draft,place}))}
     {input('세부 위치','site','2번 출구 앞')}{input('습득 시각','time','')}
     <button className="lf-main" disabled={!ready} onClick={()=>go('review')}>내용 확인</button>
   </>:page==='review'?<>
     {summary(draft)}{notice}<button className="lf-main" onClick={create}>습득 신고 등록</button><button className="lf-link" onClick={back}>수정</button>
   </>:page==='posted'?<>
     <h2>접수 번호 #{current.id}</h2>{small}{notice}<FlowLink to="permissions" label="인수 알림 권한 확인" subject={current.name}/><button className="lf-main" onClick={()=>path(['home','log'])}>내 접수 보기</button>
   </>:page==='talk'?<>
     {small}{notice}
     <div className="lf-scroll" ref={thread}>
      <p>안녕하세요. {locations[current.place]} 보관소입니다. 물건의 특징이나 맡긴 위치를 알려 주세요.</p>
      {current.posts.map((text,i)=><div key={i}><p className="lf-sent">{text}</p>{i===0&&<p>문의하신 #{current.id}번은 보관 중이에요. 인수할 때는 소유자가 직접 방문해 주세요.</p>}</div>)}
     </div>
     <form className="lf-bar" onSubmit={e=>{e.preventDefault();send()}}><input value={text} onChange={e=>type(e.target.value)} placeholder="문의 내용" aria-label="문의 내용"/><button disabled={!text.trim()} aria-label="문의 보내기"><ArrowUp size={21}/></button></form>
     <button className="lf-main" disabled={!current.posts.length} onClick={()=>{verify(false);go('receive')}}>인수 확인</button>
   </>:page==='receive'?<>
     {small}<ShieldCheck size={40}/><h2>주인이 직접 인수했나요?</h2>
     <p>보관소에서 소유자와 물건을 확인하고 인계한 뒤에만 완료해 주세요.</p>
     <button role="checkbox" aria-checked={checked} className="lf-check" onClick={()=>verify(!checked)}>{checked&&<Check size={17}/>}물건을 전달했어요</button>
     <button className="lf-main" disabled={!checked} onClick={()=>{patch({finished:true});path(['home','finished'])}}>인수 완료</button>
     <button className="lf-link" onClick={back}>아직이에요</button>
   </>:page==='finished'?<>
     <h2>주인에게 돌아갔어요.</h2>{small}<button className="lf-main" onClick={()=>path(['home','log'])}>내 접수 보기</button>
   </>:page==='cancel'?<>
     <p>등록한 물건과 문의 내역이 모두 사라져요.</p><button className="lf-main" onClick={()=>{update(all.filter(x=>x.id!==chosen));pick(471);home()}}>신고 취소 확정</button><button className="lf-link" onClick={back}>유지하기</button>
   </>:<>
    {records.length?records.map(row):<p>아직 등록한 물건이나 문의가 없어요.</p>}
    <button className="lf-link" onClick={home}>홈으로</button>
   </>}
  </div>}
  </div>{['home','search','register','log'].includes(page)&&nav}
 </div>
}
