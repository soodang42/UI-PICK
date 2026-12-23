import {DesignThread} from '../studio/DesignThread'
import {PanelResizers} from '../studio/PanelResizers'
import {hasServer as aiAvailable} from '../ai/connection'
import {MessageCircle} from 'lucide-react'
import {Consistency} from '../edits/DesignReview'
import {Locks} from '../edits/LockControls'
import {useEffect, useLayoutEffect, useRef, useState} from 'react'
import {LayoutBar} from '../open/Presentation'
import {ConceptPicker} from '../concepts/Gallery'
import {ScopedEdit} from '../edits/ScopedEdit'
import type {CSSProperties} from 'react'
import {
  AlignCenter, AlignLeft, ArrowDown, ArrowRight, ArrowUp, Check, ChevronDown,
  Columns3, Component, Copy, File, GripVertical, Image, LayoutGrid, Lock,
  Monitor, MousePointerClick, PanelBottom, PanelLeft, Pencil, Play,
  Plus, Redo2, SlidersHorizontal, Smartphone, Square, Tablet,
  Text, Trash2, Undo2, Unlock, X
} from 'lucide-react'
import type {Actor,Commit, Project, WebDesign, WebLayout, WebPage, WebSection, WebWidth} from '../types'
import {canVisit,isSignIn,previewPages,webAction,webSimulation} from '../planning/access'
import {initial,focusScreen,perform,type State} from '../sim/engine'
import {uid} from '../data'
import {Dialog} from '../Home'
import Website, {visibleColumns} from './Website'
import {PatternSettings, buttonText, isLinkPattern, patternName} from './WebPattern'
import './web.css'

type Props = {
  planning:()=>void
  chat:boolean
  onChat:(v:boolean)=>void
  p:Project
  commit:Commit
  copyProject?:(p:Project)=>void
  go:(view:'library',sectionId?:string)=>void
  focusSection?:string
  notify:(message:string)=>void
  canUndo?:boolean
  canRedo?:boolean
  revert?:(forward?:boolean)=>void
}
type Kind = WebSection['kind']
type Preview = {id:string; viewport:WebWidth; fit:boolean; navigated?:boolean;actor?:Actor;signedIn?:boolean}
const widths = {
  desktop: {label:'PC', icon:Monitor, min:1024, max:1920},
  tablet: {label:'태블릿', icon:Tablet, min:600, max:1023},
  mobile: {label:'모바일', icon:Smartphone, min:320, max:599}
}
const blocks = {
  pattern: {label:'디자인 요소', icon:Component, description:'다양한 UI를 직접 체험하고 선택'},
  hero: {label:'첫 화면 소개', icon:Image, description:'첫인상을 정하는 큰 제목과 대표 버튼'},
  features: {label:'카드 목록', icon:LayoutGrid, description:'여러 내용을 열과 간격에 맞춰 정리'},
  text: {label:'본문', icon:Text, description:'제목과 긴 설명을 담는 글 영역'},
  cta: {label:'강조 버튼', icon:MousePointerClick, description:'다음 페이지로 연결하는 강조 영역'},
  footer: {label:'하단 안내', icon:PanelBottom, description:'페이지 하단의 안내 정보'}
}
function makeSection(kind:Exclude<Kind,'pattern'>, p:Project):WebSection {
  const hero = kind==='hero'
  return {
    id:uid(), kind, title:hero||kind==='footer'?p.name:blocks[kind].label,
    body:kind==='features'?p.plan.features.join('\n'):'',
    button:hero||kind==='cta'?'시작하기':'', align:kind==='cta'?'center':'left'
  }
}

function Metric({label,value,min,max,change}:{
  label:string; value:number; min:number; max:number; change:(value:number)=>void
}) {
  const [draft, setDraft] = useState<string>()
  const finish = () => {
    if (draft?.trim()) {
      const next = Math.max(min, Math.min(max, Math.round(Number(draft))))
      if (Number.isFinite(next) && next!==value) change(next)
    }
    setDraft(undefined)
  }
  return <label className="wb-metric">{label}
    <span><input aria-label={label} type="number" min={min} max={max} value={draft??value}
      onChange={e=>{
        const input = e.currentTarget
        setDraft(input.value)
        if (input.value!=='' && input.validity.valid) change(input.valueAsNumber)
      }}
      onKeyDown={e=>{if(e.key==='Enter')e.currentTarget.blur()}}
      onBlur={finish}/>{label!=='열 수'&&<small>px</small>}
    </span>
  </label>
}

