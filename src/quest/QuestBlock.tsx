import {useRef,useState,useSyncExternalStore,type CSSProperties} from 'react'
import {ArrowRight,BookOpen,CalendarDays,Check,ChevronRight,CirclePlus,Crown,Droplets,Footprints,House,Leaf,Lock,Plus,Sparkles,Star,Trophy} from 'lucide-react'
import type {Project,El} from '../types'
import {Scene} from './Scene'
import {ConceptArt} from '../concepts/Art'
import {addMission,current,progress,sample,subscribe,toggle,wear,type Category,type QuestSession} from './session'
import './quest.css'

type Props={p:Project;el:El;live:boolean;go:(id:string)=>void;useConceptArt?:boolean}
const categories={mind:{icon:BookOpen,name:'공부'},move:{icon:Footprints,name:'운동'},life:{icon:Droplets,name:'일상'}}
const keys=Object.keys(categories) as Category[]
const badges=[
  ['leaf',Leaf,'새싹','첫 모험'],['star',Star,'별빛 핀','레벨 5'],['crown',Crown,'왕관','세 개 완료']
] as const
type View=Props&{state:QuestSession}

function Banner({p,el,live,go,state,useConceptArt}:View){
  const {level,remaining,total}=progress(state)
  const opened=el.tag==='quest-growth'
  const content=<>
    {useConceptArt&&p.concept&&!p.avatar&&!el.locked&&!opened?<span className="cx-quest-art"><ConceptArt p={p} concept={p.concept}/></span>:<Scene badge={state.decoration} dark={p.design.dark} avatar={p.avatar}/>}
    <span className="qs-banner-label"><span className="qs-level"><Star fill="currentColor" size={11}/> Lv. {level}</span>
      <strong>{el.label}</strong>
      <span>{remaining} XP 더 모으면 레벨 업!</span>
    </span>
    <span className="qs-progress">
      <span><b>{total%100}</b> / 100 XP</span><span className="qs-track"><i style={{width:total%100+'%'}}/></span>
      {!opened&&el.target&&<ChevronRight size={15}/>}
    </span>
  </>
  return opened||!el.target?<div className="qs-banner">{content}</div>:
    <button className="qs-banner" type="button" onClick={()=>{if(live&&el.target)go(el.target)}}>{content}</button>
}

function Checklist({p,el,state,live,go}:View){
  const {done,level}=progress(state)
  const atMount=useRef(state.feedback)
  const feedback=state.feedback!==atMount.current?state.feedback:undefined
  return <>
    <div className="qs-head"><strong>{el.label}</strong><small>{done.length}/{state.missions.length}</small>
      {el.target&&<button type="button" aria-label="미션 추가" onClick={()=>{if(live&&el.target)go(el.target)}}><Plus size={17} strokeWidth={2.6}/></button>}
    </div>
    <div className="qs-items">
      {state.missions.map(m=>{
        const Icon=categories[m.category].icon
        return <button type="button" key={m.id} className="qs-task" aria-pressed={m.done} data-kind={m.category}
          onClick={()=>{if(live)toggle(p.id,m.id)}}>
          <span className="qs-icon"><Icon size={17}/></span>
          <b>{m.name}</b><span className="qs-points">{m.done?'완료':'+'+m.xp+' XP'}</span>
          <span className="qs-mark">{m.done&&<Check size={13} strokeWidth={3.5}/>}</span>
        </button>
      })}
    </div>
    <div className="qs-notice" role="status" aria-live="polite">
      {feedback&&<span key={feedback.turn} className="qs-reward" data-up={feedback.xp>0}>
        {feedback.xp>0?<Sparkles size={15}/>:<Check size={15}/>}
        {feedback.xp>0?(feedback.levelUp?'레벨 '+level+' 달성! ':done.length===state.missions.length?'오늘 미션 모두 완료! ':'미션 완료! ' )+'+'+feedback.xp+' XP':'완료 취소 · '+feedback.xp+' XP'}
      </span>}
    </div>
  </>
}

function Create({p,el,state,live,go}:View){
  const [name,set]=useState('')
  const [category,pick]=useState<Category>('mind')
  const [xp,reward]=useState(20)
  const duplicate=state.missions.some(m=>m.name===name.trim())
  return <form className="qs-create" onSubmit={e=>{
    e.preventDefault()
    if(live&&addMission(p.id,name,category,xp)){
      set('')
      if(el.target)go(el.target)
    }
  }}>
    <div className="qs-head"><strong>{el.label}</strong><Sparkles size={18}/></div>
    <label>오늘 도전할 일
      <input placeholder="어떤 일을 해낼까요?" value={name} disabled={!live} onChange={e=>set(e.target.value)} aria-invalid={duplicate}/>
    </label>
    {duplicate&&<small role="alert">이미 목록에 있는 미션이에요.</small>}
    <fieldset><legend>분류</legend>
      <div>{keys.map(key=>{
        const {icon:Icon,name}=categories[key]
        return <button key={key} type="button" aria-pressed={category===key}
          onClick={()=>{if(live)pick(key)}}><Icon size={18}/>{name}</button>
      })}</div>
    </fieldset>
    <fieldset><legend>완료 보상</legend>
      <div>{[10,20,30].map(value=><button key={value} type="button"
        aria-pressed={value===xp} onClick={()=>{if(live)reward(value)}}>+{value} XP</button>)}</div>
    </fieldset>
    <button className="qs-submit" type="submit" disabled={!name.trim()||duplicate||!live}>미션 추가하기 <ArrowRight size={16}/></button>
  </form>
}

