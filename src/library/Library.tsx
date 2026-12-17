import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { El, Project } from '../types'
import { ArrowUpRight, Bookmark, Check, ChevronRight, CircleAlert, CircleDashed, CircleMinus, CirclePlus, Columns2, Component, Compass, Hand, Keyboard, Layers, List, MessageSquare, MousePointerClick, Plus, RotateCcw, Search, SlidersHorizontal, X } from 'lucide-react'
import {categories,items,matches,reason,specs,type Pattern} from './catalog'
import {Demo,variants,positions,motions} from './Demo'
import {styles} from '../visual'
import {catalog,ranked,labelFor} from '../Picker'
import {Extra} from '../visuals'
import {ideas,makeProject} from '../data'
import {countCatalog} from './counts'
import './library.css'
export {items,Demo,variants,positions,motions}
type Options={variant:string;motion:string;position:string;speed?:number}
type ViewState={query:string;mode:number;category:number;choices:Record<string,Options>;scroll:number}
const views=new Map<string,ViewState>()
function suggested(item:Pattern):Options {
  const pick=[7,0,2,5,1,6,3,4,0,9,4,5,1,2,7,8,1,6,10,11]
  return {variant:variants[pick[Math.max(catalog.indexOf(item),0)%pick.length]],motion:'기본',position:'기본'}
}
const isExtra=(item:Pattern)=>item.id.startsWith('pro-')
function asElement(item:Pattern,options:Options,p:Project):El {
  const {variant,motion,position}=options
  return {id:'ui-'+item.id,type:item.id,label:labelFor(p,item),action:'demo',
    variant:isExtra(item)?p.design.shape:variant,placement:position,style:{motion,speed:options.speed}}
}
type Props={
  project:Project|null
  onApply:(el:El)=>void
  onCompare:()=>void
  favorites:string[]
  onFavorite:(id:string)=>void
}
const icons=[MessageSquare,MousePointerClick,Compass,List,SlidersHorizontal,CircleDashed,Hand]
const modes=[['전체',Component],['프로젝트 맞춤',Layers],['즐겨찾기',Bookmark]] as const
const counts=countCatalog(catalog)
function Favorite({item,saved,onClick}:{item:Pattern;saved:boolean;onClick:()=>void}){
  const title=saved?'즐겨찾기 해제':'즐겨찾기'
  return <button className="lib-save" onClick={onClick} title={title} aria-label={item.name+' '+title} aria-pressed={saved}>
    <Bookmark size={17} fill={saved?'currentColor':'none'}/>
  </button>
}
function Stage({item,options,project,guide}:{item:Pattern;options:Options;project:Project;guide?:boolean}){
  const [cycle,setCycle]=useState(0)
  return <div className={'lib-stage lib-tint-'+catalog.indexOf(item)%6}>
    {isExtra(item)?<div key={cycle+options.motion} className="lib-extra" data-motion={options.motion}>
      <Extra compact p={project} el={asElement(item,options,project)}/>
    </div>:<Demo key={cycle} id={item.id} showcase {...options} guide={guide}/>}
    <button className="lib-again" onClick={()=>setCycle(v=>v+1)} aria-label={item.name+' 초기화'} title="처음부터 다시 체험"><RotateCcw size={14}/></button>
  </div>
}

