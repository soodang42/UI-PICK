import {elementProject} from '../edits/locks'
import {useId, useLayoutEffect, useRef} from 'react'
import '../preference/render.css'
import type {CSSProperties, MouseEvent} from 'react'
import {
  Activity, Aperture, ArrowRight, ArrowUpRight, Boxes, Compass, Flag, Grid2X2,
  House, Layers, Lock, MapPin, Package, Pencil, Plus, ReceiptText, ShoppingCart, Sparkles
} from 'lucide-react'
import type {Project, WebDesign, WebLayout, WebPage} from '../types'
import {Signature} from '../composed/Signature'
import {BuiltBlock} from '../composed/Block'
import {layerStyle,units} from '../composed/Canvas'
import {legibility} from '../composed/CanvasFit'
import {generated} from '../composed/schema'
import {CraftGlyph} from '../composed/CraftGlyph'
import {compositionVars,selectedVariant,visualCraft} from '../composed/generate'
import {buttonText, patternName, WebPattern} from './WebPattern'
import {webAction} from '../planning/access'
import {isQuestBlock} from '../quest/generate'
import {QuestBlock} from '../quest/QuestBlock'
import {Avatar} from '../character/Avatar'
import {Delivery,isDeliveryBlock} from '../planning/Delivery'
import {Niche,isNicheBlock} from '../planning/Niche'
import {OpenTool} from '../open/Tools'
import {toolFrom,variant as openLayout} from '../open/design'
import {CoverArt,actionIcon} from '../open/Presentation'
import {ConceptArt} from '../concepts/Art'
import './web.css'
import './concepts.css'

export function visibleColumns({width, gutter, gap, columns}:WebLayout) {
  const fit=Math.floor((width-2*gutter+gap)/(120+gap))
  return Math.max(1,Math.min(columns,fit))
}

function Artwork() {
  const id=useId()
  return <svg className="wb-art" viewBox="0 0 450 344" aria-hidden="true">
    <defs>
      <linearGradient id={id} x1=".05" y1=".9" x2=".95" y2=".1">
        <stop stopColor="var(--ink)"/><stop offset=".56" stopColor="var(--accent)"/>
        <stop offset="1" stopColor="var(--wash)"/>
      </linearGradient>
      <radialGradient id={id+'a'} cx=".32" cy=".18" r=".93">
        <stop stopColor="white"/><stop offset=".38" stopColor="var(--wash)"/>
        <stop offset=".87" stopColor="var(--accent)"/><stop offset="1" stopColor="var(--ink)"/>
      </radialGradient>
    </defs>
    <g fill={'url(#'+id+')'} stroke="white" strokeOpacity=".7">
      {[4,3,2,1,0].map(n=><rect key={n} x="-102" y="-102" width="204" height="204" rx="40"
        transform={'translate(222 '+(123+n*28)+') scale(1.19 .65) rotate('+(45+n*8)+')'}/>)}
    </g>
    <ellipse cx="218" cy="166" rx="215" ry="70" fill="none" stroke="var(--accent)" strokeOpacity=".38" strokeWidth="1.5" transform="rotate(-30 218 166)"/>
    <circle cx="225" cy="98" r="72" fill={'url(#'+id+'a)'}/>
    <circle cx="67" cy="289" r="20" fill={'url(#'+id+'a)'}/>
    <circle cx="372" cy="46" r="12" fill="var(--ink)"/>
    <path fill="var(--ink)" d="M79 62Q81 83 102 85Q81 87 79 108Q77 87 56 85Q77 83 79 62Z"/>
    <path fill="var(--accent)" d="M361 238Q364 272 398 275Q364 278 361 312Q358 278 324 275Q358 272 361 238Z"/>
  </svg>
}