function Growth(props:View){
  const {state,p,live}=props
  const {total,earned,unlocked}=progress(state)
  return <>
    <Banner {...props}/>
    <div className="qs-stats"><div>누적 경험치<b>{total} XP</b></div>
      <div>오늘 획득<b>+{earned} XP</b></div><div>내 보상<b>{unlocked.length}/3</b></div></div>
    <div className="qs-head"><strong>모험가 꾸미기</strong><Trophy size={17}/></div>
    <div className="qs-badges">
      {badges.map(([key,Icon,name,requirement])=>{
        const active=state.decoration===key
        const locked=!unlocked.includes(key)
        return <button key={key} type="button" aria-pressed={active} disabled={locked}
          onClick={()=>{if(live)wear(p.id,key)}}>
          <Icon size={21}/><b>{name}</b>
          <small>{locked?<><Lock size={10}/>{requirement}</>:active?'착용 중':'착용하기'}</small>
        </button>
      })}
    </div>
  </>
}

const weekdays='일월화수목금토'
function Week({el,state,live}:View){
  const [index,select]=useState(6)
  const [today]=useState(()=>new Date())
  const {earned,done}=progress(state)
  const days=[40,20,0,70,30,50,earned].map((xp,i)=>{
    const date=new Date(today)
    date.setDate(today.getDate()+i-6)
    return {xp,day:weekdays[date.getDay()],label:(date.getMonth()+1)+'월 '+date.getDate()+'일'}
  })
  const max=Math.max(...days.map(d=>d.xp))
  const current=days[index]
  return <>
    <div className="qs-head"><strong>{el.label}</strong><CalendarDays size={17}/></div>
    <div className="qs-chart">
      <span>최근 7일 <b>{days.reduce((sum,d)=>sum+d.xp,0)} XP</b></span>
      <div>{days.map((d,i)=><button key={i} type="button" aria-pressed={index===i} aria-label={d.label+' '+d.xp+' XP'}
        onClick={()=>{if(live)select(i)}}>
        <span><i style={{height:Math.max(3,d.xp/max*100)+'%'}}/></span>{i===6?'오늘':d.day}</button>)}</div>
    </div>
    <div className="qs-day"><b>{current.label} {current.day}요일</b><span>+{current.xp} XP</span></div>
    {index===6?done.length?done.map(m=><div key={m.id} className="qs-record">
      <Check size={14}/><span>{m.name}</span><b>+{m.xp} XP</b></div>):<div className="qs-empty">아직 완료한 미션이 없어요.</div>:
      <div className="qs-empty">{current.xp?'미션을 완료해 경험치를 받았어요.':'쉬어 간 날이에요.'}</div>}
    <small className="qs-example">오늘 이전의 6일은 체험용 기록이에요.</small>
  </>
}

const tabs=[['home',House,'홈'],['create',CirclePlus,'새 미션'],['growth',Trophy,'성장'],['week',CalendarDays,'기록']] as const
function Navigation({p,el,go,live}:Props){
  const prefix=el.id.match(/^plan-(?:app|web)-(?:a|admin)-/)?.[0]??'plan-'+(p.activeSurface||'app')+'-a-'
  return <nav className="qs-tabs" aria-label="모험 메뉴">
    {tabs.map(([key,Icon,label])=><button type="button" key={key} aria-current={el.id.endsWith('-'+key)?'page':undefined}
      onClick={()=>{if(live)go(prefix+(key==='home'?'home':'quest-'+key))}}>
      <Icon size={18}/><span>{label}</span></button>)}
  </nav>
}

export function QuestBlock(props:Props){
  const {p,el,live}=props
  const state=useSyncExternalStore(subscribe,()=>live?current(p.id):sample,()=>sample)
  const view={...props,state}
  const custom=el.style
  const styles={
    '--qs-accent':p.design.accent,
    '--qs-round':(custom?.radius??p.design.radius??16)+'px',
    '--qs-caption':custom?.color,'--qs-wash':custom?.bg,
    '--qs-title':custom?.size?custom.size+'px':undefined,
    '--qs-weight':custom?.weight,
    fontFamily:custom?.font||p.design.font,fontSize:custom?.size,
    background:custom?.bg,color:custom?.color,padding:custom?.pad,
    textAlign:custom?.align
  } as CSSProperties
  return <div className="qs" data-quest={el.tag} data-dark={p.design.dark} data-live={live}
    data-still={!live||(custom?.motion||p.taste?.motion)==='없음'} style={styles}
    onClick={event=>{if(live)event.stopPropagation()}}>
    {el.tag==='quest-hero'?<Banner {...view}/>:el.tag==='quest-list'?<Checklist {...view}/>:
      el.tag==='quest-create'?<Create {...view}/>:el.tag==='quest-growth'?<Growth {...view}/>:
      el.tag==='quest-week'?<Week {...view}/>:el.tag==='quest-nav'?<Navigation {...props}/>:null}
  </div>
}
