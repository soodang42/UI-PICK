import {useId} from 'react'
import '../preference/render.css'
import type {CSSProperties, MouseEvent} from 'react'
import {ArrowRight, ArrowUpRight, Boxes, Compass, Layers, Lock, Pencil, Plus, Sparkles} from 'lucide-react'
import type {Project, WebDesign, WebLayout, WebPage} from '../types'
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
export default function Website({p,web,page,selected,running,navigate,inspect,insert,status}:Props) {
  const layout=web.layouts[web.viewport]
  const style={
    '--accent':p.design.accent,
    '--gutter':layout.gutter+'px',
    '--gap':layout.gap+'px',
    '--columns':visibleColumns(layout),
    ...(p.taste?{fontFamily:p.design.font,'--taste-radius':(p.design.radius??p.taste.radius)+'px'}:{})
  } as CSSProperties
  const open=p.planning?.composition
  return <div className="wb-site" data-viewport={web.viewport} style={style} data-ow={page.id==='plan-web-a-home'?openLayout(open):undefined}
    data-taste={p.taste?.structure} data-large={p.taste?.large} data-t-motion={p.taste?.motion}>
    <header>
      <button className="wb-wordmark" onClick={()=>navigate(web.pages[0].id)}>
        <i/><strong>{p.name}</strong>
      </button>
      <nav>{web.pages.map(x=>
        <button key={x.id} aria-current={page.id===x.id?'page':undefined} onClick={()=>navigate(x.id)}>{x.name}</button>
      )}</nav>
    </header>
    {status&&page.sections.some(s=>webAction(s.pattern))&&<p role="status" className="wb-action-result">{status}</p>}
    {!page.sections.length&&<div className="wb-blank">
      {!running&&<button className="btn primary" onClick={insert}><Plus size={17}/>첫 섹션 추가</button>}
    </div>}
    {page.sections.map(s=>{
      if(running&&p.planning&&s.target&&p.planning.inactive?.includes(s.target)&&!p.routeSettings?.external.includes(s.id))return null
      const accent=s.accent||p.design.accent
      const active=!running&&s.id===selected
      const quest=isQuestBlock(s.pattern)
      const tool=toolFrom(s.pattern)
      const ActionMark=open&&page.id==='plan-web-a-home'&&s.kind==='text'&&s.target?actionIcon(s.target.split('-').at(-1)!):undefined
      const button=quest?'':buttonText(s)
      const copy=!!(s.title||s.body||button)
      const follow=(event:MouseEvent)=>{
        if(s.target||p.routeSettings?.external.includes(s.id)||p.planning&&webAction(s.pattern))navigate(s.target||page.id,s.id)
        else {
          const current=event.currentTarget.closest('article')
          const next=current?.nextElementSibling??current?.parentElement
          next?.scrollIntoView({block:'start',inline:'nearest'})
        }
      }
      return <article key={s.id} data-web-section={s.id} data-type={s.kind} data-align={s.align} data-open-card={ActionMark?'yes':undefined}
        data-copy={copy} data-locked={!!s.locked} aria-label={s.pattern?s.title||patternName(s.pattern):undefined}
        style={{'--accent':accent,'--button-text':contrast(accent)} as CSSProperties}
        role={running?undefined:'button'} tabIndex={running?undefined:0} aria-pressed={running?undefined:active}
        onKeyDown={e=>{
          if(!running&&(e.key==='Enter'||e.key===' ')){e.preventDefault();inspect(s.id)}
        }}
        onClick={running?undefined:e=>{
          const field=(e.target as Element).closest<HTMLElement>('[data-wb-field]')?.dataset.wbField
          inspect(s.id,s.locked?undefined:field)
        }}>
        {active&&<span className="wb-badge">{s.locked?<><Lock size={13}/>잠김</>:<><Pencil size={13}/>편집 중</>}</span>}
        {copy&&<div className="wb-copy">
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
        {s.pattern&&(s.pattern.tag==='avatar'&&s.pattern.type==='card'&&p.avatar?<div className="av-piece"><Avatar spec={p.avatar}/></div>:
          tool?<div className="wb-quest" inert={!running}><OpenTool kind={tool} subject={s.pattern.label} sessionId={p.id} live={running} accent={s.pattern.style?.bg||accent}/></div>:
          isNicheBlock(p,s.pattern)?<div className="wb-quest" inert={!running}><Niche p={p} el={s.pattern} live={running}/></div>:
          isDeliveryBlock(p,s.pattern)?<div className="wb-quest" inert={!running}><Delivery p={p} el={s.pattern} live={running}/></div>:quest?
          <div className="wb-quest" inert={!running} style={{zoom:(s.pattern.style?.scale||100)/100}}>
            <QuestBlock p={s.accent?{...p,design:{...p.design,accent:s.accent}}:p}
              el={{...s.pattern,target:s.target}} live={running} go={id=>navigate(id,s.id)}/>
          </div>:<WebPattern project={p} section={s} layout={layout} running={running} follow={follow}/>)}
        {s.kind==='hero'&&(p.avatar?<div className="av-hero"><Avatar spec={p.avatar}/></div>:open?<CoverArt open={open}/>:<Artwork/>)}
      </article>
    })}
  </div>
}
