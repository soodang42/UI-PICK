import {createContext,useContext,useLayoutEffect,useRef,useState,useSyncExternalStore} from 'react'
import type {CSSProperties, ReactNode} from 'react'
import {ArrowLeft,ArrowUp,ArrowUpRight,Bell,BellOff,Bookmark,Check,CheckCheck,ChevronRight,Clock3,Coffee,Eye,MessageCircle,MessageSquareText,Pencil,Pin,RotateCcw,Search,Settings,ShieldCheck,Sparkles,UserRound,X} from 'lucide-react'
import type {BlockProps} from '../shared'
import {photoNames,photos,useCards} from '../photos'
import type {Project,El} from '../../types'
import {art,contrast} from '../../visual'
import {content} from '../../data'
import './social.css'
import {filterLabels,summaryLabel} from './inbox'
import {accountParts,activityParts,headerParts,menuLayers,photoApp,preferenceNames,preferenceParts} from './menuLayers'

type Text={mine:boolean;body:string}
type State={
  active:number;tab:number;search:boolean;query:string;pins:number[];unread:number[]
  messages:Text[][];draft:string[];waiting:number[]
  nickname:string;avatar:number;preferences:boolean[]
}
type Store={get:()=>State;update:(patch:Partial<State>)=>void;reset:()=>void;subscribe:(fn:()=>void)=>()=>void;generation:number}
const stores=new Map<string,Store>()
const toggle=(items:number[],i:number)=>items.includes(i)?items.filter(n=>n!==i):[...items,i]
const withEntry=<T,>(items:T[],index:number,value:T)=>items.map((x,i)=>i===index?value:x)
function contacts(p:Project){
  if(photoApp(p))return [
    {name:'달빛수집가',initial:['안녕하세요! 블루아워 포카 교환하실래요?','네! 카드 상태가 궁금해요.','개봉하자마자 슬리브에 넣었어요. 찍힘도 없어요!'],time:'09:41'},
    {name:'별사탕',initial:['앨범 포카만 찾으세요?','네, 이번 앨범을 모으고 있어요.','저도 블루아워 모으고 있어요!'],time:'09:20'},
    {name:'윤슬',initial:['우편 교환도 괜찮을까요?','포장은 어떻게 하세요?','단단한 탑로더에 넣어 드려요.'],time:'어제'},
    {name:'구름콩',initial:['어느 버전 찾으세요?','첫 번째 버전이요!','앨범 1집 포카 한 장 있어요.'],time:'월요일'},
    {name:'포도',initial:['포카 앨범 예쁘네요!','직접 꾸몄어요.','한 장씩 모으는 재미가 있죠!'],time:'금요일'}
  ]
  const first={
    pet:['안녕하세요! 어떤 미용을 원하세요?','전체 미용으로 부탁드려요.','네, 아이가 편하게 받을 수 있도록 준비할게요.'],
    book:['책에 대해 궁금한 점이 있나요?','책 상태가 어떤가요?','깨끗하게 보관했고 필기한 곳도 없어요.'],
    study:['영어 스터디에 관심 있으세요?','처음이어도 괜찮을까요?','물론이죠! 첫 모임에서 같이 정해 봐요.'],
    cafe:['어떤 자리를 찾으세요?','조용한 곳이면 좋겠어요.','창가 안쪽 자리를 추천해요.'],
    other:['안녕하세요! 무엇을 도와드릴까요?','이용 방법을 알려 주세요.','상세 화면에서 옵션을 골라 주세요.']
  }[p.kind]
  return [
    {name:p.name,initial:first,time:'09:41'},
    {name:'이하늘',initial:['이번 주에 시간 괜찮으세요?','네, 금요일은 어때요?','좋아요! 금요일에 만나요.'],time:'09:20'},
    {name:'윤슬',initial:['어떤 게 제일 좋았어요?','두 번째가 가장 좋았어요.','추천 고마워요. 참고할게요!'],time:'어제'},
    {name:'도담',initial:['이 내용도 확인 부탁드려요.','확인했어요!','궁금한 점은 언제든 물어보세요.'],time:'월요일'},
    {name:'한결',initial:['시간을 조금 늦춰도 될까요?','네, 괜찮아요.','고맙습니다. 이따 봬요.'],time:'금요일'}
  ]
}
function seed(p:Project):State{
  const peers=contacts(p)
  return {active:0,tab:0,search:false,query:'',pins:[0],unread:[0,2],nickname:'소담',avatar:1,
    messages:peers.map(peer=>peer.initial.map((body,i)=>({body,mine:i===1}))),draft:peers.map(()=>''),waiting:peers.map(()=>0),preferences:[true,true,true,false]}
}
function session(p:Project){
  const key=p.id+'-'+(photoApp(p)?'photocard':p.kind)
  const existing=stores.get(key)
  if(existing)return existing
  let value=seed(p)
  const listeners=new Set<()=>void>()
  const store:Store={
    generation:0,get:()=>value,
    subscribe(fn){listeners.add(fn);return()=>{listeners.delete(fn)}},
    update(patch){value={...value,...patch};listeners.forEach(fn=>fn())},
    reset(){store.generation++;store.update(seed(p))}
  }
  stores.set(key,store)
  return store
}
function answer(p:Project,body:string){
  if(photoApp(p)){
    if(/가격|얼마|금액|비용|판매|구매/.test(body))return '판매보다 같은 앨범 포카끼리 한 장씩 교환하고 싶어요.'
    if(/하자|상태|찍힘|기스|흠집|스크래치/.test(body))return '모서리도 깨끗하고 앞뒷면에 눈에 띄는 흠집은 없어요.'
    if(/포장|슬리브|탑로더/.test(body))return '슬리브에 넣고 탑로더로 한 번 더 보호해요.'
    if(/우편|배송|택배|준등기|방법/.test(body))return '직거래와 우편 교환 모두 괜찮아요. 교환 제안에서 골라 주세요!'
    if(/주소|연락처|번호/.test(body))return '여기는 교환을 연습하는 대화예요. 실제 연락처나 주소는 적지 않아도 돼요.'
    if(/언제|시간|일정|장소|어디|위치/.test(body))return '이번 주말 팬 모임에서 직접 교환하는 건 어때요?'
    if(/고마|감사/.test(body))return '저도 고마워요! 예쁜 포카 많이 모으세요.'
    return '블루아워 앨범 포카를 모으고 있어요. 카드 상태나 교환 방법을 물어보세요!'
  }
  const d=content[p.kind],b=p.booking
  if(/가격|얼마|금액|비용/.test(body))return '안내된 금액은 '+d.price+'입니다.'
  if(/시간|언제|날짜|일정/.test(body))return '일정은 '+(b?b.date+' '+b.time:d.info)+' 기준이에요.'
  if(/어디|위치|장소/.test(body))return p.kind==='book'?'학생회관 앞에서 만나요.':'장소는 상세 화면에서 확인해 주세요.'
  if(/고마|감사/.test(body))return '저도 고마워요. 좋은 하루 보내세요!'
  return '메시지 확인했어요. 다른 궁금한 점도 편하게 물어보세요.'
}
function send(p:Project,store:Store,body:string){
  const text=body.trim().slice(0,220)
  if(!text)return
  const s=store.get(),i=s.active,generation=store.generation
  store.update({messages:withEntry(s.messages,i,[...s.messages[i],{mine:true,body:text}]),
    draft:withEntry(s.draft,i,''),waiting:withEntry(s.waiting,i,s.waiting[i]+1)})
  window.setTimeout(()=>{
    if(generation!==store.generation)return
    const now=store.get()
    store.update({
      messages:withEntry(now.messages,i,[...now.messages[i],{mine:false,body:answer(p,text)}]),
      waiting:withEntry(now.waiting,i,Math.max(0,now.waiting[i]-1)),
      unread:now.active!==i&&now.preferences[0]&&!now.unread.includes(i)?[...now.unread,i]:now.unread
    })
  },760)
}
export function socialBlocks(p:Project,kind:string,v:number):El[]{
  const name=kind.replace(/^app-/,'')
  const block=(part:string,label:string,target?:string):El=>{
    const type='app-'+name+'-'+part
    return {id:type+'-'+crypto.randomUUID(),type,variant:String(v),label,action:target?'navigate':'demo',...(target?{target}:{})}
  }
  if(name==='inbox')return [
    block('heading','메시지'),
    ...(v===2?[block('summary',summaryLabel)]:[]),
    block('filterbar',v===0?'최근 대화':'전체'),block('threads','대화 목록','app-chat')
  ]
  if(name==='chat'&&photoApp(p))return [block('heading',contacts(p)[0].name,'app-inbox'),block('topic','Blue Hour · 포토카드','app-carddetail'),block('messages','교환 메시지 보내기')]
  if(name==='chat')return [block('heading',p.name,'app-inbox'),block('topic',content[p.kind].item,'home'),block('messages','메시지 보내기')]
  if(name==='my')return [block('heading','마이페이지','app-settings'),block('identity','소담'),block('links',photoApp(p)?'나의 포토카드':'내 활동',photoApp(p)?'app-exchanges':'records'),block('more','계정 설정','app-settings')].flatMap(el=>menuLayers(p,el,()=>crypto.randomUUID()))
  if(name==='settings')return [block('heading','설정','app-my'),block('account','내 프로필','app-my'),block('switches','대화 환경'),block('reset','체험 정보 초기화')].flatMap(el=>menuLayers(p,el,()=>crypto.randomUUID()))
  return []
}

