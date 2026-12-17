import {useState,useEffect,useMemo,useRef} from 'react'
import {ArrowLeft,ArrowRight,Check,Plus,Layers,Play,ChevronRight,Grid2X2,Sparkles,X,PenTool,LayoutTemplate,RefreshCcw,PanelTop} from 'lucide-react'
import {Board} from './Board'
import {ordered,insertPage,blankPage,suggestFlow,changeOrder,generateFlow} from './flow'
import {Search,ChevronLeft} from 'lucide-react'
import type {Project,Screen,Commit} from '../types'
import {scenes,getScene,suggestScene,variantOf,tabs} from './spec'
import {screenFor,kit} from './blocks'
import {Phone} from '../Phone'
import {Dialog} from '../Home'
import {initial} from '../sim/engine'
import './studio.css'
type Props={update:Commit;mode?:string;undo:()=>void;redo:()=>void;canUndo:boolean;canRedo:boolean;p:Project;back:()=>void;use:(project:Project,all:boolean)=>void;edit:(id:string)=>void}
export default function Studio({p,back,use:apply,edit,update,mode,...history}:Props){
 const [board,showBoard]=useState(mode!=='pick'&&!!p.journey)
 const [position,at]=useState(-1),[query,search]=useState(''),[category,group]=useState('전체')
 const [blank,make]=useState(false),[name,write]=useState('')
 const list=ordered(p)
 const hint=suggestFlow(p)
 const groups=['전체',...new Set(scenes.map(s=>s.group))]
 const [tour,setTour]=useState(false)
 const [key,choose]=useState(mode==='pick'?getScene(p.selectedScreen||'')?.key||'':'')
 const scene=getScene('app-'+key)
 const existing=p.screens.find(s=>s.id==='app-'+key)
 const installed=scenes.filter(t=>p.screens.some(s=>s.id==='app-'+t.key))
 const num=hint.order.filter(id=>!p.screens.some(s=>s.id===id)).length
 const [v,setV]=useState(existing?variantOf(existing):suggestScene(p,key))
 const [preview,setPreview]=useState(''),[cursor,move]=useState(''),[device,session]=useState(()=>initial(p))
 const pane=useRef<HTMLDivElement>(null)
 const set=(k:string)=>{showBoard(false);const old=p.screens.find(s=>s.id==='app-'+k);setV(old?variantOf(old):suggestScene(p,k));choose(k);pane.current?.scrollTo(0,0)}
 const options=useMemo(()=>scene?[0,1,2].map(n=>screenFor(p,key,n)):scenes.map(t=>p.screens.find(s=>s.id==='app-'+t.key)||screenFor(p,t.key,suggestScene(p,t.key))),[p,key])
 const [tryP,setTry]=useState(p)
 const visit=(id:string)=>{
  if(!tryP.screens.some(s=>s.id===id)){
   const spec=getScene(id)
   if(!spec){move(tryP.screens[0].id);return}
   setTry({...tryP,screens:[...tryP.screens,screenFor(tryP,spec.key,suggestScene(tryP,spec.key))]})
  }
  move(id)
 }
 const insert=(index:number)=>{at(index);set('');search('');group('전체')}
 const goBoard=()=>{set('');at(-1);showBoard(true)}
 const savedPage=(s:Screen)=>{update(insertPage(p,s,position<0?list.length:position),s.name+' 화면을 흐름에 추가');goBoard()}
 const runTour=(id:string)=>{setTry({...p,id:'preview-'+p.id});setTour(true);setPreview('tour');move(id);session(initial(p))}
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
   return (category==='전체'||x.group===category)&&(!query||[x.key,x.label,x.desc,x.group,...x.variants,s.name,x.key==='my'?'마이페이지 마이 프로필':'',x.key==='splash'?'시작 로고 인트로':'',x.key==='inbox'?'메시지 대화':''].join(' ').toLowerCase().includes(query.trim().toLowerCase()))
 })
 const same=!!existing&&variantOf(existing)===v
 useEffect(()=>{
  const esc=(e:KeyboardEvent)=>{if(e.key==='Escape'&&!preview&&!document.querySelector('dialog[open]'))key?set(''):position>=0?goBoard():back()}
  addEventListener('keydown',esc);return()=>removeEventListener('keydown',esc)
 },[preview,key,position,board])
 return <main className="sk-studio">
  <aside className="sk-menu">
   <div className="sk-menu-head"><Layers size={18}/>화면 디자인</div>
   <button className={'sk-flow'+(board?' active':'')} onClick={goBoard}><LayoutTemplate size={16}/>내 앱 흐름<small>{list.length}</small></button>
   <button className={!scene&&!board?'on':''} onClick={()=>{set('');group('전체');search('')}}><Grid2X2 size={16}/>전체 화면 <small>{scenes.length}</small></button>
   {scenes.map(({key:k,label,group,icon:Icon},i)=><div key={k}>
    {scenes[i-1]?.group!==group&&<strong>{group}</strong>}
    <button onClick={()=>set(k)} className={!board&&k===key?'on':''}><Icon size={16}/>{label}{installed.some(s=>s.key===k)&&<Check size={14}/>}</button>
   </div>)}
  </aside>
  <div className="sk-body" ref={pane}>
   {board?<Board p={p} watch={runTour} pick={set} insert={insert} edit={edit} update={update} {...history}/>:<>
   <div className="sk-board">
    <button className="sk-back" onClick={()=>scene?set(''):p.journey||position>=0?goBoard():back()}><ArrowLeft size={15}/>{scene?'전체 화면':p.journey||position>=0?'내 앱 흐름':'돌아가기'}</button>
    <header className="sk-head">
     <div><h1>{scene?scene.label+' 화면':'앱 화면 둘러보기'}<span>{scene?'3가지 디자인':scenes.length+'종 · '+scenes.length*3+'개 시안'}</span></h1>
      <p>{scene?scene.desc:'화면을 고르면 세 가지 디자인을 비교할 수 있어요. 앱에 맞는 추천 구성도 한 번에 만들 수 있어요.'}</p></div>
     <div className="sk-head-actions">
      <button className="btn" onClick={()=>tryNow(scene?key:'splash',scene?v:-1)}><Play size={15}/>{scene?'선택안 체험':'처음부터 체험'}</button>
      {!scene&&<button className="btn primary" onClick={()=>{write('');make(true)}}><Plus size={16}/>직접 만들기</button>}
     </div>
    </header>
    {position>=0&&<div className="sk-add-hint"><Plus size={15}/>{list[position-1]?.name?'‘'+list[position-1].name+'’ 다음에 놓을 화면을 골라요.':'첫 화면을 골라요.'}<button onClick={goBoard}>취소</button></div>}
    {!scene&&<div className="sk-group-tabs"><label className="sk-find"><Search size={16}/><input placeholder="채팅, 지도, 달력…" aria-label="화면 검색" value={query} onChange={e=>search(e.target.value)}/></label>
      {groups.map(t=><button key={t} className={category===t?'active':''} onClick={()=>group(t)}>{t}</button>)}</div>}
    {!scene&&p.screens.some(s=>!list.includes(s)&&!getScene(s.id))&&<div className="sk-group-tabs"><b>내 화면</b>{p.screens.filter(s=>!list.includes(s)&&!getScene(s.id)).map(s=><button key={s.id} onClick={()=>savedPage(s)}>+ {s.name}</button>)}</div>}
    {!scene&&!visible.length&&<div className="sk-add-hint">일치하는 화면이 없어요.<button onClick={()=>{write(query);make(true)}}>직접 만들기 +</button></div>}
    {!scene?<div className="sk-grid">
     {visible.map((s,i)=>{
      const spec=getScene(s.id)!,exists=list.some(x=>x.id===s.id)
      return <button className="sk-sample" key={s.id} data-scene={spec.key} onClick={()=>set(spec.key)}>
       <div className="sk-scape" data-tint={i%6}><div inert><Phone p={p} screen={s}/></div>
        {exists&&<small><Check size={12}/>사용 중</small>}</div>
       <div className="sk-name"><spec.icon size={16}/><b>{s.name}</b><span>3안</span><ChevronRight size={16}/></div>
      </button>})}
    </div>:<>
     <div className="sk-variants">{options.map((s,i)=><article key={key+i} data-v={i} className={'sk-card'+(i===v?' chosen':'')}>
      <button className="sk-choose" aria-pressed={i===v} onClick={()=>setV(i)}>
       <div className="sk-scape" data-tint={i===1?5:i===2?3:0}><div inert><Phone p={p} screen={s}/></div>
       {i===v&&<span className="sk-tick"><Check size={15} strokeWidth={3}/></span>}</div>
       <div className="sk-name"><b>{scene.variants[i]}</b>{variantOf(existing)===i&&existing?<span>사용 중</span>:suggestScene(p,key)===i?<span className="sk-rec"><Sparkles size={13}/>추천</span>:null}</div>
      </button>
      <button className="sk-try" onClick={()=>{setV(i);tryNow(key,i)}}><Play size={14}/>직접 체험</button>
     </article>)}</div>
     <div className="sk-route"><b>앱 흐름</b>{scenes.slice(0,4).map((s,i)=><div key={s.key}><button onClick={()=>set(s.key)} className={s.key===key?'on':''}>{s.label}</button><ChevronRight size={13}/></div>)}<span>하단 탭</span>{tabs.slice(1).map(t=><button key={t.key} onClick={()=>set(t.key)} className={t.key===key?'on':''}>{t.label}</button>)}</div>
    </>}
   </div>
   {scene&&<footer className="sk-foot">
    <div><b>{scene.label} · {scene.variants[v]}</b><small>{existing?'직접 수정한 문구와 추가 요소는 유지해요.':'전체 추가 시 연결된 화면도 함께 만들어요.'}</small></div>
    {position<0&&<button className="btn sk-addall" onClick={()=>{if(!p.journey)all();else if(!list.includes(existing!))savedPage(options[v]);else{const n=kit(p,key,v,false);update(n,'화면 디자인 교체');goBoard()}}}><Layers size={16}/>{!p.journey?'추천 앱 함께 구성':list.includes(existing!)?'흐름에 반영':'흐름에 추가'}</button>}
    <button className="btn primary sk-apply" onClick={()=>same&&!isAdding?edit(existing!.id):single()}>{!existing?<Plus size={16}/>:same?<ArrowRight size={16}/>:<RefreshCcw size={15}/>}{isAdding?(list.includes(existing!)?'이 위치로 이동':'여기에 추가'):!existing?'이 화면만 추가':same?'화면 편집':'디자인 교체'}</button>
   </footer>}</>}
  </div>
  {blank&&<Dialog title="직접 화면 만들기" close={()=>make(false)}><p className="u-sub">제목과 다음 버튼이 있는 화면을 만들어요. 편집기에서 원하는 요소를 추가하세요.</p><form className="u-flex" style={{marginTop:16}} onSubmit={e=>{e.preventDefault();if(!name.trim())return;update(blankPage(p,name.trim(),position<0?list.length:position),'직접 만든 화면 추가');make(false);goBoard()}}><input className="u-field" autoFocus aria-label="새 화면 이름" value={name} maxLength={23} placeholder="예) 우리 강아지 수첩" onChange={e=>write(e.target.value)}/><button className="btn primary" disabled={!name.trim()}>흐름에 추가</button></form></Dialog>}
  {preview&&current&&<Dialog title={'앱 체험 · '+current.name} close={()=>setPreview('')} width={448}>
   <div className="sk-preview">
    <div className="sk-live"><Phone p={tryP} screen={current} mode="run" session={device} setSession={session} onPage={visit} onBook={booking=>setTry({...tryP,booking})}/></div>
    <div className="sk-preview-nav"><select aria-label="체험 화면" value={cursor} onChange={e=>move(e.target.value)}>{(tour?[...list,...tryP.screens.filter(s=>!list.some(x=>x.id===s.id))]:tryP.screens).map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select><button className="btn small" onClick={()=>move(tour?list[0].id:'app-splash')}><RefreshCcw size={13}/>처음부터</button></div>
    {tour?<div className="sk-scond"><button disabled={i<=0} title="이전 화면" onClick={()=>move(list[i-1].id)}><ChevronLeft size={17}/></button>{i<0?'연결 화면':(i+1)+' / '+list.length}<button disabled={i===list.length-1} title="다음 화면" onClick={()=>move(list[i+1].id)}><ChevronRight size={17}/></button><button className="btn small" onClick={()=>edit(cursor)}>편집</button></div>:<button className="btn primary" onClick={()=>{setPreview('');if(scene)single();else all()}}>{scene?(existing?'이 디자인으로 편집':'선택한 화면 추가'):'앱 전체 편집하기'}<ArrowRight size={15}/></button>}
   </div>
  </Dialog>}
 </main>
}