export default function WebEditor({p,planning,chat,onChat,commit,copyProject,go,focusSection,notify,canUndo,canRedo,revert}:Props) {
  // Testing a link, device or zoom must leave the saved workspace untouched.
  const [preview,setPreview] = useState<Preview>()
  const [instruction,setInstruction]=useState('')
  const [aiEdit,showAIEdit]=useState(false)
  const [simulation,simulate]=useState<State>()
  const web = preview?{...p.web!,viewport:preview.viewport}:p.web!
  const {layouts,viewport,pages} = web
  const layout = layouts[viewport]
  const device = widths[viewport]
  const running = preview!==undefined
  const page = pages.find(x=>x.id===(preview?.id??web.selectedPage))??pages[0]
  const [selection,select] = useState(focusSection??'')
  const section = page.sections.find(s=>s.id===selection)??page.sections[0]
  const index = page.sections.indexOf(section)
  const [panel,showPanel] = useState<'pages'|'settings'|''>('')
  const [consistency,showConsistency]=useState(false)
  const [dialog,setDialog] = useState<'create'|'rename'|'section'|'delete'|'delete-page'|''>('')
  const [name,setName] = useState('')
  const duplicateName = (dialog==='rename'||dialog==='create')&&pages.some(x=>
    (dialog==='create'||x.id!==page.id)&&x.name.trim()===name.trim())
  const [redirect,setRedirect] = useState('')
  const [editorFit,setFit] = useState(true)
  const fit=preview?.fit??editorFit
  const [available,setAvailable] = useState(0)
  const [drag,setDrag] = useState('')
  const [over,setOver] = useState('')
  const canvas = useRef<HTMLDivElement>(null)
  const inspector = useRef<HTMLElement>(null)
  const outline = useRef<HTMLElement>(null)
  const accent = section?.accent||p.design.accent
  const palette = ['#315eff','#8054da','#dc477d','#e56726','#0f9076','#17233d']
  const highlight = (field:string) => {
    requestAnimationFrame(()=>{
      const card=field.startsWith('card-')?Number(field.slice(5)):-1
      const input=inspector.current?.querySelector<HTMLInputElement|HTMLTextAreaElement>(
        '[data-edit="'+(card<0?field:'body')+'"]')
      if(!input||input.disabled)return
      input.focus({preventScroll:true})
      input.scrollIntoView({block:'nearest'})
      if(card<0)input.select()
      else {
        const lines=input.value.split('\n')
        const start=lines.slice(0,card).reduce((n,line)=>n+line.length+1,0)
        input.setSelectionRange(start,start+(lines[card]?.length??0))
        input.scrollTop=Math.max(0,card*parseFloat(getComputedStyle(input).lineHeight)-input.clientHeight/2)
      }
    })
  }
  const inspect = (id:string,field?:string) => {
    select(id)
    if(window.matchMedia('(max-width: 940px)').matches)showPanel('settings')
    if(field)highlight(field)
  }
  useLayoutEffect(()=>{inspector.current?.scrollTo(0,0)},[section?.id,panel])
  const zoom = fit&&available?Math.min(1, available/layout.width):1
  const save = (patch:Partial<WebDesign>,reason:string) =>
    commit({...p, web:{...web,...patch}},reason)
  const editPage = (patch:Partial<WebPage>,reason:string) =>
    save({pages:pages.map(x=>x.id===page.id?{...page,...patch}:x)},reason)
  const update = (patch:Partial<WebSection>,reason='웹 섹션 수정') => {
    if(!section || (section.locked && patch.locked!==false)) return
    editPage({sections:page.sections.map(s=>s.id===section.id?{...s,...patch}:s)},reason)
  }
  const resize = (patch:Partial<WebLayout>,field:string) =>
    save({layouts:{...layouts,[viewport]:{...layout,...patch}}},device.label+' '+field+' 수치')
  const setWidth = (target:WebWidth) => {
    if(preview)return setPreview({...preview,viewport:target,fit:true})
    if(target!==viewport) save({viewport:target},'웹 미리보기 너비 변경')
    setFit(true)
  }
  const launch=(role:Actor,stay=false)=>{
    if(!p.planning){setPreview({id:page.id,viewport,fit});return}
    const allowed=previewPages(p,pages,role)
    const start=stay&&allowed.includes(page)?page:allowed.find(isSignIn)??allowed[0]
    if(!start)return notify('이 역할로 시작할 수 있는 페이지가 없어요.')
    if(!running)simulate(initial(webSimulation(p)))
    setPreview({actor:role,id:start.id,viewport,fit,navigated:start.id!==page.id})
  }
  const navigate = (id:string,trigger?:string) => {
    if(preview&&trigger&&p.routeSettings?.external.includes(trigger))return notify('외부로 연결되는 버튼이에요. 미리보기에서는 이동하지 않아요.')
    if(!pages.some(x=>x.id===id))return
    if(preview){
      const actor=preview.actor
      const el=trigger?page.sections.find(s=>s.id===trigger)?.pattern:undefined
      const action=webAction(el)
      if(actor&&el&&action&&simulation){
        const project=webSimulation(p)
        const subject=actor==='admin'?p.roles.find(r=>simulation.members[r.id].status==='pending')?.id:undefined
        const next=perform(project,focusScreen(project,simulation,actor,page.id),{actor,subject,elementId:el.id,expected:el.label})
        simulate(next)
        notify(next.logs.at(-1)!.reason)
        return
      }
      const signedIn=preview.signedIn||!!trigger&&isSignIn(page)
      if(preview.actor&&!previewPages(p,pages,preview.actor,signedIn).some(item=>item.id===id))
        return notify('현재 역할과 로그인 상태로는 열 수 없는 페이지예요.')
      setPreview({...preview,id,navigated:true,signedIn})
    }
    else {
      if(id!==page.id) save({selectedPage:id},'웹 페이지 선택')
      select('')
      showPanel('')
    }
    canvas.current?.scrollTo(0,0)
  }
  const reveal = (id:string,focus=false) => {
    requestAnimationFrame(()=>{
      const item = Array.from(canvas.current?.querySelectorAll<HTMLElement>('[data-web-section]')??[])
        .find(x=>x.dataset.webSection===id)
      item?.scrollIntoView({block:'nearest',inline:'nearest'})
      if(focus)item?.focus({preventScroll:true})
    })
  }
  const choose = (id:string) => {
    select(id)
    showPanel('')
    reveal(id)
  }
  const moveAllowed = (from:number,to:number) =>
    from>=0 && to>=0 && to<page.sections.length && from!==to &&
    !page.sections.slice(Math.min(from,to),Math.max(from,to)+1).some(x=>x.locked)
  const move = (from:number,to:number) => {
    if(from===to)return
    if(!moveAllowed(from,to))return notify('순서를 바꾸려면 해당 구간의 잠금을 먼저 해제하세요.')
    const sections = [...page.sections]
    const [moved] = sections.splice(from,1)
    sections.splice(to,0,moved)
    editPage({sections},'웹 섹션 순서 변경')
    choose(moved.id)
  }
  const add = (value:WebSection,duplicate=false) => {
    const sections = [...page.sections]
    sections.splice(index+1,0,value)
    editPage({sections},duplicate?'웹 섹션 복제':'웹 섹션 추가')
    choose(value.id)
    if(duplicate)notify('바로 아래에 복사했어요.')
    else if(!value.pattern&&!value.locked)inspect(value.id,'title')
    setDialog('')
  }
  const close = ()=>setDialog('')
  const namePage = () => {
    const title = name.trim()
    if(!title||duplicateName)return
    if(dialog==='rename') {
      if(page.name!==title)editPage({name:title},'웹 페이지 이름 변경')
    }
    else {
      const next = {id:uid(),name:title,roles:page.roles,sections:[{...makeSection('hero',p),title}]}
      save({selectedPage:next.id,pages:[...pages,next]},'웹 페이지 추가')
      select(next.sections[0].id)
      showPanel('')
    }
    close()
  }
  const remaining=dialog==='delete-page'?pages.filter(x=>x.id!==page.id):[]
  const linked=remaining.flatMap(x=>x.sections.filter(s=>s.target===page.id).map(s=>({page:x,section:s})))
  const locked=page.sections.some(s=>s.locked)||linked.some(x=>x.section.locked)
  const askDeletePage=()=>{
    const others=pages.filter(x=>x.id!==page.id)
    // Avoid sending a button back to its own page if a different page exists.
    const fallback=others.find(x=>!x.sections.some(s=>s.target===page.id))??others[0]
    setRedirect(fallback.id)
    setDialog('delete-page')
  }
  const deletePage=()=>{
    if(locked||!remaining.length||!revert||!remaining.some(x=>x.id===redirect))return
    const next=remaining.map(x=>({...x,sections:x.sections.map(s=>s.target===page.id?{...s,target:redirect}:s)}))
    // Keep deletion and retargeting as one undoable design edit.
    save({selectedPage:redirect,pages:next},'웹 페이지 삭제')
    select('')
    showPanel('')
    close()
    notify('페이지를 삭제했어요. 실행 취소로 복원할 수 있어요.')
  }
  useLayoutEffect(()=>{
    const observer = new ResizeObserver(([entry])=>setAvailable(Math.floor(entry.contentRect.width)))
    observer.observe(canvas.current!)
    return ()=>observer.disconnect()
  },[])
  useLayoutEffect(()=>{canvas.current?.scrollTo(0,0)},[page.id,running])
  // Hiding the inspector changes fitted zoom on the next resize pass. Keep
  // the current edit in sight, except after following a link in the preview.
  useLayoutEffect(()=>{
    if(section&&section.id===selection&&page.id===web.selectedPage&&!preview?.navigated)reveal(section.id)
  },[page.id,running,zoom,layout.width])
  useLayoutEffect(()=>{
    if(running)return
    outline.current?.querySelector('.wb-pages [aria-current]')?.scrollIntoView({block:'nearest'})
    outline.current?.querySelector('.wb-layer[aria-pressed=true]')?.scrollIntoView({block:'nearest'})
  },[page.id,section?.id,panel,running,index])
  useEffect(()=>{
    if(!focusSection)return
    select(focusSection)
    reveal(focusSection,true)
  },[focusSection])
  useEffect(()=>{
    function shortcuts(e:KeyboardEvent) {
      if(dialog||e.defaultPrevented||e.isComposing||document.querySelector('dialog[open]'))return
      if(!running&&revert&&(e.ctrlKey||e.metaKey)&&!e.altKey&&['z','y'].includes(e.key.toLowerCase())
        &&!(e.target instanceof Element&&e.target.closest('input,textarea,select,[contenteditable]'))){
        e.preventDefault()
        revert(e.shiftKey||e.key.toLowerCase()==='y')
        return
      }
      if(e.key!=='Escape')return
      showPanel('')
      setPreview(undefined)
    }
    document.addEventListener('keydown',shortcuts)
    return ()=>document.removeEventListener('keydown',shortcuts)
  },[dialog,running,revert])

  return <main className={'wb-editor'+(running?' wb-running':'')} data-panel={panel}>
    {!running&&<PanelResizers mode="web"/>}
    <header className="wb-toolbar">
      {!running&&<button className="icon-btn wb-mobile" title="페이지와 섹션" aria-label="대화와 페이지 구성" onClick={()=>showPanel('pages')}><PanelLeft size={18}/><span>대화 · 구성</span></button>}
      {preview?.actor?<select className="wb-actor" aria-label="웹 실행 역할" value={preview.actor} onChange={e=>launch(e.target.value as Actor)}>
        {p.roles.map(r=><option key={r.id} value={r.id}>{r.name}</option>)}
      </select>:<div className="wb-heading">
        <File size={16}/><b>{page.name}</b>
        {!running&&<ConceptPicker compact p={p} commit={commit}/>}
        {!running&&<button className="icon-btn" title="페이지 이름 변경" aria-label="페이지 이름 변경" onClick={()=>{setName(page.name);setDialog('rename')}}><Pencil size={14}/></button>}
      </div>}
      <div className="wb-devices" role="group" aria-label="웹 화면 너비">
        {(Object.keys(widths) as WebWidth[]).map(key=>{
          const {label,icon:Icon}=widths[key]
          return <button aria-label={label} title={label+' · '+layouts[key].width+'px'} aria-pressed={viewport===key}
            key={key} onClick={()=>setWidth(key)}><Icon size={16}/><span>{label}</span></button>
        })}
      </div>
      <button className="wb-zoom" title={fit?'원본 크기':'화면에 맞추기'} onClick={()=>preview?setPreview({...preview,fit:!fit}):setFit(!fit)} aria-pressed={fit}>
        {fit?'맞춤':'원본'} · {Math.round(zoom*100)}%
      </button>
      {!running&&revert&&<div className="wb-history">
        <button className="icon-btn" disabled={!canUndo} title="실행 취소" aria-label="실행 취소" onClick={()=>revert()}><Undo2 size={17}/></button>
        <button className="icon-btn" disabled={!canRedo} title="다시 실행" aria-label="다시 실행" onClick={()=>revert(true)}><Redo2 size={17}/></button>
      </div>}
      {!running&&<button className="icon-btn wb-mobile" title="디자인 속성" aria-label="디자인 속성" onClick={()=>showPanel('settings')}><SlidersHorizontal size={17}/><span>수정</span></button>}

      <button className="btn primary small wb-play" onClick={()=>{
        showPanel('')
        if(running)setPreview(undefined)
        else launch(p.roles.find(r=>canVisit(p,page,r.id))?.id??p.roles[0].id,true)
      }}>
        {running?<><Square size={13} fill="currentColor"/>편집으로</>:<><Play size={13} fill="currentColor"/>미리보기</>}
      </button>
    </header>
    {consistency&&<Consistency p={p} commit={commit} close={()=>showConsistency(false)}/>}
    {aiEdit&&<ScopedEdit initialText={instruction} p={p} surface="web" owner={page.id} selected={section?.pattern?.id} commit={commit} copy={copyProject} close={()=>showAIEdit(false)}/>}
    {panel&&<button className="wb-scrim" aria-label="패널 닫기" onClick={()=>showPanel('')}/>}
    {!running&&<aside className="wb-left" data-thread={chat} ref={outline} aria-label="사이트 구성">
      <div className="dr-webtabs"><button aria-pressed={chat} onClick={()=>onChat(true)}><MessageCircle size={15}/>대화</button>
       <button aria-pressed={!chat} onClick={()=>onChat(false)}><PanelLeft size={15}/>페이지 구성</button>
       <button className="wb-mobile" aria-label="왼쪽 패널 닫기" onClick={()=>showPanel('')}><X size={15}/></button></div>
      <div className="dr-web-outline" hidden={chat}>
      <div className="wb-group">
        <div className="wb-row"><h2>페이지 <small>{pages.length}</small></h2>
          <button className="icon-btn" title="페이지 추가" aria-label="페이지 추가" onClick={()=>{setName('');setDialog('create')}}><Plus size={17}/></button>
        </div>
        <div className="wb-pages">{pages.map(item=><div className="wb-page-row" key={item.id}>
          <button title={item.name} aria-current={item.id===page.id?'page':undefined} onClick={()=>navigate(item.id)}>
            <File size={15}/><span>{item.name}</span>{item.id===page.id&&<Check size={15}/>}
          </button>
          {item.id===page.id&&pages.length>1&&revert&&<button className="wb-page-remove" title="페이지 삭제" aria-label="페이지 삭제"
            onClick={askDeletePage}><Trash2 size={15}/></button>}
        </div>)}</div>
      </div>
      <div className="wb-group">
        <div className="wb-row"><h2>페이지 구성 <small>{page.sections.length}</small></h2>
        </div>
        <button className="btn small wb-library" onClick={()=>go('library')}><Component size={16}/>디자인 모음에서 추가</button>
        {page.sections.map((s,i)=>{
          const {icon:Icon,label}=blocks[s.kind]
          return <button key={s.id} className={'wb-layer'+(over===s.id?' wb-drop':'')} aria-pressed={s===section}
            draggable={!s.locked} onClick={()=>choose(s.id)} onDragStart={e=>{
              e.dataTransfer.setData('text/plain',s.id)
              e.dataTransfer.effectAllowed='move'
              setDrag(s.id)
            }} onDragOver={e=>{if(drag){e.preventDefault();setOver(s.id)}}}
            onDrop={e=>{e.preventDefault();move(page.sections.findIndex(x=>x.id===drag),i)}}
            onDragEnd={()=>{setDrag('');setOver('')}}>
            <Icon size={16}/><span><b>{s.pattern?patternName(s.pattern):label}</b>
              <small>{s.pattern?.block&&!s.title?s.pattern.block.span==='full'?'한 줄 전체':'나란히':s.pattern&&s.title===patternName(s.pattern)?label:s.title||'제목 없음'}</small></span>
            {s.locked?<Lock size={14}/>:<GripVertical size={15}/>}
          </button>
        })}
        <button className="btn small wb-add" aria-label="섹션 추가" onClick={()=>setDialog('section')}><Plus size={15}/>내용 추가</button>
      </div>
      </div>
      <DesignThread compact={!chat} openChat={()=>onChat(true)} key={p.id} add={el=>{
       add({kind:'pattern',id:uid(),title:patternName(el),body:'',pattern:el})
       showPanel('');notify('현재 페이지에 추가했어요.')
      }} p={p} screen={p.screens[0]} webPart={section} planning={planning} commit={commit}
       tools={(_,q)=>{setInstruction(q);showAIEdit(true)}} after={()=>showPanel('')}/>
    </aside>}
    <div className="wb-canvas" ref={canvas}>
      <div className="wb-frame" style={{width:layout.width,zoom} as CSSProperties}>
        <div className="wb-chrome"><i/><i/><i/><span>{page.name}</span><b>{layout.width} px</b></div>
        <Website p={p} web={preview?.actor?{...web,pages:previewPages(p,pages,preview.actor,preview.signedIn)}:web} page={page}
          status={preview?.actor?simulation?.members[preview.actor].message:undefined}
          selected={section?.id} running={running} navigate={navigate} insert={()=>setDialog('section')} inspect={inspect}/>
      </div>
    </div>
    {!running&&<aside ref={inspector} className="wb-right" aria-label="디자인 속성">
      <div className="wb-group wb-mobile">
        <div className="wb-row wb-inspector-title">
          <h2><Pencil size={15}/>내용 편집</h2>
          <button className="icon-btn wb-mobile" aria-label="속성 닫기" onClick={()=>showPanel('')}><X size={16}/></button>
        </div>
      </div>
      <button className="dr-webcheck" onClick={()=>showConsistency(true)}><Check size={16}/>디자인 일관성 검사</button>
      {section&&<div className="wb-group wb-section">
        <div className="wb-row">
          <h2>{blocks[section.kind].label}</h2>
          <button className="icon-btn" aria-label="섹션 위로" title="섹션 위로" disabled={!moveAllowed(index,index-1)} onClick={()=>move(index,index-1)}><ArrowUp size={16}/></button>
          <button className="icon-btn" aria-label="섹션 아래로" title="섹션 아래로" disabled={!moveAllowed(index,index+1)} onClick={()=>move(index,index+1)}><ArrowDown size={16}/></button>
          <button className="icon-btn dr-lock" aria-label={section.locked?'섹션 잠금 해제':'섹션 잠금'} title={section.locked?'잠금 해제':'섹션 잠금'}
            aria-pressed={!!section.locked} onClick={()=>update({locked:!section.locked},section.locked?'웹 섹션 잠금 해제':'웹 섹션 잠금')}>
            {section.locked?<><Lock size={15}/>해제</>:<><Unlock size={15}/>잠금</>}
          </button>
        </div>
        {section.locked&&<p className="wb-tip">편집하려면 잠금을 먼저 풀어 주세요.</p>}
        {section.pattern&&<Locks el={section.pattern} change={pattern=>update({pattern},'속성 잠금 변경')}/>}
        <fieldset disabled={section.locked} className="wb-content">
          {section.pattern&&<PatternSettings el={section.pattern} project={p}
            replace={()=>go('library',section.id)} change={pattern=>update({pattern},pattern.label!==section.pattern?.label?'웹 문구 입력':'웹 UI 수정')}/>}
          <label>제목<input aria-label="섹션 제목" data-edit="title" className="u-field" value={section.title} onChange={e=>update({title:e.target.value},'웹 제목 입력')}/></label>
          <label>{section.kind==='features'?'카드 내용':'본문'}<textarea data-edit="body" className="u-field" aria-label="본문" rows={section.kind==='features'?Math.min(7,Math.max(3,section.body.split('\n').length)):3} value={section.body} onChange={e=>update({body:e.target.value},'웹 본문 입력')}/></label>
          {section.kind==='features'&&<button className="btn small wb-add-card" onClick={()=>{
            const rows=section.body.trimEnd()?section.body.trimEnd().split('\n'):[]
            update({body:[...rows,'새 카드'].join('\n')},'카드 추가')
            highlight('card-'+rows.length)
          }}><Plus size={14}/>카드 추가</button>}
          {!isLinkPattern(section)&&<label>{section.pattern?'추가 버튼 문구':'버튼 문구'}<input className="u-field" data-edit="button" placeholder="버튼에 넣을 글자"
            value={buttonText(section)} onChange={e=>update({button:e.target.value,target:e.target.value?section.target:undefined},'웹 버튼 문구 입력')}/></label>}
          {(buttonText(section)||isLinkPattern(section))&&<label>버튼을 누르면<select className="u-field" aria-label="이동 페이지" value={section.target??''} onChange={e=>update({target:e.target.value||undefined},'웹 페이지 연결')}>
            <option value="">{index===page.sections.length-1?'맨 위로':'다음 내용으로'}</option>
            {pages.map(x=><option key={x.id} value={x.id}>{x.name}{x.id===page.id?' · 현재 페이지':''}</option>)}
          </select></label>}
          <label className="wb-row wb-color">강조 색상
            <span><input type="color" aria-label="강조 색상" value={accent} onChange={e=>update({accent:e.target.value},'웹 색상 입력')}/>직접 선택</span>
          </label>
          <div className="wb-palette" role="group" aria-label="색상 선택">
            {palette.map((color,i)=><button key={color} aria-label={['파랑','보라','분홍','주황','초록','남색'][i]}
              aria-pressed={accent.toLowerCase()===color} style={{background:color}} onClick={()=>update({accent:color},'웹 강조 색상')}>
              {accent.toLowerCase()===color&&<Check size={15}/>}
            </button>)}
          </div>
          <details className="wb-more">
            <summary>정렬 · 복제 · 삭제<ChevronDown size={15}/></summary>
            <div className="wb-row">
              <button className="icon-btn" aria-label="왼쪽 정렬" aria-pressed={section.align!=='center'} onClick={()=>update({align:'left'})}><AlignLeft size={17}/>왼쪽</button>
              <button className="icon-btn" aria-label="가운데 정렬" aria-pressed={section.align==='center'} onClick={()=>update({align:'center'})}><AlignCenter size={17}/>가운데</button>
            </div>
            <div className="wb-grid">
              <button className="btn small" onClick={()=>add({...section,id:uid(),...(section.pattern?{pattern:{...section.pattern,id:uid()}}:{})},true)}><Copy size={14}/>복제</button>
              <button className="btn small" onClick={()=>setDialog('delete')}><Trash2 size={14}/>삭제</button>
            </div>
          </details>
        </fieldset>
      </div>}
      {p.planning?.composition&&!p.concept&&<LayoutBar p={p} update={commit}/>}
      <details className="wb-group wb-layout">
        <summary><Columns3 size={16}/>{device.label} 화면 배치<ChevronDown size={15}/></summary>
        <div className="wb-grid" key={viewport}>
          <Metric label="화면 너비" min={device.min} max={device.max} value={layout.width} change={width=>resize({width},'화면 너비')}/>
          <Metric label="열 수" min={1} max={6} value={layout.columns} change={columns=>resize({columns},'열 수')}/>
          <Metric label="간격" min={0} max={64} value={layout.gap} change={gap=>resize({gap},'간격')}/>
          <Metric label="좌우 여백" min={0} max={96} value={layout.gutter} change={gutter=>resize({gutter},'좌우 여백')}/>
        </div>
        {visibleColumns(layout)<layout.columns&&<p className="wb-tip">현재 화면에는 카드가 한 줄에 {visibleColumns(layout)}개씩 보여요.</p>}
      </details>
    </aside>}
    {(dialog==='create'||dialog==='rename')&&<Dialog title={dialog==='create'?'페이지 추가':'페이지 이름 변경'} close={close}>
      <form className="wb-form" onSubmit={e=>{e.preventDefault();namePage()}}>
        <input autoFocus className="u-field" aria-label="페이지 이름" placeholder="페이지 이름" aria-invalid={duplicateName} value={name} onChange={e=>setName(e.target.value)}/>
        <button className="btn primary" disabled={!name.trim()||duplicateName}>{dialog==='create'?'추가':'변경'}</button>
      </form>
      {duplicateName&&<p className="wb-conflict" role="alert">같은 이름의 페이지가 있어요. 다른 이름을 입력해 주세요.</p>}
    </Dialog>}
    {dialog==='delete-page'&&<Dialog title="페이지를 삭제할까요?" close={close}>
      <div className="wb-delete-page">
        <p>‘{page.name}’ 페이지와 안에 있는 내용 {page.sections.length}개가 함께 삭제돼요.</p>
        {page===pages[0]&&<p>‘{remaining[0].name}’ 페이지가 새 첫 화면이 돼요.</p>}
        {!!linked.length&&<>
          <p>이 페이지로 연결되는 버튼 {linked.length}개</p>
          <ul>{linked.map(({page:x,section:s})=><li key={s.id}>{x.name} · {buttonText(s)||s.pattern?.label||s.title||'버튼'}{s.locked&&' (잠김)'}</li>)}</ul>
          {!locked&&<label>대신 연결할 페이지<select aria-label="대신 연결할 페이지" className="u-field" value={redirect} onChange={e=>setRedirect(e.target.value)}>
            {remaining.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}
          </select></label>}
          {!locked&&linked.some(x=>x.page.id===redirect)&&<p>같은 페이지로 연결된 버튼은 해당 페이지의 맨 위로 이동해요.</p>}
        </>}
        {locked?<p role="alert">잠긴 내용이나 연결된 버튼이 있어요. 잠금을 먼저 풀어 주세요.</p>:<p>실행 취소로 페이지와 연결을 모두 복원할 수 있어요.</p>}
      </div>
      <div className="wb-actions"><button className="btn" onClick={close}>취소</button>
        <button className="btn primary" disabled={locked} onClick={deletePage}>삭제</button></div>
    </Dialog>}
    {dialog==='section'&&<Dialog title="내용 추가" close={close}>
      <div className="wb-types">
        {(Object.keys(blocks) as Kind[]).map(kind=>{
          const {label,icon:Icon,description}=blocks[kind]
          return <button key={kind} onClick={()=>kind==='pattern'?go('library'):add(makeSection(kind,p))}>
            <Icon size={20}/><span><b>{label}</b><small>{description}</small></span><ArrowRight size={16}/>
          </button>
        })}
      </div>
    </Dialog>}
    {dialog==='delete'&&section&&<Dialog title="이 부분을 삭제할까요?" close={close}>
      <p>‘{section.title||blocks[section.kind].label}’의 내용과 연결된 버튼이 함께 사라져요.</p>
      <div className="wb-actions"><button className="btn" onClick={close}>취소</button>
        <button className="btn primary" onClick={()=>{
          const sections=page.sections.filter(x=>x.id!==section.id)
          editPage({sections},'웹 섹션 삭제')
          choose((sections[index]??sections[index-1])?.id??'')
          close()
          notify('내용을 삭제했어요. 실행 취소로 복원할 수 있어요.')
        }}>삭제</button></div>
    </Dialog>}
  </main>
}
