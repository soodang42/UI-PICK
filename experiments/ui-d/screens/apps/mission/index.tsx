import {FlowLink} from '../../account'
import {useAppNav} from '../../AppNav'
import {MyEntry} from '../../account'
import {useState,useRef,useEffect,type CSSProperties} from 'react'
import {Check, List, ChevronLeft, ChevronRight, Plus, Mountain, Flag, Undo2, Orbit, ChartNoAxesColumn, X, Sparkle, Star} from 'lucide-react'
import {Ascent,Runner,Universe} from './art'
import './mission.css'

const common = {font:'Pretendard, sans-serif',gap:'16px',duration:'260ms'}
export const specs = [
  {id:'sj-mission-01',title:'고도 일지',action:'오늘의 미션을 체크해 케이블카 올리기',layout:'산악 풍경 아래 고도별 할 일 목록',nav:'목록과 등반 기록',
   theme:{...common,bg:'#bfe0f6',surface:'#fffdf6',ink:'#103c38',muted:'#546d63',accent:'#105a4b',onAccent:'#ffffff',line:'#dfe5dd',radius:'24px'},
   steps:['고도와 오늘 할 일','미션 추가','완료와 되돌리기','등반 기록']},
  {id:'sj-mission-02',title:'하루 한 바퀴',action:'미션 티켓을 넘겨 오늘의 한 구간 완주',layout:'한 장씩 넘기는 레이스 티켓',nav:'좌우 전환과 하단 도구 모음',
   theme:{...common,bg:'#284dec',surface:'#fffbe9',ink:'#1b1d26',muted:'#585b67',accent:'#ff6d35',onAccent:'#18181a',line:'#18191e',radius:'15px'},
   steps:['레이스 티켓','다른 구간 선택','미션 추가','완주와 되돌리기','레이스 기록']},
  {id:'sj-mission-03',title:'작은 궤도',action:'별을 골라 미션을 끝내고 궤도에 불 밝히기',layout:'별자리 지도와 선택한 미션의 조작 패널',nav:'별 선택과 미션 목록',
   theme:{...common,bg:'#0c132c',surface:'#222747',ink:'#fffaff',muted:'#c3c8e6',accent:'#ffe6be',onAccent:'#252037',line:'#555a78',radius:'20px'},
   steps:['나의 별지도','별 선택','미션 추가','별 밝히기와 취소','탐사 일지']},
]

type Task = {title:string, category:string, done:boolean}
const initial: Task[]=[
  {title:'책 20쪽 읽기',category:'공부',done:false},
  {title:'동네 한 바퀴 달리기',category:'운동',done:false},
  {title:'창문 열고 환기하기',category:'생활',done:true},
  {title:'아침 스트레칭',category:'운동',done:true},
]
const words=['등반 기록','레이스 기록','탐사 일지']
const positions=[[22,29],[77,22],[80,56],[27,61]]
const two=(n:number)=>String(n).padStart(2,'0')

