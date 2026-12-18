import {useEffect,useId,useLayoutEffect,useRef,useState,useSyncExternalStore,type CSSProperties} from 'react'
import {Check,Clock3,LockKeyhole,MicOff,Pause,Pin,Play,Plus,RotateCcw,UserRoundPlus,UsersRound,Video,VideoOff,X} from 'lucide-react'
import './Meeting.css'

type Props={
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
const palettes=[
  // wall, shadow, sky, horizon, hill, wood, plant, leaf, hair, shirt, shade
  ['#d4c6f9','#8278c3','#7565e8','#ffcbb3','#7665b4','#a47465','#267766','#64cd92','#383052','#696ae4','#5243ba'],
  ['#ffe5bb','#e7a475','#5dc2f2','#ffface','#52ab8d','#a45934','#1e695b','#71b563','#512c31','#ff9561','#d85848'],
  ['#878dc8','#464582','#242868','#ee87a0','#454078','#5b4461','#176363','#5ca482','#25213a','#e4ebff','#abb4e7'],
  ['#e4f5ce','#95c6ae','#80bada','#faffdf','#499874','#986241','#276250','#63b57a','#392c3f','#169a86','#167375']
]
function Desk({index,occupied}:{index:number;occupied:boolean}){
  const uid='rm'+useId().replaceAll(':','')
  const [wall,shadow,sky,horizon,hill,wood,green,leaf,hair,shirt,shade]=palettes[index%4]
  const paint=(id:string)=>'url(#'+uid+id+')'
  const night=index%4===2,pony=index%2===0,glasses=index%3===1
  return <svg aria-hidden="true" className="mt-art" viewBox="0 0 320 200" preserveAspectRatio="xMidYMid slice">
    <defs>
      <linearGradient id={uid+'wall'} x2="1" y2=".6"><stop stopColor={wall}/><stop offset="1" stopColor={shadow}/></linearGradient>
      <linearGradient id={uid+'sky'} x2="0" y2="1"><stop stopColor={sky}/><stop offset="1" stopColor={horizon}/></linearGradient>
      <radialGradient id={uid+'sun'}><stop stopColor="#ffffdd" stopOpacity=".94"/><stop offset="1" stopColor="#fff1a1" stopOpacity="0"/></radialGradient>
      <linearGradient id={uid+'laptop'} x2=".3" y2="1"><stop stopColor="#676e91"/><stop offset="1" stopColor="#444460"/></linearGradient>
      <linearGradient id={uid+'skin'} x2=".8" y2="1"><stop stopColor="#ffdcb1"/><stop offset="1" stopColor="#f29f79"/></linearGradient>
    </defs>
    <path fill={paint('wall')} d="M0 0H320V200H0Z"/>
    <path fill={paint('sky')} d="M0 0H116V130H0Z"/>
    {night?<g fill="#fefbc4"><path d="M59 15a14 14 0 1 0 14 19q-16 4-14-19"/>
      {[11,38,99,79,24,91].map((x,i)=><circle key={x} cx={x} cy={6+9*i} r={1+i%2*.6}/>)}</g>:<>
      <circle cx="73" cy="39" r="46" fill={paint('sun')}/><circle cx="73" cy="39" r="13" fill="#fff9d3"/>
      <path fill="#fffbeb" opacity=".8" d="M0 52Q3 43 15 43A12 12 0 0 1 38 44Q53 43 55 52M78 62Q82 55 90 56Q98 42 109 55L115 56V62Z"/>
    </>}
    <path fill={hill} opacity=".6" d="M0 84Q13 68 36 79Q61 94 91 70Q104 61 116 65V130H0Z"/>
    <path fill={hill} d="M0 104Q26 74 55 92Q82 104 116 78V130H0Z"/>
    {[1,24,48,72,96].map((x,i)=><g key={i} transform={'translate('+x+' '+[76,101,86,95,82][i]+')'}>
      <rect width="20" height="55" fill={night?'#29254d':'#51588a'} opacity={.6+i%2*.24}/>
      <path stroke="#fff1b6" strokeWidth="4" opacity=".76" d="M4 7h4m4 0h4M4 16h4m4 10h4M4 35h4"/>
    </g>)}
    <path fill={night?'#453957':'#fff3df'} d="M110 0H121V135H0V124H110Z M28 0H34V128H28Z M0 60H114V66H0Z"/>
    <path fill={wood} d="M0 131H127V137H0ZM212 92H320V99H212ZM238 31H320V36H238Z"/>
    <path fill={hair} opacity=".16" d="M212 99H320V144H288ZM238 36H320V60Z"/>
    <g fill={night?'#fbd077':'#fff9dd'}><path d="M132 15h32v35h-32Z"/><path transform="rotate(8 184 40)" d="M168 31h26v24h-26Z"/></g>
    <path fill={shadow} d="M136 43l9-14 6 8 5-6 4 12Z"/><circle cx="154" cy="24" r="4" fill={shirt}/>
    {[0,1,2,3,4].map(i=><g key={i} transform={'translate('+(247+i*11)+' 92) rotate('+(i===4?13:0)+')'}>
      <rect width="10" y={-40-(i%3)*6} height={40+(i%3)*6} rx="2" fill={['#fcbe61',shirt,'#504978','#fff4cf','#5c802c'][i]}/>
      <path d="M2-30h6M2-27h6M2-6h6" stroke={i===3?shadow:'#fff'} strokeWidth="1.6"/>
    </g>)}
    <path fill="#ffe9c9" d="M271 11h23l-3 20h-17Z"/>
    <path fill={green} d="M279 12Q242 20 244 7Q257-3 279 12M281 11Q274-1 282-14Q291-3 285 12M284 12Q306-8 313 3Q306 14 284 12"/>
    <path fill={leaf} d="M284 10Q298 9 310 28Q297 31 284 10M279 12Q257 11 253 33Q272 32 279 12"/>
    <path fill="#fff2bc" opacity={night?.06:.22} d="M51 0H110L294 192H234ZM0 13V48L130 192H175Z"/>
    <g transform="translate(66 100)">
      <path stroke={green} strokeWidth="2" fill="none" d="M0 5L5-18M-1 0L-19-16M4 0L18-7"/>
      <path fill={green} d="M-1 1Q-54-15-34-34Q-11-31-1 1M1 2Q-4-46 17-39Q26-26 1 2M1 2Q34-29 39-11Q36 0 1 2"/>
      <path fill={leaf} d="M-2 4Q-27-30-11-35Q0-28-2 4M2 4Q8-21 25-19Q34-6 2 4M0 4Q-39 8-27-4Q-9-13 0 4"/>
      <path fill="#ffbaa0" d="M-16 0H17L12 28H-11Z"/><path fill="#e4705c" d="M-17 0H18V5H-17ZM4 5H16L12 28H0Z"/>
    </g>
    <path fill={hair} opacity=".85" d="M128 183V104Q128 87 147 87H199Q213 87 216 103V183Z"/>
    <path fill={wood} d="M0 161H320V200H0Z"/>
    <path fill="#ffdbaf" opacity=".57" d="M0 161H320V184H0Z"/>
    <ellipse fill="#432c53" opacity=".24" cx="159" cy="179" rx="118" ry="10"/>
    {occupied&&<g>
      {pony&&<path fill={hair} d="M183 49C231 37 208 86 228 115Q234 130 225 138Q182 132 183 49"/>}
      <path fill={shirt} d="M148 100C123 99 112 126 104 161L124 173H222Q223 98 172 99Z"/>
      <path fill={shade} d="M207 118Q236 120 228 169H178Q188 161 201 147ZM148 102Q154 126 185 106L173 99Z"/>
      <path fill="#df8468" d="M145 89L176 81V102Q163 116 149 103Z"/>
      <g className="mt-nod">
        <path fill={hair} d="M128 83Q105 44 132 30Q147 16 166 23Q194 19 203 46Q213 85 173 95Z"/>
        <path fill={paint('skin')} d="M130 47Q118 77 134 94Q154 111 177 88Q193 91 192 75Q192 66 182 69Q180 29 130 47Z"/>
        <path fill={hair} d="M124 65Q112 58 119 38Q125 28 145 26Q171 18 187 36Q197 62 178 80Q176 61 161 47Q156 61 141 63L146 53Q137 62 124 65"/>
        <path fill="#fff5f0" opacity=".16" d="M128 44Q145 25 162 35Q145 34 137 42L131 47Z"/>
        <path stroke={hair} strokeLinecap="round" strokeWidth="2.5" fill="none" d="M130 73q4 3 8 0M151 73q4 3 8 0M140 86q4 3 8 0"/>
        <path stroke="#ed8b7a" strokeLinecap="round" strokeWidth="5" d="M130 80h5M156 80h6"/>
        {glasses&&<g stroke="#522e4a" strokeWidth="2" fill="none">
          <circle cx="132" cy="73" r="10"/><circle cx="157" cy="73" r="10"/><path d="M142 72q3-3 5 0M167 72l12-4"/>
        </g>}
        <path stroke={shirt} strokeWidth="8" fill="none" d="M118 68Q113 21 153 22Q190 19 189 69"/>
        <rect x="175" y="56" width="19" height="30" rx="9" fill={shade}/><rect x="180" y="57" width="17" height="28" rx="8" fill={shirt}/>
        <path d="M188 65v10m-4-5h8" stroke="white" strokeWidth="2" strokeLinecap="round"/>
      </g>
      <path fill={paint('skin')} d="M149 169Q145 158 164 158L184 160L207 151L214 167Q192 173 167 170Z"/>
      <path fill={shirt} d="M212 127Q238 131 228 170L188 172L183 150Z"/>
    </g>}
    <path fill="#fff5e6" d="M130 164H218L230 181H127Z"/>
    <path fill="#a8a9c9" d="M132 179H230V183H132Z"/>
    <path fill={paint('laptop')} stroke="#8c91ae" strokeWidth="2" d="M67 123Q65 115 71 115H139Q144 115 145 120L157 177H80Z"/>
    <path stroke="#393d5d" strokeWidth="5" strokeLinecap="round" d="M82 178H183"/>
    <path d="M110 136q1 10 10 10-9 1-9 10-2-10-10-10 9-1 9-10" fill="#edf3ff"/>
    <path fill="#ffedcb" d="M238 140h23v32h-23Q231 172 231 163V140Z"/>
    <path stroke="#ffedcb" strokeWidth="4" d="M260 145q20-2 14 10-2 5-14 4" fill="none"/>
    <ellipse cx="246" cy="141" rx="13" ry="2.5" fill="#9a583b"/>
    <path fill="none" stroke="#fff8d9" strokeWidth="2" strokeLinecap="round" opacity=".7" d="M241 134q-8-5 0-12M249 134q6-9 1-16"/>
    <path d="M305 153l-9-65-34-9" fill="none" stroke="#434154" strokeWidth="5"/>
    <path fill="#44304c" d="M233 95Q227 68 251 66Q274 59 276 84Z"/>
    <ellipse fill="#ffe394" cx="255" cy="89" rx="21" ry="5" transform="rotate(-15 255 89)"/>
    <path d="M236 92L191 161H294L273 84Z" fill="#ffee9d" opacity=".16"/>
    <circle fill={paint('sun')} cx="254" cy="92" r="36" opacity=".68"/>
  </svg>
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
      warn('이 환경에서는 카메라를 사용할 수 없어요. 그림으로 체험해 보세요.')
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
  const firstName=on?'나 · 미리보기':demo?'나 · 체험':waiting?'연결 중':'나 · 캠 꺼짐'
  return <>
    <div className="mt-heading"><strong>{label}</strong><span><UsersRound size={13}/>{members.length}명</span></div>
    <div className="mt-camera" data-layout={layout} data-count={members.length}>
      {members.map(({name,portrait},i)=>
        <button type="button" key={name} className="mt-frame" data-self={!i}
          aria-label={name+' 화면 고정'} aria-pressed={i===active} onClick={()=>select(i===active?0:i)}>
          <span className="mt-camera-image">
            {members.length===1&&!demo?<span className="mt-solo"><Video size={32}/></span>:<Desk index={portrait} occupied={!!i||demo}/>}
            {!i&&<video playsInline autoPlay muted ref={video} hidden={!on} aria-label="내 기기의 카메라 미리보기"/>}
          </span>
          <span className="mt-name">
            {i||on||demo?<MicOff size={12}/>:<VideoOff size={12}/>}
            <span>{i?name:firstName}</span>{!!i&&<small>예시</small>}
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
        {demo?<X size={15}/>:<Play size={14}/>}{demo?'체험 종료':'그림으로 체험'}
      </button>
    </div>
    {state==='error'&&<div className="mt-error" role="status">{error}</div>}
    <div className="mt-help"><LockKeyhole size={11}/>내 기기에서만 미리보기 · 송출 및 녹화 없음</div>
  </>
}
function Roster({label,kind,items,room,change}:Body){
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
          <span className="mt-avatar"><Desk index={portrait} occupied/></span>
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
function Timer({label,layout,room,items,change,live,sessionId}:Body){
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
  return <div className="mt-timer" data-layout={layout}>
    <div className="mt-heading"><strong>{label}</strong><span>{running?'진행 중':!seconds?'완료':clock.until||seconds!==clock.duration?'일시정지':'준비'}</span></div>
    <div className="mt-time">
      {layout!=='rail'&&<span className="mt-clock">
        <svg aria-hidden="true" viewBox="0 0 56 56" fill="none" strokeWidth="4">
          <circle cx="28" cy="28" r="25" stroke="var(--co-line)"/>
          <circle cx="28" cy="28" r="25" stroke="var(--co-accent)" pathLength="100"
            strokeDasharray={seconds*100/clock.duration+' 100'} strokeLinecap="round" transform="rotate(-90 28 28)"/>
        </svg>
        <Clock3 size={16}/>
      </span>}
      <b role="timer">{formatTime(Math.floor(seconds/60))}:{formatTime(seconds%60)}</b>
      {layout==='rail'&&<div className="mt-ruler" aria-hidden="true">
        {Array.from({length:40},(_,i)=><i key={i} data-lit={i<seconds*40/clock.duration}/>)}
      </div>}
      <div className="mt-length">{times.map(m=><button type="button" key={m} aria-pressed={m*60===clock.duration}
        disabled={running} onClick={()=>{if(live)chooseMinutes(sessionId,m)}}>{m}분</button>)}</div>
    </div>
    <div className="mt-line mt-actions">
      <button type="button" className="mt-action" onClick={toggle}>
        {running?<Pause size={15}/>:<Play size={15}/>}{running?'일시정지':!seconds?'다시 시작':seconds===clock.duration?'시작':'계속하기'}
      </button>
      <button type="button" className="mt-outline" aria-label="타이머 초기화" onClick={()=>choose(clock.duration)}><RotateCcw size={15}/>초기화</button>
    </div>
  </div>
}
export function Meeting(props:Props){
  const [room,change]=useRoom(props.sessionId,props.live)
  const View=props.kind==='camera'?Camera:props.kind==='timer'?Timer:Roster
  return <div className="co-meeting" data-kind={props.kind} data-dark={props.dark} data-live={props.live}
    style={{'--mt-tint':'color-mix(in srgb,'+props.accent+' 10%,var(--co-card))'} as CSSProperties}>
    <div className="mt-shell" inert={!props.live} onClick={e=>{if(props.live)e.stopPropagation()}}>
      <View {...props} room={room} change={change}/>
    </div>
  </div>
}
