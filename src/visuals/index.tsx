import {useState} from 'react'
import type {CSSProperties, ReactNode} from 'react'
import {ArrowRight, ArrowUpRight, Bell, BellRing, Bookmark, CalendarDays, Check, ChevronDown, ChevronLeft, ChevronRight, Clock3, Coffee, Compass, Heart, Home, Layers, LayoutGrid, List, Map, MapPin, Minus, Moon, Navigation, Plus, Search, Sparkles, Star, Sun, Ticket, UserRound} from 'lucide-react'
import type {Project,El} from '../types'
import {content} from '../data'
import {art,palette} from '../visual'
import {extraLabel} from './catalog'
import {Schedule} from './Schedule'
import {Discovery} from './Discovery'
import './visuals.css'
export {extraLabel,extras} from './catalog'

type Booking={date:string;time:string}
type Props={p:Project;el:El;compact?:boolean;onAction?:()=>void;booking?:Booking;onBooking?:(next:Booking)=>void}
const icons={화살표:ArrowRight,별:Star,체크:Check,시계:Clock3,하트:Heart,더하기:Plus,달력:CalendarDays,알림:Bell}
const names={pet:'PET SALON',book:'BOOK SHOP',study:'STUDY CLUB',cafe:'CAFÉ WALK',other:'COLLECTION'}
const filters={pet:['소형견','목욕','전체 미용','스파'],book:['직거래','필기 없음','택배','상태 좋음'],study:['평일','주말','온라인','오프라인'],cafe:['조용한','테라스','주차','디저트'],other:['가까운 곳','오늘','인기','신규']}
function luminance(color:string){
  const rgb=color.match(/[\da-f]{2}/gi)?.map(v=>parseInt(v,16)/255).map(n=>n<=.04045?n/12.92:Math.pow((n+.055)/1.055,2.4))
  return rgb?rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722:0
}
function contrast(color:string){
  return luminance(color)>.215?'#111524':'#fff'
}

