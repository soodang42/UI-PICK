import {useEffect,useRef,useState} from 'react'
import {ArrowRight,Bookmark,BookmarkCheck,CalendarClock,Check,ChevronDown,ChevronUp,ChevronRight,Ellipsis,House,Layers,Menu,Plus,Search,Send,SlidersHorizontal,Sparkles,Star,Users,Ticket,FolderPlus,UserPlus,X} from 'lucide-react'
import {identity} from '../identity'
import {Picture} from './Picture'
import './controls.css'
type Props={id:string,app:any,v:number}
function Cover({app,v}:{app:any,v:number}){
 const {brand,Icon}=identity(app.key,v)
 const {title,action}=app.specs[v]
 return <div className="kd-cover">
  <Picture app={app} i={v}/>
  <div className="kd-title">
   <small><Icon size={16}/>{brand===title?app.title:brand}</small>
   <h3>{title}</h3>
   <p>{action}</p>
  </div>
 </div>
}
function Actions({id,app,v}:Props){
 const [saved,save]=useState(false),[menu,open]=useState(false),[mode,choose]=useState(0)
 const options=['보관함에 저장','즐겨찾기에 추가','나중에 보기']
 const split=['split-button','pro-split'].includes(id)
 const multi=['speed-dial','pro-fab'].includes(id)
 const floating=multi||id==='floating-action-button'
 const icons=[Bookmark,Star,CalendarClock]
 const Title=saved?Check:floating?Plus:id==='pro-aurora'?Sparkles:icons[mode]
 const trigger=useRef<HTMLButtonElement>(null)
 const close=()=>{open(false);trigger.current?.focus({preventScroll:true})}
 const run=(i:number)=>{if(menu)close();choose(i);save(true)}
 const label=saved?'저장 취소':options[mode]
 return <div className={'kd-action kd-'+id} data-ui-demo={id}
  onKeyDown={e=>{if(e.key==='Escape'&&menu){e.preventDefault();e.stopPropagation();close()}}}
  onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))open(false)}}>
  <div className="kd-ticket">
  <Cover app={app} v={v}/>
  <div className="kd-tags">{app.features.slice(0,3).map((f:string)=><span key={f}>{f}</span>)}</div>
  <span role="status" data-saved={saved}>{saved?<><BookmarkCheck size={18}/>{['보관함에 저장했어요','즐겨찾기에 추가했어요','나중에 볼 목록에 담았어요'][mode]}</>:<><Bookmark size={16}/>아직 저장하지 않았어요</>}</span></div>
  <div className="kd-action-row">
   {menu&&<div className="kd-pop">{options.map((s,i)=>{
    const I=icons[i]
    return <button key={s} title={s} aria-label={s} aria-pressed={id==='pro-split'?i===mode:undefined} onClick={()=>id==='pro-split'?(choose(i),close(),save(false)):run(i)}><I size={id==='pro-fab'?21:17}/><span>{s}</span>{id==='pro-split'&&i===mode&&<Check size={16}/>} </button>
   })}</div>}
   <button ref={multi?trigger:undefined} className="kd-apply" data-saved={saved} aria-label={multi&&!saved?menu?'저장 방법 닫기':'저장 방법':label} aria-expanded={multi?menu:undefined}
    onClick={()=>{if(saved)save(false);else if(multi)open(!menu);else run(mode)}}>
    {id!=='pro-go'&&<Title size={floating?25:19}/>}{!floating&&label}{id==='pro-go'&&<span>{saved?<Check size={19}/>:<ArrowRight size={19}/>}</span>}
   </button>
   {split&&<button ref={trigger} aria-label="다른 저장 방법" aria-expanded={menu} onClick={()=>open(!menu)}>{id==='pro-split'?<ChevronDown size={19}/>:<Ellipsis size={20}/>}</button>}
  </div>
 </div>
}
function Navigation({id,app,v}:Props){
 const [tab,set]=useState(0),[drawer,show]=useState(false),[items,mark]=useState<number[]>([])
 const side=id==='sidebar'||id==='pro-rail'
 const add=id==='pro-bridge'
 const toggle=(index:number)=>mark(items.includes(index)?items.filter(x=>x!==index):[...items,index])
 const tabs=['홈','보관함','내 활동']
 const featured=tab===0&&!side&&id!=='drawer'
 const count=items.length
 const links=<div className="kd-links" role="group" aria-label="탐색 메뉴" data-tab={tab}>{tabs.map((name,i)=>{
  const I=[House,Bookmark,Layers][i]
  return <button key={name} aria-label={name} aria-pressed={tab===i} onClick={()=>{show(false);set(i)}}><I size={21} strokeWidth={tab===i?2.35:1.85}/><span>{name}</span></button>
 })}{add&&<button className="kd-add" aria-label="보관함에 새로 추가" onClick={()=>{mark([...new Set([...items,v])]);set(1)}}><Plus size={21}/></button>}</div>
 return <div data-ui-demo={id} className={'kd-nav kd-menu-'+id+(side?' kd-side':'')}>
   <div className="kd-pages" inert={drawer}>
    <div className="kd-head">{id==='drawer'&&<button aria-label="메뉴" onClick={e=>{e.currentTarget.closest('.hk-page')?.scrollTo(0,0);show(true)}}><Menu size={19}/></button>}<b>{tab===0?app.title:tabs[tab]}</b><small aria-live="polite"><Bookmark size={15} fill={count?'currentColor':'none'}/>보관 {count}</small></div>
    {tab===2?<div className="kd-activity"><BookmarkCheck size={30}/><strong>{items.length}개 보관</strong>
     <progress max={app.specs.length} value={items.length} aria-label="보관한 시안"/>
     <p>{items.length?'선택한 항목이 보관함에 있어요.':'홈에서 북마크를 눌러 보세요.'}</p></div>:
     app.specs.map((s:any,i:number)=>tab===1&&!items.includes(i)?null:<button key={s.id} className="kd-entry" data-featured={featured&&i===0} aria-label={s.title+(items.includes(i)?' 보관 해제':' 보관하기')} aria-pressed={items.includes(i)} onClick={()=>toggle(i)}><Picture app={app} i={i}/><span><b>{s.title}</b><small>{s.action}</small></span><Bookmark size={18} fill={items.includes(i)?'currentColor':'none'}/></button>)}
    {tab===1&&!items.length&&<div className="kd-activity"><Bookmark size={30}/><strong>보관함이 비어 있어요</strong><p>홈에서 북마크를 누르면 여기에 모여요.</p><button onClick={()=>set(0)}>홈으로<ChevronRight size={16}/></button></div>}
   </div>
   {id==='drawer'?drawer&&<div className="kd-mask" onClick={()=>show(false)} onKeyDown={e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();show(false)}}}><div className="kd-drawer" onClick={e=>e.stopPropagation()}><div className="kd-head"><b>{app.title}</b><button autoFocus aria-label="메뉴 닫기" onClick={()=>show(false)}><X size={16}/></button></div>{links}</div></div>:links}
 </div>
}
function ChoiceSheet({id,app,v}:Props){
 const spec=app.specs[v],total=id==='summary-sheet',share=id==='share-sheet',filter=id==='pro-filter-sheet'
 const multi=['multi-select-sheet','pro-filter-sheet','summary-sheet'].includes(id)
 const options:string[]=total?['기본 이용권','추가 보관함','멤버 초대권']:share?['같이 쓰는 팀','민서','지원']:filter?['전체','즐겨찾기','최근 사용','오래된 순','이름순']:[...new Set<string>([...app.features,...spec.steps])]
 const [show,open]=useState(false),[expanded,expand]=useState(false),[query,search]=useState('')
 const [current,apply]=useState<number[]>([]),[pending,choose]=useState<number[]>([])
 const opener=useRef<HTMLButtonElement>(null)
 const close=()=>{open(false);requestAnimationFrame(()=>opener.current?.focus({preventScroll:true}))}
 const drag=useRef(0),moved=useRef(false),area=useRef<HTMLDivElement>(null)
 useEffect(()=>{
   if(!show||!area.current)return
   const viewport=area.current.closest('.hk-page')
   if(viewport)viewport.scrollTop=0
   area.current.focus({preventScroll:true})
 },[show])
 const prices=[3900,2000,1000],summary=(ids:number[])=>ids.map(i=>options[i]).join(' · ')
 const select=(i:number)=>{
   if(filter){const group=i<3?0:1;choose([...pending.filter(p=>Number(p>=3)!==group),i]);return}
   choose(!multi?[i]:pending.includes(i)?pending.filter(k=>k!==i):[...pending,i])
 }
 const heading=total?'예시 견적':share?'공유할 상대':filter?'보기 조건':multi?'여러 항목 선택':'항목 선택'
 const matches=options.map((name,i)=>({name,i})).filter(x=>x.name.includes(query.trim()))
 return <div data-ui-demo={id} className={'kd-choice kd-'+id}>
  <div inert={show}>
   <Cover app={app} v={v}/>
   <div className="kd-choice-line"><span aria-live="polite"><small>{heading}</small>
    {current.length?summary(current)+(share?' · 공유 체험 완료':''):total?'항목별 가격을 확인하세요':share?'받는 사람을 골라 주세요':filter?'필터를 선택하세요':multi?'여러 항목을 고를 수 있어요':'아직 선택하지 않았어요'}</span>
   <button ref={opener} aria-expanded={show} onClick={()=>{search('');choose(current);expand(false);open(true)}}>{filter?<SlidersHorizontal size={17}/>:share?<Send size={17}/>:<ChevronUp size={17}/>}{filter?'필터':share?'공유':total?'금액 보기':'선택'}</button></div>
  </div>
  {show&&<div className="kd-mask" onClick={close}>
   <div ref={area} className="kd-sheet" role="dialog" aria-label={heading} onClick={e=>e.stopPropagation()} data-tall={expanded} tabIndex={-1} onKeyDown={e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close()}}}>
   {id==='expanding-sheet'&&<button className="kd-pull" aria-label="높이 조절" aria-expanded={expanded}
     onPointerDown={e=>{moved.current=false;drag.current=e.clientY;e.currentTarget.setPointerCapture(e.pointerId)}}
     onPointerMove={e=>{if(e.currentTarget.hasPointerCapture(e.pointerId)&&Math.abs(e.clientY-drag.current)>15){moved.current=true;expand(e.clientY<drag.current)}}}
     onClick={()=>{if(!moved.current)expand(!expanded);moved.current=false}}>{expanded?<ChevronDown/>:<ChevronUp/>}</button>}
   <div className="kd-head"><b>{heading}</b>{multi&&!total&&pending.length>0&&<small>{pending.length}개 선택</small>}<button aria-label="선택 닫기" onClick={close}><X size={17}/></button></div>
   {share&&<div className="kd-preview"><Picture app={app} i={v}/><div><b>{spec.title}</b><span>{spec.action}</span></div></div>}
   {id==='searchable-sheet'&&<label><Search size={16}/><input type="search" aria-label="항목 검색" placeholder="이름으로 찾기" value={query} onChange={e=>search(e.target.value)}/></label>}
   <div className="kd-sheet-list">{matches.map(({name,i})=>{
    const on=pending.includes(i),Icon=[Ticket,FolderPlus,UserPlus][i]
    return <button key={i} aria-pressed={on} onClick={()=>{select(i);if(id==='action-sheet'){apply([i]);close()}}}>
     {share&&<i className="kd-avatar">{i?name[0]:<Users size={18}/>}</i>}
     {total&&<Icon size={18}/>}
     <span>{name}</span>{total&&<b>{prices[i].toLocaleString('ko')}원</b>}
     {id==='action-sheet'?<ChevronRight size={16}/>:filter?on&&<Check size={15}/>:<i className="kd-check" data-many={multi}>{on&&<Check size={14} strokeWidth={3}/>}</i>}
    </button>
   })}{!matches.length&&<p>일치하는 항목이 없어요.</p>}</div>
   {total&&<strong><span>합계</span>{pending.reduce((a,i)=>a+prices[i],0).toLocaleString('ko')}원</strong>}
   {id!=='action-sheet'&&<button className="kd-apply" disabled={!pending.length&&!multi} onClick={()=>{apply(pending);close()}}>{share?<><Send size={17}/>{summary(pending)||'받는 사람 선택'}{pending.length?' · 공유 체험':''}</>:multi?'선택 적용':'선택 완료'}</button>}
  </div></div>}
 </div>
}
export function Controls(props:Props){
 if(props.id.endsWith('-sheet'))return <ChoiceSheet {...props}/>
 if(['bottom-navigation','drawer','sidebar','pro-dock','pro-bridge','pro-rail','pro-line'].includes(props.id))return <Navigation {...props}/>
 return <Actions {...props}/>
}
