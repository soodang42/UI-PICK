import {useEffect,useLayoutEffect,useRef,useState,useSyncExternalStore,type CSSProperties} from 'react'
import {Check,LockKeyhole,MicOff,Pause,Pin,Play,Plus,RotateCcw,UserRoundPlus,UsersRound,Video,VideoOff,X} from 'lucide-react'
import cam0 from '../../experiments/ui-d/screens/assets/cam0.webp'
import cam1 from '../../experiments/ui-d/screens/assets/cam1.webp'
import cam2 from '../../experiments/ui-d/screens/assets/cam2.webp'
import cam3 from '../../experiments/ui-d/screens/assets/cam3.webp'
import cam4 from '../../experiments/ui-d/screens/assets/cam4.webp'
import cam5 from '../../experiments/ui-d/screens/assets/cam5.webp'
import cam6 from '../../experiments/ui-d/screens/assets/cam6.webp'
import './Meeting.css'
import {ArtSurface} from './Artwork'
import type {Look} from './schema'

type Props={
  look?:Look;roomy?:boolean
  kind:'camera'|'people'|'timer'|'invite'
  label:string;items:string[];live:boolean;sessionId:string
  layout:'rail'|'tabs'|'bar';accent:string;dark:boolean
}

// Camera streams never enter this store. Shared previews hold only display
// names of simulated guests and a clock deadline in this tab.
type Clock={duration:number;remaining:number;until:number}
type RoomState={guests:{name:string;portrait:number}[];clock?:Clock}
const empty:RoomState={guests:[]}
const rooms=new Map<string,RoomState>()
const listeners=new Set<()=>void>()
const subscribe=(f:()=>void)=>{listeners.add(f);return ()=>{listeners.delete(f)}}
function updateRoom(id:string,patch:Partial<RoomState>){
  rooms.set(id,{...(rooms.get(id)??empty),...patch})
  listeners.forEach(f=>f())
}
function useRoom(id:string,live:boolean){
  const state=useSyncExternalStore(subscribe,()=>live?rooms.get(id)??empty:empty,()=>empty)
  const change=(patch:Partial<RoomState>)=>{
    if(live)updateRoom(id,patch)
  }
  return [state,change] as const
}
export function useSelectedMinutes(sessionId:string):number|undefined{
  const duration=useSyncExternalStore(subscribe,()=>rooms.get(sessionId)?.clock?.duration,()=>undefined)
  return duration===undefined?undefined:duration/60
}
// A sibling duration picker can act before mounting the clock. Never reset
// a running session when a different control tries to change its length.
export function chooseMinutes(sessionId:string,minutes:number):boolean{
  if(!sessionId||!Number.isInteger(minutes)||minutes<1||minutes>180)return false
  const clock=rooms.get(sessionId)?.clock
  if(clock?.until&&timeLeft(clock)>0)return false
  const duration=minutes*60
  if(duration!==clock?.duration)updateRoom(sessionId,{clock:{duration,remaining:duration,until:0}})
  return true
}
// Sample desks belong to study rooms. Other calls use participant initials.
const studyRoom=/공부|책상|스터디|독서|집중실|학습|과제|공시생|수험|필기|도서관|study|desk|library/i
const desks=[cam0,cam1,cam2,cam5,cam4,cam3,cam6]
const crop=[39,45,53,51,44,40,49]
function Placeholder({name,portrait,study,layout}:{name:string;portrait:number;study:boolean;layout:Props['layout']}){
  if(!study)return <span aria-hidden="true" className="mt-initial" data-tone={portrait%4}>{Array.from(name)[0]}</span>
  const slot=(portrait+(layout==='bar'?3:layout==='rail'?5:0))%desks.length
  return <img alt="" draggable={false} className="mt-desk" src={desks[slot]} style={{objectPosition:'50% '+crop[slot]+'%'}}/>
}

type CameraState='idle'|'waiting'|'on'|'demo'|'error'
function stopTracks(stream:MediaStream){stream.getTracks().forEach(track=>track.stop())}
function useCamera(sessionId:string,live:boolean){
  const [state,set]=useState<CameraState>('idle')
  const [error,warn]=useState('')
  const video=useRef<HTMLVideoElement>(null)
  const feed=useRef<MediaStream|null>(null)
  const generation=useRef(0)
  const stop=(next:CameraState='idle')=>{
    generation.current++
    if(feed.current)stopTracks(feed.current)
    if(video.current)video.current.srcObject=null
    feed.current=null
    set(next)
  }
  useLayoutEffect(()=>{
    if(!live)return
    // Invalidate pending permissions too, even if the tab reopens before resolution.
    const leave=()=>stop()
    const hidden=()=>{if(document.hidden)stop()}
    window.addEventListener('pagehide',leave)
    document.addEventListener('visibilitychange',hidden)
    return ()=>{
      window.removeEventListener('pagehide',leave)
      document.removeEventListener('visibilitychange',hidden)
      leave()
    }
  },[sessionId,live])
  const start=async()=>{
    if(!live)return
    stop('waiting')
    const token=generation.current
    if(!navigator.mediaDevices?.getUserMedia){
      warn('이 환경에서는 카메라를 사용할 수 없어요. 예시로 체험해 보세요.')
      set('error')
      return
    }
    try{
      const stream=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:'user',width:{ideal:640},height:{ideal:400}}})
      const player=video.current
      if(generation.current!==token||!player||document.hidden){
        stopTracks(stream)
        if(generation.current===token)set('idle')
        return
      }
      feed.current=stream
      stream.getVideoTracks().forEach(track=>track.addEventListener('ended',()=>{
        if(generation.current===token){warn('카메라 연결이 끊어졌어요.');stop('error')}
      },{once:true}))
      player.srcObject=stream
      await player.play()
      if(generation.current===token)set('on')
    }catch(err){
      if(generation.current!==token)return
      warn((err as Error)?.name==='NotAllowedError'?'카메라 권한이 없어 미리보기를 시작하지 못했어요.':'카메라를 열 수 없어요. 연결 상태나 다른 앱의 사용 여부를 확인해 주세요.')
      stop('error')
    }
  }
  return {state,error,video,start,stop}
}

