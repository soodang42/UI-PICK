import {useEffect, useRef} from 'react'
import type {CSSProperties} from 'react'
import {BatteryFull, Bell, BookOpen, Check, Clock3, Crown, GraduationCap, MousePointer2, PawPrint, Signal, Store, UserRound, Wifi, WifiOff} from 'lucide-react'
import type {Actor, El, Project, Role, Step} from '../types'
import {art,palette} from '../visual'
import {entranceFor} from '../studio/entrance'
import {content} from '../data'
import {Extra} from '../visuals'
import {Demo} from '../library/Demo'
import {items} from '../library/catalog'
import {contrast} from '../Phone'
import type {State, Status} from './engine'
import {customers,statusText,vocabulary,who} from './engine'
import {transactional} from './flows'

const icon={pet:PawPrint,study:GraduationCap,book:BookOpen,cafe:Store,other:Store}
const tone:Record<Status,string>={idle:'idle',pending:'wait',confirmed:'ok',rejected:'error',cancelled:'idle',waiting:'wait'}

type Props={p:Project;state:State;role:Role;selected:boolean;playing:boolean;run:(step:Step)=>void}

export function Avatar({id}:{id:Actor}) {
  return <span className={'sim-avatar sim-user-'+id}>{id==='admin'?<Crown size={14}/>:id.toUpperCase()}</span>
}

