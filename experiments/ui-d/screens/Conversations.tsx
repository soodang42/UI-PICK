import {useLayoutEffect,useRef} from 'react'
import {Video,Phone,Sun,Shell,Cherry,Cat,Flower2,Sparkles,MessageCircle,UsersRound,Check,UserPlus,Bell,BellOff,ChevronRight,ArrowUp,Search,PenLine,Flag,Reply,AlertTriangle,LogOut,ImagePlus,Ban,ShieldCheck,LockKeyhole,MessageSquarePlus,Ellipsis,Plus} from 'lucide-react'
import {Hero,Line,Next,Choices,Done,type PageProps} from './Journeys'
import {Face} from './apps/circle/Face'
import sunset from './apps/night/art1.webp'
import sea from './assets/glass0.webp'
import dog from './assets/dog0.webp'
import park from './assets/green0.webp'
import path from './assets/dog1.webp'
import desk from './assets/cam0.webp'
import './conversations.css'

const av=[Sun,Shell,Cherry,Cat,Flower2,Sparkles],avNames=['햇살','조개','체리','고양이','꽃','별빛']
const media=[dog,sea,park,desk,path,sunset]
const people=['','민지','우진','채은','지안','다온','윤호','하늘','소이','유리','강현']
const mood=['','햇살 좋은 날','주말엔 바다','맛있는 커피를 찾아서','지금은 공부 중','전시 보러 가는 길','천천히 걷기','책에 푹 빠졌어요','휴식 중','내일도 맑음','아침 산책']
type Post={from:number,text:string,picture?:number,quote?:string,time:string}
type Room={id:number,users:number[],name:string,items:Post[],muted?:boolean,unread?:number}
const first:Room[]=[
 {id:1,name:'민지',users:[1],unread:1,items:[{from:1,text:'주말에 뭐 해?',time:'오후 2:11'},{from:0,text:'날씨 좋으면 공원 갈까?',time:'오후 2:13'},{from:1,text:'좋아! 토리도 데려갈게.',picture:0,time:'오후 2:14'}]},
 {id:2,name:'우리 동네 산책단',users:[2,3,4],unread:2,items:[{from:2,text:'새로 생긴 산책길 가자!',time:'오후 1:20'},{from:3,text:'토요일 4시 어때요?',time:'오후 1:45'}]},
 {id:3,name:'다온',users:[5],items:[{from:5,text:'오후에 전시 보러 갈래?',time:'오전 11:30'}]},
 {id:4,name:'작은 독서 모임',users:[3,4],items:[{from:3,text:'이번 주 책 정했어요.',time:'어제'}]}
]
const now=()=>new Date().toLocaleTimeString('ko-KR',{hour:'numeric',minute:'2-digit'})
export function Conversations(p:PageProps){
 const {page,v,go,back,root,data:d,set,notify}=p
 const alias=d.alias||'여름',pic=d.pic??0
 const friends:number[]=d.cvFriends??[1,2,3,4,5],banned:number[]=d.cvBlocked??[6]
 const friend:number=d.cvPerson??1,all:Room[]=d.cvRooms??first,room=all.find(r=>r.id===d.cvId)||all[0]||first[0]
 const picks:number[]=d.cvInvite??[],choice:number=d.cvIcon??pic
 const ii:number=d.cvIndex??(page==='report'?Math.max(0,room.items.findIndex(i=>i.from&&!banned.includes(i.from))):Math.max(0,room.items.length-1))
 const ref=room.items[ii]||first[0].items[2]
 const file:number=d.cvFile??0
 const query=(d.cvSearch||'').trim().toLowerCase()
 const match=(s:string)=>s.toLowerCase().includes(query)
 const profile=(id:number)=>{set({cvPerson:id});go('friend')}
 const saveRoom=(r:Room)=>set({cvRooms:[r,...all.filter(x=>x.id!==r.id)]})
 const muted=!!room.muted,locked=room.users.length===1&&banned.includes(room.users[0])
 const enter=(item:Room,index?:number)=>{
   saveRoom({...item,unread:0});set({cvId:item.id,cvDraft:'',cvIndex:index,cvFocus:index,cvReporting:false});go('talk')
 }
 const newRoom=(ids:number[])=>{
   if(!ids.length)return
   const r=ids.length===1&&all.find(m=>m.users.length===1&&m.users[0]===ids[0])
   enter(r||{id:Date.now(),users:ids,name:ids.length===1?people[ids[0]]:d.cvRoomName?.trim()||ids.map(i=>people[i]).join(', '),items:[]})
 }
 const invite=()=>{set({cvInvite:[],cvRoomName:''});go('invite')}
 const search=()=>{set({cvSearch:''});go('findChat')}
 const editMe=()=>{set({cvName:alias,cvIcon:pic,cvStatusDraft:d.cvStatus??''});go('editMe')}
 const send=(text:string,extra:Partial<Post>={})=>{
   if(locked||(!text.trim()&&extra.picture===undefined))return
   saveRoom({...room,items:[...room.items,{from:0,text:text.trim(),time:now(),...extra}]})
   set({cvId:room.id,cvDraft:'',cvFocus:undefined,cvIndex:undefined,cvReply:'',cvFailed:'',cvCaption:''})
   if(page!=='talk')root('talk')
 }
 const thread=useRef<HTMLDivElement>(null)
 useLayoutEffect(()=>{
   const el=thread.current
   if(!el||page!=='talk')return
   const row=el.querySelector<HTMLElement>('[data-highlight=true]')
   el.scrollTop=row?row.offsetTop-12:el.scrollHeight
 },[page,room.items.length,d.cvFocus])
 function icon(n:number,large=false){
   const Icon=av[n]||Sun
   return <span className={'cv-icon'+(large?' cv-big':'')}><Icon size={large?46:26} strokeWidth={1.55}/></span>
 }
 function person(i:number,selecting=false){
   const checked=picks.includes(i)
   return <button key={i} className="cv-person" aria-pressed={selecting?checked:undefined}
    onClick={()=>selecting?set({cvInvite:checked?picks.filter(n=>n!==i):[...picks,i]}):profile(i)}>
    <Face n={i}/><span><b>{people[i]}</b><small>{mood[i]}</small></span>{selecting?<i>{checked?<Check size={15}/>:null}</i>:<ChevronRight size={17}/>}
   </button>
 }
 function roomRow(r:Room){
   const last=r.items.filter(t=>!banned.includes(t.from)).at(-1)
   return <button className="cv-person" key={r.id} onClick={()=>enter(r)}>
    <div className={'cv-faces'+(r.users.length>1?' cv-double':'')}>{r.users.slice(0,2).map(i=><Face key={i} n={i}/>)}</div>
    <span><b>{r.name}</b><small>{last?.text||'첫 인사를 남겨 보세요.'}</small></span>
    <aside>{last?.time}{r.muted?<BellOff size={15}/>:r.unread?<em>{r.unread}</em>:null}</aside>
   </button>
 }
 const hint=<p className="cv-tip">가상 대화예요. 입력한 내용은 실제로 전송되지 않아요.</p>
 const self=<button className="cv-person cv-self" onClick={editMe}>{icon(pic)}<span><b>{alias} · 나</b><small>{d.cvStatus||'내 대화 프로필 편집'}</small></span><PenLine size={18}/></button>
 const qfield=(placeholder:string)=><label className="cv-query"><Search size={17}/><input value={d.cvSearch||''} placeholder={placeholder} aria-label={placeholder} onChange={e=>set({cvSearch:e.target.value})}/></label>
 const quote=<div className="cv-quote"><b>{ref.from?people[ref.from]:alias}</b><p>{ref.text}</p></div>
 const actions=(cancel=back)=><Next id="cancel" muted go={cancel}>취소</Next>
 const goRooms=()=>root(all.length?'rooms':'noRooms')
 const goUnsent=()=>{set({cvFailed:d.cvDraft?.trim()||'잠시 후에 다시 연락할게.'});go('unsent')}
 const visible=friends.filter(i=>!banned.includes(i))
 const pickable=visible.filter(i=>match(people[i]))
 const found=people.map((_,i)=>i).slice(1).filter(i=>!friends.includes(i)&&!banned.includes(i)&&match(people[i]))
 const mine=d.cvName??alias,desc=d.cvStatusDraft??d.cvStatus??''
 switch(page){
 case 'contacts':return <>
   {v===2?<div className="cv-banner"><img src={sunset} alt=""/>{self}</div>:<div className="j-card">{self}</div>}
   <div className="j-row"><h2>친구 {visible.length}</h2><button className="cv-link" onClick={()=>{set({cvSearch:''});go('addFriend')}}><UserPlus size={18}/> 친구 추가</button></div>
   {qfield('친구 이름 찾기')}
   <div className={v===0?'cv-tiles':'j-card'}>{pickable.map(i=>person(i))}</div>
   {!pickable.length&&<p className="j-sub">일치하는 친구가 없어요.</p>}
   <Line Icon={Ban} label="차단한 친구" value={String(banned.length)} go={()=>go('blocked')}/>
   <div className="j-foot"><Next go={goRooms}>대화 목록 보기</Next></div>
 </>
 case 'friend':return <>
   <div className="cv-friend"><img src={media[(friend+v)%6]} alt=""/><Face n={friend}/><h1>{people[friend]}</h1><p className="j-sub">{mood[friend]}</p></div>
   {banned.includes(friend)?<Next go={()=>{set({cvBlocked:banned.filter(n=>n!==friend)});notify('차단을 해제했어요.')}}>차단 해제</Next>:<>
    <Next go={()=>newRoom([friend])}>1:1 채팅 시작</Next>
    <div className="j-grid"><Line label="음성 통화" Icon={Phone} go={()=>{set({caller:people[friend]});go('voice')}}/><Line label="영상 통화" Icon={Video} go={()=>{set({caller:people[friend]});go('callLobby')}}/></div>
    <div className="j-card">
     {friends.includes(friend)?<Line label="그룹 대화 만들기" Icon={UsersRound} go={()=>{set({cvInvite:[friend],cvRoomName:''});go('invite')}}/>:
      <Line label="친구 추가" Icon={UserPlus} go={()=>{set({cvFriends:[friend,...friends]});notify('친구 목록에 추가했어요.')}}/>}
     <Line label="친구 차단" danger Icon={Ban} go={()=>go('block')}/>
    </div>
   </>}{hint}
 </>
 case 'editMe':return <>
   <button className="cv-photo" onClick={()=>{set({cvPreview:choice});go('changeAvatar')}}>{icon(choice,true)}<span><PenLine size={15}/>아이콘 바꾸기</span></button>
   <label className="j-field">이름<input value={mine} maxLength={16} onChange={e=>set({cvName:e.target.value})}/></label>
   <label className="j-field">상태 메시지<input value={desc} placeholder="오늘의 기분을 한 줄로" onChange={e=>set({cvStatusDraft:e.target.value})}/></label>
   <p className="j-sub">이름과 아이콘은 마이페이지에도 반영돼요.</p>
   <div className="j-foot"><Next disabled={!mine.trim()} go={()=>{set({alias:mine.trim(),pic:choice,cvStatus:desc.trim(),profileSaved:true,cvSearch:''});root('contacts');notify('프로필을 저장했어요.')}}>저장</Next>{actions()}</div>
 </>
 case 'changeAvatar':return <>
   <Hero>나를 닮은 아이콘</Hero>
   <div className="cv-focus">{icon(d.cvPreview??choice,true)}</div>
   <div className="cv-grid">{av.map((_,i)=><button key={i} aria-pressed={i===(d.cvPreview??choice)} onClick={()=>set({cvPreview:i})}>{icon(i)}{avNames[i]}</button>)}</div>
   <div className="j-foot"><Next go={()=>{set({cvIcon:d.cvPreview??choice,cvPreview:undefined});go('editMe')}}>이 아이콘 선택</Next>{actions(()=>{set({cvPreview:undefined});back()})}</div>
 </>
 case 'addFriend':return <>
   <Hero Icon={UserPlus} caption="이름을 찾고 프로필에서 친구로 추가해요.">새로운 친구 찾기</Hero>
   {qfield('이름으로 찾기')}<div className="j-card">{found.map(i=>person(i))}</div>
   {!found.length&&<p className="j-sub">새로 추가할 친구가 없어요.</p>}
   <Next muted go={()=>{set({cvSearch:''});root('contacts')}}>친구 목록 보기</Next>
 </>
 case 'invite':return <>
   <Hero Icon={UsersRound} caption="두 명 이상 고르면 그룹 대화가 열려요.">누구와 대화할까요?</Hero>
   {picks.length>1&&<label className="j-field">그룹 이름<input value={d.cvRoomName||''} placeholder="선택 사항" onChange={e=>set({cvRoomName:e.target.value})}/></label>}
   <div className="j-card">{visible.map(i=>person(i,true))}</div>
   {!visible.length&&<Line label="친구 찾기" Icon={UserPlus} go={()=>go('addFriend')}/>}
   <div className="j-foot"><Next disabled={!picks.length} go={()=>newRoom(picks)}>대화 시작 · {picks.length}명</Next></div>
 </>
 case 'block':return <>
   <div className="cv-focus"><Face n={friend}/></div>
   <Hero Icon={Ban} caption="개인 채팅을 중지하고 그룹 안에서 이 친구의 메시지를 가려요.">{people[friend]}님을 차단할까요?</Hero>
   <div className="j-foot"><Next warn go={()=>{set({cvBlocked:Array.from(new Set([...banned,friend]))});root('blocked');notify('차단했어요.')}}>차단하기</Next>{actions()}</div>
 </>
 case 'blocked':return <>
   <Hero label={'총 '+banned.length+'명'} Icon={LockKeyhole} caption="프로필을 열어 다시 대화할 수 있도록 차단을 풀 수 있어요.">차단한 친구</Hero>
   {banned.length?<div className="j-card">{banned.map(i=>person(i))}</div>:<p className="j-sub">차단한 친구가 없어요.</p>}
   <Next muted go={()=>root('contacts')}>친구 목록 보기</Next>
 </>
 case 'rooms':{
   const filter=d.cvFilter||0
   const shown=all.filter(r=>filter===0||(filter===1?r.users.length===1:r.users.length>1))
   return <>
    {v===2&&all.length>0&&<button className="cv-feature" onClick={()=>enter(all[0])}><img src={park} alt=""/><span>최근 대화<b>{all[0].name}</b></span></button>}
    <div className="j-row"><h1>내 대화</h1><button aria-label="채팅 검색" className="j-icon" onClick={search}><Search size={19}/></button></div>
    {v===0&&<div className="cv-strip">{visible.slice(0,5).map(i=><button key={i} onClick={()=>profile(i)}><Face n={i}/>{people[i]}</button>)}</div>}
    <Choices items={['전체','1:1','그룹']} selected={filter} change={i=>set({cvFilter:i})}/>
    {shown.length?<div className="j-card">{shown.map(roomRow)}</div>:<p className="j-sub">이곳에는 아직 대화가 없어요.</p>}
    <div className="j-foot"><Next go={invite}><MessageSquarePlus size={18}/>새 채팅</Next><Next muted go={()=>{set({cvSearch:''});go('contacts')}}>친구 목록</Next></div>
   </>
 }
 case 'talk':return <>
   <div className="j-row"><button className="cv-name" onClick={()=>room.users.length===1?profile(room.users[0]):go('roomOptions')}>{room.name}<ChevronRight size={18}/></button>
    <button className="j-icon" aria-label="영상 통화" onClick={()=>{set({caller:room.name});go('callLobby')}}><Video size={18}/></button>
    <button className="j-icon" aria-label="채팅 검색" onClick={search}><Search size={18}/></button>
    <button className="j-icon" aria-label="채팅방 설정" onClick={()=>go('roomOptions')}><Ellipsis size={21}/></button></div>
   {hint}
   {v===2&&<div className="cv-ribbon"><span>오늘</span><i/><button onClick={search}>대화 모아보기</button></div>}
   <div className="cv-log" ref={thread}>
    {!room.items.length&&<p className="j-note">첫 메시지로 인사해 보세요.</p>}
    {room.items.map((m,i)=>banned.includes(m.from)?<p key={i} className="cv-tip">차단한 메시지</p>:<div className={'cv-msg'+(m.from?'':' cv-me')} data-highlight={d.cvFocus===i} key={i}>
      <button aria-label="프로필 열기" onClick={()=>m.from?profile(m.from):editMe()}>{m.from?<Face n={m.from}/>:icon(pic)}</button>
      <div><small>{m.from?people[m.from]:alias}</small>
       <section>{m.quote&&<blockquote>{m.quote}</blockquote>}{m.picture!==undefined&&<img src={media[m.picture]} alt="첨부"/>}{m.text}</section>
       <small>{m.time}</small>
      </div>
      <button className="cv-re" aria-label="답장" disabled={locked} onClick={()=>{set({cvIndex:i,cvReply:''});go('reply')}}><Reply size={17}/></button>
    </div>)}
   </div>
   {locked?<Next go={()=>profile(room.users[0])}>차단한 친구 보기</Next>:<>
    <form className="cv-composer" onSubmit={e=>{e.preventDefault();send(d.cvDraft||'')}}>
     <button type="button" aria-label="사진 첨부" onClick={()=>go('attach')}><ImagePlus size={21}/></button>
     <input aria-label="메시지" value={d.cvDraft||''} placeholder="메시지" onChange={e=>set({cvDraft:e.target.value})}/>
     <button disabled={!d.cvDraft?.trim()} aria-label="전송"><ArrowUp size={19}/></button>
    </form>
    <button className="cv-sim" onClick={goUnsent}>전송 실패 상황 보기</button>
   </>}
 </>
 case 'reply':return <>
   <Hero Icon={Reply}>이 메시지에 답장</Hero>{quote}
   <label className="j-field">내 답장<textarea rows={4} value={d.cvReply||''} placeholder="답장을 입력해 주세요." onChange={e=>set({cvReply:e.target.value})}/></label>
   {hint}<div className="j-foot"><Next disabled={!d.cvReply?.trim()||locked} go={()=>send(d.cvReply,{quote:ref.text})}>답장 보내기</Next>{actions()}</div>
 </>
 case 'attach':return <>
   <Hero Icon={ImagePlus} caption="샘플 사진 중 한 장을 골라요.">어떤 사진을 보낼까요?</Hero>
   <div className="cv-grid">{media.map((src,i)=><button key={i} aria-label={'사진 '+(i+1)} aria-pressed={file===i} onClick={()=>set({cvFile:i})}><img src={src} alt=""/>{file===i&&<Check size={19}/>}</button>)}</div>
   <label className="j-field">설명<input placeholder="함께 보낼 문장" value={d.cvCaption||''} onChange={e=>set({cvCaption:e.target.value})}/></label>
   {hint}<div className="j-foot"><Next disabled={locked} go={()=>send(d.cvCaption||'사진',{picture:file})}>사진 보내기</Next>{actions()}</div>
 </>
 case 'unsent':return <>
   <Hero Icon={AlertTriangle} caption="보내지 못한 메시지를 확인하고 다시 시도해 보세요.">전송하지 못했어요.</Hero>
   <label className="j-field">메시지<textarea rows={4} value={d.cvFailed??'잠시 후에 다시 연락할게.'} onChange={e=>set({cvFailed:e.target.value})}/></label>
   {hint}<div className="j-foot"><Next disabled={locked||d.cvFailed?.trim()===''} go={()=>{send(d.cvFailed??'잠시 후에 다시 연락할게.');notify('다시 보냈어요.')}}>다시 보내기</Next>
   <Next muted go={()=>{set({cvDraft:'',cvFailed:undefined});root('talk')}}>메시지 삭제</Next></div>
 </>
 case 'findChat':{
   const hits=all.flatMap(r=>r.items.map((m,i)=>({r,m,i})).filter(({m})=>!banned.includes(m.from)&&(match(m.text)||match(r.name))))
   return <>
    {qfield('대화방 이름 또는 메시지 검색')}
    <h2>검색 결과 {hits.length}개</h2>
    {hits.length?<div className="j-card">{hits.map(({r,m,i})=><Line key={r.id+'-'+i} label={r.name} desc={m.text} go={()=>enter(r,i)}/>)}</div>:<p>일치하는 메시지가 없어요.</p>}
   </>
 }
 case 'roomOptions':return <>
   <Hero Icon={MessageCircle} caption={'대화 상대 '+room.users.length+'명'}>{room.name}</Hero>
   <div className="j-card">
    <Line Icon={muted?BellOff:Bell} label="채팅 알림" value={muted?'꺼짐':'켜짐'} go={()=>{saveRoom({...room,muted:!muted});notify(muted?'알림을 켰어요.':'알림을 껐어요.')}}/>
    <Line Icon={Search} label="채팅 검색" go={search}/>
   </div>
   <div className="j-card">{room.users.map(i=>person(i))}</div>
   <div className="j-card"><Line Icon={Flag} label="메시지 신고" disabled={!room.items.some(m=>m.from&&!banned.includes(m.from))} go={()=>{set({cvIndex:room.items.findIndex(m=>m.from&&!banned.includes(m.from)),cvReporting:false});go('report')}}/>
    <Line Icon={LogOut} danger label="채팅방 나가기" go={()=>go('leave')}/></div>
 </>
 case 'report':return d.cvReporting?<Done title="신고 내용을 확인했어요." caption="샘플 신고로 실제 접수되지 않았어요." Icon={ShieldCheck}><Next go={()=>{set({cvReporting:false});root('talk')}}>대화방으로</Next></Done>:<>
    <Hero Icon={Flag}>신고할 메시지</Hero>{quote}
    {room.items.filter(m=>m.from&&!banned.includes(m.from)).length>1&&<label className="j-field">메시지 선택<select value={ii} onChange={e=>set({cvIndex:+e.target.value})}>{room.items.map((m,i)=>m.from&&!banned.includes(m.from)?<option value={i} key={i}>{m.text.slice(0,24)}</option>:null)}</select></label>}
    <Choices items={['스팸','괴롭힘','부적절한 내용']} selected={d.cvWhy??0} change={i=>set({cvWhy:i})}/>
    <label className="j-field">추가 설명<textarea rows={3} value={d.cvReason||''} onChange={e=>set({cvReason:e.target.value})}/></label>
    <div className="j-foot"><Next go={()=>set({cvReporting:true})}>신고 내용 확인</Next>{actions()}</div>
 </>
 case 'leave':return <>
   <Hero Icon={LogOut} label={room.name} caption="이 대화방과 메시지가 내 목록에서 사라져요.">채팅방에서 나갈까요?</Hero>
   <div className="j-foot"><Next warn go={()=>{const list=all.filter(r=>r.id!==room.id);set({cvRooms:list,cvId:list[0]?.id,cvFilter:0});root(list.length?'rooms':'noRooms');notify('대화방을 나왔어요.')}}>나가기</Next>{actions()}</div>
 </>
 case 'noRooms':return <Done title="아직 대화가 없어요." caption="이야기를 나누고 싶은 친구를 골라 보세요." Icon={MessageCircle}>
  <div className="cv-strip">{visible.slice(0,4).map(i=><button key={i} onClick={()=>profile(i)}><Face n={i}/>{people[i]}</button>)}</div>
  <Next go={()=>{set({cvRooms:[],cvInvite:[],cvRoomName:''});go('invite')}}><Plus size={18}/>첫 대화 시작</Next>
 </Done>
 }
}