export function Extra({p,el,compact,onAction,booking,onBooking}:Props) {
  const id=(el.variant?.startsWith('pro-')?el.variant:el.type).replace(/^pro-/,'')
  const [isOn,toggle]=useState(false)
  const [selection,select]=useState(id==='quantity'?1:id==='rating'?4:0)
  const [chips,pick]=useState([0])
  const theme=palette(p),d=content[p.kind],s=el.style||{}
  const l1=luminance(s.bg||theme.card),l2=luminance(theme.accent)
  const selectedAccent=(Math.max(l1,l2)+.05)/(Math.min(l1,l2)+.05)<3?contrast(s.bg||theme.card):theme.accent
  const text=el.label||extraLabel(p,id)
  const Icon=s.icon&&icons[s.icon as keyof typeof icons]
  const title=<span className="vx-title">{Icon&&<Icon size={16}/>}{text}</span>
  const picture=p.kind==='cafe'?<Coffee className="vx-illustration" strokeWidth={1.3}/>:<img draggable={false} alt="" className="vx-illustration" src={art(p.kind)}/>
  const custom:CSSProperties={
    ...{
      '--vx-ink':theme.ink,'--vx-card':theme.card,'--vx-soft':theme.soft,'--vx-accent':id==='go'?theme.accent:selectedAccent,
      '--vx-against':contrast(id==='go'?theme.accent:selectedAccent),'--vx-tint':s.bg,'--vx-text':s.color||(s.bg?contrast(s.bg):undefined),
      '--vx-radius':s.radius!==undefined?s.radius+'px':p.design.radius!==undefined?p.design.radius+'px':undefined,
      '--vx-size':s.size!==undefined?s.size+'px':undefined,'--vx-weight':s.weight,'--vx-tracking':s.tracking!==undefined?s.tracking+'px':undefined,
      '--vx-pad':s.pad!==undefined?s.pad+'px':undefined,'--vx-h':s.height!==undefined?s.height+'px':undefined,
      '--vx-shadow':s.shadow===undefined?undefined:s.shadow?'0 6px 14px #19254626':'none',
      '--vx-align':s.align,'--vx-justify':s.align==='left'?'flex-start':s.align==='right'?'flex-end':s.align==='center'?'center':undefined
    },fontFamily:s.font||p.design.font,letterSpacing:s.tracking!==undefined?s.tracking+'px':undefined
  } as CSSProperties
  const panel=(inner:ReactNode)=><div className={'vx vx-'+id} data-active={isOn||undefined}
    data-compact={compact||undefined} style={custom}
    onClick={e=>{if((e.target as HTMLElement).closest('button')&&onAction){e.stopPropagation();onAction()}}}>{inner}</div>
  const trigger=()=>toggle(!isOn)
  const favorite=<Heart size={17} fill={isOn?'currentColor':'none'}/>
  if(['postcard','studio','cover'].includes(id)){
    return panel(<button type="button" className="vx-surface vx-poster" onClick={trigger} aria-expanded={isOn}>
      <span className="vx-poster-copy">
        <span className="vx-kicker">{id==='postcard'?<Heart size={11} fill="currentColor"/>:id==='cover'?<Layers size={12}/>:<Sparkles size={12}/>}{names[p.kind]}</span>
        {title}
        <span className="vx-poster-more">{isOn?'접기':'자세히 보기'}{isOn?<ChevronDown size={13}/>:<ArrowUpRight size={13}/>}</span>
      </span>
      <span className="vx-poster-art"><i/>{picture}<Sparkles size={18}/><Star size={11} fill="currentColor"/></span>
      {isOn&&<span className="vx-poster-note">{d.detail} · {d.price}</span>}
    </button>)
  }
  if(['dock','bridge','line','segment'].includes(id)){
    const segment=id==='segment',bridge=id==='bridge'
    const nav=segment?[List,LayoutGrid,Map]:bridge?[Home,Search,Plus,Bookmark,UserRound]:[Home,Compass,Heart,UserRound]
    const labels=segment?[text,'격자','지도']:bridge?[text,'검색','추가','저장','마이']:[text,'둘러보기','관심','마이']
    return panel(<div className="vx-surface vx-nav" role="group" aria-label={segment?'보기 전환':'주요 메뉴'}>
      {nav.map((Symbol,i)=><button key={i} type="button" aria-label={labels[i]} aria-pressed={selection===i} onClick={()=>select(i)}>
        <Symbol size={segment?15:19} strokeWidth={selection===i?2.4:1.8}/>
        <span>{labels[i]}</span>
      </button>)}
    </div>)
  }
  if(['go','candy','invoice','aurora','love'].includes(id)){
    return panel(<button className="vx-surface vx-cta" type="button" aria-pressed={isOn} onClick={trigger}>
      {id==='invoice'&&<span className="vx-cost">{d.price}</span>}
      {id==='love'&&<span className="vx-heart">{favorite}<i/></span>}
      {id==='aurora'&&<Sparkles size={18}/>}
      {title}
      {id==='go'&&<span className="vx-end">{isOn?<Check size={18}/>:<ArrowRight size={18}/>}</span>}
      {id==='invoice'&&<span className="vx-end">{isOn?<Check size={16}/>:<ArrowUpRight size={16}/>}</span>}
      {id==='candy'&&(isOn?<Check size={19}/>:<ArrowRight size={19}/>)}
      {(id==='aurora'||id==='love')&&isOn&&<Check size={16}/>}
    </button>)
  }
  if(id==='daynight'||id==='bell'){
    const themeMode=id==='daynight'
    return panel(<div className="vx-surface vx-settings">
      <button type="button" role="switch" aria-checked={isOn} onClick={trigger}>
        <span className="vx-widget-icon">{themeMode?(isOn?<Moon size={17}/>:<Sun size={17}/>):isOn?<BellRing size={17}/>:<Bell size={17}/>}</span>
        {title}
        <span className="vx-switch"><i>{themeMode&&(isOn?<Moon size={13}/>:<Sun size={13}/>)}</i></span>
      </button>
      {!themeMode&&isOn&&<div className="vx-options">
        {['10분 전','30분 전','1시간 전'].map((name,i)=><button key={i} type="button" aria-pressed={i===selection} onClick={()=>select(i)}>{name}</button>)}
      </div>}
    </div>)
  }
  if(['month','week','wizard','period','wheel','direct','dates','slots'].includes(id))return panel(
    <Schedule id={id} title={title} compact={compact} booking={booking??p.booking} onBooking={onBooking}/>)
  if(id==='quantity'){
    return panel(<div className="vx-surface vx-counter">
      {title}<button type="button" disabled={selection<=1} onClick={()=>select(Math.max(1,selection-1))} aria-label="하나 빼기"><Minus size={16}/></button>
      <output aria-live="polite">{selection}</output>
      <button type="button" disabled={selection>=20} onClick={()=>select(Math.min(20,selection+1))} aria-label="하나 더하기"><Plus size={16}/></button>
    </div>)
  }
  if(id==='chips'){
    return panel(<div className="vx-surface vx-chooser">
      <div>{title}<span aria-live="polite">{chips.length}개 선택</span></div>
      <div className="vx-options">{filters[p.kind].map((name,i)=>{
        const checked=chips.includes(i)
        return <button key={i} type="button" aria-pressed={checked} onClick={()=>pick(checked?chips.filter(n=>n!==i):[...chips,i])}>{checked&&<Check size={12}/>}{name}</button>
      })}</div>
    </div>)
  }
  if(id==='rating'){
    return panel(<div className="vx-surface vx-review">
      {title}<div>{Array.from({length:5},(_,i)=><button key={i} type="button" aria-label={i+1+'점'} aria-pressed={i+1===selection}
        data-fill={selection>i||undefined} onClick={()=>select(selection===i+1?0:i+1)}><Star size={25} fill="currentColor"/></button>)}</div>
      <small aria-live="polite">{['별점을 골라 주세요','아쉬워요','조금 아쉬워요','보통이에요','좋아요','아주 좋아요'][selection]}</small>
    </div>)
  }
  if(id==='profile'){
    return panel(<button type="button" className="vx-surface vx-profile" aria-pressed={isOn} onClick={trigger}>
      <span className="vx-avatar">{picture}</span>
      <span>{title}<small>{d.title}</small></span>
      <span className="vx-follow">{isOn?<Check size={15}/>:<Plus size={15}/>}{isOn?'관심 중':'관심'}</span>
    </button>)
  }
  if(id==='ticket'||id==='checkout'){
    const ticket=id==='ticket'
    return panel(<button type="button" className="vx-surface vx-receipt" onClick={trigger} aria-expanded={isOn}>
      <span>
        {ticket?<span className="vx-ticket-icon"><Ticket size={22}/></span>:<span className="vx-avatar">{picture}</span>}
        <span>{title}<small>{ticket?d.info:d.price}</small></span>
        <ChevronDown className="vx-chevron" size={17}/>
      </span>
      {ticket&&<span className="vx-strip"><span>{p.name}</span><i/></span>}
      {isOn&&<span className="vx-reveal">{ticket?d.detail:d.info}<b>{ticket?d.price:d.detail}</b></span>}
    </button>)
  }
  if(id==='map'){
    return panel(<button type="button" className="vx-surface vx-place" onClick={trigger} aria-expanded={isOn}>
      <span className="vx-map-art">
        <svg viewBox="0 0 270 83" preserveAspectRatio="none" aria-hidden="true">
          <rect width="270" height="83" fill="#e9eae5"/>
          <path d="M0 0H86L58 45 0 28Z M200 83L230 20 270 34V83Z" fill="#c4e4bc"/>
          <path d="M-15 96Q44 42 113 69T278 42" fill="none" stroke="#abd8f4" strokeWidth="14"/>
          <path d="M-2 25L140 54 276 10M95 -18L45 95M118 -20L163 98M236 -7L201 96M0 67L173 -3" fill="none" stroke="#fff" strokeWidth="6"/>
          {isOn&&<path d="M12 28L105 46 135 35" fill="none" stroke="#2458ff" strokeWidth="4" strokeLinecap="round" strokeDasharray="6 7"/>}
        </svg>
        <MapPin size={30} fill="currentColor" stroke="white"/><small>예시 지도</small>
      </span>
      <span className="vx-address">{title}<Navigation size={16}/>{isOn?'접기':'길 안내'}</span>
      {isOn&&<span className="vx-route">역 2번 출구에서 도보 5분 · 맞은편 큰길</span>}
    </button>)
  }
  if(id!=='steps')return panel(<Discovery id={id} title={title} p={p} compact={compact}/>)
  const steps=['선택',p.rules.approval?'신청':'확인','완료']
  return panel(<div className="vx-surface vx-tracker">
    <div>{title}<small aria-live="polite">{selection+1} / 3</small></div>
    <div>{steps.map((label,i)=><button type="button" key={label} data-complete={i<=selection||undefined} aria-pressed={i===selection} onClick={()=>select(i)}>
      <span>{i<selection?<Check size={14}/>:i+1}</span>{label}
    </button>)}</div>
  </div>)
}
