import {useEffect, useMemo, useRef, useState} from 'react'
import type {PointerEvent, RefObject} from 'react'
import {ArrowLeft, ArrowRight, ArrowUpRight, Check, ChevronRight, CircleAlert, CornerUpLeft,
 Flag, GitFork, LockKeyhole, Monitor, Pencil, Route as PathIcon, Smartphone, X} from 'lucide-react'
import type {Actor, Commit, Project, Screen, WebPage} from '../types'
import {isSignIn} from '../planning/access'
import {Phone} from '../Phone'
import Website from '../web/Website'
import {retarget, routeMap, toggleRoute} from './model'
import type {Area, Problem, Route} from './model'
import './routes.css'

type Props={p:Project;commit:Commit;close:()=>void;edit:(surface:Area,id:string)=>void}
type Node=ReturnType<typeof routeMap>['nodes'][number]
const advice:Record<Problem,string>={
 '미연결':'버튼을 눌렀을 때 열릴 화면을 골라 주세요.',
 '접근 불가':'시작 화면에서 올 수 없어요. 다른 화면의 버튼을 이곳에 연결해 주세요.',
 '복귀 불가':'처음으로 돌아가는 버튼을 연결하거나 정상 종료로 표시해 주세요.'
}
const nothing=()=>{}

function Thumbnail({p,page}:{p:Project;page:Screen|WebPage}){
 if('elements' in page)return <div inert className="rm-phone"><Phone p={p} screen={page}/></div>
 const web=p.web!
 return <div inert className="rm-site">
  <div style={{width:web.layouts.desktop.width,zoom:180/web.layouts.desktop.width}}>
   <Website p={p} web={{...web,viewport:'desktop'}} page={page} running navigate={nothing} inspect={nothing} insert={nothing}/>
  </div>
 </div>
}

// Keep the lines in the spaces between cards, including when the grid wraps.
type Box={x:number;y:number;w:number;h:number}
function connector(a:Box,b:Box){
 const down=a.y<b.y,dir=down?1:-1
 const fromX=a.x+a.w/2,toX=b.x+b.w/2
 if(a.y===b.y&&Math.abs(a.x-b.x)<a.w+65){
  const right=a.x<b.x
  return 'M'+(right?a.x+a.w:a.x)+' '+(a.y+a.h*.5)+'H'+(right?b.x-5:b.x+b.w+5)
 }
 if(a.y===b.y)return 'M'+fromX+' '+a.y+'v-14H'+toX+'V'+(b.y-4)
 const fromY=down?a.y+a.h:a.y,toY=down?b.y:b.y+b.h
 const start='M'+fromX+' '+fromY+'v'+(16*dir)
 if(Math.abs(toY-fromY)<=60)return start+'H'+toX+'V'+(toY-4*dir)
 return start+'H'+(a.x-15)+'V'+(toY-16*dir)+'H'+toX+'V'+(toY-4*dir)
}
function Arrows({grid,nodes,current}:{grid:RefObject<HTMLDivElement|null>;nodes:Node[];current:Node}){
 const [boxes,setBoxes]=useState(new Map<string,Box>())
 useEffect(()=>{
  const root=grid.current!
  const observer=new ResizeObserver(()=>{
   const next=new Map<string,Box>()
   root.querySelectorAll<HTMLElement>('[data-route-node]').forEach(el=>next.set(el.dataset.routeNode!,
    {x:el.offsetLeft,y:el.offsetTop,w:el.offsetWidth,h:el.offsetHeight}))
   setBoxes(next)
  })
  observer.observe(root)
  return ()=>observer.disconnect()
 },[nodes,grid])
 const routes=nodes.flatMap(node=>{
  const seen=new Set<string>()
  return node.edges.flatMap(r=>{
   if(!r.target||r.external||r.blocked||r.automatic||seen.has(r.target))return []
   seen.add(r.target)
   const a=boxes.get(node.id),b=boxes.get(r.target)
   if(!a||!b||a===b)return []
   const active=node.id===current.id,back=r.target===current.id
   // Distant inactive connections are revealed on selection, so the overview
   // remains readable even when a project has many overlapping branches.
   if(!active&&!back&&r.target!==nodes[node.index+1]?.id&&
    (Math.abs(a.y-b.y)>a.h+50||Math.abs(a.x-b.x)>a.w+60))return []
   return [{key:node.id+'-'+r.id,d:connector(a,b),style:active?'out':back?'in':'rest'}]
  })
 })
 return <svg className="rm-lines" aria-hidden="true">
  <defs>{['out','in','rest'].map(id=><marker key={id} id={'rm-'+id} markerWidth="7" markerHeight="7" refX="5" refY="3" orient="auto" markerUnits="userSpaceOnUse">
   <path className={'rm-'+id} d="M0 0L5 3 0 6" fill="none" strokeWidth="2"/>
  </marker>)}</defs>
  {routes.sort((a,b)=>Number(a.style==='out')-Number(b.style==='out')).map(r=>
   <path key={r.key} d={r.d} className={'rm-'+r.style} markerEnd={'url(#rm-'+r.style+')'}/>)}
 </svg>
}

