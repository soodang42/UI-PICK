import {useEffect,useLayoutEffect,useRef,useState} from 'react'
import {ChevronDown,ChevronLeft,ChevronRight,Info,Link2,Link2Off,Pencil,Play,RotateCcw} from 'lucide-react'
import {Dialog} from '../Home'
import {Phone} from '../Phone'
import {uid} from '../data'
import {ordered} from '../screens/flow'
import {initial} from '../sim/engine'
import type {Project,Screen} from '../types'
import './dual.css'

type Props={p:Project; screen:Screen; close:()=>void; edit:(sid:string)=>void}
const devices=['iOS','Android'] as const
type Device=typeof devices[number]
const both=(sid:string)=>({iOS:sid,Android:sid})

function Skin({device}:{device:Device}){
  return <svg width="15" height="20" viewBox="0 0 15 20" fill="none" aria-hidden="true">
    <rect x="1.5" y="1" width="12" height="18" rx={device==='iOS'?3.5:1.7} stroke="currentColor" strokeWidth="1.6"/>
    {device==='iOS'?<path d="M5 3.6h5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"/>:<circle cx="7.5" cy="3.7" r="1" fill="currentColor"/>}
    <path d="M5.5 16.6h4" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round"/>
  </svg>
}

// The two OS shells share one private demo id. Data stores in the photo,
// appointment and chat screens use it to stay in sync without touching p.
function fresh(p:Project,pages:Record<Device,string>){
  return {id:'dual-'+uid(),pages,booking:p.booking&&{...p.booking},session:initial(p)}
}