function contrast(hex:string){
  const [r,g,b] = [1,3,5].map(i=>{
    const v=parseInt(hex.slice(i,i+2),16)/255
    return v<=.04045 ? v/12.92 : ((v+.055)/1.055)**2.4
  })
  return r*.2126+g*.7152+b*.0722>.195?'#0b1220':'#fff'
}

type Props={p:Project; web:WebDesign; page:WebPage; selected?:string; running:boolean;status?:string
  navigate:(id:string,trigger?:string)=>void; inspect:(id:string,field?:string)=>void; insert:()=>void}
const icons=[Layers, Compass, Sparkles, Boxes]
const marks={folio:Aperture,grid:Grid2X2,pulse:Activity,story:Flag}
const known:Record<string,typeof House>={home:House,cart:ShoppingCart,products:Package,history:ReceiptText,location:MapPin}
function pageIcon(id:string,name:string) {
  const key=id.split('-').at(-1)!
  const matched=actionIcon(key)??(Object.hasOwn(known,key)?known[key]:undefined)
  if(matched)return matched
  const task=/추가|등록|기록|노트/.test(name)?'record':/확인|주문|결제/.test(name)?'order':
    /달력|날짜|일정/.test(name)?'schedule':/과정|단계|상태|현황|성장/.test(name)?'track':
    /공유|친구/.test(name)?'share':/검색/.test(name)?'search':''
  return actionIcon(task)??Compass
}
function ink(accent:string,dark:boolean) {
  if(dark)return contrast(accent)==='#fff'?'color-mix(in srgb,var(--accent) 42%,white)':accent
  return contrast(accent)==='#fff'?accent:'color-mix(in srgb,var(--accent) 47%,#121426)'
}
export default function Website({p,web,page,selected,running,navigate,inspect,insert,status}:Props) {
  const layout=web.layouts[web.viewport]
  const concept=p.concept
  const Mark=concept&&marks[concept]
  const dark=concept==='pulse'
  const index=web.pages.findIndex(x=>x.id===page.id)
  const nav=useRef<HTMLElement>(null)
  useLayoutEffect(()=>{
    const rail=nav.current
    if(!concept||!rail||rail.scrollWidth<=rail.clientWidth)return
    const current=rail.querySelector<HTMLElement>('[aria-current]')
    if(current)rail.scrollLeft=current.offsetLeft-(rail.clientWidth-current.offsetWidth)/2
  },[concept,page.id,layout.width])
  const style={
    ...compositionVars(p,page.sections.map(s=>s.pattern?.block)),
    '--accent':p.design.accent,
    '--ws-ink':concept?ink(p.design.accent,dark):undefined,
    '--gutter':layout.gutter+'px',
    '--gap':layout.gap+'px',
    '--columns':visibleColumns(layout),
    ...(p.taste?{fontFamily:p.design.font,'--taste-radius':(p.design.radius??p.taste.radius)+'px'}:{})
  } as CSSProperties
  const open=p.planning?.composition
  const original=concept?{...p,concept:undefined,design:p.originalLook??p.design}:p
  const canvas=page.sections.some(s=>generated(s.pattern)?.plane)?selectedVariant(p)?.canvas:undefined
  const hints=canvas?legibility(page.sections.map(s=>s.pattern),p.design.canvas||selectedVariant(p)!.bg):undefined
  const content=<>
    {canvas&&<div aria-hidden style={{height:units(canvas.height)}}/>}
    {status&&page.sections.some(s=>webAction(s.pattern))&&<p role="status" className="wb-action-result">{status}</p>}
    {!page.sections.length&&<div className="wb-blank">
      {!running&&<button className="btn primary" onClick={insert}><Plus size={17}/>첫 섹션 추가</button>}
    </div>}
    {page.sections.map(s=>{
      if(running&&p.planning&&s.target&&p.planning.inactive?.includes(s.target)&&!p.routeSettings?.external.includes(s.id))return null
      const base=s.locked&&s.frozen?{...p,design:s.frozen.design,taste:s.frozen.taste}:s.locked?original:p
      const view=s.pattern?elementProject(base,s.pattern):base
      const accent=s.accent||view.design.accent
      const active=!running&&s.id===selected
      const quest=isQuestBlock(s.pattern)
      const tool=toolFrom(s.pattern)
      const skin=!s.locked&&concept
      const ActionMark=s.kind==='text'&&s.target?(skin?pageIcon(s.target,s.title):
        open&&page.id==='plan-web-a-home'?actionIcon(s.target.split('-').at(-1)!):undefined):undefined
      const questHero=quest&&s.pattern?.tag==='quest-hero'
      const plane=canvas&&generated(s.pattern)?.plane
      const button=quest||plane?'':buttonText(s)
      const copy=!!(s.title||s.body||button)
      const follow=(event:MouseEvent)=>{
        if(s.target||p.routeSettings?.external.includes(s.id)||p.planning&&webAction(s.pattern))navigate(s.target||page.id,s.id)
        else {
          const current=event.currentTarget.closest('article')
          const next=current?.nextElementSibling??current?.parentElement
          next?.scrollIntoView({block:'start',inline:'nearest'})
        }
      }
      return <article key={s.id} data-plane={plane?(running&&!s.target&&s.pattern?.block?.kind==='text'?'pass':'active'):undefined} data-web-section={s.id} data-type={s.kind} data-align={s.align} data-open-card={ActionMark?'yes':undefined}
        data-co-span={generated(s.pattern)?.span} data-ws-kind={skin?(quest?s.pattern?.tag:s.kind):undefined}
        data-copy={copy} data-locked={!!s.locked} aria-label={s.pattern?s.title||patternName(s.pattern):undefined}
        style={{...(s.pattern?.frozen||s.frozen?compositionVars(view):{}),fontFamily:s.pattern?.frozen||s.frozen?view.design.font||'Pretendard':undefined,'--accent':accent,'--button-text':contrast(accent),'--ws-ink':skin?ink(accent,dark):undefined,...(s.pattern?hints?.get(s.pattern.id):{}),...(plane?layerStyle(plane,s.pattern?.style):{})} as CSSProperties}
        role={running?undefined:'button'} tabIndex={running?undefined:0} aria-pressed={running?undefined:active}
        onKeyDown={e=>{
          if(!running&&(e.key==='Enter'||e.key===' ')){e.preventDefault();inspect(s.id)}
        }}
        onClick={running?undefined:e=>{
          const field=(e.target as Element).closest<HTMLElement>('[data-wb-field]')?.dataset.wbField
          inspect(s.id,s.locked?undefined:field)
        }}>
        {active&&<span className="wb-badge">{s.locked?<><Lock size={13}/>잠김</>:<><Pencil size={13}/>편집 중</>}</span>}
        {skin&&questHero&&!copy&&<div className="ws-quest-name">{p.name}</div>}
        {copy&&<div className="wb-copy">
          {skin&&s.kind==='hero'&&<span className="ws-folio" aria-hidden="true">
            <b>{String(Math.max(1,index+1)).padStart(2,'0')}</b>{page.name}
          </span>}
          {ActionMark&&<span className="od-web-icon"><ActionMark size={26}/></span>}
          {s.title&&<h2 data-wb-field="title">{s.title}</h2>}
          {s.kind==='features'?
            <div className="wb-cards">{s.body.split('\n').map((text,i)=>{
              const Icon=icons[i%icons.length]
              return text.trim()?<div key={i} data-wb-field={'card-'+i}><Icon size={25}/><b>{text}</b></div>:null
            })}</div>:
            s.body&&<p data-wb-field="body">{s.body}</p>}
          {button&&(running?<button className="wb-site-cta" onClick={follow}>{button}<ArrowRight size={20}/></button>:
            <span className="wb-site-cta" data-wb-field="button">{button}<ArrowUpRight size={20}/></span>)}
        </div>}
        {s.pattern&&(generated(s.pattern)?<div className="co-inline" style={plane?undefined:{zoom:(s.pattern.style?.scale||100)/100}}>
          <BuiltBlock el={s.pattern} p={view} live={running} accent={accent} navigate={name=>{
           const dest=web.pages.find(p=>p.name===name)
           if(dest)navigate(dest.id,s.id)
          }} move={s.target?()=>navigate(s.target!,s.id):undefined}/>
        </div>:s.pattern.tag==='avatar'&&s.pattern.type==='card'&&p.avatar?<div className="av-piece"><Avatar spec={p.avatar}/></div>:
          tool?<div className="wb-quest" inert={!running}><OpenTool kind={tool} subject={s.pattern.label} sessionId={p.id} live={running} accent={s.pattern.style?.bg||accent}/></div>:
          isNicheBlock(view,s.pattern)?<div className="wb-quest" inert={!running}><Niche p={view} el={s.pattern} live={running}/></div>:
          isDeliveryBlock(view,s.pattern)?<div className="wb-quest" inert={!running}><Delivery p={view} el={s.pattern} live={running}/></div>:quest?
          <div className="wb-quest" inert={!running} style={{zoom:(s.pattern.style?.scale||100)/100}}>
            <QuestBlock useConceptArt p={s.accent?{...view,design:{...view.design,accent:s.accent}}:view}
              el={{...s.pattern,target:s.target}} live={running} go={id=>navigate(id,s.id)}/>
          </div>:<WebPattern project={view} section={s} layout={layout} running={running} follow={follow}/>)}
        {s.kind==='hero'&&(skin?<div className="ws-art" aria-hidden="true">
          {p.avatar&&skin!=='story'?<div className="av-hero"><Avatar spec={p.avatar}/></div>:<ConceptArt p={p} concept={skin}/>}
        </div>:p.avatar?<div className="av-hero"><Avatar spec={p.avatar}/></div>:open?<CoverArt open={open}/>:<Artwork/>)}
      </article>
    })}
  </>
  const layoutNav=selectedVariant(p)?.nav
  const showNavigation=!p.composed||web.pages.length>1
  const brand=<>{p.composed?<Signature name={p.name} composition={p.composed}/>:Mark?<Mark size={30} strokeWidth={2.4} aria-hidden="true"/>:<i/>}<strong>{p.name}</strong></>
  return <div className="wb-site" data-viewport={web.viewport} style={style} data-ow={!concept&&page.id==='plan-web-a-home'?openLayout(open):undefined}
    data-composed={layoutNav} data-craft={visualCraft(selectedVariant(p))} data-ws={concept} data-ws-wide={concept&&layout.width>=1024||undefined}
    data-taste={p.taste?.structure} data-large={p.taste?.large} data-t-motion={p.taste?.motion}>
    {showNavigation&&<header>
      {layoutNav!=='tabs'&&<button className="wb-wordmark" onClick={()=>navigate((p.composed&&web.pages.find(x=>x.name==='홈')||web.pages[0]).id)}>{brand}</button>}
      <nav ref={nav} aria-label="사이트 페이지">{p.composed&&web.pages.length>5?<select aria-label="페이지 이동" value={page.id} onChange={e=>navigate(e.target.value)}>
        {web.pages.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}
      </select>:web.pages.map(x=>{
        const Icon=pageIcon(x.id,x.name)
        return <button key={x.id} aria-current={page.id===x.id?'page':undefined} onClick={()=>navigate(x.id)}>
          {dark&&(p.composed?<CraftGlyph name="" label={x.name} fallback={Icon} active={page.id===x.id} size={19}/>:<Icon size={19} aria-hidden="true"/>)}{x.name}
        </button>
      })}</nav>
    </header>}
    {p.composed?<div className="co-page" key={page.id} data-canvas={canvas?.height}>{content}</div>:concept?<div className="ws-page">{content}</div>:content}
  </div>
}