function Details({item,options,change,onClose,onApply,saved,toggle,project,recommended}:{item:Pattern;options:Options;change:(options:Options)=>void;onClose:()=>void;onApply:()=>void;saved:boolean;toggle:()=>void;project:Project;recommended:boolean}){
  const dialog=useRef<HTMLDialogElement>(null)
  const [cycle,play]=useState(0)
  const [guide,setGuide]=useState(false)
  useEffect(()=>{
    const el=dialog.current!
    el.showModal()
    return ()=>el.close()
  },[])
  return <dialog ref={dialog} aria-label={item.name+' 상세 설명'} className="lib-detail" onCancel={onClose}
    onMouseDown={e=>{if(e.target===e.currentTarget)onClose()}}>
    <div>
      <header><div><small>{categories[item.category]}</small><h2>{item.name} <span>{item.en}</span></h2></div>
        <Favorite item={item} saved={saved} onClick={toggle}/><button className="icon-btn" onClick={onClose} aria-label="상세 설명 닫기"><X size={20}/></button>
      </header>
      <div className="lib-columns">
        <div>
          <Stage item={item} options={options} key={cycle} project={project} guide={guide}/>
          <div className="lib-config">
            <label>등장 효과<select value={options.motion} onChange={e=>change({...options,motion:e.currentTarget.value})}>{motions.map(m=><option key={m}>{m}</option>)}</select></label>
            {item.category===0&&<label>위치<select value={options.position} onChange={e=>change({...options,position:e.currentTarget.value})}>{positions.map(m=><option key={m}>{m}</option>)}</select></label>}
            {item.category===6&&<label>속도<select value={options.speed||1} onChange={e=>change({...options,speed:+e.currentTarget.value})}>{[0.5,1,1.5,2].map(n=><option key={n} value={n}>{n}×</option>)}</select></label>}
            <button className="btn small" onClick={()=>{setGuide(true);play(c=>c+1)}}><RotateCcw size={14}/>다시 보기</button>
          </div>
          <p>{item.description}</p>
          <p className="lib-placement">배치 위치 · {specs(item).placement.join(' / ')}</p>
          {item.category===6&&<button className="lib-reset" onClick={()=>{change(suggested(item));setGuide(false);play(c=>c+1)}}>체험 초기화</button>}
          {recommended&&<p className="lib-reason">{reason(item,project)}</p>}
        </div>
        <div>
          {!isExtra(item)&&<><h3>디자인 <span>{options.variant}</span></h3>
          <div className="lib-swatches">
            {styles.map(s=><button key={s.name} aria-label={s.name} title={s.name} aria-pressed={s.name===options.variant} onClick={()=>change({...options,variant:s.name})}>
              <span data-design={s.name}><i/><b/><i/></span>{s.ko}</button>)}
          </div></>}
          <dl>
          {([['이럴 때 써요',item.use,Check],['좋은 점',item.pro,CirclePlus],['아쉬운 점',item.con,CircleMinus],['주의할 점',item.warning,CircleAlert],['접근성',item.access,Keyboard]] as const).map(([name,definition,I])=>
            name==='주의할 점'&&item.warning===item.con?null:<div key={name}><dt><I size={16}/>{name}</dt><dd>{definition}</dd></div>)}
          </dl>
        </div>
      </div>
      <footer><span>{project?.name || '새 프로젝트'}</span><button className="btn primary" onClick={onApply}><Plus size={16}/> 내 프로젝트에 적용</button></footer>
    </div>
  </dialog>
}
export default function Library({project,onApply,onCompare,favorites,onFavorite}:Props){
  const key=project?.id??'new'
  const previous=views.get(key)
  const [category,setCategory]=useState(previous?.category??-1)
  const [query,setQuery]=useState(previous?.query??'')
  const [mode,setMode]=useState(previous?.mode??0)
  const [detail,setDetail]=useState<Pattern|null>(null)
  const [fallback]=useState(()=>project||makeProject(ideas.pet))
  const current=project||fallback
  const recommended=project?ranked(project):[]
  const [choices,choose]=useState<Record<string,Options>>(previous?.choices??{})
  const config=(item:Pattern)=>choices[item.id]||suggested(item)
  const update=(item:Pattern,options:Options)=>choose(prev=>({...prev,[item.id]:options}))
  const cycle=(item:Pattern)=>update(item,{...config(item),variant:variants[(variants.indexOf(config(item).variant)+1)%variants.length]})
  const search=useRef<HTMLInputElement>(null)
  const filtered=(mode===1?recommended:catalog).filter(item=>matches(item,query)&&(mode!==2||favorites.includes(item.id)))
  const results=filtered.filter(item=>category<0||item.category===category)
  useLayoutEffect(()=>{
    const restore=views.get(key)?.scroll||0
    if(restore>0)window.scrollTo({top:restore,behavior:'instant'})
    const scroll=()=>{
      const view=views.get(key)
      if(view)view.scroll=window.scrollY
    }
    window.addEventListener('scroll',scroll,{passive:true})
    return ()=>window.removeEventListener('scroll',scroll)
  },[key])
  useLayoutEffect(()=>{
    views.set(key,{category,mode,query,choices,scroll:window.scrollY})
  },[key,category,mode,query,choices])
  const apply=(item:Pattern)=>{
    setDetail(null)
    onApply({...asElement(item,config(item),current),id:'ui-'+crypto.randomUUID()})
  }
  function reset() {setCategory(-1);setMode(0);setQuery('')}
  useEffect(()=>{
    const shortcut=(e:KeyboardEvent)=>{
      if(e.key==='/'&&!detail&&!e.ctrlKey&&!e.metaKey&&e.target instanceof HTMLElement&&!e.target.closest('input,textarea,select,[contenteditable]')){
        e.preventDefault()
        search.current?.focus()
      }
    }
    document.addEventListener('keydown',shortcut)
    return ()=>document.removeEventListener('keydown',shortcut)
  },[detail])
  return <div className="lib-shell">
    <header className="lib-top">
      <div><h1>UI 라이브러리</h1><p>행동 패턴 {counts.patterns}종 · 구조가 다른 시안 {counts.structures}개 · 기본 요소 스타일 {variants.length}종</p></div>
      <button className="btn lib-compare" onClick={onCompare}><Columns2 size={17}/> UX 비교 <ArrowUpRight size={16}/></button>
    </header>
    <div className="lib-tools">
      <div className="lib-tabs">{modes.map(([name,I],i)=>i===1&&!project?null:
        <button key={name} aria-pressed={mode===i} onClick={()=>{setMode(i);setCategory(-1)}}><I size={16}/>{name}{i===2&&favorites.length>0&&<small>{favorites.length}</small>}</button>)}
      </div>
      <label className="lib-search"><Search size={18}/>
        <input ref={search} value={query} type="search" aria-label="UI 검색" onChange={e=>{setQuery(e.target.value);setCategory(-1)}}
          placeholder="이름이나 동작 검색 · 아래에서 올라오는 창"/>
        {!query?<kbd>/</kbd>:<button onClick={()=>{setQuery('');search.current?.focus()}} aria-label="검색 지우기"><X size={16}/></button>}
      </label>
    </div>
    <div className="lib-layout">
      <aside aria-label="UI 카테고리">
        {['모든 카테고리',...categories].map((name,i)=>{
          const I=icons[i-1]||Component
          const count=i===0?filtered.length:filtered.filter(item=>item.category===i-1).length
          return <button key={name} onClick={()=>setCategory(i-1)} aria-pressed={category===i-1}><I size={17}/>{name}<small>{count}</small></button>
        })}
      </aside>
      <div>
        <span className="lib-hidden" role="status">UI {results.length}개</span>
        {mode===1&&project&&<p className="lib-relevant">{project.name}의 용도와 화면 구성에 맞춘 목록이에요.</p>}
        {results.length===0?<div className="lib-empty">
          {mode===2?<Bookmark size={30}/>:<Search size={30}/>}
          <strong>{mode===2&&!favorites.length?'즐겨찾기가 비어 있어요.':'조건에 맞는 UI가 없어요.'}</strong>
          <p>{mode===2&&!favorites.length?'원하는 요소의 북마크를 눌러 모아보세요.':'다른 표현으로 검색하거나 필터를 바꿔보세요.'}</p>
          {mode!==2&&<div className="lib-help">{['아래서 올라오는 창','사진을 옆으로 넘기기','실수로 지워도 되돌리기','손가락으로 밀어서 확정'].map(s=>
            <button className="btn small" key={s} onClick={()=>{reset();setQuery(s)}}>{s}</button>)}</div>}
          <button className="btn" onClick={reset}>전체 보기</button>
        </div>:<div className="lib-grid">{results.map(item=>
          <article className="lib-item" key={item.id} data-pattern={item.id}>
            <Stage item={item} options={config(item)} project={current}/>
            <div className="lib-title">
              <button onClick={()=>setDetail(item)}><strong>{item.name}</strong><span>{item.en}</span></button>
              <Favorite item={item} saved={favorites.includes(item.id)} onClick={()=>onFavorite(item.id)}/>
            </div>
            {mode===1&&project&&<p className="lib-card-reason">{reason(item,project)}</p>}
            <footer>
              <button onClick={()=>setDetail(item)}>{isExtra(item)?'자세히 보기':'디자인 보기'} <ChevronRight size={14}/></button>
              {!isExtra(item)&&<button className="lib-cycle" title={'다음 디자인 · 현재 '+config(item).variant} aria-label={item.name+' 다음 디자인'} onClick={()=>cycle(item)}><RotateCcw size={14}/></button>}
              <button onClick={()=>apply(item)} aria-label={item.name+' 적용'}><Plus size={14}/> 적용</button>
            </footer>
          </article>
        )}</div>}
      </div>
    </div>
    {detail&&<Details item={detail} options={config(detail)} change={v=>update(detail,v)} saved={favorites.includes(detail.id)} toggle={()=>onFavorite(detail.id)}
      onClose={()=>setDetail(null)} onApply={()=>apply(detail)} project={current} recommended={recommended.includes(detail)}/>}
  </div>
}
