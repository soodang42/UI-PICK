import {FlowLink} from '../../account'
import {useAppNav} from '../../AppNav'
import {useState,useRef,useLayoutEffect,type CSSProperties} from 'react'
import {MessageCircle,Search,Image,Video,Users,ChevronRight,Bell,BellOff,ArrowLeft,ArrowUp,ArrowUpRight,ChevronLeft,MoreHorizontal,Check,Reply,X,Plus,SquarePen,LockKeyhole,History,LogOut,Orbit,Mail} from 'lucide-react'
import {MyEntry,useFlow} from '../../account'
import {Face} from './Face'
import './circle.css'
import picnic from '../../assets/dog1.webp'
import sunset from '../../apps/night/art1.webp'
import forest from '../../assets/green0.webp'
export {Art} from './Face'
const shared={font:'Pretendard, sans-serif',gap:'14px',duration:'220ms'}
const steps=['친구 프로필 확인','1:1·그룹 대화 만들기','메시지와 답장','채팅 검색','방 알림·차단 관리','기록 보기']
export const specs=[
 {id:'sj-circle-01',title:'톡 한 줄',action:'읽지 않은 채팅을 열어 답장',layout:'가까운 친구 캐릭터와 최신 대화 목록',nav:'상단 검색과 하단 탭',theme:{...shared,bg:'#fcfbf7',surface:'#ffffff',ink:'#232226',muted:'#726f6e',accent:'#bc3f20',onAccent:'#ffffff',line:'#eae6de',radius:'20px'},steps},
 {id:'sj-circle-02',title:'우리 사이',action:'친구를 골라 대화 시작',layout:'내 주변에 떠 있는 둥근 친구 지도',nav:'친구 지도와 하단 메시지 서랍',theme:{...shared,bg:'#181727',surface:'#29283e',ink:'#fbfaff',muted:'#bab7d6',accent:'#c3f797',onAccent:'#17221b',line:'#3b3953',radius:'26px'},steps},
 {id:'sj-circle-03',title:'우리 모임',action:'모임 카드를 넘겨 단체방 입장',layout:'모임별로 다른 표지가 있는 넘김식 엽서',nav:'모임 순서와 개인 대화 바로가기',theme:{...shared,bg:'#fbf0e9',surface:'#fffbf8',ink:'#482034',muted:'#825c68',accent:'#962d55',onAccent:'#ffffff',line:'#e7d4d5',radius:'12px'},steps}
]
const names=['여름','지수','유나','민호','시우','윤슬','산하','서아']
const stats=['따뜻한 차 한 잔','한강 따라 천천히','월요일도 좋아!','새 앨범 듣는 중','저녁엔 산책','친구들이랑 캠핑','졸업 전시 준비','이따 봐요']
const pics=[picnic,sunset,forest]
const photoAlt=['산책하는 강아지','저녁 풍경','초록 정원']
type Message={who:number,body:string,when:string,quote?:string,photo?:number}
type Chat={id:number,peers:number[],name?:string,posts:Message[],muted:boolean,unread:number,pic:number}
const sample=(who:number,body:string,when:string):Message=>({who,body,when})
const room=(id:number,peers:number[],name:string,pic:number,unread:number,posts:Message[]):Chat=>({id,peers,name,pic,unread,posts,muted:false})
const initial=[
 room(1,[2],'',0,1,[sample(0,'오늘 몇 시부터 만날까?','오후 1:20'),sample(2,'나 3시부터 가능해! ☀️','오후 1:24')]),
 room(2,[1,2,3],'토리 산책단',0,2,[sample(1,'이번 주말엔 어디 갈까?','오후 1:06'),sample(2,'토리도 올 거지?','오후 1:07'),sample(3,'강변 공원에서 만나요 🐾','오후 1:12')]),
 room(3,[5],'',1,0,[sample(5,'우리 여행 사진 보정 끝!','오전 11:42'),sample(0,'고마워, 집에서 볼게','오전 11:55')]),
 room(4,[4,5,6,7],'저녁 산책',1,0,[sample(5,'노을 예쁜 날에 같이 걸어요','오전 10:06')]),
 room(5,[6,7],'초록 수집가',2,0,[sample(7,'식물원 일찍 열더라','어제')]),
 room(6,[1],'',0,0,[sample(1,'추천한 책 읽었어?','어제')])
]
type Screen='home'|'list'|'profile'|'friends'|'edit'|'new'|'chat'|'manage'|'search'|'inside'|'records'|'leave'
const headers:Record<Screen,string>={home:'',list:'대화 목록',profile:'친구 프로필',friends:'친구 목록',edit:'대화 프로필 편집',new:'새 대화',chat:'',manage:'대화방 설정',search:'채팅 검색',inside:'대화 내용 검색',records:'내 대화',leave:'대화방 나가기'}
export default function Circle({variant:v}:{variant:number,os:'ios'|'android',slot:any}){
 const style=Object.fromEntries(Object.entries(specs[v].theme).map(([k,x])=>['--cq-'+k,x])) as CSSProperties
 const openFlow=useFlow()
 const [photo,choosePhoto]=useState<number>(),[picking,openPhotos]=useState(false)
 const resetPhoto=()=>{openPhotos(false);choosePhoto(undefined)}
 const [rooms,set]=useState(initial),[chosen,focus]=useState(1),[profile,select]=useState(0),[blocked,block]=useState<number[]>([])
 const [trail,path]=useState<Screen[]>(['home']),[q,find]=useState(''),[card,turn]=useState(0)
 const [me,rename]=useState({name:'여름',status:stats[0],icon:0}),[draft,edit]=useState(me)
 const [picks,pick]=useState<number[]>([]),[title,label]=useState(''),[body,type]=useState(''),[quote,reply]=useState('')
 const [log,record]=useState<string[]>([]),[target,seek]=useState(-1)
 const root=useRef<HTMLDivElement>(null),history=useRef<HTMLDivElement>(null),counter=useRef(10),composer=useRef<HTMLInputElement>(null)
 const page=trail.at(-1)!,current=rooms.find(r=>r.id===chosen),peers=names.slice(1).map((_,i)=>i+1)
 const groups=rooms.filter(r=>r.peers.length>1),selected=groups[card%groups.length],unread=rooms.reduce((sum,r)=>sum+(r.muted?0:r.unread),0)
 const who=(id:number)=>id?names[id]:me.name, status=(id:number)=>id?stats[id]:me.status
 const tag=(r:Chat)=>r.name||r.peers.map(who).join(', ')
 const last=(r:Chat)=>r.posts.slice().reverse().find(m=>!blocked.includes(m.who))?.body
 const disabled=(r:Chat)=>r.peers.length===1&&blocked.includes(r.peers[0])
 const face=(id:number)=><Face n={id||me.icon}/>
 const addLog=(s:string)=>record(a=>[s,...a])
 const push=(next:Screen)=>{if(next==='new'){pick([]);label('')}if(next==='search'||next==='inside'||next==='friends')find('');path(x=>[...x,next])}
 const back=()=>{path(x=>x.slice(0,-1));if(page==='chat'){reply('');type('');seek(-1);resetPhoto()}}
 const show=(id:number)=>{select(id);push('profile')}
 const open=(r:Chat,index=-1)=>{
   focus(r.id);seek(index);type('');reply('');resetPhoto()
   set(old=>old.map(x=>x.id===r.id?{...x,unread:0}:x))
   path(page==='inside'?['home','chat']:['home',...(page==='list'||page==='records'||page==='search'?[page]:[]),'chat'])
 }
 const make=(ids:number[],name='')=>{
   if(!ids.length)return
   const one=ids.length===1&&rooms.find(r=>r.peers.length===1&&r.peers[0]===ids[0])
   if(one){open(one);return}
   const r=room(counter.current++,ids,ids.length>1?name.trim():'',ids[0]%3,0,[])
   set(old=>[r,...old]);addLog(tag(r)+' 대화 시작');turn(0);open(r)
 }
 const send=()=>{
   if(!current||(!body.trim()&&photo===undefined)||disabled(current))return
   const msg:Message={who:0,body:body.trim()||'사진 · '+photoAlt[photo!],photo,when:new Date().toLocaleTimeString('ko-KR',{hour:'numeric',minute:'2-digit'}),quote}
   set([{...current,posts:[...current.posts,msg]},...rooms.filter(r=>r.id!==chosen)])
   type('');reply('');seek(-1);resetPhoto();composer.current?.focus()
 }
 const toggleBlock=()=>{
   block(a=>a.includes(profile)?a.filter(id=>id!==profile):[...a,profile]);addLog(who(profile)+(blocked.includes(profile)?' 차단 해제':' 차단'))
 }
 useLayoutEffect(()=>{root.current?.scrollTo(0,0)},[page])
 useLayoutEffect(()=>{
   const h=history.current
   if(!h||page!=='chat')return
   const dest=h.querySelector<HTMLElement>('[data-focus=true]')
   h.scrollTop=dest?dest.offsetTop-60:h.scrollHeight
 },[page,chosen,target,current?.posts.length,quote,picking])
 const origin=<button aria-label="뒤로" data-qa="back" onClick={back}><ArrowLeft size={22}/></button>
 const search=<button aria-label="채팅 검색" onClick={()=>push('search')}><Search size={21}/></button>
 const entry=<button data-my-record="" aria-label="내 메시지 기록" onClick={()=>push('records')}><History size={19}/></button>
 const create=<button className="cq-create" onClick={()=>push('new')} aria-label="새 대화"><SquarePen size={20}/>새 대화</button>
 const my=<button aria-label="내 대화 프로필" onClick={()=>show(0)}>{face(0)}<span>나</span></button>
 const hint=<div className="cq-hint">샘플 대화 · 이 창에서만 보이며 실제 전송되지 않아요.</div>
 const friend=(id:number,choose=false)=><button key={id} className="cq-friend" data-friend={id} disabled={choose&&blocked.includes(id)}
    onClick={()=>choose?pick(ids=>ids.includes(id)?ids.filter(i=>i!==id):[...ids,id]):show(id)}>
    {face(id)}<span>{who(id)}{id===0&&' · 나'}<small>{status(id)||'상태 메시지 없음'}</small></span>
    {blocked.includes(id)?<small>차단됨</small>:choose?<b aria-label={picks.includes(id)?'선택됨':'선택 안 됨'} className={picks.includes(id)?'cq-picked':''}><Check size={14}/></b>:<ChevronRight size={17}/>}
 </button>
 const row=(r:Chat,start=false)=><button key={r.id} className="cq-row" data-room={r.id} data-qa={start?'start':undefined} onClick={()=>open(r)}>
   {r.peers.length===1?face(r.peers[0]):<div className="cq-two">{r.peers.slice(0,2).map(i=><Face key={i} n={i}/>)}</div>}
   <span><strong>{tag(r)}{r.peers.length>1&&' · '+(r.peers.length+1)}</strong><small>{disabled(r)?'차단한 친구':last(r)||'첫 메시지를 보내 보세요.'}</small></span>
   <aside>{r.posts.at(-1)?.when}{r.muted?<BellOff size={13}/>:r.unread>0&&!disabled(r)?<b>{r.unread}</b>:null}</aside>
 </button>
 const brand=['토크림','궤도','모임 편지'][v]
 const head=<header className="cq-head"><strong>{v===0?<MessageCircle fill="currentColor"/>:v===1?<Orbit/>:<Mail/>}{brand}</strong>{search}{entry}<MyEntry/></header>
 const empty=<div className="cq-empty">아직 대화가 없어요.</div>
 const primary=<button data-qa={!rooms.length?'start':undefined} className="cq-primary" onClick={()=>push('new')}><Plus size={18}/>대화 만들기</button>
 const pageA=<>{head}<div className="cq-story">{my}{peers.slice(0,4).map(id=><button key={id} onClick={()=>show(id)}>{face(id)}<span>{who(id)}</span></button>)}</div>
   <div className="cq-title"><h2>대화 <em>{unread}</em></h2>{rooms.length?create:primary}</div>
   <div className="cq-scroll">{rooms.map((r,i)=>row(r,i===0))}{!rooms.length&&empty}</div>{hint}</>
 const pageB=<>{head}<h2>지금 누구와<br/>이야기할까요?</h2>
   <div className="cq-sky">{my}{peers.slice(0,6).map(id=><button className={'cq-m'+id} key={id} data-qa={id===1?'start':undefined} onClick={()=>show(id)}>{face(id)}<span>{who(id)}</span></button>)}</div>
   <div className="cq-drawer">{rooms.length?row(rooms[0]):empty}<div className="cq-title"><button onClick={()=>push('list')}>대화 목록 <ChevronRight size={15}/></button>{create}</div></div>
   {hint}</>
 const pageC=<>{head}<div className="cq-title"><h2>우리 모임</h2>{groups.length>1&&<div className="cq-steps">
   <button aria-label="이전 모임" onClick={()=>turn((card+groups.length-1)%groups.length)}><ChevronLeft size={18}/></button>
   {card%groups.length+1} / {groups.length}
   <button aria-label="다음 모임" onClick={()=>turn((card+1)%groups.length)}><ChevronRight size={18}/></button></div>}</div>
   {selected?<button data-qa="start" className="cq-cover" onClick={()=>open(selected)}>
    <img alt="" src={pics[selected.pic]} style={selected.pic===0?{objectPosition:'50% 25%'}:undefined}/><div><span className="cq-stack">{selected.peers.slice(0,4).map(i=><Face n={i} key={i}/>)}</span>
    <strong>{tag(selected)}</strong><small>{last(selected)||'모임 대화 시작하기'}</small><b><ArrowUpRight size={21}/></b></div>
   </button>:<button data-qa="start" className="cq-primary" onClick={()=>push('new')}>새 모임 만들기</button>}
   <div className="cq-title"><strong>개인 메시지</strong>{create}</div>
   <div className="cq-scroll">{rooms.filter(r=>r.peers.length===1).map(r=>row(r))}</div>{hint}</>
 const finder=(placeholder:string)=><label className="cq-find"><Search size={18}/><input value={q} aria-label={placeholder} placeholder={placeholder} onChange={e=>find(e.target.value)}/></label>
 const matches=(s:string)=>s.toLowerCase().includes(q.trim().toLowerCase())
 const results=(page==='inside'?(current?[current]:[]):rooms).flatMap(r=>[
   ...(page==='search'&&(matches(tag(r))||r.peers.some(id=>matches(who(id))))?[row(r)]:[]),
   ...(!q.trim()&&page!=='inside'?[]:r.posts.flatMap((m,i)=>!matches(m.body)||blocked.includes(m.who)?[]:[<button className="cq-result" key={r.id+'-'+i} onClick={()=>open(r,i)}><small>{tag(r)} · {who(m.who)}</small>{m.body}</button>]))
 ])
 const fmt=(s:string)=>s.slice(0,44)+(s.length>44?'…':'')
 const chat=current&&<div className="cq-current">
   <header className="cq-head">{origin}<button className="cq-room-name" onClick={()=>current.peers.length===1?show(current.peers[0]):push('manage')}>{tag(current)}</button>
    {!disabled(current)&&<button aria-label="영상 통화" data-flow="callLobby" onClick={()=>openFlow('callLobby',tag(current))}><Video size={20}/></button>}
    <button aria-label="대화 내용 검색" onClick={()=>push('inside')}><Search size={20}/></button><button aria-label="대화방 설정" onClick={()=>push('manage')}><MoreHorizontal size={22}/></button></header>
   {hint}<div className="cq-history" ref={history}>
   {current.posts.map((m,i)=>blocked.includes(m.who)?<div key={i} className="cq-hint">차단한 친구의 메시지</div>:<div className={'cq-post'+(m.who?'':' cq-mine')} key={i} data-focus={i===target}>
     <button aria-label={who(m.who)+' 프로필'} onClick={()=>show(m.who)}>{face(m.who)}</button>
     <section><small>{who(m.who)}</small><div>{m.quote&&<blockquote>{m.quote}</blockquote>}{m.photo!==undefined&&<img className="cq-pic" src={pics[m.photo]} alt={photoAlt[m.photo]}/>}{m.body}</div><small>{m.when}</small></section>
     <button aria-label="답장" onClick={()=>{reply(who(m.who)+' · '+fmt(m.body));composer.current?.focus()}}><Reply size={17}/></button>
   </div>)}
   {!current.posts.length&&<div className="cq-empty">첫 메시지를 남겨 보세요.</div>}</div>
   {quote&&<div className="cq-options"><small>{quote}</small><button aria-label="답장 취소" onClick={()=>reply('')}><X size={18}/></button></div>}
   {!disabled(current)&&picking&&<div className="cq-picker"><small>사진 선택 · 체험용 사진</small><div>{pics.map((src,i)=><button key={src} aria-label={photoAlt[i]} aria-pressed={i===photo} onClick={()=>choosePhoto(photo===i?undefined:i)}><img src={src} alt=""/>{photo===i&&<Check size={18}/>}</button>)}</div></div>}
   {disabled(current)?<button className="cq-primary" onClick={()=>show(current.peers[0])}>차단한 친구 보기</button>:<form onSubmit={e=>{e.preventDefault();send()}} className="cq-send">
     <button type="button" className="cq-photo" aria-label={picking?'사진 선택 취소':'사진 첨부'} aria-expanded={picking} onClick={()=>picking?resetPhoto():openPhotos(true)}>{picking?<X size={21}/>:<Image size={21}/>}</button>
     <input value={body} ref={composer} aria-label="메시지" placeholder="메시지 입력" onChange={e=>type(e.target.value)} onKeyDown={e=>{if(e.nativeEvent.isComposing&&e.key==='Enter')e.preventDefault()}}/>
     <button aria-label="보내기" disabled={!body.trim()&&photo===undefined}><ArrowUp size={22}/></button></form>}
 </div>
 const section=(dest:'friends'|'list'|'records'|'search')=>{
   if(page===dest)return
   find('');path(['home',dest])
 }
 useAppNav({
   visible:['home','list','friends','search','records'].includes(page),home:['대화','궤도','모임'][v],onHome:()=>path(['home']),my:false,
   tabs:[
     {label:'친구',icon:'users',active:page==='friends',go:()=>section('friends')},
     ...(v===0?[]:[{label:'채팅',icon:'chat',active:page==='list',go:()=>section('list')}]),
     {label:'검색',icon:'search',active:page==='search',go:()=>section('search')},
     {label:'내 대화',icon:'history',active:page==='records',go:()=>section('records')}
   ]
 })
 return <div className={'cq-root cq-v'+v} style={style} ref={root}>
   {page==='home'?<div className="cq-home">{[pageA,pageB,pageC][v]}</div>:page==='chat'?chat:<div className="cq-sheet">
    <header className="cq-head">{origin}<strong>{page==='profile'&&!profile?'내 대화 프로필':headers[page]}</strong></header>
    {page==='list'?<>{primary}{rooms.map(r=>row(r))}{!rooms.length&&empty}{hint}</>:page==='records'?<>
     <h3>내가 쓴 메시지</h3>{rooms.flatMap(r=>r.posts.filter(m=>!m.who)).length===0&&empty}
     {rooms.map(r=>{const own=r.posts.map((m,i)=>({m,i})).filter(x=>!x.m.who);return own.length?<div key={r.id}>{own.slice().reverse().map(({m,i})=><button className="cq-result" key={i} onClick={()=>open(r,i)}><small>{tag(r)} · {m.when}</small>{m.body}</button>)}</div>:null})}
     <h3>활동 기록</h3>{log.map((l,i)=><p key={i}>{l}</p>)}{!log.length&&<small>대화방과 친구 관리 내역이 여기에 남아요.</small>}{hint}
    </>:page==='friends'?<>
     {finder('친구 찾기')}{friend(0)}<h3>친구 {peers.length}</h3>{peers.filter(id=>matches(who(id))).map(id=>friend(id))}
    </>:page==='profile'?<>
     <div className="cq-profile">{face(profile)}<h2>{who(profile)}</h2><small>{status(profile)||'상태 메시지가 없어요.'}</small></div>
     {!profile?<button className="cq-primary" onClick={()=>{edit(me);push('edit')}}>대화 프로필 편집</button>:<>
       <button className="cq-primary" disabled={blocked.includes(profile)} onClick={()=>make([profile])}>1:1 대화</button>
       {!blocked.includes(profile)&&<FlowLink to="voice" label="음성 통화" subject={who(profile)}/>}
       <button className="cq-wide" onClick={toggleBlock}><LockKeyhole size={16}/>{blocked.includes(profile)?'차단 해제':'친구 차단'}</button>
       <small>차단하면 이 친구의 메시지를 가리고 개인 대화를 중지해요.</small></>}
    </>:page==='edit'?<>
      <div className="cq-profile">{faceFor(draft.icon)}</div>
      <div className="cq-icons">{Array.from({length:8},(_,i)=><button key={i} aria-pressed={draft.icon===i} aria-label={'아이콘 '+(i+1)} onClick={()=>edit({...draft,icon:i})}>{faceFor(i)}</button>)}</div>
      <label>대화 이름<input value={draft.name} onChange={e=>edit({...draft,name:e.target.value})}/></label>
      <label>상태 메시지<input value={draft.status} onChange={e=>edit({...draft,status:e.target.value})}/></label>
      <button className="cq-primary" disabled={!draft.name.trim()} onClick={()=>{rename({...draft,name:draft.name.trim()});addLog('대화 프로필 변경');back()}}>저장</button>
      <button className="cq-wide" onClick={back}>취소</button>
    </>:page==='new'?<>
      <small>한 명은 1:1, 두 명부터는 그룹 대화예요.</small>
      {picks.length>1&&<label>그룹 이름<input placeholder="선택 사항" value={title} onChange={e=>label(e.target.value)}/></label>}
      {peers.map(i=>friend(i,true))}
      <button className="cq-primary cq-confirm" disabled={!picks.length} onClick={()=>make(picks,title)}>대화 시작 · {picks.length}명</button>
    </>:page==='search'||page==='inside'?<>{finder(page==='search'?'채팅방, 친구, 메시지':'대화 내용')}{results.length?results:<div className="cq-empty">검색 결과가 없어요.</div>}</>:page==='manage'&&current?<>
       <h2>{tag(current)}</h2>
       <button className="cq-options" aria-label="방 알림" aria-pressed={!current.muted} onClick={()=>{set(rooms.map(r=>r.id===chosen?{...r,muted:!r.muted}:r));addLog(tag(current)+' 알림 '+(current.muted?'켜기':'끄기'))}}>
         {current.muted?<BellOff size={20}/>:<Bell size={20}/>}방 알림 <b>{current.muted?'꺼짐':'켜짐'}</b></button>
       <h3>참여자 {current.peers.length+1}</h3>{[0,...current.peers].map(i=>friend(i))}
       <button className="cq-wide" onClick={()=>push('leave')}><LogOut size={17}/>나가기</button>
    </>:current&&<><h2>{tag(current)}</h2><p>이 대화방의 메시지가 모두 지워져요. 나갈까요?</p>
      <button className="cq-primary" onClick={()=>{addLog(tag(current)+' 나감');set(rooms.filter(r=>r.id!==chosen));path(['home']);turn(0);type('');reply('')}}>나가기 확정</button><button className="cq-wide" onClick={back}>취소</button></>}
   </div>}
 </div>
}
function faceFor(i:number){return <Face n={i}/>}
