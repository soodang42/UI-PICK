import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import {createPortal} from 'react-dom'
import type { El, Project } from '../types'
import { ArrowUpRight, Bookmark, Check, ChevronRight, CircleAlert, CircleDashed, CircleMinus, CirclePlus, Columns2, Component, Compass, Hand, Keyboard, Layers, List, MessageSquare, MousePointerClick, Plus, RotateCcw, Search, SlidersHorizontal, X } from 'lucide-react'
import { ArrowLeftRight, ArrowUp, ChevronLeft, Clock3, FolderHeart, Monitor, Palette, Smartphone, Trash2 } from 'lucide-react'
import {categories,items,specs,type Pattern} from './catalog'
import {easyName} from './directory'
import {describePattern,searchCatalog} from './search'
import {useRanking} from '../ai/Ranking'
import {rankPatterns,recommendationContext} from '../recommendation/model'
import {Screenshot,ImageSearchTrigger,type ImageFeatures} from '../recommendation/Screenshot'
import {Demo,variants,positions,motions} from './Demo'
import {entranceFor} from '../studio/entrance'
import EntranceSelect from '../studio/EntranceSelect'
import {styles} from '../visual'
import {catalog,labelFor} from '../Picker'
import {Extra} from '../visuals'
import {ideas,makeProject} from '../data'
import {countCatalog} from './counts'
import './library.css'
export {items,Demo,variants,positions,motions}
type Options={variant:string;motion:string;position:string;speed?:number}
type Choice={id:string;options:Options}
type Combo={id:string;name:string;choices:Choice[]}
type Audience=''|'customer'|'admin'
type ViewState={query:string;mode:number;category:number;feature:string;audience:Audience;tray:string[];choices:Record<string,Options>;scroll:number}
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
  onApply:(el:El,ranked:boolean)=>void
  onCompare:()=>void
  favorites:string[]
  onFavorite:(id:string)=>void
  replacing?:El
  onApplyMany?:(items:El[],ranked:boolean)=>void
}
const icons=[MessageSquare,MousePointerClick,Compass,List,SlidersHorizontal,CircleDashed,Hand]
const modes=[['전체',Component],['프로젝트 맞춤',Layers],['즐겨찾기',Bookmark],['최근 사용',Clock3],['저장한 조합',FolderHeart]] as const
function Favorite({item,saved,onClick}:{item:Pattern;saved:boolean;onClick:()=>void}){
  const title=saved?'즐겨찾기 해제':'즐겨찾기'
  return <button className="lib-save" onClick={onClick} title={title} aria-label={item.name+' '+title} aria-pressed={saved}>
    <Bookmark size={17} fill={saved?'currentColor':'none'}/>
  </button>
}
export function Stage({item,options,project,guide}:{item:Pattern;options:Options;project:Project;guide?:boolean}){
  const [cycle,setCycle]=useState(0)
  const el=asElement(item,options,project)
  const {motion}=entranceFor(project,el)
  return <div className={'lib-stage lib-tint-'+catalog.indexOf(item)%6} data-effect={motion}>
    {isExtra(item)?<div key={cycle} className="lib-extra">
      <Extra compact p={project} el={el}/>
    </div>:<Demo key={cycle} id={item.id} showcase {...options} motion={motion} guide={guide}/>}
    <button className="lib-again" onClick={()=>setCycle(v=>v+1)} aria-label={item.name+' 초기화'} title="처음부터 다시 체험"><RotateCcw size={14}/></button>
  </div>
}

