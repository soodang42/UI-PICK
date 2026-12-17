import {useEffect,useRef,useState,useSyncExternalStore,type CSSProperties} from 'react'
import {Check,Clock3,Minus,Pause,Play,Plus,SlidersHorizontal,Volume2,VolumeX} from 'lucide-react'
import type {El,Project} from '../types'
import {dispatch,nicheOf,read,exampleSession,subscribe,tools,type Kind,type Event,type Session} from './nicheModel'
import './niche.css'

type Props={p:Project;el:El;live:boolean}
type Interaction={s:Session;send:(event:Event)=>void}
export const isNicheBlock=(p:Project,el?:El)=>!!p.planning&&!!nicheOf(el)

// Each tool has its own small illustration. No remote imagery or fonts.
function Badge({kind,plant}:{kind:Kind;plant:boolean}){
  if(plant)return <svg aria-hidden="true" className="nt-badge" viewBox="0 0 72 72">
    <ellipse cx="36" cy="63" rx="22" ry="4" fill="#286440" opacity=".15"/>
    <path d="M36 41V24M36 35L22 22M36 28L50 17" stroke="#337654" strokeWidth="3" fill="none"/>
    <path d="M34 32Q9 34 12 12Q32 10 34 32" fill="#69BD60"/>
    <path d="M36 25Q36 4 61 5Q61 29 36 25" fill="#269664"/>
    <path d="M20 39H52L47 59Q46 63 42 63H30Q26 63 25 59Z" fill="#E3784A"/>
    <rect x="16" y="34" width="40" height="10" rx="4" fill="#FFAB6A"/>
    <path d="M28 47L31 57" stroke="#FFC39C" strokeWidth="3" strokeLinecap="round"/>
  </svg>
  const icons={
    craft:<>
      <path d="M53 46q12 1 8 10q-3 7-12 1t-7 5" fill="none" stroke="currentColor" strokeWidth="2.8"/>
      <path d="M17 7l29 39M53 7L25 47" stroke="#af623e" strokeWidth="3"/>
      <circle cx="17" cy="7" r="4" fill="#fcab65"/><circle cx="53" cy="7" r="4" fill="#fcab65"/>
      <circle cx="34" cy="38" r="22" fill="#d95693"/>
      <g stroke="#ffabc7" strokeWidth="2.6" fill="none"><path d="M14 31q24-4 36 20M13 37q18-4 31 19M16 43q14-3 21 14M25 20q1 5 4 11M32 18q1 7 4 15M39 19l3 18M46 23l3 20"/></g>
    </>,
    reading:<>
      <path d="M7 18q13-5 29 4q16-9 29-4v38q-15-5-29 4q-14-9-29-4z" fill="currentColor"/>
      <path d="M11 12q12-3 25 5q13-8 25-5v38q-12-3-25 5q-13-8-25-5z" fill="#fff6d9"/>
      <path d="M36 17v38M16 21l14 3m-14 5l14 3m-14 5l14 3m12-10l13-3m-13 10l13-3" opacity=".35" stroke="currentColor" strokeWidth="2"/>
      <path d="M48 10h8v18l-4-4-4 4z" fill="#ed7151"/>
    </>,
    collection:<g transform="rotate(9 36 36)">
      <rect x="7" y="17" width="35" height="47" rx="5" fill="currentColor" transform="rotate(-21 25 38)"/>
      <rect x="23" y="7" width="37" height="49" rx="5" fill="#fff9ed"/>
      <rect x="27" y="11" width="29" height="32" rx="3" fill="#edaa63"/>
      <path d="M41 14l4 9 9 1-7 6 2 9-8-4-8 4 2-9-7-6 9-1z" fill="#fff7b1"/>
      <path d="M28 49h18" stroke="currentColor" strokeWidth="2.5"/>
    </g>,
    observation:<>
      <path d="M15 42l6-28q5-8 12-2l4 29M57 42l-6-28q-5-8-12-2l-4 29" fill="#499268"/>
      <path d="M18 22h36v17H18z" fill="currentColor"/>
      {[20,52].map(x=><g key={x}><circle cx={x} cy="44" r="16" fill="currentColor"/><circle cx={x} cy="44" r="12" fill="#a3e7e5"/><circle cx={x} cy="44" r="8" fill="#227877"/><circle cx={x-4} cy="40" r="4" fill="white"/></g>)}
    </>,
    practice:<>
      <path d="M14 60l13-51h18l13 51z" fill="currentColor"/>
      <path d="M25 47l7-32h8l7 32z" fill="#fff9ee"/>
      <path d="M36 49L55 8" stroke="#342d5c" strokeWidth="4"/>
      <rect x="42" y="17" width="11" height="10" rx="2" fill="#ffa846" transform="rotate(26 48 22)"/>
      <circle cx="36" cy="50" r="5" fill="#ffa846"/>
    </>,
    maintenance:<>
      <path d="M36 7l24 9v18q0 18-24 30Q12 52 12 34V16z" fill="currentColor"/>
      <path d="M36 13l18 7v14q0 14-18 23z" fill="#55b3d4"/>
      <path d="M24 33l8 8 16-17" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round"/>
    </>,
    care:<>
      {[[14,29],[27,18],[43,18],[56,29]].map(([cx,cy])=><ellipse key={cx} cx={cx} cy={cy} rx="7" ry="9" fill="currentColor"/>)}
      <path d="M22 37q13-17 26 0q16 21-1 22q-12-4-24 0Q6 58 22 37" fill="currentColor"/>
      <path d="M35 42c-8-8-14 2 0 10c14-8 8-18 0-10" fill="#ffd4bc"/>
    </>,
    inventory:<>
      <path d="M10 20L36 7l26 13-26 14z" fill="#ffd89b"/>
      <path d="M10 20l26 14v30L10 49z" fill="#e5a059"/>
      <path d="M36 34l26-14v29L36 64z" fill="#b97038"/>
      <path d="M20 15l26 14v13l7-4V25L27 11z" fill="currentColor"/>
      <path d="M16 36l13 7v8l-13-7z" fill="#fff9ec"/>
    </>
  }
  return <svg aria-hidden="true" className="nt-badge" viewBox="0 0 72 72"><ellipse cx="36" cy="62" rx="23" ry="4" fill="currentColor" opacity=".13"/>{icons[kind]}</svg>
}