const defaults=['하은','준호','유나','시온','가을']
const ownName=/^(나|내 화면|본인|혼자|나 자신|me|you|my camera)$/i
const displayName=(s:string)=>s.split('|',1)[0].trim()
function names(values:string[]){
  return [...new Set(values.map(displayName).filter(n=>n&&n.length<=12&&!ownName.test(n)))]
}
function participants(items:string[],room:RoomState){
  const list=names(items)
  const solo=items.some(s=>ownName.test(displayName(s)))
  const initial=list.length||solo?list:defaults.slice(0,2)
  return [...initial.map((name,i)=>({name,portrait:i+1})),...room.guests.filter(g=>!initial.includes(g.name))]
}
type Body=Props&{room:RoomState;change:(patch:Partial<RoomState>)=>void}
function Camera({label,items,layout,live,sessionId,room}:Body){
  const {state,error,video,start,stop}=useCamera(sessionId,live)
  const [selected,select]=useState(0)
  const members=[{name:'나',portrait:0},...participants(items,room)]
  const active=selected<members.length?selected:0
  const {on,demo,waiting}={on:state==='on',demo:state==='demo',waiting:state==='waiting'}
  const study=studyRoom.test(label)
  const firstName=on?'나 · 미리보기':demo?'나 · 체험':waiting?'연결 중':'나 · 캠 꺼짐'
  return <>
    <div className="mt-heading"><strong>{label}</strong><span><UsersRound size={14}/>{members.length}명{members.length>1&&' · 예시'}</span></div>
    <div className="mt-camera" data-layout={layout} data-count={members.length}>
      {members.map(({name,portrait},i)=>
        <button type="button" key={name} className="mt-frame" data-self={!i}
          aria-label={name+' 화면 고정'} aria-pressed={i===active} onClick={()=>select(i===active?0:i)}>
          <span className="mt-camera-image">
            {!study&&!i&&!demo?<span className="mt-solo"><VideoOff size={30}/></span>:<Placeholder name={name} study={study} layout={layout} portrait={!i&&demo?6:portrait}/>}
            {!i&&<video playsInline autoPlay muted ref={video} hidden={!on} aria-label="내 기기의 카메라 미리보기"/>}
          </span>
          <span className="mt-name">
            {i||on||demo?<MicOff size={12}/>:<VideoOff size={12}/>}
            <span>{i?name:firstName}</span>
          </span>
          {active===i&&<span className="mt-pin"><Pin size={12}/></span>}
        </button>
      )}
    </div>
    <div className="mt-line mt-actions">
      <button type="button" className="mt-action" onClick={()=>{select(0);if(on||waiting)stop();else void start()}}>
        {on||waiting?<VideoOff size={16}/>:<Video size={16}/>}{on?'캠 끄기':waiting?'연결 취소':state==='error'?'다시 켜기':'캠 켜기'}
      </button>
      <button type="button" className="mt-outline" aria-pressed={demo}
        onClick={()=>{select(0);stop(demo?'idle':'demo')}}>
        {demo?<X size={15}/>:<Play size={14}/>}{demo?'체험 종료':'예시로 체험'}
      </button>
    </div>
    {state==='error'&&<div className="mt-error" role="status">{error}</div>}
    <div className="mt-help"><LockKeyhole size={11}/>내 기기에서만 보여요 · 전송·녹화 없음</div>
  </>
}
function Roster({label,kind,items,room,change,layout}:Body){
  const invite=kind==='invite'
  const list=names(items)
  const members=invite?(list.length?list:defaults.slice(2)).map((name,i)=>({name,portrait:i+4})):participants(items,room)
  return <>
    <div className="mt-heading"><strong>{label}</strong><span>{invite?<UserRoundPlus size={14}/>:<UsersRound size={14}/>}체험용</span></div>
    <div className="mt-roster">
      {!members.length&&<div className="mt-help">지금은 나만 참여하고 있어요.</div>}
      {members.map(({name,portrait})=>{
        const active=room.guests.some(g=>g.name===name)
        const status=items.find(item=>displayName(item)===name)?.split('|')[1]?.trim()||'참여 중'
        const away=/자리 비움|잠시|휴식|쉬는|쉼|away|break/i.test(status)
        return <div key={name} className="mt-person">
          <span className="mt-avatar"><Placeholder name={name} portrait={portrait} study={studyRoom.test(label)} layout={layout}/></span>
          <b>{name}<small>가상 참여자</small></b>
          {invite?<button className="mt-outline" type="button" aria-label={name+(active?' 초대 취소':' 초대')} aria-pressed={active}
            onClick={()=>change({guests:active?room.guests.filter(g=>g.name!==name):[...room.guests,{name,portrait}]})}>
            {active?<><Check size={14}/>참여 중</>:<><Plus size={14}/>초대</>}
          </button>:<span className="mt-presence" style={{maxWidth:'50%'}}><i style={{flex:'none',background:away?'#e89840':undefined}}/>{status}</span>}
        </div>
      })}
    </div>
    {invite&&<div className="mt-help">예시 인물이 참여해요. 실제 초대는 보내지 않아요.</div>}
  </>
}
const formatTime=(n:number)=>String(n).padStart(2,'0')
const timeLeft=(c:Clock)=>c.until?Math.max(0,Math.ceil((c.until-Date.now())/1000)):c.remaining
export function useElapsed(id:string,live:boolean){
 const [room]=useRoom(id,live)
 const c=room.clock
 const [,pulse]=useState(0)
 const active=!!c?.until&&timeLeft(c)>0
 useEffect(()=>{
  if(!active)return
  const timer=window.setInterval(()=>pulse(n=>n+1),500)
  return ()=>clearInterval(timer)
 },[active])
 return c?1-timeLeft(c)/c.duration:0
}
function Timer({label,layout,room,items,change,live,sessionId,look}:Body){
  const initial=items.map(s=>Number.parseInt(s,10)).filter(n=>n>=1&&n<=180)
  const times=[...new Set(initial.length?initial:[25,50,15])].slice(0,3)
  const duration=times[0]*60
  const clock=room.clock??{duration,remaining:duration,until:0}
  if(!times.includes(clock.duration/60))times[Math.min(times.length,2)]=clock.duration/60
  const [,pulse]=useState(0)
  const seconds=timeLeft(clock)
  const running=seconds>0&&clock.until>0
  const choose=(n:number)=>change({clock:{duration:n,remaining:n,until:0}})
  useEffect(()=>{
    if(!live||!running)return
    const timer=window.setInterval(()=>pulse(n=>n+1),350)
    return ()=>window.clearInterval(timer)
  },[live,running])
  const toggle=()=>{
    const remaining=timeLeft(clock)||clock.duration
    change({clock:{...clock,remaining,until:running?0:Date.now()+remaining*1000}})
  }
  const visual=look||'plain'
  const state=running?'진행 중':!seconds?'완료':seconds===clock.duration?'':'일시정지'
  const action=running?'일시정지':!seconds?'다시 시작':seconds===clock.duration?'시작':'계속하기'
  return <div className="mt-timer" data-layout={layout} data-look={visual} data-long={seconds>=6000} style={{'--passed':1-seconds/clock.duration} as CSSProperties}>
    <div className="mt-face">
     {visual!=='plain'&&<ArtSurface look={visual}/>}
     <strong title={label}>{label}</strong>
     <b role="timer" aria-label={label}>{formatTime(Math.floor(seconds/60))}:{formatTime(seconds%60)}</b>
     {state&&<span aria-live="polite">{state}</span>}
     {visual==='plain'&&<progress aria-label="남은 시간" max={clock.duration} value={seconds}/>}
    </div>
    <div className="mt-controls">
     <div className="mt-length" role="group" aria-label="타이머 시간 선택">{times.map(m=><button type="button" key={m} aria-pressed={m*60===clock.duration}
       disabled={running} onClick={()=>{if(live)chooseMinutes(sessionId,m)}}>{m}분</button>)}</div>
     <div className="mt-buttons">
      <button type="button" className="mt-play" onClick={toggle}>
        {running?<Pause size={15} fill="currentColor"/>:<Play size={15} fill="currentColor"/>}{action}
      </button>
      <button type="button" className="mt-restart" aria-label="타이머 초기화" title="초기화" onClick={()=>choose(clock.duration)}><RotateCcw size={18}/></button>
     </div>
    </div>
  </div>
}
export function Meeting(props:Props){
  const [room,change]=useRoom(props.sessionId,props.live)
  const View=props.kind==='camera'?Camera:props.kind==='timer'?Timer:Roster
  return <div className="co-meeting" data-kind={props.kind} data-layout={props.layout} data-dark={props.dark} data-live={props.live} data-roomy={props.roomy||undefined}
    style={{'--mt-tint':'color-mix(in srgb,'+props.accent+' 10%,var(--co-card))'} as CSSProperties}>
    <div className="mt-shell" inert={!props.live} onClick={e=>{if(props.live)e.stopPropagation()}}>
      <View {...props} room={room} change={change}/>
    </div>
  </div>
}
