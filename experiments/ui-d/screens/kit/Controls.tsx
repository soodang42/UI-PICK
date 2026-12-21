import {useEffect,useRef,useState} from 'react'
import {ArrowRight,Bookmark,Check,ChevronDown,ChevronUp,Ellipsis,Heart,House,Layers,Menu,Plus,Search,Send,SlidersHorizontal,Sparkles,Star,X} from 'lucide-react'
import './controls.css'
type Props={id:string,app:any,v:number}
function Actions({id,app,v}:Props){
 const spec=app.specs[v]
 const [saved,save]=useState(false),[menu,open]=useState(false),[mode,choose]=useState(0)
 const options=['보관함에 저장','즐겨찾기에 추가','나중에 보기']
 const split=['split-button','pro-split'].includes(id)
 const multi=['speed-dial','pro-fab'].includes(id)
 const floating=multi||id==='floating-action-button'
 const Title=saved?Check:floating?Plus:id==='pro-aurora'?Sparkles:Bookmark
 const run=(i:number)=>{open(false);choose(i);save(true)}
 const label=saved?'저장 취소':options[mode]
 return <div className={'kd-action kd-'+id} data-ui-demo={id}>
  <div className="kd-ticket"><small>{app.title}</small><h3>{spec.title}</h3>
  <p>{spec.action}</p><div className="kd-tags">{app.features.slice(0,3).map((f:string)=><span key={f}>{f}</span>)}</div>
  <span role="status">{saved?<><Check size={16}/>{['보관함에 저장했어요','즐겨찾기에 추가했어요','나중에 볼 목록에 담았어요'][mode]}</>:'아직 저장하지 않았어요'}</span></div>
  <div className="kd-action-row">
   {menu&&<div className="kd-pop">{options.map((s,i)=>{
    const I=[Bookmark,Star,Heart][i]
    return <button key={s} aria-label={s} onClick={()=>id==='pro-split'?(choose(i),open(false),save(false)):run(i)}><I size={17}/><span>{s}</span></button>
   })}</div>}
   <button className="kd-apply" aria-label={multi&&!saved?'저장 방법':label} aria-expanded={multi?menu:undefined}
    onClick={()=>{if(saved)save(false);else if(multi)open(!menu);else run(mode)}}>
    {id!=='pro-go'&&<Title size={19}/>}{!floating&&label}{id==='pro-go'&&(saved?<Check size={18}/>:<ArrowRight size={18}/>)}
   </button>
   {split&&<button aria-label="다른 저장 방법" aria-expanded={menu} onClick={()=>open(!menu)}>{id==='pro-split'?<ChevronDown size={19}/>:<Ellipsis size={20}/>}</button>}
  </div>
 </div>
}
function Navigation({id,app,v}:Props){
 const [tab,set]=useState(0),[drawer,show]=useState(false),[items,mark]=useState<number[]>([])
 const side=id==='sidebar'||id==='pro-rail'
 const add=id==='pro-bridge'
 const toggle=(index:number)=>mark(items.includes(index)?items.filter(x=>x!==index):[...items,index])
 const tabs=['홈','보관함','내 활동']
 const links=<div className="kd-links">{tabs.map((name,i)=>{
  const I=[House,Bookmark,Layers][i]
  return <button key={name} aria-label={name} aria-pressed={tab===i} onClick={()=>{show(false);set(i)}}><I size={19}/><span>{name}</span></button>
 })}{add&&<button className="kd-add" aria-label="보관함에 새로 추가" onClick={()=>{mark([...new Set([...items,v])]);set(1)}}><Plus size={21}/></button>}</div>
 return <div data-ui-demo={id} className={'kd-nav kd-menu-'+id+(side?' kd-side':'')}>
   <div className="kd-pages">
    <div className="kd-head">{id==='drawer'&&<button aria-label="메뉴" onClick={()=>show(true)}><Menu size={19}/></button>}<b>{tabs[tab]}</b><small>{app.title}</small></div>
    {tab===2?<><strong>{items.length}개 보관</strong><p>{items.length?'선택한 항목이 보관함에 있어요.':'홈에서 북마크를 눌러 보세요.'}</p></>:
     app.specs.map((s:any,i:number)=>tab===1&&!items.includes(i)?null:<button key={s.id} className="kd-entry" aria-pressed={items.includes(i)} onClick={()=>toggle(i)}><span><b>{s.title}</b><small>{s.action}</small></span><Bookmark size={18} fill={items.includes(i)?'currentColor':'none'}/></button>)}
    {tab===1&&!items.length&&<p>아직 보관한 항목이 없어요.</p>}
   </div>
   {id==='drawer'?drawer&&<div className="kd-drawer"><button aria-label="메뉴 닫기" onClick={()=>show(false)}><X size={16}/></button>{links}</div>:links}
 </div>
}
function ChoiceSheet({id,app,v}:Props){
 const spec=app.specs[v],total=id==='summary-sheet',share=id==='share-sheet',filter=id==='pro-filter-sheet'
 const multi=['multi-select-sheet','pro-filter-sheet','summary-sheet'].includes(id)
 const options:string[]=total?['기본 이용권','추가 보관함','멤버 초대권']:share?['같이 쓰는 팀','민서','지원']:filter?['전체','즐겨찾기','최근 사용','오래된 순','이름순']:[...new Set<string>([...app.features,...spec.steps])]
 const [show,open]=useState(false),[expanded,expand]=useState(false),[query,search]=useState('')
 const [current,apply]=useState<number[]>([]),[pending,choose]=useState<number[]>([])
 const drag=useRef(0),moved=useRef(false),area=useRef<HTMLDivElement>(null)
 useEffect(()=>{if(show)area.current?.focus({preventScroll:true})},[show])
 const prices=[3900,2000,1000],summary=(ids:number[])=>ids.map(i=>options[i]).join(' · ')
 const select=(i:number)=>{
   if(filter){const group=i<3?0:1;choose([...pending.filter(p=>Number(p>=3)!==group),i]);return}
   choose(!multi?[i]:pending.includes(i)?pending.filter(k=>k!==i):[...pending,i])
 }
 const matches=options.map((name,i)=>({name,i})).filter(x=>x.name.includes(query.trim()))
 return <div data-ui-demo={id} className={'kd-choice kd-'+id}>
  <h3>{spec.title}</h3>
  <p>{spec.action}</p>
  <div className="kd-choice-line"><span aria-live="polite">{current.length?summary(current)+(share?' · 공유 체험 완료':''):'아직 선택하지 않았어요'}</span>
   <button onClick={()=>{search('');choose(current);expand(false);open(true)}}>{filter?<SlidersHorizontal size={17}/>:share?<Send size={17}/>:<ChevronUp size={17}/>}{filter?'필터':share?'공유':total?'금액 보기':'선택'}</button></div>
  {show&&<div ref={area} className="kd-sheet" data-tall={expanded} tabIndex={-1} onKeyDown={e=>{if(e.key==='Escape'){e.stopPropagation();open(false)}}}>
   {id==='expanding-sheet'&&<button className="kd-pull" aria-label="높이 조절" aria-expanded={expanded}
     onPointerDown={e=>{moved.current=false;drag.current=e.clientY;e.currentTarget.setPointerCapture(e.pointerId)}}
     onPointerMove={e=>{if(e.currentTarget.hasPointerCapture(e.pointerId)&&Math.abs(e.clientY-drag.current)>15){moved.current=true;expand(e.clientY<drag.current)}}}
     onClick={()=>{if(!moved.current)expand(!expanded);moved.current=false}}>{expanded?<ChevronDown/>:<ChevronUp/>}</button>}
   <div className="kd-head"><b>{total?'예시 견적':share?'공유할 상대':filter?'보기 조건':multi?'여러 항목 선택':'항목 선택'}</b><button aria-label="선택 닫기" onClick={()=>open(false)}><X size={17}/></button></div>
   {share&&<p>‘{spec.title}’ · {summary(pending)||'보낼 상대를 고르세요'}</p>}
   {id==='searchable-sheet'&&<label><Search size={16}/><input type="search" aria-label="항목 검색" placeholder="이름으로 찾기" value={query} onChange={e=>search(e.target.value)}/></label>}
   <div className="kd-sheet-list">{matches.map(({name,i})=><button key={i} aria-pressed={pending.includes(i)} onClick={()=>{select(i);if(id==='action-sheet'){apply([i]);open(false)}}}><span>{name}</span>{total&&<b>{prices[i].toLocaleString('ko')}원</b>}{pending.includes(i)&&<Check size={16}/>}</button>)}{!matches.length&&<p>일치하는 항목이 없어요.</p>}</div>
   {total&&<strong>합계 {pending.reduce((a,i)=>a+prices[i],0).toLocaleString('ko')}원</strong>}
   {id!=='action-sheet'&&<button className="kd-apply" disabled={!pending.length&&!multi} onClick={()=>{apply(pending);open(false)}}>{share?'공유 체험':multi?'선택 적용':'선택 완료'}</button>}
  </div>}
 </div>
}
export function Controls(props:Props){
 if(props.id.endsWith('-sheet'))return <ChoiceSheet {...props}/>
 if(['bottom-navigation','drawer','sidebar','pro-dock','pro-bridge','pro-rail','pro-line'].includes(props.id))return <Navigation {...props}/>
 return <Actions {...props}/>
}