function Meter({s,send}:Interaction){
  const [edit,setEdit]=useState(false)
  const tool=tools[s.kind],stock=s.kind==='inventory',limit=stock?99999:s.goal
  const percentage=Math.round(s.value/Math.max(1,s.goal)*100)
  const caption=stock?s.value<=s.goal?'입고 필요':'재고 충분':percentage===100?'목표 달성':percentage+'%'
  const [input,setInput]=useState({value:'',goal:''})
  const value=Number(input.value),goal=Number(input.goal)
  const valid=!!input.goal&&!!input.value&&Number.isInteger(value)&&value>=0&&value<=99999&&
    Number.isInteger(goal)&&goal>0&&goal<=99999&&(stock||value<=goal)
  return <>
    <div className="nt-line"><strong className="nt-number" aria-live="polite">{s.value}<small>{tool.unit}</small></strong>
      <button type="button" aria-expanded={edit} onClick={()=>{setEdit(!edit);setInput({value:String(s.value),goal:String(s.goal)})}}><SlidersHorizontal size={14}/>
        {stock?'최소 ': '목표 '}{s.goal}{tool.unit}</button></div>
    {edit?<div className="nt-edit">
      {(['value','goal'] as const).map(key=><label key={key}>{key==='value'?'현재':stock?'최소 수량':'목표'}
        <input type="number" min={key==='goal'?1:0} max={99999} value={input[key]} onChange={e=>setInput({...input,[key]:e.target.value})}/></label>)}
      <button className="nt-main" type="button" disabled={!valid} onClick={()=>{send({type:'numbers',value,goal});setEdit(false)}}>적용</button>
      {!valid&&<small>{stock?'현재 값과 최소 수량을 확인하세요.':'목표는 현재 값보다 작을 수 없어요.'}</small>}
    </div>:<>
      <div className="nt-meter"><div style={{width:Math.min(100,percentage)+'%'}}/></div>
      <div className="nt-line"><small>{stock?'안전 재고 기준':s.goal-s.value+tool.unit+' 남음'}</small><b>{caption}</b></div>
      <div className="nt-line nt-actions">
        <button type="button" aria-label={stock?'한 개 출고':tool.unit+' 줄이기'} disabled={s.value===0} onClick={()=>send({type:'step',by:-1})}>
          <Minus size={17}/>{stock?'출고':'1'+tool.unit}</button>
        <button type="button" className="nt-main" disabled={s.value>=limit} onClick={()=>send({type:'step',by:1})}>
          <Plus size={17}/>{stock?'입고':s.kind==='reading'?'한 쪽 읽기':'한 단 완성'}</button>
      </div>
    </>}
  </>
}

