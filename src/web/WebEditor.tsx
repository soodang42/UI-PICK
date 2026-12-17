import {useEffect, useLayoutEffect, useRef, useState} from 'react'
import type {CSSProperties} from 'react'
import {
  AlignCenter, AlignLeft, ArrowDown, ArrowRight, ArrowUp, Check, ChevronDown,
  Columns3, Component, Copy, File, GripVertical, Image, LayoutGrid, Lock,
  Monitor, MousePointerClick, PanelBottom, PanelLeft, Pencil, Play,
  Plus, Redo2, SlidersHorizontal, Smartphone, Square, Tablet,
  Text, Trash2, Undo2, Unlock, X
} from 'lucide-react'
import type {Commit, Project, WebDesign, WebLayout, WebPage, WebSection, WebWidth} from '../types'
import {uid} from '../data'
import {Dialog} from '../Home'
import Website, {visibleColumns} from './Website'
import {PatternSettings, buttonText, isLinkPattern, patternName} from './WebPattern'
import './web.css'

type Props = {
  p:Project
  commit:Commit
  go:(view:'library',sectionId?:string)=>void
  focusSection?:string
  notify:(message:string)=>void
  canUndo?:boolean
  canRedo?:boolean
  revert?:(forward?:boolean)=>void
}
type Kind = WebSection['kind']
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