type DetailProps={
  item:Pattern;options:Options;change:(options:Options)=>void;onClose:()=>void;onApply:()=>void
  saved:boolean;toggle:()=>void;project:Project;reason?:string;replacing?:El
  related:Pattern[];explore:(item:Pattern)=>void
  back?:()=>void; selected:boolean; full:boolean; compare:()=>void
}
function Details({item,options,change,onClose,onApply,saved,toggle,project,reason,replacing,related,explore,back,selected,full,compare}:DetailProps){
  const dialog=useRef<HTMLDialogElement>(null)
  const swatches=useRef<HTMLDivElement>(null)
  const [cycle,play]=useState(0)
  const [guide,setGuide]=useState(false)
  const meta=describePattern(item.id)
  const spec=specs(item)
  const styleIndex=variants.indexOf(options.variant)
  const step=(by:number)=>change({...options,variant:variants[(styleIndex+by+variants.length)%variants.length]})
  useEffect(()=>{
    const el=dialog.current!
    el.showModal()
    return ()=>el.close()
  },[])
  useEffect(()=>{
    const list=swatches.current
    const button=list?.querySelector<HTMLElement>('[aria-pressed=true]')
    if(!list||!button||list.scrollWidth<=list.clientWidth)return
    const box=button.getBoundingClientRect(),frame=list.getBoundingClientRect()
    if(box.left<frame.left||box.right>frame.right)
      list.scrollLeft+=box.left-frame.left-(frame.width-box.width)/2
  },[styleIndex])
  return <dialog ref={dialog} aria-label={item.name+' 상세 설명'} className="lib-detail" onCancel={onClose}
    onMouseDown={e=>{if(e.target===e.currentTarget)onClose()}}>
    <div>
      <header>
        {back&&<button className="icon-btn" onClick={back} aria-label="이전 디자인으로 돌아가기" title="이전 디자인"><ChevronLeft size={20}/></button>}
        <div><small>{categories[item.category]}</small><h2>{item.name} <span>{item.en}</span></h2></div>
        <Favorite item={item} saved={saved} onClick={toggle}/><button className="icon-btn" onClick={onClose} aria-label="상세 설명 닫기"><X size={20}/></button>
      </header>
      <div className="lib-columns">
        <div>
          <Stage item={item} options={options} key={cycle} project={project} guide={guide}/>
          <div className="lib-config">
            <label>등장 효과<EntranceSelect value={entranceFor(project,asElement(item,options,project))} onChange={motion=>change({...options,motion})}/></label>
            {item.category===0&&<label>위치<select value={options.position} onChange={e=>change({...options,position:e.currentTarget.value})}>{positions.map(m=><option key={m}>{m}</option>)}</select></label>}
            {item.category===6&&<label>속도<select value={options.speed||1} onChange={e=>change({...options,speed:+e.currentTarget.value})}>{[0.5,1,1.5,2].map(n=><option key={n} value={n}>{n}×</option>)}</select></label>}
            <button className="btn small" onClick={()=>{setGuide(true);play(c=>c+1)}}><RotateCcw size={14}/>다시 보기</button>
          </div>
          <p>{easyName(item)!==item.name&&<><b>{easyName(item)}</b><br/></>}{item.description}</p>
          <dl className="lib-meta">
            {meta&&<>
              <div><dt>주요 기능</dt><dd>{meta.actions.join(' · ')}</dd></div>
              <div><dt>주요 이용자</dt><dd>{meta.audience.join(' · ')}</dd></div>
              <div><dt>디자인 특징</dt><dd>{meta.styles.join(' · ')}</dd></div>
            </>}
            <div><dt>배치 위치</dt><dd>{spec.placement.join(' · ')}</dd></div>
            <div><dt>동작 상태</dt><dd>{spec.states.join(' · ')}</dd></div>
          </dl>
          {item.category===6&&<button className="lib-reset" onClick={()=>{change(suggested(item));setGuide(false);play(c=>c+1)}}>체험 초기화</button>}
          {reason&&<p className="lib-reason">{reason}</p>}
          {related.length>0&&<div className="lib-related">
            <strong>같은 기능의 다른 디자인</strong>
            {related.map(other=><button key={other.id} className="btn small" onClick={()=>explore(other)}>
              {other.name}<ChevronRight size={13}/>
            </button>)}
          </div>}
        </div>
        <div>
          {!isExtra(item)&&<div className="lib-styles">
          <h3>스타일 <span>{styles[styleIndex]?.ko||options.variant}</span>
            <span className="lib-style-step">
              <button aria-label="이전 스타일" onClick={()=>step(-1)}><ChevronLeft size={16}/></button>
              {styleIndex+1} / {styles.length}
              <button aria-label="다음 스타일" onClick={()=>step(1)}><ChevronRight size={16}/></button>
            </span>
          </h3>
          <div className="lib-swatches" ref={swatches}>
            {styles.map(s=><button key={s.name} aria-label={s.name} title={s.name} aria-pressed={s.name===options.variant} onClick={()=>change({...options,variant:s.name})}>
              <span data-design={s.name} style={s.ink?{backgroundColor:s.base,color:s.color}:undefined}>
                <i style={s.ink?{backgroundColor:s.color,borderRadius:s.radius/3}:undefined}/>
                <b style={s.ink?{backgroundColor:s.ink}:undefined}/>
                <i style={s.ink?{backgroundColor:s.color,opacity:.65}:undefined}/>
              </span>{s.ko}</button>)}
          </div></div>}
          <dl>
          {([['이럴 때 써요',item.use,Check],['좋은 점',item.pro,CirclePlus],['아쉬운 점',item.con,CircleMinus],['주의할 점',item.warning,CircleAlert],['접근성',item.access,Keyboard]] as const).map(([name,definition,I])=>
            name==='주의할 점'&&item.warning===item.con?null:<div key={name}><dt><I size={16}/>{name}</dt><dd>{definition}</dd></div>)}
          </dl>
        </div>
      </div>
      <footer><span>{replacing?.label || project.name || '새 프로젝트'}</span>
        <button className="btn lib-detail-compare" onClick={compare} disabled={full&&!selected} aria-pressed={selected}
          aria-label={selected?'비교에서 빼기':'비교에 추가'} title={full&&!selected?'최대 4개까지 선택할 수 있어요.':selected?'비교에서 빼기':'비교에 추가'}>
          {selected?<Check size={16}/>:<Columns2 size={16}/>}비교
        </button>
        <button className="btn primary" onClick={onApply}>{replacing?<><ArrowLeftRight size={16}/>이 디자인으로 교체</>:<><Plus size={16}/> 내 프로젝트에 적용</>}</button>
      </footer>
    </div>
  </dialog>
}
const comboKey='uipick.v1.combos'
const recentKey='uipick.v1.recent'
const findItem=(id:string)=>catalog.find(item=>item.id===id)
function readList<T>(key:string,valid:(entry:T)=>boolean):T[] {
  try{
    const parsed=JSON.parse(localStorage.getItem(key)??'[]')
    return Array.isArray(parsed)?parsed.filter(valid):[]
  }catch{return []}
}
function validCombo(value:Combo) {
  return typeof value?.id==='string'&&typeof value.name==='string'&&Array.isArray(value.choices)&&
    value.choices.length>=2&&value.choices.length<=4&&
    new Set(value.choices.map(c=>c?.id)).size===value.choices.length&&
    value.choices.every(c=>!!findItem(c?.id)&&variants.includes(c.options?.variant)&&
      motions.includes(c.options.motion)&&positions.includes(c.options.position)&&
      (c.options.speed===undefined||[.5,1,1.5,2].includes(c.options.speed)))
}