function Checklist({s,send}:Interaction){
  const [name,setName]=useState('')
  const collection=s.kind==='collection'
  return <>
    <div className="nt-line"><b>{collection?'소장한 물건':'체크한 항목'}</b><strong>{s.value} / {s.goal}</strong></div>
    <div className="nt-checks">{s.entries.map((label,index)=><button key={index} type="button"
      aria-pressed={s.checked.includes(index)} onClick={()=>send({type:'toggle',index})}>
      <i>{s.checked.includes(index)&&<Check size={13} strokeWidth={3}/>}</i>{label}
    </button>)}</div>
    {collection?<div className="nt-line"><input aria-label="소장품 이름" placeholder="새 소장품 이름" maxLength={36} value={name} onChange={e=>setName(e.target.value)}/>
      <button type="button" className="nt-main" disabled={!name.trim()||s.entries.includes(name.trim())||s.entries.length>=40}
        onClick={()=>{send({type:'entry',text:name});setName('')}}>추가</button></div>:
      s.kind==='maintenance'?<label className="nt-line">다음 점검일<input type="date" min={s.day} value={s.due}
        onChange={e=>send({type:'due',text:e.target.value})}/></label>:<small>{s.value===s.goal?'오늘도 잘 챙겼어요.':'돌봄 목록은 매일 새로 시작해요.'}</small>}
  </>
}

function Activity({s,send}:Interaction){
  const [name,setName]=useState(s.name)
  return <>
    <div className="nt-line"><b>오늘의 관찰</b><strong className="nt-number" aria-live="polite">{s.value}<small>회</small></strong></div>
    <div className="nt-line"><input aria-label="관찰한 대상" placeholder="관찰한 대상" maxLength={36} value={name} onChange={e=>setName(e.target.value)}/>
      <button type="button" className="nt-main" onClick={()=>send({type:'observe',text:name})}><Plus size={15}/>관찰 추가</button></div>
  </>
}