export default function WebEditor({p,commit,go,focusSection,notify,canUndo,canRedo,revert}:Props) {
  const web = p.web!
  const {layouts,viewport,pages} = web
  const layout = layouts[viewport]
  const device = widths[viewport]
  const [preview,setPreview] = useState<string>()
  const running = preview!==undefined
  const page = pages.find(x=>x.id===(preview??web.selectedPage))??pages[0]
  const [selection,select] = useState(focusSection??'')
  const section = page.sections.find(s=>s.id===selection)??page.sections[0]
  const index = page.sections.indexOf(section)
  const [panel,showPanel] = useState<'pages'|'settings'|''>('')
  const [dialog,setDialog] = useState<'create'|'rename'|'section'|'delete'|''>('')
  const [name,setName] = useState('')
  const [fit,setFit] = useState(true)
  const [available,setAvailable] = useState(0)
  const [drag,setDrag] = useState('')
  const [over,setOver] = useState('')
  const canvas = useRef<HTMLDivElement>(null)
  const inspector = useRef<HTMLElement>(null)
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
  const update = (patch:Partial<WebSection>,reason='웹 섹션 속성') => {
    if(!section || (section.locked && patch.locked!==false)) return
    editPage({sections:page.sections.map(s=>s.id===section.id?{...s,...patch}:s)},reason)
  }
  const resize = (patch:Partial<WebLayout>) =>
    save({layouts:{...layouts,[viewport]:{...layout,...patch}}},device.label+' 레이아웃 수치')
  const setWidth = (target:WebWidth) => {
    if(target!==viewport) save({viewport:target},'웹 미리보기 너비 변경')
    setFit(true)
  }
  const navigate = (id:string) => {
    if(!pages.some(x=>x.id===id))return
    if(running) setPreview(id)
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
  const add = (value:WebSection) => {
    const sections = [...page.sections]
    sections.splice(index+1,0,value)
    editPage({sections},'웹 섹션 추가')
    choose(value.id)
    if(!value.pattern&&!value.locked)inspect(value.id,'title')
    setDialog('')
  }
  const close = ()=>setDialog('')
  const namePage = () => {
    const title = name.trim()
    if(!title)return
    if(dialog==='rename') editPage({name:title},'웹 페이지 이름 변경')
    else {
      const next = {id:uid(),name:title,sections:[{...makeSection('hero',p),title}]}
      save({selectedPage:next.id,pages:[...pages,next]},'웹 페이지 추가')
      select(next.sections[0].id)
      showPanel('')
    }
    close()
  }
  useLayoutEffect(()=>{
    const observer = new ResizeObserver(([entry])=>setAvailable(Math.floor(entry.contentRect.width)))
    observer.observe(canvas.current!)
    return ()=>observer.disconnect()
  },[])
  useLayoutEffect(()=>{canvas.current?.scrollTo(0,0)},[page.id,running])
  // Hiding the inspector changes the fitted zoom on the next resize pass.
  // Keep the chosen UI in sight after that pass, also when switching widths.
  useLayoutEffect(()=>{
    if(section?.pattern&&page.id===web.selectedPage)reveal(section.id)
  },[page.id,running,zoom,layout.width])
  useEffect(()=>{
    if(!focusSection)return
    select(focusSection)
    reveal(focusSection,true)
  },[focusSection])
  useEffect(()=>{
    function escape(e:KeyboardEvent) {
      if(e.key!=='Escape'||dialog||e.defaultPrevented||document.querySelector('dialog[open]'))return
      showPanel('')
      setPreview(undefined)
    }
    document.addEventListener('keydown',escape)
    return ()=>document.removeEventListener('keydown',escape)
  },[dialog])

  return <main className={'wb-editor'+(running?' wb-running':'')} data-panel={panel}>
    <header className="wb-toolbar">
      {!running&&<button className="icon-btn wb-mobile" title="페이지와 섹션" aria-label="페이지와 섹션" onClick={()=>showPanel('pages')}><PanelLeft size={18}/><span>구성</span></button>}
      <div className="wb-heading">
        <File size={16}/><b>{page.name}</b>
        {!running&&<button className="icon-btn" title="페이지 이름 변경" aria-label="페이지 이름 변경" onClick={()=>{setName(page.name);setDialog('rename')}}><Pencil size={14}/></button>}
      </div>
      <div className="wb-devices" role="group" aria-label="웹 화면 너비">
        {(Object.keys(widths) as WebWidth[]).map(key=>{
          const {label,icon:Icon}=widths[key]
          return <button aria-label={label} title={label+' · '+layouts[key].width+'px'} aria-pressed={viewport===key}
            key={key} onClick={()=>setWidth(key)}><Icon size={16}/><span>{label}</span></button>
        })}
      </div>
      <button className="wb-zoom" title={fit?'원본 크기':'화면에 맞추기'} onClick={()=>setFit(!fit)} aria-pressed={fit}>
        {fit?'맞춤':'원본'} · {Math.round(zoom*100)}%
      </button>
      {!running&&revert&&<div className="wb-history">
        <button className="icon-btn" disabled={!canUndo} title="실행 취소" aria-label="실행 취소" onClick={()=>revert()}><Undo2 size={17}/></button>
        <button className="icon-btn" disabled={!canRedo} title="다시 실행" aria-label="다시 실행" onClick={()=>revert(true)}><Redo2 size={17}/></button>
      </div>}
      {!running&&<button className="icon-btn wb-mobile" title="디자인 속성" aria-label="디자인 속성" onClick={()=>showPanel('settings')}><SlidersHorizontal size={17}/><span>수정</span></button>}
      <button className="btn primary small wb-play" onClick={()=>{
        showPanel('')
        setPreview(running?undefined:page.id)
      }}>
        {running?<><Square size={13} fill="currentColor"/>편집으로</>:<><Play size={13} fill="currentColor"/>미리보기</>}
      </button>
    </header>
    {panel&&<button className="wb-scrim" aria-label="패널 닫기" onClick={()=>showPanel('')}/>}
    {!running&&<aside className="wb-left" aria-label="사이트 구성">
      <div className="wb-group">
        <div className="wb-row"><h2>페이지 <small>{pages.length}</small></h2>
          <button className="icon-btn" title="페이지 추가" aria-label="페이지 추가" onClick={()=>{setName('');setDialog('create')}}><Plus size={17}/></button>
        </div>
        <div className="wb-pages">{pages.map(item=><button key={item.id} aria-current={item.id===page.id?'page':undefined} onClick={()=>navigate(item.id)}>
          <File size={15}/><span>{item.name}</span>{item.id===page.id&&<Check size={15}/>}
        </button>)}</div>
      </div>
      <div className="wb-group">
        <div className="wb-row"><h2>페이지 구성 <small>{page.sections.length}</small></h2>
          <button className="icon-btn wb-mobile" aria-label="구성 패널 닫기" onClick={()=>showPanel('')}><X size={15}/></button>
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
              <small>{s.pattern&&s.title===patternName(s.pattern)?label:s.title||'제목 없음'}</small></span>
            {s.locked?<Lock size={14}/>:<GripVertical size={15}/>}
          </button>
        })}
        <button className="btn small wb-add" aria-label="섹션 추가" onClick={()=>setDialog('section')}><Plus size={15}/>내용 추가</button>
      </div>
    </aside>}
    <div className="wb-canvas" ref={canvas}>
      <div className="wb-frame" style={{width:layout.width,zoom} as CSSProperties}>
        <div className="wb-chrome"><i/><i/><i/><span>{page.name}</span><b>{layout.width} px</b></div>
        <Website p={p} web={web} page={page} selected={section?.id} running={running} navigate={navigate} insert={()=>setDialog('section')} inspect={inspect}/>
      </div>
    </div>
    {!running&&<aside ref={inspector} className="wb-right" aria-label="디자인 속성">
      <div className="wb-group wb-mobile">
        <div className="wb-row wb-inspector-title">
          <h2><Pencil size={15}/>내용 편집</h2>
          <button className="icon-btn wb-mobile" aria-label="속성 닫기" onClick={()=>showPanel('')}><X size={16}/></button>
        </div>
      </div>
      {section&&<div className="wb-group wb-section">
        <div className="wb-row">
          <h2>{blocks[section.kind].label}</h2>
          <button className="icon-btn" aria-label="섹션 위로" title="섹션 위로" disabled={!moveAllowed(index,index-1)} onClick={()=>move(index,index-1)}><ArrowUp size={16}/></button>
          <button className="icon-btn" aria-label="섹션 아래로" title="섹션 아래로" disabled={!moveAllowed(index,index+1)} onClick={()=>move(index,index+1)}><ArrowDown size={16}/></button>
          <button className="icon-btn" aria-label={section.locked?'섹션 잠금 해제':'섹션 잠금'} title={section.locked?'잠금 해제':'섹션 잠금'}
            aria-pressed={!!section.locked} onClick={()=>update({locked:!section.locked},section.locked?'웹 섹션 잠금 해제':'웹 섹션 잠금')}>
            {section.locked?<Lock size={16}/>:<Unlock size={16}/>}
          </button>
        </div>
        {section.locked&&<p className="wb-tip">편집하려면 잠금을 먼저 풀어 주세요.</p>}
        <fieldset disabled={section.locked} className="wb-content">
          {section.pattern&&<PatternSettings el={section.pattern} project={p}
            replace={()=>go('library',section.id)} change={pattern=>update({pattern},'웹 UI 수정')}/>}
          <label>제목<input aria-label="섹션 제목" data-edit="title" className="u-field" value={section.title} onChange={e=>update({title:e.target.value})}/></label>
          <label>{section.kind==='features'?'카드 내용':'본문'}<textarea data-edit="body" className="u-field" aria-label="본문" rows={section.kind==='features'?Math.min(7,Math.max(3,section.body.split('\n').length)):3} value={section.body} onChange={e=>update({body:e.target.value})}/></label>
          {section.kind==='features'&&<button className="btn small wb-add-card" onClick={()=>{
            const rows=section.body.trimEnd()?section.body.trimEnd().split('\n'):[]
            update({body:[...rows,'새 카드'].join('\n')},'카드 추가')
            highlight('card-'+rows.length)
          }}><Plus size={14}/>카드 추가</button>}
          {!isLinkPattern(section)&&<label>{section.pattern?'추가 버튼 문구':'버튼 문구'}<input className="u-field" data-edit="button" placeholder="버튼에 넣을 글자"
            value={buttonText(section)} onChange={e=>update({button:e.target.value,target:e.target.value?section.target:undefined})}/></label>}
          {(buttonText(section)||isLinkPattern(section))&&<label>버튼을 누르면<select className="u-field" aria-label="이동 페이지" value={section.target??''} onChange={e=>update({target:e.target.value||undefined},'웹 페이지 연결')}>
            <option value="">{index===page.sections.length-1?'맨 위로':'다음 내용으로'}</option>
            {pages.map(x=><option key={x.id} value={x.id}>{x.name}{x.id===page.id?' · 현재 페이지':''}</option>)}
          </select></label>}
          <label className="wb-row wb-color">강조 색상
            <span><input type="color" aria-label="강조 색상" value={accent} onChange={e=>update({accent:e.target.value})}/>직접 선택</span>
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
              <button className="btn small" onClick={()=>add({...section,id:uid(),...(section.pattern?{pattern:{...section.pattern,id:uid()}}:{})})}><Copy size={14}/>복제</button>
              <button className="btn small" onClick={()=>setDialog('delete')}><Trash2 size={14}/>삭제</button>
            </div>
          </details>
        </fieldset>
      </div>}
      <details className="wb-group wb-layout">
        <summary><Columns3 size={16}/>{device.label} 화면 배치<ChevronDown size={15}/></summary>
        <div className="wb-grid" key={viewport}>
          <Metric label="화면 너비" min={device.min} max={device.max} value={layout.width} change={width=>resize({width})}/>
          <Metric label="열 수" min={1} max={6} value={layout.columns} change={columns=>resize({columns})}/>
          <Metric label="간격" min={0} max={64} value={layout.gap} change={gap=>resize({gap})}/>
          <Metric label="좌우 여백" min={0} max={96} value={layout.gutter} change={gutter=>resize({gutter})}/>
        </div>
        {visibleColumns(layout)<layout.columns&&<p className="wb-tip">현재 화면에는 카드가 한 줄에 {visibleColumns(layout)}개씩 보여요.</p>}
      </details>
    </aside>}
    {(dialog==='create'||dialog==='rename')&&<Dialog title={dialog==='create'?'페이지 추가':'페이지 이름 변경'} close={close}>
      <form className="wb-form" onSubmit={e=>{e.preventDefault();namePage()}}>
        <input autoFocus className="u-field" aria-label="페이지 이름" placeholder="페이지 이름" value={name} onChange={e=>setName(e.target.value)}/>
        <button className="btn primary" disabled={!name.trim()}>{dialog==='create'?'추가':'변경'}</button>
      </form>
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
          select((sections[index]??sections[index-1])?.id??'')
          close()
        }}>삭제</button></div>
    </Dialog>}
  </main>
}