type BoardProps={
  project:Project
  chosen:Choice[]
  close:()=>void
  name?:string
  save:(name:string)=>boolean
  apply:(choice:Choice)=>void
  applyAll?:()=>void
  replacing?:El
}
function Board({project,chosen,close,name,save,apply,applyAll,replacing}:BoardProps){
  const dialog=useRef<HTMLDialogElement>(null)
  const rail=useRef<HTMLDivElement>(null)
  const [edges,setEdges]=useState({left:false,right:false})
  const [title,setTitle]=useState(name||'')
  const [feedback,setFeedback]=useState<'saved'|'error'|''>('')
  useEffect(()=>{
    const el=dialog.current!
    el.showModal()
    const row=rail.current!
    const update=()=>setEdges({left:row.scrollLeft>1,right:row.scrollWidth-row.clientWidth-row.scrollLeft>1})
    const resize=new ResizeObserver(update)
    resize.observe(row)
    row.addEventListener('scroll',update,{passive:true})
    return ()=>{resize.disconnect();row.removeEventListener('scroll',update);el.close()}
  },[])
  const move=(direction:number)=>{
    const row=rail.current!
    const stride=row.children[1].getBoundingClientRect().left-row.children[0].getBoundingClientRect().left
    row.scrollBy({left:direction*stride})
  }
  const names=chosen.map(c=>findItem(c.id)!.name)
  const defaultTitle=names.slice(0,2).join(' + ')+(chosen.length>2?' 외 '+(chosen.length-2)+'개':'')
  return <dialog ref={dialog} className="lib-board" aria-label="선택한 UI 비교" onCancel={close}
    style={{width:'min(95vw, '+(368*chosen.length+40)+'px)'}} onMouseDown={e=>{if(e.target===e.currentTarget)close()}}>
    <div>
      <header>
        <div><h2>{name||'선택한 UI 비교'} <span>{chosen.length}개</span></h2>
          <p>직접 눌러 보고 어떤 디자인이 더 잘 맞는지 비교해 보세요.</p>
        </div>
        {(edges.left||edges.right)&&<nav className="lib-compare-step" aria-label="비교할 디자인 넘기기">
          <button className="icon-btn" onClick={()=>move(-1)} disabled={!edges.left} aria-label="이전 디자인"><ChevronLeft size={18}/></button>
          <button className="icon-btn" onClick={()=>move(1)} disabled={!edges.right} aria-label="다음 디자인"><ChevronRight size={18}/></button>
        </nav>}
        <button className="icon-btn" onClick={close} aria-label="비교 닫기"><X size={20}/></button>
      </header>
      <div className="lib-columns-scroll" ref={rail} role="group" aria-label="비교할 디자인" tabIndex={0}>
        {chosen.map(c=>{
          const item=findItem(c.id)!
          const variant=isExtra(item)?project.design.shape:c.options.variant
          const style=styles.find(s=>s.name===variant)?.ko||variant
          return <section key={item.id} className="lib-column">
            <Stage item={item} options={c.options} project={project}/>
            <header><div><h3>{item.name}</h3><small>{style} · {entranceFor(project,asElement(item,c.options,project)).motion}</small></div>
              <button className="btn small" onClick={()=>apply(c)}>{replacing?'교체':'적용'}</button>
            </header>
            <dl>
              <dt>이럴 때 써요</dt><dd>{item.use}</dd>
              <dt><CirclePlus size={14}/>좋은 점</dt><dd>{item.pro}</dd>
              <dt><CircleMinus size={14}/>아쉬운 점</dt><dd>{item.con}</dd>
              <dt>접근성</dt><dd>{item.access}</dd>
            </dl>
          </section>
        })}
      </div>
      <footer>
        {name?<span>저장한 디자인 설정으로 적용해요.</span>:<form onSubmit={e=>{
          e.preventDefault()
          setFeedback(save(title.trim()||defaultTitle)?'saved':'error')
        }}>
          <input aria-label="조합 이름" className="u-field" value={title} onChange={e=>{setTitle(e.target.value);setFeedback('')}} placeholder={defaultTitle}/>
          <button className="btn lib-combo-save" type="submit" data-saved={feedback==='saved'}>
            {feedback==='saved'?<><Check size={16}/><span role="status">저장 완료</span></>:<><FolderHeart size={16}/>조합 저장</>}
          </button>
        </form>}
        {applyAll&&<button className="btn primary lib-combo-apply" onClick={applyAll}><Plus size={16}/>조합 적용</button>}
        {feedback==='error'&&<span role="alert">브라우저에 저장할 수 없어요. 저장 공간을 확인해 주세요.</span>}
      </footer>
    </div>
  </dialog>
}