function Metronome({s,send,live}:Interaction&{live:boolean}){
  const [playing,setPlaying]=useState(false),[beat,setBeat]=useState(0),[sound,setSound]=useState(false)
  const audio=useRef<AudioContext|null>(null),started=useRef(0)
  useEffect(()=>()=>{void audio.current?.close();audio.current=null},[])
  useEffect(()=>{if(!live){setPlaying(false);setSound(false)}},[live])
  useEffect(()=>{
    if(!live||!playing)return
    let index=0
    const tick=()=>{
      setBeat(index)
      const context=audio.current
      if(context&&sound&&context.state==='running'){
        const tone=context.createOscillator(),gain=context.createGain(),now=context.currentTime
        tone.frequency.value=index===0?1060:720
        gain.gain.setValueAtTime(.07,now)
        gain.gain.exponentialRampToValueAtTime(.0001,now+.05)
        tone.connect(gain).connect(context.destination)
        tone.start(now);tone.stop(now+.055)
      }
      index=(index+1)%s.goal
    }
    tick()
    const timer=window.setInterval(tick,60000/s.value)
    return ()=>window.clearInterval(timer)
  },[playing,s.value,s.goal,live,sound])
  async function toggleSound(){
    if(sound||!live){setSound(false);return}
    try{
      const context=audio.current??=new AudioContext()
      await context.resume()
      setSound(context.state==='running')
    }catch{setSound(false)}
  }
  return <>
    <div className="nt-line"><button type="button" aria-label="BPM 줄이기" disabled={s.value<=40} onClick={()=>send({type:'step',by:-1})}><Minus size={18}/></button>
      <strong className="nt-number">{s.value}<small>BPM</small></strong>
      <button type="button" aria-label="BPM 늘리기" disabled={s.value>=208} onClick={()=>send({type:'step',by:1})}><Plus size={18}/></button></div>
    <input type="range" aria-label="빠르기" min={40} max={208} value={s.value} onChange={e=>send({type:'numbers',value:Number(e.target.value),goal:s.goal})}/>
    <div className="nt-beats" aria-hidden="true">{Array.from({length:s.goal},(_,i)=><i key={i} data-pulse={playing&&beat===i}/>)}</div>
    <div className="nt-line nt-actions">
      <button type="button" aria-label="박자 바꾸기" onClick={()=>send({type:'numbers',value:s.value,goal:s.goal===4?6:s.goal===6?3:4})}>{s.goal}박</button>
      <button type="button" aria-label="박자 소리" aria-pressed={sound} onClick={toggleSound}>{sound?<Volume2 size={16}/>:<VolumeX size={16}/>}</button>
      <button type="button" className="nt-main" onClick={()=>{
        if(playing)send({type:'played',seconds:(Date.now()-started.current)/1000})
        else started.current=Date.now()
        setPlaying(!playing)
      }}>{playing?<><Pause size={15}/>정지</>:<><Play size={15}/>시작</>}</button>
    </div>
  </>
}

function Tool({p,el,live,kind}:Props&{kind:Kind}){
  const [sample]=useState(()=>exampleSession(kind,p.idea))
  const s=useSyncExternalStore(subscribe,()=>live?read(p.id,kind,p.idea):sample,()=>sample)
  const state=live?s:sample
  const send=(event:Event)=>{if(live)dispatch(p.id,kind,event)}
  useEffect(()=>{
    if(!live)return
    const rollover=()=>dispatch(p.id,kind,{type:'newDay'})
    rollover()
    const timer=window.setInterval(rollover,60000)
    return ()=>window.clearInterval(timer)
  },[p.id,kind,live])
  const shared={s:state,send}
  const {title,accent,wash}=tools[kind],style=el.style
  const plant=kind==='care'&&/화분|식물|분갈이|planta|플란타/i.test(p.idea)
  const css={
    '--nt-color':plant?'#216748':accent,'--nt-tint':plant?'#CBEED9':wash,'--nt-brand':p.design.accent,
    fontFamily:style?.font||p.design.font,fontSize:style?.size,color:style?.color,backgroundColor:style?.bg,
    borderRadius:style?.radius??p.design.radius,padding:style?.pad,textAlign:style?.align
  } as CSSProperties
  return <section className="nt-tool" data-kind={kind} data-still={(style?.motion||p.taste?.motion)==='없음'} style={css}>
    <div className="nt-hero"><div><small>{state.day.slice(5).replace('-','월 ')}일 · {el.label}</small><b>{title}</b></div><Badge kind={kind} plant={plant}/></div>
    {kind==='practice'?<Metronome {...shared} live={live}/>:kind==='observation'?<Activity {...shared}/>:
      state.entries.length?<Checklist {...shared}/>:<Meter {...shared}/>}
    {state.logs.length?<details className="nt-log"><summary><Clock3 size={13}/> {state.logs[0].time} · {state.logs[0].message}</summary>
      {state.logs.map((log,i)=><div key={i}><small>{log.day.slice(5)} {log.time}</small>{log.message}</div>)}</details>:
      <small className="nt-empty"><Clock3 size={13}/> 이번 체험의 기록이 여기에 표시돼요.</small>}
  </section>
}
export function Niche(props:Props){
  const kind=nicheOf(props.el)
  return kind?<Tool key={props.p.id+kind+props.live} {...props} kind={kind}/>:null
}
