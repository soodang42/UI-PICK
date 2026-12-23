import {useState} from 'react'
import type {BlockProps} from './shared'
import type {El,Project} from '../types'
import {art} from '../visual'
import {content} from '../data'
import {Settings2,ArrowLeft,Search,Heart,ArrowUpRight,Star,Check,CheckCheck,MessageCircle,Bell,Sparkles,CalendarCheck,ChevronRight,Frown,Meh,Smile,Laugh,PartyPopper,Bookmark,PenLine,X} from 'lucide-react'
import './explore.css'

const memory=new Map<string,{hearts:number[],read:number[],review:string}>()
const collections={
 pet:['포근한 전체 미용','보송보송 스파','발바닥 케어','첫 퍼피 미용','실크 코트 케어','포인트 컷'],
 book:['디자인의 이해','UX 리서치 노트','브랜드 디자인','사용자를 생각하다','색채학 입문','관찰의 기술'],
 study:['아침 영어 스터디','퇴근 후 독서 모임','토익 900 챌린지','영어 회화 20분','출근 전 독서','집중 코딩 스터디'],
 cafe:['연남 로스터리','고요한 오후','북카페 페이지','서울 빈티지','로스터리 랩','커피의 정원'],
 other:['오늘의 추천','취향의 발견','이달의 베스트','인기 모음','가까운 소식','새로운 이야기']
}
const terms={pet:['미용','케어','스파'],book:['디자인','UX','기술'],study:['영어','독서','토익'],cafe:['로스터리','카페','서울'],other:['추천','인기','소식']}
const heads:Record<string,string>={search:'둘러보기',saved:'저장한 항목',alerts:'알림',review:'후기 남기기'}
export function exploreBlocks(p:Project,kind:string,v:number):El[]{
 const base='app-'+kind
 return [{id:base+'-head',type:base+'-head',action:'demo',label:heads[kind],variant:String(v)},
  {id:base+'-body',type:base+'-body',action:'demo',variant:String(v),label:kind==='search'?'원하는 항목을 찾아보세요':kind==='saved'?'내 컬렉션':kind==='review'?'어떤 점이 좋았나요?':'최근 소식'}]
}
export function ExploreBlock({p,el,live,go,info}:BlockProps){
 const [,k,part]=el.type.split('-'),v=Number(el.variant)||0
 const [q,query]=useState(''),[only,unread]=useState(false),[rating,rate]=useState(4),[note,write]=useState(''),[tags,tag]=useState<string[]>([]),[done,sent]=useState(false)
 const store=memory.get(p.id)||{hearts:[0,1,2,3],read:[3],review:''}
 if(live)memory.set(p.id,store)
 const [hearts,setHearts]=useState(store.hearts),[read,setRead]=useState(store.read)
 const data=content[p.kind],names=collections[p.kind]
 const swatches=['#d9e6ff','#ffebbf','#ceefdf','#efdfff','#ffdccc','#daeef6']
 const image=(i:number)=><span className="xp-art" style={{background:swatches[i]}}><img style={{transform:'rotate('+[0,-12,15,-5,-15,18][i]+'deg) scale('+[1,1.18,.91,1.08,1.25,.98][i]+')'}} alt="" src={art(p.kind)}/>{i===1||i===3?<Sparkles size={16}/>:null}</span>
 const items=names.map((name,i)=>({name,i})).filter(({name,i})=>k==='saved'?hearts.includes(i):name.toLowerCase().includes(q.trim().toLowerCase()))
 const news=[
  {title:'새 메시지가 도착했어요',detail:'답변을 확인해 보세요.',icon:MessageCircle,to:'app-chat',when:'방금'},
  {title:data.primary+' 내역이 업데이트됐어요',detail:'최근 정보를 확인해 보세요.',icon:CalendarCheck,to:p.screens.some(s=>s.id==='records')?'records':'home',when:'5분 전'},
  {title:'소중한 후기를 들려주세요',detail:names[0],icon:Star,to:'app-review',when:'어제'},
  {title:'새로운 추천이 있어요',detail:names[1],icon:Sparkles,to:'app-search',when:'월요일'}]
 const seen=(ids:number[])=>{store.read=ids;setRead(ids)}
 return <div className={'xp xp-'+k} data-layout={v}>
  {part==='head'?<div className="xp-head">
   {['alerts','review'].includes(k)&&<button aria-label="홈으로" onClick={()=>go('app-feed')}><ArrowLeft size={20}/></button>}
   <b data-edit-label="label">{el.label}</b>
   <button aria-label={k==='saved'?'새로 찾기':k==='alerts'?'알림 설정':'알림 보기'} onClick={()=>go(k==='saved'?'app-search':k==='alerts'?'app-settings':'app-alerts')}>{k==='saved'?<Search size={20}/>:k==='alerts'?<Settings2 size={19}/>:<Bell size={19}/>}</button>
  </div>:k==='alerts'?<div className="xp-wrap">
   <div className="xp-toolbar"><b data-edit-label="label">{el.label}</b><button onClick={()=>unread(!only)}>{only?'전체 보기':'안 읽음 '+(news.length-read.length)}</button><button onClick={()=>seen([0,1,2,3])}>모두 읽기</button></div>
   {news.map(({icon:I,...n},i)=>(only&&read.includes(i))?null:<button key={i} className="xp-notice" data-new={!read.includes(i)} onClick={()=>{seen([...new Set([...read,i])]);go(n.to)}}><i style={{background:swatches[i]}}><I size={17}/></i><span><b>{n.title}</b><small>{n.detail}</small><small>{n.when}</small></span>{!read.includes(i)&&<em/>}</button>)}
   {only&&read.length===4&&<div className="xp-empty"><CheckCheck/>새 알림을 모두 읽었어요.</div>}
  </div>:k==='review'?<div className="xp-wrap xp-review">
   {done?<div className="xp-empty"><PartyPopper size={40}/><b>후기를 남겼어요</b><span>시연 중에만 표시돼요.</span><button className="xp-action" onClick={()=>go('app-my')}>MY로 이동</button></div>:<>
    <div className="xp-target">{image(0)}<span><b>{names[0]}</b><small>{p.name}</small></span></div>
    <h3 data-edit-label="label">{el.label}</h3>
    {v===1&&<div className="xp-chips">{['친절해요','깔끔해요','정확해요','또 올래요'].map(t=><button key={t} aria-pressed={tags.includes(t)} onClick={()=>tag(tags.includes(t)?tags.filter(x=>x!==t):[...tags,t])}>{t}</button>)}</div>}
    <div className="xp-stars">{[Frown,Meh,Smile,Laugh,PartyPopper].map((Face,i)=><button key={i} aria-label={(i+1)+'점'} aria-pressed={rating===i+1} onClick={()=>rate(i+1)}>{v===2?<Face size={31}/>:<Star size={30} fill={i<rating?'#ffb92a':'none'} color={i<rating?'#ffac17':'currentColor'}/>}</button>)}</div>
    <textarea aria-label="후기 문구" maxLength={120} placeholder="짧은 후기를 적어 보세요" value={note} onChange={e=>write(e.target.value)}/>
    <div className="xp-counter">{note.length} / 120</div>
    <button className="xp-action" onClick={()=>{store.review=rating+'점 · '+[...tags,note].filter(Boolean).join(' ');sent(true)}}><PenLine size={16}/>후기 등록</button>
   </>}
  </div>:<div className="xp-wrap">
    {k==='search'?<><label className="xp-input"><Search size={16}/><input data-edit-label="label" placeholder={el.label} aria-label="앱 검색어" value={q} onChange={e=>query(e.target.value)}/>{q&&<button aria-label="검색 초기화" onClick={()=>query('')}><X size={16}/></button>}</label>
     <div className="xp-chips">{['전체',...terms[p.kind]].map((t,i)=><button key={t} aria-pressed={q===(i?t:'')} onClick={()=>query(i?t:'')}>{t}</button>)}</div>
    </>:<div className="xp-toolbar"><Bookmark size={16}/><b data-edit-label="label">{el.label} · {items.length}</b><button onClick={()=>go('app-review')}>후기 쓰기 <ChevronRight size={12}/></button></div>}
    <div className={'xp-items '+(v===2?(k==='saved'?'tiles':'rank'):v===Number(k==='search')?'grid':'rows')}>
     {items.map(({i,name})=><div key={name} className="xp-item">
      <button onClick={()=>go('home')}><i>0{i+1}</i>{image(i)}<span><b>{name}</b><small><Star size={11} fill="#ffba34" stroke="none"/> {(4.98-.06*i).toFixed(2)} · {p.kind==='pet'?[45,39,15,27,32,20][i]+',000원':p.kind==='book'?(12-i)+',000원':(35-i*3)+'명이 저장'}</small></span></button>
      <button className="xp-like" aria-label={name+(hearts.includes(i)?' 저장 취소':' 저장')} aria-pressed={hearts.includes(i)} onClick={()=>{const a=hearts.includes(i)?hearts.filter(x=>x!==i):[...hearts,i];setHearts(a);store.hearts=a;info(a.includes(i)?'저장했어요':'저장한 항목에서 뺐어요')}}><Heart size={16} fill={hearts.includes(i)?'currentColor':'none'}/></button>
     </div>)}
    </div>
    {!items.length&&<div className="xp-empty"><Search/><span>{k==='saved'?'저장한 항목이 없어요':'일치하는 항목이 없어요'}</span><button className="xp-action" onClick={()=>k==='saved'?go('app-search'):query('')}>전체 둘러보기</button></div>}
  </div>}
 </div>
}
