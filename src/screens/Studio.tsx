import {useState,useEffect,useMemo,useRef,useLayoutEffect} from 'react'
import {ArrowLeft,ArrowRight,Check,Plus,Layers,Play,ChevronRight,Sparkles,RefreshCcw} from 'lucide-react'
import {Board} from './Board'
import {ordered,insertPage,blankPage,changeOrder,generateFlow} from './flow'
import {Search,ChevronLeft,ArrowUp,X} from 'lucide-react'
import type {Project,Screen,Commit} from '../types'
import {scenes,getScene,suggestScene,variantOf} from './spec'
import {screenFor,kit} from './blocks'
import {Phone} from '../Phone'
import {Dialog} from '../Home'
import {initial} from '../sim/engine'
import './studio.css'
type Props={update:Commit;mode?:string;undo:()=>void;redo:()=>void;canUndo:boolean;canRedo:boolean;p:Project;back:()=>void;use:(project:Project,all:boolean)=>void;edit:(id:string)=>void;notify:(message:string)=>void;hidden:boolean}
export default function Studio({p,back,use:apply,edit,update,mode,notify,hidden,...history}:Props){
 const [board,showBoard]=useState(mode!=='pick'&&!!p.journey)
 const [position,at]=useState(-1),[query,search]=useState(''),[category,group]=useState('전체')
 const [blank,make]=useState(false),[name,write]=useState('')
 const list=ordered(p)
 const groups=['전체',...new Set(scenes.map(s=>s.group))]
 const [tour,setTour]=useState(false)
 const [key,choose]=useState(mode==='pick'?getScene(p.selectedScreen||'')?.key||'':'')
 const scene=getScene('app-'+key)
 const existing=p.screens.find(s=>s.id==='app-'+key)
 const [v,setV]=useState(existing?variantOf(existing):suggestScene(p,key))
 const [preview,setPreview]=useState(''),[cursor,move]=useState(''),[device,session]=useState(()=>initial(p))
 const pane=useRef<HTMLDivElement>(null)
 const boardScroll=useRef(0)
 const galleryScroll=useRef(0)
 const [reveal,showChange]=useState<{id:string}>()
 const [scrolled,setScrolled]=useState(false)
 const findInput=useRef<HTMLInputElement>(null)
 const cameFromBoard=useRef(false)
 const variants=useRef<HTMLDivElement>(null)
 useLayoutEffect(()=>{
  const strip=variants.current
  if(!strip||!scene)return
  const card=strip.children[v]
  if(!card||strip.scrollWidth<=strip.clientWidth)return
  const center=card.getBoundingClientRect().left-strip.getBoundingClientRect().left+
   (card.clientWidth-strip.clientWidth)/2
  strip.scrollLeft+=center
 },[key,v,board])
 useEffect(()=>{
  const strip=variants.current
  if(!strip||!scene)return
  // After a touch swipe the visible design and the Apply button must agree.
  const sync=()=>{
   if(strip.scrollWidth<=strip.clientWidth)return
   const center=strip.getBoundingClientRect().left+strip.clientWidth/2
   const distance=Array.from(strip.children,card=>Math.abs(card.getBoundingClientRect().left+card.clientWidth/2-center))
   setV(distance.indexOf(Math.min(...distance)))
  }
  strip.addEventListener('scrollend',sync)
  return ()=>strip.removeEventListener('scrollend',sync)
 },[key,board])
 useLayoutEffect(()=>{
  if(pane.current)pane.current.scrollTop=board?boardScroll.current:key?0:galleryScroll.current
 },[board,key])
 useLayoutEffect(()=>{
  if(!reveal||!board)return
  const card=document.getElementById('flow-'+reveal.id)
  card?.scrollIntoView({block:'nearest',inline:'nearest'})
  const timer=setTimeout(()=>showChange(undefined),2400)
  return ()=>clearTimeout(timer)
 },[board,reveal])
 const set=(k:string)=>{
  if(board)boardScroll.current=pane.current?.scrollTop??0
  else if(!scene)galleryScroll.current=pane.current?.scrollTop??0
  showChange(undefined)
  showBoard(false);const old=p.screens.find(s=>s.id==='app-'+k);setV(old?variantOf(old):suggestScene(p,k));choose(k)
 }
 const options=useMemo(()=>scene?[0,1,2].map(n=>existing?kit(p,key,n,false).screens.find(s=>s.id===existing.id)!:screenFor(p,key,n)):scenes.map(t=>p.screens.find(s=>s.id==='app-'+t.key)||screenFor(p,t.key,suggestScene(p,t.key))),[p,key])
 const [tryP,setTry]=useState(p)
 const visit=(id:string)=>{
  if(!tryP.screens.some(s=>s.id===id)){
   const spec=getScene(id)
   if(!spec){move(tryP.screens[0].id);return}
   setTry({...tryP,screens:[...tryP.screens,screenFor(tryP,spec.key,suggestScene(tryP,spec.key))]})
  }
  move(id)
 }
 const insert=(index:number)=>{cameFromBoard.current=false;galleryScroll.current=0;at(index);set('');search('');group('전체')}
 const goBoard=()=>{choose('');at(-1);showBoard(true);cameFromBoard.current=false}
 const goBack=()=>{
  if(scene&&!cameFromBoard.current){set('');return}
  if(mode==='pick'){back();return}
  if(!board&&(p.journey||position>=0))goBoard()
  else back()
 }
 const savedPage=(s:Screen)=>{
  const old=list.findIndex(a=>a.id===s.id)
  // The insertion point refers to the original list, before moving a card.
  const slot=position<0?list.length:position
  const index=slot-Number(old>=0&&old<slot)
  const action=old<0?'추가':old===index?'적용':'이동'
  if(old!==index||s!==list[old])update(insertPage(p,s,index),s.name+' 화면 '+action)
  goBoard();showChange({id:s.id})
  notify(old===index&&s===list[old]?'이미 이 위치에 있어요':s.name+' · '+(index+1)+'번째 화면에 '+action+'했어요')
 }
 const runTour=(id:string)=>{setTry(p.planning?p:{...p,id:'preview-'+p.id});setTour(true);setPreview('tour');move(id);session(initial(p))}
 const tryNow=(k:string,n:number)=>{
  setTour(false)
  const temp=kit(!scene?generateFlow(p):p,k,n,true)
  setTry({...temp,id:'preview-'+p.id});session(initial(temp));setPreview(k);move('app-'+k)
 }
 const current=tryP.screens.find(s=>s.id===cursor)
 const all=()=>{
  let next:Project=generateFlow(p)
  if(scene){
   next=kit(next,key,v,true)
   next=changeOrder(next,[...new Set([...(next.journey||[]),'app-'+key])])
  }
  apply({...next,selectedScreen:scene?'app-'+key:next.journey?.[0]},true)
 }
 const isAdding=!!scene&&position>=0
 const single=()=>{
   const next=kit(p,key,v,false)
   const s=next.screens.find(x=>x.id==='app-'+key)!
   if(isAdding)return savedPage(s)
   if(!p.journey)return apply(next,false)
   apply(insertPage(p,s,list.some(a=>a.id===s.id)?list.findIndex(a=>a.id===s.id):list.length),false)
 }
 const i=list.findIndex(s=>s.id===cursor)
 const visible=options.filter(s=>{
   const x=getScene(s.id)!
   return (category==='전체'||x.group===category)&&(!query||[x.key,x.label,x.desc,x.group,...x.variants,s.name,x.key==='my'?'MY 마이페이지 마이 프로필':'',x.key==='splash'?'스플래시 시작 로고 인트로':'',x.key==='onboard'?'온보딩 소개 처음':'',x.key==='inbox'?'메시지 대화':''].join(' ').toLowerCase().includes(query.trim().toLowerCase()))
 })
 const same=!!existing&&variantOf(existing)===v
 useEffect(()=>{
  const esc=(e:KeyboardEvent)=>{
   if(hidden||preview||document.querySelector('dialog[open]'))return
   if(e.key==='Escape')goBack()
   if(board&&(e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'&&!(e.target as HTMLElement)?.closest?.('input,textarea,[contenteditable]')){
    e.preventDefault();if(e.shiftKey)history.redo();else history.undo()
   }
  }
  addEventListener('keydown',esc);return()=>removeEventListener('keydown',esc)
 },[hidden,preview,key,position,board,history.undo,history.redo])
 return <main className="sk-studio sk-focus" hidden={hidden} data-view={board?'overview':scene?'designs':'add'}>
  <div className="sk-body" ref={pane} onScroll={e=>setScrolled(e.currentTarget.scrollTop>e.currentTarget.clientHeight*.8)}>
   {board?<Board p={p} highlight={reveal?.id} reveal={id=>showChange({id})} watch={runTour} pick={k=>{cameFromBoard.current=true;set(k)}} insert={insert} edit={edit} update={update} {...history}/>:<>
   <div className="sk-board">
    <button className="sk-back" onClick={goBack}><ArrowLeft size={15}/>{scene&&!cameFromBoard.current?'화면 목록':mode==='pick'?'편집기로':p.journey||position>=0?'내 앱 화면':'돌아가기'}</button>
    <header className="sk-head">
     <div><h1>{scene?(existing?.name||scene.label)+' 디자인':position>=0?'화면 추가':'앱 화면 둘러보기'}<span>{scene?'3가지':scenes.length+'종'}</span></h1>
      </div>
     <div className="sk-head-actions">
      {!scene&&position<0&&<button className="btn" onClick={()=>tryNow('splash',-1)}><Play size={15}/>처음부터 체험</button>}
      {!scene&&<button className="btn primary" onClick={()=>{write('');make(true)}}><Plus size={16}/>직접 만들기</button>}
     </div>
    </header>
    {position>=0&&<div className="sk-add-hint"><Plus size={15}/>{list[position-1]?.name?'‘'+list[position-1].name+'’ 다음에 놓을 화면을 골라요.':'첫 화면을 골라요.'}<button onClick={goBoard}>취소</button></div>}
    {!scene&&<div className="sk-group-tabs"><div className="sk-find"><Search size={16}/><input ref={findInput} placeholder="채팅, 지도, 달력…" aria-label="화면 검색" value={query} onChange={e=>search(e.target.value)}/>
      {query&&<button aria-label="화면 검색어 지우기" onClick={()=>{search('');findInput.current?.focus()}}><X size={16}/></button>}
     </div>
      {groups.map(t=><button key={t} className={category===t?'active':''} onClick={()=>group(t)}>{t}</button>)}</div>}
    {!scene&&p.screens.some(s=>!list.includes(s)&&!getScene(s.id))&&<div className="sk-group-tabs"><b>내 화면</b>{p.screens.filter(s=>!list.includes(s)&&!getScene(s.id)).map(s=><button key={s.id} onClick={()=>savedPage(s)}>+ {s.name}</button>)}</div>}
    {!scene&&!visible.length&&<div className="sk-add-hint">일치하는 화면이 없어요.{category!=='전체'&&<button onClick={()=>group('전체')}>전체에서 찾기</button>}<button onClick={()=>{write(query);make(true)}}>직접 만들기 +</button></div>}
    {!scene?<div className="sk-grid">
     {visible.map((s,i)=>{
      const spec=getScene(s.id)!,exists=list.some(x=>x.id===s.id)
      return <button className="sk-sample" key={s.id} data-scene={spec.key} onClick={()=>set(spec.key)}>
       <div className="sk-scape" data-tint={i%6}><div inert><Phone p={p} screen={s}/></div>
        {exists&&<small><Check size={12}/>사용 중</small>}</div>
       <div className="sk-name"><spec.icon size={16}/><b>{s.name}</b><span>3안</span><ChevronRight size={16}/></div>
      </button>})}
    </div>:<>
     <div className="sk-variants" ref={variants}>{options.map((s,i)=><article key={key+i} data-v={i} className={'sk-card'+(i===v?' chosen':'')}>
      <button className="sk-choose" aria-pressed={i===v} onClick={()=>setV(i)}>
       <div className="sk-scape" data-tint={i===1?5:i===2?3:0}><div inert><Phone p={p} screen={s}/></div>
       {i===v&&<span className="sk-tick"><Check size={15} strokeWidth={3}/></span>}</div>
       <div className="sk-name"><b>{scene.variants[i]}</b>{variantOf(existing)===i&&existing?<span>사용 중</span>:suggestScene(p,key)===i?<span className="sk-rec"><Sparkles size={13}/>추천</span>:null}</div>
      </button>
      <button className="sk-try" onClick={()=>{setV(i);tryNow(key,i)}}><Play size={14}/>직접 체험</button>
     </article>)}</div>
     <div className="sk-mobile-options" role="group" aria-label="디자인 선택">
      {scene.variants.map((name,i)=><button key={i} aria-pressed={v===i} onClick={()=>setV(i)}>{name}</button>)}
     </div>
    </>}
   </div>
   {scene&&<footer className="sk-foot">
    <div><b>{scene.label} · {scene.variants[v]}</b><small>{existing?'직접 수정한 문구와 추가 요소는 유지해요.':'전체 추가 시 연결된 화면도 함께 만들어요.'}</small></div>
    {position<0&&<button className="btn sk-addall" onClick={()=>{if(!p.journey)all();else if(!list.includes(existing!))savedPage(options[v]);else{if(!same){update(kit(p,key,v,false),'화면 디자인 교체');showChange({id:existing!.id});notify(scene.variants[v]+' 적용 완료')}goBoard()}}}><Layers size={16}/>{!p.journey?'추천 앱 함께 구성':list.includes(existing!)?(same?'목록으로':'적용하고 목록으로'):'내 앱에 추가'}</button>}
    <button className="btn primary sk-apply" onClick={()=>same&&!isAdding?edit(existing!.id):single()}>{!existing?<Plus size={16}/>:same?<ArrowRight size={16}/>:<RefreshCcw size={15}/>}{isAdding?(list.includes(existing!)?'이 위치로 이동':'여기에 추가'):!existing?'이 화면만 추가':same?'화면 편집':'적용하고 편집'}</button>
   </footer>}</>}
  </div>
  {scrolled&&!scene&&<div className="sk-quick">
    <button aria-label={board?'화면 목록 맨 위로':'화면 검색으로'} onClick={()=>{pane.current?.scrollTo({top:0});if(!board)findInput.current?.focus({preventScroll:true})}}>
     {board?<><ArrowUp size={16}/>맨 위로</>:<><Search size={16}/>화면 검색</>}
    </button>
    <button onClick={()=>{if(board)insert(list.length);else{write(query);make(true)}}}><Plus size={16}/>{board?'맨 끝에 추가':'새 화면 만들기'}</button>
  </div>}
  {blank&&<Dialog title="직접 화면 만들기" close={()=>make(false)}><p className="u-sub">제목과 다음 버튼이 있는 화면을 만들어요. 편집기에서 원하는 요소를 추가하세요.</p><form className="u-flex" style={{marginTop:16}} onSubmit={e=>{
   e.preventDefault()
   if(!name.trim())return
   const next=blankPage(p,name.trim(),position<0?list.length:position)
   update(next,'직접 만든 화면 추가');make(false);goBoard()
   showChange({id:next.selectedScreen});notify(name.trim()+' 화면을 추가했어요')
  }}><input className="u-field" autoFocus aria-label="새 화면 이름" value={name} maxLength={23} placeholder="예) 우리 강아지 수첩" onChange={e=>write(e.target.value)}/><button className="btn primary" disabled={!name.trim()}>흐름에 추가</button></form></Dialog>}
  {preview&&current&&<Dialog title={'앱 체험 · '+current.name} close={()=>setPreview('')} width={448}>
   <div className="sk-preview">
    <div className="sk-live"><Phone p={tryP} screen={current} mode="run" session={device} setSession={session} onPage={visit} onBook={booking=>setTry({...tryP,booking})}/></div>
    <div className="sk-preview-nav"><select aria-label="체험 화면" value={cursor} onChange={e=>move(e.target.value)}>{(tour?[...list,...tryP.screens.filter(s=>!list.some(x=>x.id===s.id))]:tryP.screens).map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select><button className="btn small" onClick={()=>move(tour?list[0].id:'app-splash')}><RefreshCcw size={13}/>처음부터</button></div>
    {tour?<div className="sk-scond"><button disabled={i<=0} title="이전 화면" onClick={()=>move(list[i-1].id)}><ChevronLeft size={17}/></button>{i<0?'연결 화면':(i+1)+' / '+list.length}<button disabled={i===list.length-1} title="다음 화면" onClick={()=>move(list[i+1].id)}><ChevronRight size={17}/></button><button className="btn small" onClick={()=>edit(cursor)}>편집</button></div>:<button className="btn primary" onClick={()=>{setPreview('');if(scene)single();else all()}}>{scene?(existing?'이 디자인으로 편집':'선택한 화면 추가'):'앱 전체 편집하기'}<ArrowRight size={15}/></button>}
   </div>
  </Dialog>}
 </main>
}