export default function App({variant:v,os}:{variant:number,os:'ios'|'android',slot:any}){
  const [tasks,setTasks]=useState(initial)
  const [i,select]=useState(0)
  const [view,open]=useState<'add'|'log'|'list'|null>(null)
  const [title,edit]=useState('')
  const [category,group]=useState('공부')
  const el=useRef<HTMLDivElement>(null)
  const input=useRef<HTMLInputElement>(null)
  const start=useRef(0)
  const t=specs[v].theme
  const theme=Object.fromEntries(Object.entries(t).map(([k,c])=>['--mi-'+k,c])) as CSSProperties
  const total=tasks.length, done=tasks.filter(task=>task.done).length, ratio=done/total
  const current=tasks[i],base=Math.floor(i/4)*4
  const since=[1,3,2,4,1,3], all=since.reduce((a,b)=>a+b,0)+done
  const logLabel=words[v]
  const progress=v===0?all*50+' m':v===1?all+' 구간':all+' 광년'
  const turn=(d:number)=>select((i+d+total)%total)
  function toggle(idx:number){
    select(idx)
    setTasks(tasks.map((t,k)=>k===idx?{...t,done:!t.done}:t))
  }
  function add(){
    const name=title.trim()
    if(!name)return
    const list=tasks.slice()
    list.splice(i,0,{title:name,category,done:false})
    setTasks(list)
    edit('')
    open(null)
    if(!v)requestAnimationFrame(()=>el.current?.querySelectorAll('.mi-row')[i]?.scrollIntoView({block:'nearest'}))
  }
  useEffect(()=>{if(view==='add')input.current?.focus({preventScroll:true})},[view])
  const addButton=<button data-qa="start" onClick={()=>open('add')} className="mi-add" aria-label="미션 추가"><Plus size={21}/>{v===1?'추가':!v?'미션 추가':null}</button>
 useAppNav({visible:!view,home:['등반','레이스','궤도'][v],onHome:()=>open(null),
  tabs:[{label:'미션 추가',icon:'plus',go:()=>open('add'),qa:v===1?'start':undefined},{label:logLabel,icon:'chart',go:()=>open('log'),record:v===1,className:v===1?'mi-logbtn':undefined}],
  search:{hint:'미션 제목, 분류, 완료 상태',items:tasks.map((task,k)=>({title:task.title,detail:task.category+' · '+(task.done?'완료':'진행 중'),go:()=>{select(k);open(null);if(!v)requestAnimationFrame(()=>{const target=el.current?.querySelectorAll<HTMLElement>('.mi-row')[k];target?.scrollIntoView({block:'nearest'});target?.focus({preventScroll:true});target?.animate([{boxShadow:'inset 0 0 0 2px var(--mi-accent)'},{boxShadow:'inset 0 0 0 2px transparent'}],{duration:1600})})}}))}})
  const log=<button data-my-record="" className="mi-logbtn" aria-label={logLabel} onClick={()=>open('log')}><ChartNoAxesColumn size={18}/>{logLabel}</button>
  const list=<button className="mi-listbtn" aria-label="전체 미션" onClick={()=>open('list')}><List size={20}/>목록</button>
  const finish=<button data-mi="toggle" aria-pressed={current.done} className="mi-finish" onClick={()=>toggle(i)}>
    {current.done?<Undo2 size={18}/>:<Check size={20} strokeWidth={3}/>}
    {current.done?'완료 취소':v===1?'이 미션 완료':'미션 완료'}
  </button>
  function rows(kind:'mission'|'record'|'select'){
    return tasks.map((item,k)=>kind==='record'&&!item.done?null:
      <button key={k} type="button" className={'mi-row'+(item.done?' mi-done':'')} aria-pressed={item.done}
        data-mi={kind==='select'?'choose':'toggle'} onClick={()=>kind==='select'?(select(k),open(null)):toggle(k)}>
        <span className="mi-check">{item.done&&<Check size={15} strokeWidth={3}/>}</span>
        <b>{item.title}</b>
        <small>{kind==='record'?'취소':kind==='select'?<ChevronRight size={19}/>:item.done?'완료':'+50 m'}</small>
      </button>)
  }

  return <div ref={el} className={'mi-root mi-v'+v} style={theme} data-os={os} onKeyDown={e=>{if(e.key==='Escape')open(null)}}>
    <div className="mi-main" inert={!!view}>
      {v===0?<div className="mi-alpine">
        <div className="mi-panorama">
          <Ascent fraction={ratio}/>
          <div className="mi-rowband"><b><Mountain size={23} strokeWidth={2.3}/> 오르미</b><div style={{display:'inline-flex',gap:10,alignItems:'center'}}>{log}<MyEntry /></div></div>
          <div className="mi-meter" aria-live="polite"><div><small>현재 고도</small>{all*50}<span>m</span></div><div><small>오늘 목표</small>{(all+total-done)*50} m</div></div>
        </div>
        <div className="mi-sheet">
          <div className="mi-rowband">
            <strong>오늘의 미션 <em>{done}/{total}</em></strong>
            <span><Flag size={15}/> {done===total?'정상 도착':(total-done)*50+' m 남음'}</span>
          </div>
          <div className="mi-path">{tasks.map((task,k)=><i key={k} className={k<done?'is-lit':''} title={task.title}/>)}</div>
          <div className="mi-tasks">{rows('mission')}</div>{addButton}
        </div>
      </div>:v===1?<div className="mi-track">
        <div className="mi-racehead"><strong>go<span>!</span>go<span>.</span></strong><span style={{display:'inline-flex',alignItems:'center',gap:13}}>{list}<span>오늘 완료 <b>{done}개 / {total}개</b></span><MyEntry/></span></div>
        <div className="mi-ticket" onTouchStart={e=>start.current=e.touches[0].clientX} onTouchEnd={e=>{
          const diff=start.current-e.changedTouches[0].clientX
          if(Math.abs(diff)>50)turn(diff>0?1:-1)
        }}>
          <div className="mi-ticktop"><strong>{current.title}</strong><b>{current.category}</b></div>
          <Runner index={i}/>
          <div className="mi-chequer"/>
          <div className="mi-tickmid">
            <button aria-label="이전 미션" onClick={()=>turn(-1)}><ChevronLeft/></button>
            <div><small>{current.done?'완료한 미션':'진행 중'}</small><strong>미션 {two(i+1)} <em>/ {two(total)}</em></strong></div>
            <button aria-label="다음 미션" onClick={()=>turn(1)}><ChevronRight/></button>
          </div>
          <div className="mi-perf"/>{finish}
        </div>

      </div>:<div className="mi-cosmos">
        <Universe ratio={ratio}/>
        <div className="mi-topline"><b><Orbit size={20}/> 작은 궤도</b><div style={{display:'inline-flex',gap:10,alignItems:'center'}}>{log}<MyEntry /></div></div>
        <div className="mi-lightyears">{all}<span>광년</span></div>
        <div className="mi-map">
          <svg className="mi-route" aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none">
            {positions.map(([x,y],k)=>{
              const n=k+1
              if(n>3||base+n>=total)return null
              const lit=tasks[base+k].done&&tasks[base+n].done
              return <line key={k} x1={x} y1={y} x2={positions[n][0]} y2={positions[n][1]}
                stroke={lit?'#ffe8c4':'#cad6ff'} vectorEffect="non-scaling-stroke" strokeDasharray={lit?undefined:'3,4'} opacity={lit?.86:.5}/>
            })}
          </svg>
          {tasks.slice(base,base+4).map((task,k)=><button key={k}
            className={'mi-star'+(k+base===i?' mi-active':'')+(task.done?' mi-starDone':'')}
            style={{left:positions[k][0]+'%',top:positions[k][1]+'%'}}
            aria-pressed={k+base===i} onClick={()=>k+base===i?toggle(i):select(k+base)} aria-label={task.title}>
            <span>{task.done?<><Star size={29} fill="currentColor"/><Check size={14} color="#2d2039" strokeWidth={3.6}/></>:<Sparkle size={19} fill="currentColor"/>}</span>
            <b>{task.title}</b></button>)}
        </div>
        <div className="mi-deck"><small>선택한 별을 한 번 더 누르면 {current.done?'완료를 취소해요':'완료돼요'}</small><div className="mi-rowband"><span className="mi-live">{current.done?'완료한 미션':'진행 중'} · 오늘 {done} / {total}</span>{list}</div>
          <strong>{current.title}</strong>
          <div className="mi-rowband">{finish}{addButton}</div>
        </div>
      </div>}
    </div>
    {view&&<div className="mi-dim" onClick={()=>open(null)}>
      <section className="mi-overlay" role="dialog" aria-modal="true" aria-label={view==='add'?'새 미션':view==='log'?logLabel:'전체 미션'}
        onClick={e=>e.stopPropagation()}>
        <div className="mi-rowband"><strong>{view==='add'?'새 미션':view==='log'?logLabel:'전체 미션'}</strong>
          <button aria-label="닫기" data-qa="back" onClick={()=>open(null)}><X size={22}/></button></div>
        {view==='add'?<form onSubmit={e=>{e.preventDefault();add()}}>
          <label>오늘 할 일<input ref={input} type="text" value={title} onChange={e=>edit(e.target.value)} placeholder="어떤 미션에 도전할까요?"/></label>
          <div className="mi-groups">{['공부','생활','운동','취미'].map(key=><button key={key} type="button" aria-pressed={category===key} onClick={()=>group(key)}>{key}</button>)}</div>
          <FlowLink to="taskNew" label="반복 일정과 알림 만들기" subject={title.trim()||category+' 미션'}/>
          <button type="submit" disabled={!title.trim()} data-mi="save" className="mi-finish">미션 추가하기</button>
        </form>:view==='log'?<>
          <div className="mi-stat"><small>최근 7일</small><strong aria-live="polite">{progress}</strong></div>
          <div className="mi-graph">{[...since,done].map((n,k)=><div key={k}>
            <b>{n}</b><i style={{height:Math.max(n/Math.max(...since,done)*72,2)}}/><span>{k===6?'오늘':'D-'+(6-k)}</span></div>)}</div>
          <b>오늘 완료한 미션 · {done}</b>
          {done?rows('record'):<p>오늘 첫 미션을 완료해 보세요.</p>}
          <FlowLink to="goal" label="주간 활동 시간 목표" subject="미션 활동"/>
        </>:rows('select')}
      </section>
    </div>}
  </div>
}