export default function Dual({p,screen,close,edit}:Props){
  const route=ordered(p)
  const pages=[...route,...p.screens.filter(other=>!route.some(s=>s.id===other.id))]
  const [demo,setDemo]=useState(()=>fresh(p,both(screen.id)))
  const [active,focus]=useState<Device>(p.device==='Android'?'Android':'iOS')
  const [follow,link]=useState(true)
  const [message,say]=useState('')
  const stage=useRef<HTMLDivElement>(null)
  const linked=useRef(true)
  const current=(device:Device)=>pages.find(s=>s.id===demo.pages[device])||screen
  const selected=current(active)
  const index=pages.findIndex(s=>s.id===selected.id)

  useEffect(()=>{
    if(!message)return
    const timer=setTimeout(()=>say(''),2600)
    return ()=>clearTimeout(timer)
  },[message])

  // Scale the entire frame rather than reflowing the 306px design. In a
  // short viewport the dialog scrolls instead of shrinking touch targets away.
  useLayoutEffect(()=>{
    const node=stage.current!
    const resize=()=>{
      const compact=node.clientWidth<710
      const width=compact?node.clientWidth-16:(node.clientWidth-74)/2
      const room=window.innerHeight*.96-(compact?271:234)
      const scale=Math.min(1,width/318,Math.max(compact ? .8 : .7,room/612))
      if(scale>0)node.style.setProperty('--dual-zoom',scale.toFixed(4))
    }
    resize()
    const observer=new ResizeObserver(resize)
    observer.observe(node)
    window.addEventListener('resize',resize)
    return ()=>{observer.disconnect();window.removeEventListener('resize',resize)}
  },[])

  function go(device:Device,sid:string){
    if(!pages.some(s=>s.id===sid)){
      say('이동할 화면이 아직 추가되지 않았어요.')
      return
    }
    say('')
    // Phone may navigate from a delayed splash or an undo callback.
    // Apply the current link setting and ignore an old run after reset.
    const together=linked.current
    setDemo(d=>{
      if(d.id!==demo.id||d.pages[device]===sid)return d
      return {...d,pages:together?both(sid):{...d.pages,[device]:sid}}
    })
  }

  function changeLink(){
    const together=!follow
    linked.current=together
    link(together)
    if(together)setDemo(d=>({...d,pages:both(d.pages[active])}))
    say(together?'두 기기가 같은 화면으로 이동해요.':'기기별로 이동해요. 사진과 예약 내역은 계속 공유해요.')
  }

  function restart(fromStart:boolean){
    const first=route[0]||pages[0]||screen
    if(fromStart){linked.current=true;link(true)}
    setDemo(fresh(p,fromStart?both(first.id):demo.pages))
    say(fromStart?'첫 화면에서 새로 시작해요.':'체험 기록을 초기화했어요.')
  }

  return <Dialog title="iOS · Android 동시 체험" close={close} width={920}>
    <div className="du-root" data-linked={follow}>
      <div className="du-tools">
        <div className="du-route">
          <button type="button" className="icon-btn" aria-label="이전 화면" disabled={index<=0} onClick={()=>go(active,pages[index-1].id)}><ChevronLeft size={17}/></button>
          <div className="du-screen">
            <span>{follow?(index+1)+' / '+pages.length:active}</span>
            <select value={selected.id} aria-label={follow?'두 기기 화면 선택':active+' 화면 선택'} onChange={e=>go(active,e.target.value)}>
              {pages.map(s=><option value={s.id} key={s.id}>{s.name}</option>)}
            </select>
            <ChevronDown size={15} aria-hidden/>
          </div>
          <button type="button" className="icon-btn" aria-label="다음 화면" disabled={index>=pages.length-1} onClick={()=>go(active,pages[index+1].id)}><ChevronRight size={17}/></button>
        </div>
        <button type="button" className="btn du-link" aria-pressed={follow} aria-label="화면 이동 동기화" title={follow?'두 기기의 화면 이동을 따로 설정':'선택한 기기의 화면으로 맞추기'} onClick={changeLink}>
          {follow?<Link2 size={16}/>:<Link2Off size={16}/>}{follow?'함께 이동':'따로 이동'}
        </button>
        <div className="du-actions">
          <button type="button" className="btn ghost" onClick={()=>restart(false)} title="현재 화면에서 체험 기록 지우기"><RotateCcw size={15}/>초기화</button>
          <button type="button" className="btn" onClick={()=>restart(true)} aria-label="처음부터 체험" title="첫 화면으로 이동하고 체험 기록 지우기"><Play size={15}/>처음부터<span> 체험</span></button>
          <button type="button" className="btn primary" title={selected.name+' 편집으로 돌아가기'} onClick={()=>edit(selected.id)}><Pencil size={15}/>이 화면 편집</button>
        </div>
      </div>
      <div ref={stage} className="du-stage">
        <div className="du-switch" role="group" aria-label="미리보기 기기">
          {devices.map(device=><button key={device} type="button" aria-pressed={device===active} onClick={()=>focus(device)}><Skin device={device}/>{device}</button>)}
        </div>
        {devices.map(device=>{
          const s=current(device)
          const preview:Project={...p,id:demo.id,device,selectedScreen:s.id,booking:demo.booking}
          return <section key={device} className="du-device" data-active={active===device} data-os={device} aria-label={device+' 미리보기'}
            onPointerDownCapture={()=>focus(device)} onFocusCapture={()=>focus(device)}>
            <div className="du-label">
              {follow?<div><Skin device={device}/>{device}</div>:
                <button type="button" aria-pressed={active===device} onClick={()=>focus(device)}><Skin device={device}/>{device}<span>{s.name}</span></button>}
            </div>
            <div className="du-phone">
              <Phone key={demo.id} p={preview} screen={s} mode="run" onPage={id=>go(device,id)} session={demo.session}
                setSession={session=>setDemo(d=>d.id===demo.id?{...d,session}:d)}
                onBook={booking=>setDemo(d=>d.id===demo.id?{...d,booking}:d)}/>
            </div>
          </section>
        })}
        <div role="status" className="du-msg" hidden={!message}>{message}</div>
      </div>
      <div className="du-caption"><Info size={15}/><span>문구·데이터·동작은 공유하고 저장한 기기별 배치는 따로 표시해요. 웹 미리보기이며 실제 네이티브 빌드는 포함하지 않아요.</span></div>
    </div>
  </Dialog>
}