const faces=[
  ['#dcecff','#526bad','#f0bb92'],['#ffe4c6','#673d26','#ffd3a4'],['#d1ede4','#352f45','#e6aa85'],
  ['#edf0a8','#915621','#ffdcb8'],['#fcd8dc','#283850','#ab7256'],['#c2daff','#655546','#ebbc98']
]
function Portrait({i,p}:{i:number;p:Project}){
  if(photoApp(p))return <img className="so-face so-photo" alt="" draggable={false} src={photos[i%photos.length]}/>
  if(i===0)return <span className="so-art">{p.kind==='cafe'?<Coffee size={23}/>:<img alt="" src={art(p.kind)} draggable={false}/>}</span>
  const [bg,hair,skin]=faces[i%faces.length]
  return <svg className="so-face" aria-hidden="true" viewBox="0 0 64 64">
    <rect width="64" height="64" fill={bg}/>
    {i%2>0&&<circle cx="40" cy="15" r="9" fill={hair}/>}
    <path d="M12 65Q13 46 32 46T52 65" fill={['#637cdc','#45827d','#de7651','#38373d','#567ed3','#f2cd45'][i%6]}/>
    <path d="M11 39 Q7 6 31 7 Q56 6 53 40 Q45 47 11 39" fill={hair}/>
    <ellipse cx="32" cy="32" rx="18" ry="18" fill={skin}/>
    <path d={i%2?'M14 31Q8 12 29 9T51 31Q37 26 34 16Q27 28 14 31':'M13 28Q12 11 32 10T52 29L45 28L39 21L40 28L29 27L26 20L25 27Z'} fill={hair}/>
    <g fill="#292129"><ellipse cx="25" cy="33" rx="1.6" ry="2.2"/><ellipse cx="39" cy="33" rx="1.6" ry="2.2"/></g>
    <path d="M28 40Q32 44 36 40" stroke="#723f36" fill="none" strokeWidth="1.6" strokeLinecap="round"/>
    {i===2&&<g fill="none" stroke="#322832" strokeWidth="1.5"><circle cx="25" cy="33" r="6"/><circle cx="39" cy="33" r="6"/></g>}
    {i===3&&<path d="M10 22Q13 3 35 6Q51 8 52 21L57 24H10" fill="#ed7840"/>}
    {i===4&&<path d="M14 26Q14 12 30 12Q49 11 51 27" stroke="#fcbd5f" strokeWidth="4" fill="none"/>}
  </svg>
}
function CardTopic({p,title,open}:{p:Project;title:ReactNode;open:()=>void}){
  const {index,hearted}=useCards(p)
  return <button className="so-topic-row" onClick={open}>
    <img src={photos[index]} alt="" className="so-card-photo" draggable={false}/>
    <span>{title}<small>{photoNames[index]} · No. {String(index+1).padStart(2,'0')} · {hearted.includes(index)?'관심 카드':'앨범 포카'}</small></span>
    <ArrowUpRight size={16}/>
  </button>
}
function Ornament(){
  return <svg className="so-ornament" viewBox="0 0 140 110" aria-hidden="true">
    <path d="M4 80Q28 6 76 28T132 8M-14 104Q38 33 80 47T144 30" stroke="currentColor" strokeWidth="1.3" fill="none" opacity=".65"/>
    <path d="M82 7L87 23L102 27L87 31L82 47L78 31L62 27L78 23Z" fill="#ffda62"/>
    <circle cx="108" cy="70" r="24" fill="#d7f777"/>
    <path d="M98 72Q109 87 119 68M101 61V66M112 60V65" stroke="#272d39" strokeWidth="3" strokeLinecap="round" fill="none"/>
  </svg>
}
const preferenceIcons=[Bell,Eye,MessageSquareText,ShieldCheck]
const activityIcons=[Clock3,Bookmark,MessageCircle]
function Chat({p,store,s,live,label}:{p:Project;store:Store;s:State;live:boolean;label:string}){
  const i=s.active,messages=s.messages[i],draft=s.draft[i]
  const scroll=useRef<HTMLDivElement>(null)
  useLayoutEffect(()=>{const area=scroll.current;if(area)area.scrollTop=area.scrollHeight},[messages,s.waiting[i]])
  return <div className="so-room">
    <div className="so-history" role="log" aria-live="polite" ref={scroll}>
      <span className="so-day">오늘 · 가상 대화</span>
      {messages.map((m,j)=><div className={'so-message'+(m.mine?' own':'')} key={j}>
        {!m.mine?<Portrait p={p} i={i}/>:<CheckCheck size={13}/>}
        <div>{m.body}</div>
      </div>)}
      {!!s.waiting[i]&&<span className="so-typing" aria-label="답변 작성 중"><i/><i/><i/></span>}
    </div>
    {s.preferences[2]&&<div className="so-replies">
      {(photoApp(p)?['카드 상태','교환 방법','포장 문의']:['시간 문의','가격 문의','감사해요']).map(q=><button key={q} onClick={()=>{if(live)send(p,store,q)}}>{q}</button>)}
    </div>}
    <div className="so-entry"><input value={draft} maxLength={220} aria-label={label} placeholder={label} autoComplete="off"
      onChange={e=>store.update({draft:withEntry(s.draft,i,e.target.value)})}
      onKeyDown={e=>{if(live&&e.key==='Enter'&&!e.nativeEvent.isComposing){e.preventDefault();send(p,store,draft)}}}/>
      <button aria-label="메시지 전송" disabled={!draft.trim()} onClick={()=>{if(live)send(p,store,draft)}}><ArrowUp size={17}/></button>
    </div>
  </div>
}