export function Device({p,state:s,role,selected,playing,run}:Props) {
  const actor=role.id,m=s.members[actor],admin=actor==='admin'
  const app=palette(p), v=vocabulary(p),{item,info:subtitle}=content[p.kind]
  const screen=p.screens.find(sc=>sc.id===m.screenId),els=screen?.elements??[]
  const transactionalView=transactional(p)
  const hero=els.find(el=>el.type==='hero')??p.screens.find(sc=>sc.id==='home')?.elements.find(el=>el.type==='hero')
  const Logo=icon[p.kind]
  const latest=s.logs.at(-1),active=latest?.step.actor===actor
  const closed=s.remaining<=0
  const subjectRole=latest?.step.subject
  const overflow=s.remaining<0
  const pending=customers(p).filter(r=>s.members[r.id].status==='pending').length
  const appStyle={
    fontFamily:p.design.font,'--sp-bg':app.bg,'--sp-ink':app.ink,'--sp-panel':app.card,'--sp-accent':app.accent,'--sp-soft':app.soft,'--sp-radius':Math.min(18,app.radius)+'px'
  } as CSSProperties
  const body=useRef<HTMLDivElement>(null)
  useEffect(()=>{
    if(!body.current) return
    const target=body.current.querySelector<HTMLElement>('[data-current="true"]')
    if(!target) return
    const viewport=body.current.getBoundingClientRect(),bounds=target.getBoundingClientRect()
    if(bounds.top<viewport.top||bounds.bottom>viewport.bottom) body.current.scrollTop+=bounds.top-viewport.top-20
  },[latest?.id])
  const action=(el:El,subject?:Actor,disabled=false,subdued=false)=>{
    const activeTarget=active && el.id===latest?.step.elementId && (subject===undefined||subject===subjectRole)
    const style=el.style
    const trigger=()=>run({actor,elementId:el.id,subject,expected:el.label+' 동작과 상태 규칙 확인'})
    const pointer=activeTarget&&<span key={latest.id} className="sim-pointer"><MousePointer2 fill="currentColor" size={20} strokeWidth={2}/></span>
    const pro=el.type.startsWith('pro-')
    if(!subject&&(pro||items.some(i=>i.id===el.type))){
     const {motion,duration}=entranceFor(p,el)
     return <div key={el.id} data-effect={motion} className={'sim-insert'+(activeTarget?' sim-touch':'')}
      data-current={activeTarget?'true':undefined} data-sim-element={el.id} inert={playing||disabled} data-disabled={disabled||undefined}
      style={{width:style?.width?style.width+'%':undefined,animationDuration:duration?duration+'ms':undefined}}>
      {pro?<Extra p={p} el={el} compact onAction={trigger}/>:<div className="ph-demo" onClick={e=>{if((e.target as HTMLElement).closest('button'))trigger()}}>
        <Demo id={el.type} label={el.label} variant={el.variant||p.design.shape} motion={motion} position={el.placement} accent={style?.bg}/>
      </div>}{pointer}
     </div>
    }
    const adjusted:CSSProperties={
      ...(style?.bg?{background:style.bg}:{}),
      color:style?.color||(style?.bg?contrast(style.bg):subdued?undefined:contrast(app.accent)),
      width:style?.width?style.width+'%':undefined,
      letterSpacing:style?.tracking,
      ...(style?.radius!=null?{borderRadius:style.radius}:{}),
      ...(style?.weight?{fontWeight:style.weight}:{}),
      ...(style?.size?{fontSize:Math.min(16,style.size*0.88)}:{}),
      ...(style?.font?{fontFamily:style.font}:{}),
      ...(style?.align?{textAlign:style.align}:{}),
      ...(style?.shadow?{boxShadow:'0 4px 10px #080c231a'}:{})
    }
    return <button type="button" key={el.id} aria-label={role.name+' · '+(subject?who(p,subject)+' ':'')+el.label}
      data-current={activeTarget?'true':undefined} data-sim-element={el.id}
      className={'sim-action'+(subdued?' sim-action-quiet':'')+(activeTarget?' sim-touch':'')}
      style={adjusted} disabled={playing||disabled}
      onClick={trigger}>
      {el.label}{pointer}
    </button>
  }
  const actions=els.filter(el=>el.action!=='none')
  const customerButtons=actions.filter(el=>el.action==='request'||el.action==='cancel')
  const poster=actions.find(el=>['pro-postcard','pro-studio','pro-cover'].includes(el.type)&&el.action==='demo')
  const decisions=actions.filter(el=>el.action==='approve'||el.action==='reject')
  const others=actions.filter(el=>!customerButtons.includes(el)&&!decisions.includes(el))
  const canCancel= ['confirmed','pending','waiting'].includes(m.status)
  const heading=screen?.id==='home'?p.name:screen?.name||p.name
  const otherActions=<>{others.map(el=>action(el,undefined,false,true))}</>

  return <article className={'sim-actor'+(selected?' sim-selected':'')+(active?' sim-active':'')} aria-label={role.name+' 화면'}>
    <header><Avatar id={actor}/>{role.name}</header>
    <div className={'sim-frame'+(active&&latest?.issue?' sim-fail-frame':'')+(p.device==='Android'?' sim-android':'')} style={appStyle}>
      <div className="sim-status">
        <span>9:41</span><i/><span><Signal size={12} strokeWidth={3}/>{m.offline?<WifiOff size={13}/>:<Wifi size={13}/>}<BatteryFull size={16}/></span>
      </div>
      <div className="sim-app-header"><Logo size={17}/><b>{admin?screen?.name||'관리자':heading}</b><Bell size={15}/>{m.message&&<i/>}</div>
      <div className="sim-scroll" ref={body}>
        {transactionalView&&admin?<div className="sim-manager">
          <section className={'sim-manager-summary'+(overflow?' sim-manager-fail':'')}>
            <div><small>{v.confirmed} / {v.limit}</small><strong>{s.confirmed} <span>/ {p.rules.capacity}{v.unit}</span></strong></div>
            <div><small>승인 대기</small><strong>{pending}<span>건</span></strong></div>
          </section>
          <b className="sim-manager-heading">{v.pending} 내역</b>
          {customers(p).map(u=>{
            const user=s.members[u.id],ready=user.status==='pending'
            return <div key={u.id} className="sim-order">
              <header><Avatar id={u.id}/><b>{u.name}</b><span className={'sim-tag sim-'+tone[user.status]}>{statusText[user.status]}</span></header>
              {decisions.length>0&&<div>{decisions.map(el=>action(el,u.id,!ready,el.action==='reject'))}</div>}
            </div>
          })}
          {m.message&&<p className={'sim-feedback'+(overflow?' sim-feedback-error':'')}>{m.message}</p>}
          {otherActions}
        </div>:<div className="sim-customer">
          {poster?action(poster):(hero||transactionalView)&&<section className="sim-offer" style={{background:hero?.style?.bg,color:hero?.style?.color,borderRadius:hero?.style?.radius}}>
            <img alt="" draggable="false" src={art(p.kind)}/>
            <span><b>{hero?.label||item||p.name}</b><small>{content[p.kind].price}</small></span>
          </section>}
          {transactionalView?<div className="sim-detail">
            <p><Clock3 size={14}/>{p.kind==='pet'&&p.booking?p.booking.date+' · '+p.booking.time:els.find(el=>el.type==='status')?.label||subtitle||p.name}</p>
            <p><UserRound size={14}/><span>남은 {v.resource}</span><strong className={overflow?'sim-full-error':''}>{closed?v.full:s.remaining+v.unit}</strong></p>
          </div>:<strong className="sim-manager-heading">{screen?.name}</strong>}
          {(transactionalView||m.message)&&<div className={'sim-feedback sim-'+tone[m.status]} role="status">
            {m.status==='confirmed'&&<Check size={15}/>}
            <span>{m.message||(transactionalView?(p.rules.approval?'승인 후 확정돼요.':'요청하면 바로 확정돼요.'):'')}</span>
          </div>}
          <div className="sim-customer-buttons">
            {actions.filter(el=>el!==poster).map(el=>action(el,undefined,el.action==='cancel'?!canCancel:el.action==='request'&&(canCancel||(closed&&p.kind!=='study')),el.action!=='request'&&el.type!=='button'))}
            {!actions.length&&<small>연결된 동작이 없어요.</small>}
          </div>
        </div>}
      </div>
      <div className="sim-gesture"><i/></div>
    </div>
  </article>
}