type Drag={route:Route;fromX:number;fromY:number;x:number;y:number;over?:string}
function dropPoint(e:PointerEvent){
 const item=document.elementFromPoint(e.clientX,e.clientY)?.closest<HTMLElement>('[data-route-node]')
 return {x:e.clientX,y:e.clientY,over:item?.dataset.routeNode}
}
export function Routes({p,commit,close,edit}:Props){
 const dialog=useRef<HTMLDialogElement>(null),grid=useRef<HTMLDivElement>(null),panel=useRef<HTMLElement>(null)
 const [surface,area]=useState<Area>(p.activeSurface|| (p.surface==='web'?'web':'app'))
 const [actor,role]=useState<Actor>(p.roles[0].id),[signedIn,login]=useState(true)
 const [focus,choose]=useState(''),[drag,setDrag]=useState<Drag>(),[notice,say]=useState('')
 const [problems,showProblems]=useState(false)
 const {start,nodes,issues,lookup,hidden,afterLogin}=useMemo(()=>routeMap(p,surface,actor,signedIn),[p,surface,actor,signedIn])
 const current=nodes.find(s=>s.id===focus)??nodes[0]
 const active=current?.edges.filter(e=>!e.automatic)??[]
 const shortcuts=current?.edges.filter(e=>e.automatic)??[]
 const signInPage=!!current&&isSignIn(current.page)
 const destinations=[...nodes.map(n=>n.page),...signInPage?afterLogin:[]]
 useEffect(()=>{const d=dialog.current!;d.showModal();return ()=>d.close()},[])
 useEffect(()=>{if(notice){const t=setTimeout(()=>say(''),2600);return ()=>clearTimeout(t)}},[notice])
 useEffect(()=>{
  choose('');showProblems(false);say('')
  grid.current?.parentElement?.scrollTo(0,0)
 },[surface,actor,signedIn])
 const select=(id:string,scroll=false)=>{
  choose(id);showProblems(false)
  panel.current?.scrollTo(0,0)
  if(scroll)requestAnimationFrame(()=>Array.from(grid.current?.querySelectorAll<HTMLElement>('[data-route-node]')??[])
   .find(x=>x.dataset.routeNode===id)?.scrollIntoView({block:'nearest',inline:'nearest'}))
 }
 const change=(edge:Route,id:string)=>{
  if(id==='external'){
   commit(toggleRoute(p,'external',edge.id),'외부 이동 표시 변경')
   say(edge.external?'원래 연결로 되돌렸어요':'외부 이동으로 표시했어요')
   return
  }
  if(!id||!destinations.some(s=>s.id===id))return
  const next=retarget(p,surface,edge,id)
  if(next===p)return say('다른 화면을 골라 주세요')
  commit(next,'버튼의 도착 화면 변경')
  say('‘'+lookup.get(id)?.name+'’으로 연결했어요')
 }
 const handle=(edge:Route)=><button className="rm-arrow" disabled={edge.locked}
  title={edge.locked?'잠긴 요소':'화살표를 끌어 도착 화면에 놓으세요'}
  aria-label={edge.label+' 연결 화살표'}
  onPointerDown={e=>{
   if(!e.isPrimary||e.button!==0)return
   e.currentTarget.setPointerCapture(e.pointerId)
   setDrag({route:edge,fromX:e.clientX,fromY:e.clientY,...dropPoint(e)})
  }}
  onPointerMove={e=>{if(drag&&e.currentTarget.hasPointerCapture(e.pointerId))setDrag({...drag,...dropPoint(e)})}}
  onPointerUp={e=>{
   if(!drag)return
   const {over}=dropPoint(e)
   if(over)change(edge,over)
   setDrag(undefined)
  }}
  onLostPointerCapture={()=>setDrag(undefined)}
  onClick={e=>{
   const box=e.currentTarget.getBoundingClientRect()
   if(!e.detail||(e.clientX>=box.left&&e.clientX<=box.right&&e.clientY>=box.top&&e.clientY<=box.bottom))
    e.currentTarget.parentElement?.querySelector('select')?.focus()
  }}>
   {edge.locked?<LockKeyhole size={15}/>:<ArrowRight size={17}/>}
 </button>
 return <dialog className="rm-dialog" aria-label="화면 흐름도" ref={dialog}
  onCancel={e=>{e.preventDefault();if(drag)setDrag(undefined);else close()}}
  onClick={e=>{if(e.target===dialog.current)close()}}>
  <div className="rm-shell" data-area={surface}>
   <header className="rm-head">
    <div className="rm-mark"><PathIcon size={21}/></div><h2>화면 흐름도</h2>
    <span>{p.name}</span>
    <button className="icon-btn" aria-label="흐름도 닫기" onClick={close}><X size={20}/></button>
   </header>
   <div className="rm-toolbar">
    <div className="rm-switch">
     {p.surface!=='web'&&<button aria-pressed={surface==='app'} onClick={()=>area('app')}><Smartphone size={15}/>앱</button>}
     {p.web&&<button aria-pressed={surface==='web'} onClick={()=>area('web')}><Monitor size={15}/>웹</button>}
    </div>
    <select aria-label="이용자 역할" value={actor} onChange={e=>role(e.target.value as Actor)}>
     {p.roles.map(r=><option key={r.id} value={r.id}>{r.name}</option>)}
    </select>
    <select aria-label="로그인 상태" value={signedIn?'in':'out'} onChange={e=>login(e.target.value==='in')}>
     <option value="in">로그인 후</option><option value="out">로그인 전</option>
    </select>
    <div className="rm-count">화면 {nodes.length}개{hidden>0?' · 로그인 필요 '+hidden+'개':''}</div>
    <button className="rm-issues" data-alert={!!issues.length} aria-pressed={problems} onClick={()=>showProblems(!problems)}>
     {issues.length?<><CircleAlert size={15}/>확인 필요 {issues.length}</>:<><Check size={16}/>연결 이상 없음</>}
    </button>
   </div>
   <div className="rm-body">
    <div className="rm-canvas">
     {current?<div className="rm-grid" ref={grid}>
      <Arrows grid={grid} nodes={nodes} current={current}/>
      {nodes.map(node=>{
       const {page,id,index}=node
       const count=node.edges.filter(e=>!e.automatic).length
       const issue=node.issue??node.edges.find(e=>e.issue)?.issue
       const linked=active.some(e=>e.target===id&&!e.blocked&&!e.external)
       return <article key={id} className="rm-card" data-route-node={id} data-focus={id===current.id}
         data-over={!!drag&&drag.over===id&&id!==drag.route.owner} data-linked={linked}>
        <button className="rm-title" title={page.name+' 연결 보기'} onClick={()=>select(id)} aria-pressed={id===current.id}>
         <span>{id===start?<Flag size={13}/>:String(index+1).padStart(2,'0')}</span>
         <strong>{page.name}</strong>{node.auth&&<LockKeyhole size={13}/>}
        </button>
        <div className="rm-thumb" role="button" tabIndex={0} aria-label={page.name+' 화면 편집'} onClick={()=>edit(surface,id)}
         onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();edit(surface,id)}}}>
         <Thumbnail p={p} page={page}/><i><Pencil size={12}/>편집</i>
        </div>
        <button className="rm-state" data-warning={!!issue} onClick={()=>select(id)} aria-label={page.name+' 경로 보기'}>
         {issue?<><CircleAlert size={13}/>{issue}</>:node.end?<><Flag size={13}/>정상 종료</>:id===start?<><Flag size={13}/>시작점</>:<><GitFork size={13}/>버튼 {count}개</>}
         <ChevronRight size={14}/>
        </button>
       </article>
      })}
     </div>:<div className="rm-empty"><LockKeyhole size={24}/><strong>열 수 있는 화면이 없어요</strong>
      <p>역할이나 로그인 상태를 바꿔 보세요.</p></div>}
    </div>
    <aside ref={panel} className="rm-panel">
     {problems?<><header><h3>연결 점검</h3><button className="icon-btn" aria-label="경로로 돌아가기" onClick={()=>showProblems(false)}><ArrowLeft size={17}/></button></header>
     {!issues.length&&<p>{nodes.length?'현재 조건에서 끊긴 경로를 찾지 못했어요.':'이용자 역할과 로그인 상태를 확인해 주세요.'}</p>}
      {issues.map((issue,i)=><button key={i} className="rm-problem" onClick={()=>select(issue.owner,true)}>
       <span>{issue.kind}</span><strong>{lookup.get(issue.owner)?.name}{issue.button?' · '+issue.label:''}</strong>
       <small>{advice[issue.kind]}</small>
      </button>)}
     </>:current&&<>
      <header><h3>{current.page.name}</h3><button className="btn small" onClick={()=>edit(surface,current.id)}><Pencil size={13}/>편집</button></header>
      <div className="rm-flags">
       {!signInPage&&<label><input type="checkbox" checked={current.auth} onChange={()=>commit(toggleRoute(p,'auth',current.id),'로그인 조건 변경')}/>로그인 필요</label>}
       <label><input type="checkbox" checked={current.end} onChange={()=>commit(toggleRoute(p,'ends',current.id),'정상 종료 변경')}/>정상 종료</label>
      </div>
      {current.end?<p className="rm-note">사용자가 정상 종료로 지정해 복귀 경로를 검사하지 않아요.</p>:
       current.issue&&<p className="rm-note">{advice[current.issue]}</p>}
      <h4>버튼을 누르면</h4>
      <p>{active.length?'화살표를 끌어 화면에 놓거나 도착지를 골라요.':'이동 버튼이 없어요. 편집에서 버튼을 추가해 보세요.'}</p>
      {active.map(edge=>{
       const target=nodes.find(s=>s.id===edge.target)
       const back=!!target&&target.index<current.index
       return <div className="rm-edge" key={edge.id} data-issue={!!edge.issue}>
        <strong>{edge.label}</strong>
        {edge.condition&&!edge.external&&<small>{edge.condition}</small>}
        <div>{handle(edge)}
         <select value={edge.external?'external':destinations.find(s=>s.id===edge.target)?.id??''} disabled={edge.locked} aria-label={edge.label+' 도착 화면'} onChange={e=>change(edge,e.target.value)}>
          <option value="" disabled>{edge.blocked||'연결할 화면 선택'}</option>
          {destinations.map(n=><option key={n.id} value={n.id} disabled={n.id===current.id}>{n.name}</option>)}
          <option value="external">외부 이동</option>
         </select>
         {target&&!edge.external&&<button className="icon-btn" title={target.page.name+' 경로 보기'} onClick={()=>select(target.id,true)}>
          {back?<CornerUpLeft size={16}/>:<ArrowUpRight size={16}/>}</button>}
        </div>
        {edge.locked&&<small>잠긴 버튼은 편집에서 잠금을 풀어 주세요.</small>}
        {edge.external?<small>외부 이동으로 지정해 내부 연결 검사에서 제외했어요.</small>:
         edge.blocked?<small>{lookup.get(edge.target!)?.name} · {edge.blocked}</small>:
         back?<small>앞선 화면으로 돌아가요.</small>:edge.issue&&<small>{advice[edge.issue]}</small>}
       </div>
      })}
      {shortcuts.length>0&&<><h4>{surface==='web'?'상단 메뉴':'기본 메뉴'}로 이동</h4>
       <div className="rm-shortcuts">{shortcuts.map(edge=><button key={edge.id} onClick={()=>select(edge.target!,true)}>
        <ArrowRight size={13}/>{lookup.get(edge.target!)?.name}</button>)}</div></>}
     </>}
    </aside>
   </div>
   {notice&&<div className="rm-feedback" role="status">{notice}</div>}
   {drag&&<svg className="rm-drag" aria-hidden="true"><path d={'M'+drag.fromX+' '+drag.fromY+' L'+drag.x+' '+drag.y} markerEnd="url(#rm-out)"/></svg>}
  </div>
 </dialog>
}