const EditProfile=createContext<(()=>void)|undefined>(undefined)

function displayName(p:Project,s:State){
  const name=p.screens.find(screen=>screen.id==='app-my')?.elements.find(el=>el.type==='app-my-nickname')?.label
  return s.nickname==='소담'?name??s.nickname:s.nickname
}

function ProfileForm({p,info,close}:{p:Project;info:(text:string)=>void;close:()=>void}){
  const store=session(p)
  const [name,rename]=useState(()=>displayName(p,store.get()).slice(0,12))
  const [avatar,setAvatar]=useState(()=>store.get().avatar)
  return <div className="so-edit">
      <div>{[1,2,3,4,5].map(i=><button key={i} aria-label={'프로필 그림 '+i} aria-pressed={avatar===i} onClick={()=>setAvatar(i)}><Portrait p={p} i={i}/></button>)}</div>
      <input aria-label="체험 닉네임" value={name} placeholder="닉네임 12자 이내" maxLength={12} autoComplete="off" onChange={e=>rename(e.target.value)}/>
      <div><button onClick={close}>취소</button><button disabled={!name.trim()} onClick={()=>{store.update({nickname:name.trim(),avatar});close();info('체험 프로필을 저장했어요.')}}>저장</button></div>
    </div>
}

export function ProfileSection({p,variant,live,info,children}:{p:Project;variant?:string;live:boolean;info:(text:string)=>void;children:ReactNode}){
  const [editing,edit]=useState(false)
  const wrap=(node:ReactNode)=><div className={'so so-my so-identity so-v'+(variant||'0')}>{node}</div>
  if(live&&editing)return wrap(<ProfileForm p={p} info={info} close={()=>edit(false)}/>)
  return wrap(<EditProfile.Provider value={()=>edit(true)}>
    <div className="so-bio so-profile">{children}{variant==='2'&&<Ornament/>}</div>
  </EditProfile.Provider>)
}