export function rememberUsed(ids:string[]){
  try{
    const previous=readList<string>(recentKey,id=>!!findItem(id))
    localStorage.setItem(recentKey,JSON.stringify([...new Set([...ids,...previous])].slice(0,24)))
  }catch{/* Local storage can be disabled. Placement still works. */}
}

export default function Library({project,onApply,onCompare,favorites,onFavorite,replacing,onApplyMany}:Props){
  const [fallback]=useState(()=>project||makeProject(ideas.pet))
  const current=project||fallback
  const surface=current.activeSurface||(current.surface==='web'?'web':'app')
  const web=surface==='web'
  const screen=web?undefined:current.screens.find(s=>s.id===current.selectedScreen)??current.screens[0]
  const device=web?current.web?.viewport:current.device==='Android'?'Android':'iOS'
  const key=current.id+'/'+surface+'/'+(device||'')+(replacing?'/replace/'+replacing.type:'')
  const previous=views.get(key)
  const [category,setCategory]=useState(previous?.category??-1)
  const [query,setQuery]=useState(previous?.query??'')
  const [mode,setMode]=useState(previous?.mode??0)
  const [audience,setAudience]=useState<Audience>(previous?.audience??'')
  const [details,setDetails]=useState<Pattern[]>([])
  const detail=details.at(-1)
  const setDetail=(item:Pattern|null)=>setDetails(item?[item]:[])
  const [choices,choose]=useState<Record<string,Options>>(previous?.choices??{})
  const [recent]=useState(()=>readList<string>(recentKey,id=>!!findItem(id)))
  const [combos,setCombos]=useState(()=>readList<Combo>(comboKey,validCombo))
  const [board,setBoard]=useState<Combo|'tray'|null>(null)
  const [deleting,setDeleting]=useState('')
  const [storageError,setStorageError]=useState(false)
  const [imageSearch,showImageSearch]=useState(false),[imageFeatures,setImageFeatures]=useState<ImageFeatures>()
  const config=(item:Pattern)=>choices[item.id]||suggested(item)
  const update=(item:Pattern,options:Options)=>choose(prev=>({...prev,[item.id]:options}))
  const cycle=(item:Pattern)=>update(item,{...config(item),variant:variants[(variants.indexOf(config(item).variant)+1)%variants.length]})
  const search=useRef<HTMLInputElement>(null)
  const heading=useRef<HTMLElement>(null)
  const [scrolled,setScrolled]=useState(false)
  function showResults(){
    const bottom=heading.current?.getBoundingClientRect().bottom
    if(bottom!==undefined&&bottom<0)window.scrollTo({top:window.scrollY+bottom,behavior:'instant'})
  }
  const context={project:current,surface,device,screen} as const
  const all=useMemo(()=>searchCatalog(catalog,{...context,query:'',dedupe:false}).results,[current,surface,device,screen])
  const supported=new Map(all.map(result=>[result.item.id,result]))
  const [feature,setFeature]=useState(previous?.feature??(replacing?supported.get(replacing.type)?.feature:'')??'')
  const [tray,setTray]=useState<string[]>(()=>previous?.tray.filter(id=>supported.has(id))||[])
  const features=Array.from(new Set(all.map(r=>r.feature))).sort((a,b)=>a.localeCompare(b,'ko'))
  const counts=countCatalog(all.map(r=>r.item))
  const recommended=mode===1
  const searching=!!query.trim()
  const response=useMemo(()=>searchCatalog(catalog,{
    ...context,query,feature:feature||undefined,role:audience||undefined,dedupe:mode===1||(mode===0&&searching),visualDensity:imageFeatures?.density
  }),[current,surface,device,screen,query,feature,audience,mode,imageFeatures])
  const ids=new Map(response.results.map(r=>[r.item.id,r]))
  // Keep the original catalog order outside ranked recommendations and text search.
  const source=recommended||searching?response.results:catalog.flatMap(item=>ids.get(item.id)??[])
  const filtered=source.filter(({item})=>supported.has(item.id)&&
    (mode!==2||favorites.includes(item.id))&&(mode!==3||recent.includes(item.id)))
  if(mode===3&&!searching)filtered.sort((a,b)=>recent.indexOf(a.item.id)-recent.indexOf(b.item.id))
  const eligible=filtered.filter(r=>category<0||r.item.category===category)
  const feedbackOwner=screen??(web&&current.web?.selectedPage?{id:current.web.selectedPage}:undefined)
  const narrowed=recommended&&!searching?rankPatterns(current,feedbackOwner,eligible.map(r=>r.item)).map(item=>eligible.find(r=>r.item.id===item.id)!):eligible
  const defaults=recommended&&!searching?narrowed.slice(0,12):narrowed
  // Keep one action and distinct structures. Preserve the local order of
  // compatible designs when picking the first group that can be compared.
  const required=replacing&&describePattern(replacing.type)?.actions
  const groups=new Map<string,Pattern[]>()
  if(recommended)for(const {item} of narrowed){
    const actions=describePattern(item.id)?.actions
    if(!actions?.length||(replacing&&!required?.every(key=>actions.includes(key))))continue
    const action=actions[0]
    if(!groups.has(action))groups.set(action,[])
    const candidates=groups.get(action)!
    if(candidates.length<5)candidates.push(item)
  }
  const goals=Array.from(groups).filter(([,items])=>items.length>=3)
  const [selectedGoal,selectGoal]=useState('')
  useLayoutEffect(()=>selectGoal(''),[key,mode,category,feature,query,audience])
  const [goal,options]=goals.find(([name])=>name===selectedGoal)??goals[0]??['',[]]
  const screenName=web?current.web?.pages.find(s=>s.id===current.web?.selectedPage)?.name:screen?.name
  const role=audience||(screen?.roles.length===1&&screen.roles[0]==='admin'||/관리자|운영자/.test(screenName||'')?'admin':'customer')
  const {ranking,panel}=useRanking(JSON.stringify([key,current.revision,current.selectedScreen,current.web?.selectedPage,
    mode,category,feature,query,audience,role,goal,...options.map(item=>item.id)]))
  const results=ranking?ranking.map(({id,reason})=>({...ids.get(id)!,reason})):defaults
  const available=combos.filter(combo=>combo.choices.every(c=>supported.has(c.id)))
  const matching=available.filter(combo=>!searching||combo.name.toLowerCase().includes(query.trim().toLowerCase())||combo.choices.some(c=>ids.has(c.id)))
  const chosen=board&&board!=='tray'?board.choices:tray.map(id=>({id,options:config(findItem(id)!)}))
  const favoriteCount=favorites.filter(id=>supported.has(id)).length
  const recentCount=recent.filter(id=>supported.has(id)).length
  const target=web?({desktop:'데스크톱',tablet:'태블릿',mobile:'모바일'}[current.web?.viewport||'desktop']):device
  const applyTitle=replacing?'교체':'적용'

  useLayoutEffect(()=>{
    const restore=views.get(key)?.scroll||0
    if(restore>0)window.scrollTo({top:restore,behavior:'instant'})
    const scroll=()=>{
      setScrolled(window.scrollY>220)
      const view=views.get(key)
      if(view)view.scroll=window.scrollY
    }
    scroll()
    window.addEventListener('scroll',scroll,{passive:true})
    return ()=>window.removeEventListener('scroll',scroll)
  },[key])
  useLayoutEffect(()=>{
    views.set(key,{category,mode,feature,audience,query,choices,tray,scroll:window.scrollY})
  },[key,category,mode,feature,audience,query,choices,tray])

  function commitCombos(next:Combo[]){
    try{
      localStorage.setItem(comboKey,JSON.stringify(next))
      setCombos(next);setStorageError(false)
      return true
    }catch{setStorageError(true);return false}
  }
  function saveCombo(name:string){
    if(combos.some(combo=>combo.name===name&&JSON.stringify(combo.choices)===JSON.stringify(chosen)))return true
    return commitCombos([{id:crypto.randomUUID(),name,choices:chosen},...combos])
  }
  const element=({id,options}:Choice)=>({...asElement(supported.get(id)!.item,options,current),id:'ui-'+crypto.randomUUID()})
  function apply(choice:Choice){
    if(!supported.has(choice.id))return
    setDetail(null);setBoard(null)
    rememberUsed([choice.id])
    onApply(element(choice),!!ranking?.some(r=>r.id===choice.id))
  }
  const addAll=!replacing&&onApplyMany?(entries:Choice[])=>{
    if(!entries.every(c=>supported.has(c.id)))return
    setBoard(null)
    rememberUsed(entries.map(c=>c.id))
    onApplyMany(entries.map(element),!!ranking?.some(r=>entries.some(e=>e.id===r.id)))
  }:undefined
  function reset(nextMode=0) {
    showResults()
    setMode(nextMode);setCategory(-1);setQuery('');setFeature('');setAudience('');setDeleting('');setImageFeatures(undefined)
  }
  function pickFeature(next:string){setFeature(next);setCategory(-1)}
  function ask(next:string){setQuery(next);pickFeature('')}
  const toggle=(id:string)=>setTray(prev=>prev.includes(id)?prev.filter(value=>value!==id):prev.length<4?[...prev,id]:prev)
  useEffect(()=>{
    const shortcut=(e:KeyboardEvent)=>{
      if(e.key==='/'&&!detail&&!board&&!document.querySelector('dialog[open]')&&!e.ctrlKey&&!e.metaKey&&e.target instanceof HTMLElement&&!e.target.closest('input,textarea,select,[contenteditable]')){
        e.preventDefault()
        search.current?.focus()
      }
    }
    document.addEventListener('keydown',shortcut)
    return ()=>document.removeEventListener('keydown',shortcut)
  },[detail,board])
  const emptyFavorites=mode===2&&!favoriteCount
  const emptyRecent=mode===3&&!recentCount
  const total=mode===4?matching.length:results.length

  return <div className="lib-shell" data-surface={surface} data-tray={tray.length>0}>
    <header className="lib-top" ref={heading}>
      <div><h1>디자인 모음 <span>{web?<Monitor size={14}/>:<Smartphone size={14}/>}{web?'웹 · ':''}{target}</span></h1>
        <p>디자인 {counts.registered}개 · 스타일 {variants.length}종</p>
      </div>
      {!web&&<button className="btn lib-compare" onClick={onCompare}><Columns2 size={17}/> 취소 방식 비교 <ArrowUpRight size={16}/></button>}
    </header>
    <div className="lib-tools">
      <div className="lib-tabs">{modes.map(([name,I],i)=>{
        if(i===1&&!project)return null
        const count=i===2?favoriteCount:i===4?available.length:0
        return <button key={name} aria-pressed={mode===i} onClick={()=>reset(i)}><I size={16}/>{name}{count>0&&<small>{count}</small>}</button>
      })}</div>
      <div className="lib-search dr-search"><label><Search size={18}/>
        <input ref={search} value={query} type="search" aria-label="UI 검색" onChange={e=>{showResults();setQuery(e.target.value);setCategory(-1)}}
          placeholder={mode===4?'조합 이름이나 포함된 UI 검색':'이름이나 동작으로 요소 검색'}/></label>
        {!query?<kbd>/</kbd>:<button onClick={()=>{showResults();setQuery('');search.current?.focus()}} aria-label="검색 지우기"><X size={16}/></button>}
        <ImageSearchTrigger open={()=>showImageSearch(true)}/>
      </div>
      {scrolled&&<button className="icon-btn lib-return" aria-label="맨 위로" title="맨 위로" onClick={()=>window.scrollTo(0,0)}><ArrowUp size={18}/></button>}
    </div>
    {imageSearch&&<Screenshot close={()=>showImageSearch(false)} search={(text,features)=>{reset();ask(text);setImageFeatures(features)}}/>}
    {imageFeatures&&<p className="rc-help">이미지 검색 · {imageFeatures.density==='compact'?'정보 중심 우선':'간결한 구성 우선'} · 현재 프로젝트 문구·색 사용 <button onClick={()=>setImageFeatures(undefined)}>특징 해제</button></p>}
    {replacing&&<p className="lib-relevant"><ArrowLeftRight size={16}/>‘{replacing.label}’ 대신 사용할 디자인을 골라 주세요.</p>}
    {mode===4?<div className="lib-combos">
      {storageError&&<p role="alert">브라우저 저장 공간을 확인한 뒤 다시 시도해 주세요.</p>}
      {available.length!==combos.length&&<p>현재 기기에서 사용할 수 있는 조합만 표시해요.</p>}
      {matching.length===0?<div className="lib-empty"><FolderHeart size={30}/>
        <strong>{searching?'검색 조건에 맞는 조합이 없어요.':'아직 저장한 조합이 없어요.'}</strong>
        <p>원하는 UI를 2~4개 선택하고 비교 화면에서 조합을 저장하세요.</p>
        <button className="btn" onClick={()=>reset()}>UI 둘러보기</button>
      </div>:matching.map(combo=><article key={combo.id} className="lib-combo">
        <header><h2>{combo.name}</h2>
          {deleting===combo.id?<div><span>조합을 삭제할까요?</span>
            <button className="btn small" onClick={()=>setDeleting('')}>취소</button>
            <button className="btn small" onClick={()=>{if(commitCombos(combos.filter(c=>c.id!==combo.id)))setDeleting('')}}>삭제</button>
          </div>:<button className="icon-btn" aria-label={combo.name+' 삭제'} onClick={()=>setDeleting(combo.id)}><Trash2 size={16}/></button>}
        </header>
        <div>{combo.choices.map(c=>{
          const item=findItem(c.id)!
          return <section key={c.id}><Stage item={item} options={c.options} project={current}/>
            <strong>{item.name}</strong><span>{styles.find(s=>s.name===(isExtra(item)?current.design.shape:c.options.variant))?.ko}</span></section>
        })}</div>
        <footer><button className="btn" onClick={()=>setBoard(combo)}><Columns2 size={16}/>비교하기</button>
          {addAll&&<button className="btn primary lib-combo-apply" onClick={()=>addAll(combo.choices)}><Plus size={16}/>조합 적용</button>}
        </footer>
      </article>)}
    </div>:<div className="lib-layout">
      <aside aria-label="UI 카테고리">
        {['모든 카테고리',...categories].map((name,i)=>{
          const I=icons[i-1]||Component
          const count=i===0?filtered.length:filtered.filter(r=>r.item.category===i-1).length
          return <button key={name} onClick={()=>{setCategory(i-1);window.scrollTo(0,0)}} aria-pressed={category===i-1}><I size={17}/>{name}<small>{count}</small></button>
        })}
      </aside>
      <div>
        <div className="lib-filters">
          <span role="status">{searching?'검색 결과':recommended?'맞춤 추천':modes[mode][0]+' UI'} <b>{total}</b></span>
          <label><SlidersHorizontal size={15}/><select aria-label="기능별 보기" value={feature} onChange={e=>pickFeature(e.currentTarget.value)}>
            <option value="">모든 기능</option>{features.map(name=><option key={name} value={name}>{name}</option>)}
          </select></label>
          {recommended&&<label><select aria-label="주요 이용자" value={audience} onChange={e=>setAudience(e.currentTarget.value as Audience)}>
            <option value="">프로젝트 기준</option><option value="customer">고객용</option><option value="admin">관리자용</option>
          </select></label>}
          {(feature||audience||category!==-1||searching)&&<button className="lib-filter-reset" onClick={()=>reset(mode)}><RotateCcw size={14}/>초기화</button>}
        </div>
        {recommended&&panel({projectId:current.id,surface,role,options,goal,target:web?'웹 · '+target:target||'앱',
          feedback:recommendationContext(current,feedbackOwner?.id),
          goals:goals.map(([name,items])=>({name,count:items.length})),selectGoal,
          description:[current.name,screenName].filter(Boolean).join(' · ')})}
        {searching&&response.clarify.length>0&&<div className="lib-clarify"><strong>어떤 동작을 찾으세요?</strong>{response.clarify.map(s=>
          <button key={s} className="btn small" onClick={()=>ask(s)}>{s}</button>)}</div>}
        {results.length===0?<div className="lib-empty">
          {mode===2?<Bookmark size={30}/>:mode===3?<Clock3 size={30}/>:<Search size={30}/>}
          <strong>{emptyFavorites?'즐겨찾기가 비어 있어요.':emptyRecent?'아직 사용한 UI가 없어요.':'조건에 맞는 UI가 없어요.'}</strong>
          <p>{emptyFavorites?'원하는 요소의 북마크를 눌러 모아보세요.':emptyRecent?'프로젝트에 적용한 UI를 최근 순으로 보여 드려요.':response.emptyReason||'다른 표현으로 검색하거나 필터를 바꿔보세요.'}</p>
          {mode<2&&<div className="lib-help">{(web?['가로로 사진 넘기기','검색','가격 비교','삭제 확인']:['아래서 올라오는 창','사진을 옆으로 넘기기','실수로 지워도 되돌리기','손가락으로 밀어서 확정']).map(s=>
            <button className="btn small" key={s} onClick={()=>{reset();setQuery(s)}}>{s}</button>)}</div>}
          <button className="btn" onClick={()=>reset()}>전체 보기</button>
        </div>:<div className="lib-grid">{results.map(({item,feature,reason,structure},index)=>{
          const picked=tray.includes(item.id)
          return <article className="lib-item" key={item.id} data-pattern={item.id} data-feature={feature} data-structure={structure} data-selected={picked}>
            <Stage item={item} options={config(item)} project={current}/>
            <div className="lib-title">
              <button onClick={()=>setDetail(item)}><strong>{item.name}</strong><span>{easyName(item)!==item.name?easyName(item):describePattern(item.id)?.feature}</span></button>
              <Favorite item={item} saved={favorites.includes(item.id)} onClick={()=>onFavorite(item.id)}/>
            </div>
            {(recommended||searching)&&<p className="lib-card-reason">{ranking&&<b className="pick-ai-rank">{index+1}순위 </b>}{reason}</p>}
            <footer>
              <button onClick={()=>setDetail(item)}>{isExtra(item)?'자세히 보기':'디자인 보기'} <ChevronRight size={14}/></button>
              {!isExtra(item)&&<button className="lib-cycle" title={'다음 스타일 · 현재 '+(styles.find(s=>s.name===config(item).variant)?.ko||config(item).variant)} aria-label={item.name+' 다음 디자인'} onClick={()=>cycle(item)}><Palette size={15}/></button>}
              <button className="lib-choose" disabled={!picked&&tray.length>=4} title={picked?'비교에서 빼기':'비교할 UI는 4개까지 선택할 수 있어요.'}
                aria-label={item.name+' 비교 선택'} aria-pressed={picked} onClick={()=>toggle(item.id)}>{picked?<Check size={14}/>:<Columns2 size={14}/>}비교</button>
              <button onClick={()=>apply({id:item.id,options:config(item)})} aria-label={item.name+' '+applyTitle}>
                {replacing?<ArrowLeftRight size={14}/>:<Plus size={14}/>}{applyTitle}
              </button>
            </footer>
          </article>
        })}</div>}
      </div>
    </div>}
    {tray.length>0&&mode!==4&&createPortal(<div className="lib-tray" role="region" aria-label="비교할 UI">
      <strong aria-live="polite">{tray.length} / 4</strong>
      <div>{tray.map(id=><button key={id} aria-label={findItem(id)!.name+' 비교에서 빼기'} onClick={()=>toggle(id)}>{findItem(id)!.name}<X size={13}/></button>)}</div>
      <button className="btn primary lib-compare-open" disabled={tray.length<2} onClick={()=>setBoard('tray')}>
        {tray.length<2?'1개 더 선택':'비교 · 조합 저장'}
      </button>
      <button className="icon-btn" onClick={()=>setTray([])} aria-label="선택 모두 해제" title="선택 모두 해제"><X size={18}/></button>
    </div>,document.body)}
    {board&&<Board project={current} chosen={chosen} close={()=>setBoard(null)} name={board==='tray'?undefined:board.name}
      save={saveCombo} apply={apply} applyAll={addAll?()=>addAll(chosen):undefined} replacing={replacing}/>}
    {detail&&<Details key={detail.id} item={detail} options={config(detail)} change={v=>update(detail,v)} saved={favorites.includes(detail.id)} toggle={()=>onFavorite(detail.id)}
      onClose={()=>setDetail(null)} onApply={()=>apply({id:detail.id,options:config(detail)})} project={current} replacing={replacing}
      related={all.filter(hit=>hit.item!==detail&&(hit.structure===supported.get(detail.id)?.structure||
        describePattern(detail.id)?.alternatives.includes(hit.item.id))).map(hit=>hit.item)}
      selected={tray.includes(detail.id)} full={tray.length===4} compare={()=>toggle(detail.id)}
      back={details.length>1?()=>setDetails(history=>history.slice(0,-1)):undefined}
      explore={item=>setDetails(history=>[...history,item])} reason={ranking?.find(r=>r.id===detail.id)?.reason??ids.get(detail.id)?.reason??supported.get(detail.id)?.reason}/>}
  </div>
}
