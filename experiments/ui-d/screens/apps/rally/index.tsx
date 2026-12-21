import {FlowLink} from '../../account'
import {useAppNav} from '../../AppNav'
import {useState,useRef,useLayoutEffect,type CSSProperties} from 'react'
import {ArrowLeft,ArrowUp,ArrowUpRight,Activity,MapPin,Clock,CalendarDays,Plus,MessageCircle,History,Users,Flag,Check,ChevronRight} from 'lucide-react'
import {MyEntry} from '../../account'
import {Track,Art} from './Art'
import './rally.css'
export {Art} from './Art'
const basic={font:'Pretendard, sans-serif',gap:'16px',duration:'210ms'}
const steps=['크루 모집','일정 확인','참여 신청','대화방 입장','신청 내역 확인','탈퇴']
export const specs=[
 {id:'sj-rally-01',title:'노을 크루',action:'같이 달릴 크루를 골라 참여 신청',layout:'계절 포스터와 다음 달리기 요약',nav:'모집 목록과 내 일정',theme:{...basic,bg:'#fff8ed',surface:'#ffffff',ink:'#37201d',muted:'#836053',accent:'#bd3419',onAccent:'#ffffff',line:'#ecdbca',radius:'20px'},steps},
 {id:'sj-rally-02',title:'내 거리 찾기',action:'원하는 거리의 러닝 모임 찾기',layout:'운동화 일러스트와 킬로미터 선택기',nav:'거리별 탐색과 활동 기록',theme:{...basic,bg:'#1c201c',surface:'#2c322d',ink:'#f8fbf6',muted:'#b7c0b9',accent:'#cef659',onAccent:'#1a2118',line:'#434a40',radius:'12px'},steps},
 {id:'sj-rally-03',title:'크루 달력',action:'원하는 요일의 모임 골라 보기',layout:'요일별 모임과 코스 노선 카드',nav:'주간 날짜 띠와 일정 탭',theme:{...basic,bg:'#f5f1fe',surface:'#ffffff',ink:'#251943',muted:'#75698d',accent:'#6336bf',onAccent:'#ffffff',line:'#e3ddf1',radius:'18px'},steps}
]
function date(n:number){
 const d=new Date()
 d.setDate(d.getDate()+n+1)
 return {day:d.getDate(),weekday:'일월화수목금토'[d.getDay()],month:d.getMonth()+1}
}
const fmt=(n:number)=>{const d=date(n);return d.month+'월 '+d.day+'일 ('+d.weekday+')'}
type Meet={id:number,title:string,km:number,spot:string,time:string,day:number,pace:string,count:number,cap:number,host:string,joined:boolean,posts:string[]}
const routes=['반포 달빛 러너스','숲길 첫걸음','한강 템포런','샛강 러닝 클럽','노을 따라 5K','한 바퀴 마라톤','아침 달리기','퇴근 후 러닝','강변 모닝런']
const first=routes.map((title,id):Meet=>({id,title,km:[5,3,10,3,5,10,5,3,10][id],spot:['세빛섬 입구','서울숲 2번 출입구','여의나루역 3번 출구'][id%3],time:['18:30','07:00','20:00'][id%3],day:Math.max(0,id-2),pace:['6분 30초','7분 30초','5분 40초'][id%3],count:3+id%5,cap:10,host:['도윤','아라','연수'][id%3],joined:id===4,posts:[]}))
type Page='home'|'all'|'detail'|'new'|'join'|'mine'|'chat'|'quit'|'history'|'done'
export default function Rally({variant:v}:{variant:number,os:'ios'|'android',slot:any}){
 const style=Object.fromEntries(Object.entries(specs[v].theme).map(([k,x])=>['--ry-'+k,x])) as CSSProperties
 const [items,update]=useState(first),[chosen,pick]=useState(0),[trail,path]=useState<Page[]>(['home'])
 const [km,range]=useState(5),[day,when]=useState(0),[log,add]=useState(['노을 따라 5K · 참여 중'])
 const [draft,edit]=useState(first[0]),[text,type]=useState(''),[note,say]=useState('')
 const detail=items.find(m=>m.id===chosen)!,pg=trail.at(-1)!,mine=items.filter(m=>m.joined),active=items.filter(m=>m.time).sort((a,b)=>a.day-b.day||a.time.localeCompare(b.time))
 const root=useRef<HTMLDivElement>(null),chat=useRef<HTMLDivElement>(null),next=useRef(20)
 useLayoutEffect(()=>{root.current?.scrollTo(0,0);if(chat.current)chat.current.scrollTop=chat.current.scrollHeight},[pg,detail.posts.length])
 const push=(s:Page)=>path(t=>[...t,s])
 const back=()=>path(t=>t.slice(0,-1))
 function show(m:Meet){pick(m.id);type('');push('detail')}
 const create=()=>{edit({...first[0],day,title:'',spot:'',km,host:'나',joined:true,count:0});push('new')}
 useAppNav({visible:['home','all','mine','history'].includes(pg),my:false,home:['모집','일정','러닝'][v],onHome:()=>path(['home']),
  tabs:[{label:'전체 크루',icon:'users',go:()=>path(['home','all']),active:pg==='all'},
   {label:'내 일정',icon:'calendar',go:()=>path(['home','mine']),active:pg==='mine'},
   {label:'활동 기록',record:true,icon:'history',go:()=>path(['home','history']),active:pg==='history'}],
  search:{hint:'크루, 출발 장소, 거리',items:items.map(m=>({preview:()=><span className="an-nr">{m.km}<small>KM</small></span>,title:m.title,detail:m.spot+' · '+m.km+'km · '+fmt(m.day),keywords:m.host,go:()=>show(m)}))}})
 function save(){
  const m={...draft,id:next.current++,title:draft.title.trim(),spot:draft.spot.trim()}
  update([m,...items]);pick(m.id);when(m.day);range(m.km)
  add([m.title+' · 모집 시작',...log]);say('모집을 시작했어요.');path(['home','done']);type('')
 }
 function membership(join:boolean){
  const m=detail,owner=m.host==='나'
  const msg=join?'참여 완료':owner?'모집 취소':'탈퇴 완료'
  update(!join&&owner?items.filter(a=>a.id!==m.id):items.map(a=>a.id===m.id?{...a,joined:join}:a))
  add([m.title+' · '+msg,...log])
  if(!join){pick(0);path(['home','history']);type('')}
  else{say('크루에 합류했어요.');path(['home','done'])}
 }
 const send=()=>{if(!text.trim())return;update(items.map(m=>m.id===chosen?{...m,posts:[...m.posts,text.trim()]}:m));type('')}
 const dist=(val:number,set:(d:number)=>void)=><div className="ry-km">{[3,5,10].map(k=><button key={k} onClick={()=>set(k)} aria-pressed={k===val}>{k} km</button>)}</div>
 const days=(val:number,set:(d:number)=>void)=><div className="ry-days">{Array.from({length:7},(_,i)=><button key={i} onClick={()=>set(i)} aria-pressed={i===val}>{date(i).weekday}<b>{date(i).day}</b></button>)}</div>
 const row=(m:Meet,i:number,primary=false)=><button key={m.id} className="ry-row" data-qa={primary&&i===0?'start':undefined} data-meet={m.id} onClick={()=>show(m)}>
  <div className="ry-badge">{v===2?<Track n={m.id}/>:<b>{m.km}<small>km</small></b>}</div>
  <span><strong>{m.title}</strong><small>{v===2?m.km+' km':fmt(m.day)} · {m.time}{m.joined?' · 참여 중':''}</small></span><ChevronRight size={18}/>
 </button>
 const heading=<div className="ry-head"><strong><Activity size={22}/>{['페이스메이트','STRYD.','매일 러닝'][v]}</strong><button aria-label="모집하기" onClick={create}><Plus size={20}/>모집</button><MyEntry/></div>
 const guide=<small className="ry-note">가상 크루 · 신청과 채팅은 이 창에만 남아요.</small>
 const firstRun=items[0]
 const feature=<button className="ry-feature" data-qa="start" onClick={()=>show(firstRun)}>
   <Art v={0}/><div><span><strong>{firstRun.title}</strong><small>{fmt(firstRun.day)} · {firstRun.time} · {firstRun.km} km</small></span><ArrowUpRight size={25}/></div>
 </button>
 const a=<><h2>오늘의 추천 크루</h2>{feature}<h3>곧 출발해요</h3><div className="ry-scroll">{active.filter(m=>m.id!==firstRun.id).map((m,i)=>row(m,i))}</div></>
 const b=<><div className="ry-shoe"><b>{km}<i>km</i></b><Art v={1}/></div><h3>얼마나 달릴까요?</h3>{dist(km,range)}<div className="ry-scroll">{active.filter(m=>m.km===km).map((m,i)=>row(m,i,true))}</div></>
 const c=<><h2>{date(day).month}월, 같이 달릴 날</h2>{days(day,when)}<div className="ry-scroll">{active.filter(m=>m.day===day).map((m,i)=>row(m,i,true))}</div><button className="ry-banner" onClick={create}>내가 이끄는<br/>첫 달리기 <ArrowUpRight/><Art v={2}/></button></>
 const name={home:'',all:'전체 크루',mine:'내 일정',new:'크루 모집',history:'활동 기록',detail:'크루 상세',join:'참여 신청',quit:detail.host==='나'?'모집 취소':'크루 탈퇴',done:'내 달리기',chat:'크루 대화방'}[pg]
 const info=<><h2>{detail.title}</h2><section className="ry-card">
  <p><CalendarDays size={19}/>{fmt(detail.day)} {detail.time}</p><p><MapPin size={19}/>{detail.spot}</p>
  <p><Clock size={19}/>{detail.km} km · 1km당 {detail.pace}</p><p><Users size={19}/>리더 {detail.host} · {detail.count+Number(detail.joined)} / {detail.cap}명</p>
 </section></>
 return <div ref={root} className={'ry-root ry-'+v} style={style}>
  {pg==='home'?<div className="ry-home">{heading}{[a,b,c][v]}{guide}</div>:<div className={'ry-page'+(pg==='chat'?' ry-convo':'')}>
   <div className="ry-head"><button aria-label="뒤로" data-qa="back" onClick={back}><ArrowLeft size={22}/></button><strong>{name}</strong></div>
   {pg==='all'||pg==='mine'?<>
     {pg==='all'?<button className="ry-main" onClick={create}><Plus size={19}/>크루 모집하기</button>:!mine.length?<p>참여 중인 일정이 없어요.</p>:null}
     {active.filter(m=>pg==='all'||m.joined).map((m,i)=>row(m,i))}
   </>:pg==='new'?<>
     <label>크루 이름<input value={draft.title} placeholder="함께 달릴 모임 이름" onChange={e=>edit({...draft,title:e.target.value})}/></label>
     <label>출발 장소<input value={draft.spot} placeholder="만날 위치" onChange={e=>edit({...draft,spot:e.target.value})}/></label>
     <h3>{fmt(draft.day)}</h3>{days(draft.day,d=>edit({...draft,day:d}))}
     <label>출발 시각<input type="time" value={draft.time} onChange={e=>edit({...draft,time:e.target.value})}/></label>
     <h3>거리</h3>{dist(draft.km,k=>edit({...draft,km:k}))}
     <label>1km당 페이스<select value={draft.pace} onChange={e=>edit({...draft,pace:e.target.value})}>{first.slice(0,3).map(m=><option key={m.id}>{m.pace}</option>)}</select></label>
     {guide}<button className="ry-main" disabled={!draft.spot.trim()||!draft.title.trim()||!draft.time} onClick={save}>모집 시작</button>
   </>:pg==='history'?<>
    {log.map((s,i)=><p key={i} className="ry-card"><Flag size={16}/>{s}</p>)}<button className="ry-main" onClick={()=>push('mine')}>내 일정 보기</button>
   </>:pg==='chat'?<>
    <h3>{detail.title}</h3>{guide}
    <FlowLink to="callLobby" label="크루와 통화하기" subject={detail.title}/>
    <div className="ry-scroll" ref={chat}>{detail.host!=='나'&&<p>{detail.host} · {detail.time}에 {detail.spot}에서 만나요!</p>}
     {detail.posts.map((s,i)=><div key={i} className="ry-sent">{s}</div>)}</div>
    <form onSubmit={e=>{e.preventDefault();send()}}><input placeholder="메시지" value={text} onChange={e=>type(e.target.value)}/><button aria-label="전송" disabled={!text.trim()}><ArrowUp/></button></form>
   </>:<>
    {pg==='done'?<h3><Check size={20}/>{note}</h3>:<div className="ry-route"><Track n={detail.id}/></div>}
    {info}
    {pg!=='join'&&pg!=='quit'&&<FlowLink to="routeType" label="집결지 길찾기" subject={detail.spot}/>}
    {pg==='join'?<><p>내 일정에 추가하고 대화방에 참여할까요?</p><button className="ry-main" onClick={()=>membership(true)}>참여 확정</button><button className="ry-link" onClick={back}>취소</button></>:pg==='quit'?<>
    <p>이 일정과 대화방을 목록에서 뺄까요?</p><button className="ry-main" onClick={()=>membership(false)}>{detail.host==='나'?'모집 취소 확정':'탈퇴 확정'}</button><button className="ry-link" onClick={back}>유지하기</button>
    </>:detail.joined?<><button className="ry-main" onClick={()=>push('chat')}><MessageCircle size={19}/>대화방 열기</button><button className="ry-link" onClick={()=>push('quit')}>{detail.host==='나'?'모집 취소':'크루 탈퇴'}</button></>:<button className="ry-main" onClick={()=>push('join')}>함께 달리기</button>}
   </>}
  </div>}
 </div>
}