export function SocialBlock({p,el,live,go,info}:BlockProps){
  const openProfile=useContext(EditProfile)
  const store=session(p)
  const s=useSyncExternalStore(store.subscribe,store.get,store.get)
  const peers=contacts(p),v=Number(el.variant)||0
  const [,kind,part]=el.type.split('-')
  const [editing,edit]=useState(false)
  const current=s.active
  const style=el.style||{}
  const overrides:CSSProperties={
    background:style.bg,color:style.color,fontFamily:style.font||p.design.font,padding:style.pad,
    letterSpacing:style.tracking,textAlign:style.align,borderRadius:style.radius,minHeight:style.height,
    boxShadow:style.shadow?'0 5px 16px #11182720':undefined
  }
  const title=(label=el.label)=><b className="so-title" data-edit-label={label===el.label?'label':undefined} style={{fontSize:style.size,fontWeight:style.weight}}>{label}</b>
  const wrap=(node:ReactNode)=><div inert={!live} className={'so so-'+kind+' so-'+part+' so-v'+v} style={overrides}
    onClick={e=>{if(live)e.stopPropagation()}}>{node}</div>
  const jump=(to:string)=>{if(live)go(to)}
  function openChat(i:number){
    store.update({active:i,unread:s.unread.filter(n=>n!==i)})
    jump(el.target||'app-chat')
  }
  const icon=(label:string,child:ReactNode,fn:()=>void)=><button className="so-icon" aria-label={label} onClick={fn}>{child}</button>
  const togglePref=(i:number)=>{
    const on=!s.preferences[i]
    store.update({preferences:withEntry(s.preferences,i,on)})
    info((kind==='settings'&&el.label||preferenceNames[i])+(on?' 켜짐':' 꺼짐'))
  }
  const back=icon('뒤로 가기',<ArrowLeft size={19}/>,()=>jump(el.target||(kind==='chat'?'app-inbox':'app-my')))
  if(part==='heading'){
    if(kind==='chat')return wrap(<div className="so-head">
      {back}<Portrait p={p} i={current}/>
      <span>{title(current===0?el.label:peers[current].name)}<small><i/>체험 계정</small></span>
      {icon(s.preferences[0]?'알림 끄기':'알림 켜기',s.preferences[0]?<Bell size={18}/>:<BellOff size={18}/>,()=>togglePref(0))}
    </div>)
    const inbox=kind==='inbox'
    return wrap(<>
      {v===1&&<div className="so-eyebrow">{inbox?'INBOX':'PREFERENCES'}<i/>0{inbox?1:3}</div>}
      <div className="so-head">
        {!inbox&&back}
        {title()}
        {inbox?<>{!!s.unread.length&&<span className="so-count">{s.unread.length}</span>}
          {icon(s.search?'검색 닫기':'대화 검색',s.search?<X size={19}/>:<Search size={19}/>,()=>store.update({search:!s.search,query:''}))}</>:<ShieldCheck size={20}/>}
      </div>
      {inbox&&s.search&&<div className="so-find"><Search size={15}/><input aria-label="대화 검색어" placeholder="이름 또는 대화 내용" value={s.query} maxLength={30} onChange={e=>store.update({query:e.target.value})}/></div>}
    </>)
  }
  if(kind==='inbox'&&part==='summary'){
    if(live&&s.search)return null
    const {background,color,borderRadius,boxShadow,...layout}=overrides
    return <div className="so so-inbox so-summary" style={layout}>
      <div className="so-banner" style={{background,color,borderRadius,boxShadow}}>
        <small>INBOX</small>
        <b data-edit-label={s.unread.length?'label':undefined} style={{fontSize:style.size,fontWeight:style.weight}}>{s.unread.length?el.label+' '+s.unread.length+'개':'모두 읽었어요'}</b>
        <Ornament/>
      </div>
    </div>
  }
  if(kind==='inbox'&&(part==='filterbar'||part==='filters')){
    const tabStyle:CSSProperties={textAlign:style.align??'center',fontSize:style.size,fontWeight:style.weight,letterSpacing:style.tracking}
    return wrap(<>
      {v===0&&!s.search&&<div className="so-recent">{peers.map((person,i)=><button key={i} onClick={()=>openChat(i)}><Portrait p={p} i={i}/><span>{person.name}</span></button>)}</div>}
      <div className="so-tabs">{filterLabels(el).map((t,i)=>
        <button key={i} data-edit-label={i} style={tabStyle} aria-pressed={s.tab===i} onClick={()=>store.update({tab:i})}>{t}</button>
      )}</div>
    </>)
  }
  if(kind==='inbox'){
    const list=peers.map((x,i)=>({...x,i})).filter(({i,name})=>(s.tab===0||(s.tab===1?s.unread:s.pins).includes(i))&&(name+' '+s.messages[i].map(m=>m.body).join(' ')).toLowerCase().includes(s.query.trim().toLowerCase())).sort((a,b)=>Number(s.pins.includes(b.i))-Number(s.pins.includes(a.i)))
    return wrap(<section aria-label={el.label}>
      {list.map(({i,name,time})=><div className="so-thread" key={i}>
        <button className="so-open" onClick={()=>openChat(i)}>
          <Portrait p={p} i={i}/>
          <span><b>{name}{s.unread.includes(i)&&<i/>}</b><small>{s.preferences[1]?s.messages[i].at(-1)?.body:'내용 숨김'}</small></span>
          <time>{s.messages[i].length>3?'방금':time}</time>
        </button>
        <button className="so-pin" aria-label={name+' 대화 고정'} aria-pressed={s.pins.includes(i)} onClick={()=>store.update({pins:toggle(s.pins,i)})}><Pin size={13} fill={s.pins.includes(i)?'currentColor':'none'}/></button>
      </div>)}
      {!list.length&&<div className="so-empty"><MessageCircle size={27}/><span>표시할 대화가 없어요.</span><button onClick={()=>store.update({query:'',tab:0})}>전체 대화 보기</button></div>}
    </section>)
  }
  if(kind==='chat'&&part==='topic'&&photoApp(p))return wrap(<CardTopic p={p} title={title()} open={()=>jump(el.target||'app-carddetail')}/>)
  if(kind==='chat'&&part==='topic')return wrap(<button className="so-topic-row" onClick={()=>jump(el.target||'home')}>
    <Portrait p={p} i={0}/><span>{title()}<small>{p.booking?p.booking.date+' · '+p.booking.time:content[p.kind].info}</small></span><ArrowUpRight size={16}/>
  </button>)
  if(kind==='chat')return wrap(<Chat p={p} store={store} live={live} s={s} label={el.label}/>)
  const nickname=s.preferences[3]?'익명':displayName(p,s)
  const activate=()=>{if(live&&el.action!=='none'&&(el.action!=='demo'||el.target))go(el.target||'')}
  const rowStyle:CSSProperties={...overrides,color:style.color??(style.bg?contrast(style.bg):undefined),fontSize:style.size,fontWeight:style.weight}
  const flow=style.align&&({left:'flex-start',center:'center',right:'flex-end'} as const)[style.align]
  const item=(node:ReactNode)=><div inert={!live} className={'so so-item so-'+kind+' so-item-'+part+' so-v'+v}
    onClick={e=>{if(live)e.stopPropagation()}}>{node}</div>
  if(kind==='my'&&part==='portrait')return item(<div role="img" aria-label={el.label} className="so-avatar" style={rowStyle} onClick={activate}>
    <Portrait p={p} i={s.avatar}/><Sparkles size={18}/>
  </div>)
  if(kind==='my'&&part==='nickname')return item(<b className="so-title" style={rowStyle} data-edit-label="label" onClick={activate}>{live?nickname:el.label}</b>)
  if(kind==='my'&&part==='caption')return item(<small style={rowStyle} data-edit-label="label" onClick={activate}>{el.label}</small>)
  if(kind==='my'&&part==='editprofile'&&live&&editing)return wrap(<ProfileForm p={p} info={info} close={()=>edit(false)}/>)
  if(kind==='my'&&part==='editprofile')return item(<button className="so-profile-edit" aria-label={el.label} title={el.label}
    style={rowStyle} data-edit-label={v!==2?'label':undefined} onClick={()=>el.action!=='demo'?activate():openProfile?openProfile():edit(true)}>
    <Pencil size={14}/>{v!==2&&el.label}
  </button>)
  if(kind==='my'&&headerParts.includes(part)){
    if(part==='title')return item(<div className="so-page-title" style={rowStyle} onClick={activate}>
      {v===1&&<div className="so-eyebrow">PROFILE<i/>02</div>}
      <b data-edit-label="label">{el.label}</b>
    </div>)
    const Icon=part==='alerts'?Bell:Settings
    return item(<button className="so-page-icon" style={rowStyle} title={el.label} aria-label={el.label} onClick={activate}><Icon size={style.size??(part==='alerts'?17:18)}/></button>)
  }
  if(kind==='my'&&part==='activity'||kind==='settings'&&part==='environment'){
    return item(<div className="so-section-title">
      <b className="so-title" data-edit-label="label" style={rowStyle} onClick={activate}>{el.label}</b>
    </div>)
  }
  const activity=activityParts.indexOf(part)
  if(kind==='my'&&activity>=0){
    const Icon=activityIcons[activity]
    const column=v===0||v===2&&part==='history'
    return item(<button className="so-tile" style={{...rowStyle,...(column?{alignItems:flow}:{justifyContent:flow})}}
      data-edit-label="label" onClick={activate}>
      <Icon size={19} style={rowStyle.color?{color:'inherit'}:undefined}/><span data-edit-anchor>{el.label}</span>
      {part==='messages'&&s.unread.length>0&&<i/>}{v===1&&<ArrowUpRight size={15}/>}
    </button>)
  }
  if(kind==='my'&&accountParts.includes(part)){
    const Icon=part==='settings'?Settings:UserRound
    return item(<div className="so-menu-row">
      <button className="so-row" style={rowStyle} data-edit-label="label" onClick={activate}>
        <Icon size={17}/><span>{el.label}</span><ChevronRight size={16}/>
      </button>
    </div>)
  }
  if(part==='account')return wrap(<button className="so-account" onClick={()=>jump(el.target||'app-my')}>
    <Portrait p={p} i={s.avatar}/><span>{title()}<small>{nickname} · 체험 계정</small></span><ChevronRight size={17}/>
  </button>)
  const preference=preferenceParts.indexOf(part)
  if(kind==='settings'&&preference>=0){
    const Icon=preferenceIcons[preference]
    return item(<button className="so-row" role="switch" data-edit-label="label" aria-checked={s.preferences[preference]}
      style={rowStyle} onClick={()=>el.action==='demo'?togglePref(preference):activate()}>
      <Icon size={17}/><span>{el.label}</span><i className="so-toggle"><i>{s.preferences[preference]&&<Check size={10}/>}</i></i>
    </button>)
  }
  return wrap(editing?<div className="so-reset-dialog"><b>이 프로젝트의 대화와 체험 프로필을 초기화할까요?</b>
    <div><button onClick={()=>edit(false)}>유지하기</button><button onClick={()=>{store.reset();edit(false);info('체험 정보를 초기화했어요.')}}>초기화</button></div>
  </div>:<><button className="so-row" onClick={()=>edit(true)}><RotateCcw size={16}/>{title()}<ChevronRight size={16}/></button>
    <small>이 창 안에서만 동작하는 체험용 설정이에요.</small></>)
}
