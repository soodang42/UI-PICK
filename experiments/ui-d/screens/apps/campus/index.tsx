import {FlowLink} from '../../account'
import {useAppNav} from '../../AppNav'
import {MyEntry,useFlow} from '../../account'
import {useEffect,useState,useRef,type CSSProperties,type PointerEvent} from 'react'
import {History,Clock3,ChevronRight,ArrowRight,ArrowLeft,Plus,Check,Video,VideoOff,Mic,MicOff,UserRoundPlus,PhoneOff,MessageCircle,X,MailOpen,Radio,Send,Pause,Play,Minus,AudioLines} from 'lucide-react'
import cam0 from '../../assets/cam0.webp'
import cam1 from '../../assets/cam1.webp'
import cam2 from '../../assets/cam2.webp'
import cam3 from '../../assets/cam3.webp'
import cam4 from '../../assets/cam4.webp'
import cam5 from '../../assets/cam5.webp'
import cam6 from '../../assets/cam6.webp'
import './campus.css'

const common={font:'Pretendard, sans-serif',gap:'16px',duration:'240ms'}
const steps=['입장 준비','캠과 마이크 모의 전환','친구 초대','공부 종료','집중 기록']
export const specs=[
  {id:'sj-campus-01',title:'창가의 책상',action:'친구의 공부방을 넘겨 보고 입장하기',layout:'몰입형 사진과 방 선택 필름',nav:'좌우 넘기기와 하단 입장 버튼',
   theme:{...common,bg:'#131719',surface:'#212629',ink:'#fffbf3',muted:'#bcc1bf',accent:'#def796',onAccent:'#19231e',line:'#424a4c',radius:'22px'},steps:['열린 방 둘러보기',...steps]},
  {id:'sj-campus-02',title:'포커스 다이얼',action:'함께 집중할 시간부터 정하기',layout:'분 단위 목표 다이얼과 현재 공부방',nav:'시간 조절 패널과 방 목록',
   theme:{...common,bg:'#f9f9f6',surface:'#ffffff',ink:'#152045',muted:'#686d86',accent:'#304df4',onAccent:'#ffffff',line:'#dcdfe7',radius:'16px'},steps:['시간 설정','방 선택',...steps]},
  {id:'sj-campus-03',title:'짝꿍의 초대장',action:'받은 초대에 응답하거나 친구를 골라 함께 공부하기',layout:'접힌 초대장과 개인별 접속 상태',nav:'초대장과 친구 목록',
   theme:{...common,bg:'#fcf9f7',surface:'#ffffff',ink:'#291e3e',muted:'#73687e',accent:'#6744d1',onAccent:'#ffffff',line:'#e9e1ed',radius:'24px'},steps:['초대 확인','친구 선택',...steps]},
]

const users=[
  {name:'서현',subject:'미적분',cam:cam0},
  {name:'정민',subject:'세포생물학',cam:cam1},
  {name:'다현',subject:'원서 읽기',cam:cam2},
  {name:'소희',subject:'토익 듣기',cam:cam3},
  {name:'지민',subject:'영단어',cam:cam4},
  {name:'진우',subject:'논술',cam:cam5},
]
const rooms=[
  {title:'도서관 창가 자리',topic:'기말고사 대비',people:[0,1,5]},
  {title:'매일 영어 한 장',topic:'영어 원서 읽기',people:[2,4]},
  {title:'토익 900 도전',topic:'모의고사 풀이',people:[3]},
]
type Room=typeof rooms[number]
type Panel='home'|'settings'|'create'|'history'|'call'|'invite'|'people'
const portrait=['#e8defe','#cfebec','#fce9cf','#ffdbd6','#f7dff6','#e6e8f8']
const pad=(n:number)=>String(n).padStart(2,'0')
const clock=(s:number)=>[Math.floor(s/60),s%60].map(pad).join(':')
function Avatar({id,note=false}:{id:number,note?:boolean}){
  return <span className="ca-avatar" style={{background:portrait[id]}}>
    {users[id].name[0]}{note&&<i/>}
  </span>
}
function Dial({mins}:{mins:number}){
  const count=Math.round(mins*60/90)
  return <svg viewBox="0 0 300 300" aria-hidden="true">
    <circle cx="150" cy="150" r="119" stroke="#e2e4ef" strokeWidth="1" fill="#ffffff"/>
    {Array.from({length:60},(_,i)=><g key={i} transform={`rotate(${i*6} 150 150)`}>
      <path d={'M150 8V'+(i%5===0?26:20)} stroke={i<count?'#304df4':'#c7cbd8'} strokeWidth={i%5===0?3.75:2.5} strokeLinecap="round"/>
    </g>)}
    <circle cx="150" cy="150" r="119" stroke="#304df4" fill="none" strokeDasharray={`${mins/90*748} 748`} transform="rotate(-90 150 150)" strokeWidth="3"/>
    <g transform={`rotate(${mins*4} 150 150)`}><circle cx="150" cy="31" r="10" fill="white" stroke="#304df4" strokeWidth="4"/></g>
  </svg>
}

export default function App({variant:v,os}:{variant:number,os:'ios'|'android',slot:any}){
  const [panel,open]=useState<Panel>('home')
  const openFlow=useFlow()
  const [room,setRoom]=useState<Room>(rooms[0])
  const [target,setTarget]=useState(25)
  const [name,editName]=useState('')
  const [invite,setInvite]=useState<number[]>([])
  const [sent,setSent]=useState<number[]>([])
  const [cam,setCam]=useState(false)
  const [mic,setMic]=useState(false)
  const [since,setSince]=useState(0)
  const [elapsed,tick]=useState(0)
  const [pause,setPause]=useState(false)
  const [base,setBase]=useState(0)
  const [log,record]=useState([{name:rooms[0].title,time:25*60,minutes:25}])
  const [peek,setPeek]=useState<number|null>(null)
  const main=useRef<HTMLDivElement>(null)
  const swipe=useRef(0)
  const active=panel==='call'||panel==='invite'
  const first=room.people[0]??0
  const all=log.reduce((a,b)=>a+b.time,0)
  const t=specs[v].theme
  const theme=Object.fromEntries(Object.entries(t).map(([k,c])=>['--ca-'+k,c])) as CSSProperties
  const actual=()=>pause?base:base+Math.max(0,Math.floor((Date.now()-since)/1000))
  function togglePause(){
    if(pause)setSince(Date.now())
    else setBase(actual())
    setPause(!pause)
  }
  function join(){
    setSince(Date.now());tick(0);setPause(false);setBase(0);open('call')
  }
  function end(){
    record([{name:room.title,time:actual(),minutes:target},...log])
    setMic(false);setCam(false);setSent([]);setRoom(rooms.includes(room)?room:rooms[0])
    open('history')
  }
  useEffect(()=>{
    if(!active||pause)return
    const handle=window.setInterval(()=>tick(actual()),500)
    return ()=>window.clearInterval(handle)
  },[active,pause,since,base])
  useEffect(()=>{main.current?.scrollTo(0,0)},[panel])
  function home(){
    if(panel==='invite'){open('call');return}
    if(!rooms.includes(room))setRoom(rooms[0])
    setPeek(null);setSent([]);setCam(false);setMic(false);open('home')
  }
  function choose(r:Room){setRoom(r);open('settings')}
  function create(){setInvite([]);editName('');open('create')}
  function selectUser(id:number){setInvite(invite.includes(id)?invite.filter(k=>k!==id):invite.concat(id))}
  const profileStyle=v===0?{background:'#0a0d1680'}:undefined
 useAppNav({visible:(panel==='home'||panel==='history')&&peek===null,home:['공부방','집중실','친구'][v],onHome:home,
  tabs:[{label:'방 만들기',icon:'plus',go:create},{label:'집중 일지',record:true,icon:'chart',go:()=>open('history'),active:panel==='history'}],
  search:{hint:'공부방, 친구 이름, 과목',items:rooms.map(r=>({preview:()=><img src={users[r.people[0]].cam} alt=""/>,title:r.title,detail:r.topic+' · '+r.people.map(n=>users[n].name).join(', '),keywords:r.people.map(n=>users[n].subject).join(' '),go:()=>choose(r)}))}})
  const time=<div className="ca-adjust">
    <button aria-label="5분 줄이기" disabled={target<=5} onClick={()=>setTarget(target-5)}><Minus size={18}/></button>
    <b>5분씩</b>
    <button aria-label="5분 늘리기" disabled={target>=90} onClick={()=>setTarget(target+5)}><Plus size={18}/></button>
  </div>
  function dial(e:PointerEvent<HTMLDivElement>){
    const box=e.currentTarget.getBoundingClientRect()
    const dx=e.clientX-box.left-box.width/2,dy=e.clientY-box.top-box.height/2
    if(e.type==='pointerdown'){
      if(Math.hypot(dx,dy)<box.width*.35)return
      e.currentTarget.setPointerCapture(e.pointerId)
    }
    if(!e.currentTarget.hasPointerCapture(e.pointerId))return
    const angle=(Math.atan2(dx,-dy)+2*Math.PI)%(2*Math.PI)
    const rounded=Math.round(angle*9/Math.PI)*5
    setTarget(Math.max(rounded,rounded===0&&target>=80?90:5))
  }
  const media=<>
    <button data-ca="cam" className="ca-control" aria-label="내 카메라" aria-pressed={cam} onClick={()=>setCam(!cam)}>{cam?<Video/>:<VideoOff/>}</button>
    <button data-ca="mic" className="ca-control" aria-label="내 마이크" aria-pressed={mic} onClick={()=>setMic(!mic)}>{mic?<Mic/>:<MicOff/>}</button>
  </>
  const me=<div className="ca-camera">{cam?<img src={cam6} alt="내 책상 미리보기"/>:<span><VideoOff size={24}/>카메라 꺼짐</span>}<small>나 {mic?<Mic size={12}/>:<MicOff size={12}/>}</small></div>
  const invitees=users.map((u,id)=>panel==='invite'&&room.people.includes(id)?null:<button key={id}
    data-ca="friend" disabled={panel==='invite'&&sent.includes(id)} className="ca-contact" aria-pressed={invite.includes(id)} onClick={()=>selectUser(id)}>
    <Avatar id={id} note/><span><b>{u.name}</b><small>{u.subject} 공부 중</small></span>
    {panel==='invite'&&sent.includes(id)?'초대함':<i>{invite.includes(id)&&<Check size={15}/>}</i>}
  </button>)
  const photos=(r:Room)=><div className="ca-photos">{r.people.map(id=><img key={id} src={users[id].cam} alt={users[id].name}/>)}</div>
  const title=({settings:'입장 준비',create:'새 공부방',people:'열린 공부방',history:'집중 기록',invite:'친구 초대',call:room.title,home:''})[panel]

  return <div className={'ca-root ca-v'+v} data-os={os} style={theme} ref={main}>
    {panel==='home'?(v===0?<div className="ca-poster">
      <div className="ca-photo" onTouchStart={e=>swipe.current=e.touches[0].clientX} onTouchEnd={e=>{
        const delta=swipe.current-e.changedTouches[0].clientX
        if(Math.abs(delta)>35)setRoom(rooms[(rooms.indexOf(room)+(delta>0?1:2))%3])
      }}>
        <img key={first} src={users[first].cam} alt={users[first].name+'의 책상'}/>
        <div className="ca-fade"/>
        <div className="ca-dashes">{rooms.map(r=><button key={r.title} aria-label={r.title+' 보기'} aria-pressed={r===room} onClick={()=>setRoom(r)}/>)}</div>
        <div className="ca-line"><strong><Radio size={22}/> NOW</strong><div style={{display:'inline-flex',gap:10,alignItems:'center'}}><MyEntry style={profileStyle}/></div></div>
        <div className="ca-caption">
          <div><i/> {room.people.length}명 공부 중 &nbsp; · &nbsp; {room.topic}</div>
          <strong>{room.title}</strong>
          <span>{room.people.map(k=>users[k].name).join(' · ')}</span>
        </div>
      </div>
      <div className="ca-tail">
        <div className="ca-line"><b>열린 공부방 <span>3</span></b></div>
        <div className="ca-strip">{rooms.map((r,id)=><button key={id} aria-label={r.title} aria-pressed={room===r} onClick={()=>setRoom(r)}>
          <img src={users[r.people[0]].cam} alt=""/><span>{users[r.people[0]].name}{r.people.length>1?' 외 '+(r.people.length-1)+'명':''}</span>
        </button>)}</div>
        <button className="ca-primary" data-qa="start" onClick={()=>choose(room)}><Video size={21}/> 함께 공부하기 · 캠 준비</button>
      </div>
    </div>:v===1?<div className="ca-time">
      <div className="ca-line"><strong><AudioLines size={25} strokeWidth={3}/>takt</strong><div style={{display:'inline-flex',gap:10,alignItems:'center'}}><MyEntry style={profileStyle}/></div></div>
      <div className="ca-face" onPointerDown={dial} onPointerMove={dial}>
        <Dial mins={target}/>
        <div><span>집중할 시간</span><strong>{pad(target)}<i>:</i>00</strong>{time}</div>
      </div>
      <div className="ca-presets">{[15,25,50,90].map(n=><button key={n} onClick={()=>setTarget(n)} aria-pressed={target===n}>{n}분</button>)}</div>
      <div className="ca-joinboxes">
        <div className="ca-line"><b>함께 공부할 방</b></div>
        <button className="ca-picked" onClick={()=>open('people')} aria-label="공부방 선택">
          {photos(room)}<span>{room.title}<small>{room.people.map(id=>users[id].name).join(' · ')} 공부 중</small></span>
          <ChevronRight size={20}/>
        </button>
        <button className="ca-primary" data-qa="start" onClick={()=>choose(room)}><Video size={20}/> {users[first].name}{room.people.length>1?' 외 '+(room.people.length-1)+'명과':'와'} {target}분 캠 준비</button>
      </div>
    </div>:<div className="ca-buddies">
      <div className="ca-line"><strong>짝꿍</strong><div style={{gap:8}}><MyEntry/></div></div>
      <div className="ca-letter">
        <div className="ca-mail"><MailOpen size={18}/> 새 초대장</div>
        <strong>서현이랑<br/>지금 같이 공부할래요?</strong>
        <p>{rooms[0].title} · 3명 공부 중</p>
        <button data-qa="start" onClick={()=>choose(rooms[0])}><Video size={17}/> 캠 준비하기</button>
        <div className="ca-stamp"><Send size={35} strokeWidth={1.5}/></div>
      </div>
      <div className="ca-line"><b>공부 중인 친구 <span>{users.length}</span></b></div>
      {users.map((u,id)=><button key={id} className="ca-contact" aria-label={u.name+' 방에 입장'} onClick={()=>choose(rooms.find(r=>r.people.includes(id))!)}>
        <Avatar id={id} note/><span><b>{u.name}</b><small>{u.subject} 공부 중</small></span>
        <em><Video size={15}/> 같이 하기</em>
      </button>)}
    </div>):<div className={'ca-detail'+(panel==='call'?' ca-calling':'')}>
      <div className="ca-head">
        {panel==='call'?<button aria-label="공부방 채팅" onClick={()=>openFlow('talk',room.title)}><MessageCircle size={21}/></button>:<button aria-label="돌아가기" data-qa="back" onClick={home}>{panel==='invite'?<X/>:<ArrowLeft/>}</button>}
        <strong>{title}</strong>
        {panel==='call'&&<button aria-label="친구 초대" data-ca="invite" onClick={()=>{setInvite([]);open('invite')}}><UserRoundPlus size={22}/></button>}
      </div>
      {panel==='people'?<>{rooms.map(r=><button className="ca-picked" key={r.title} onClick={()=>{setRoom(r);open('home')}}>
        {photos(r)}<span>{r.title}<small>{r.people.map(id=>users[id].name).join(' · ')} 공부 중</small></span>{room===r&&<Check/>}
      </button>)}</>:panel==='settings'?<>
        <h2>{room.title}</h2>
        <p>{sent.length?sent.map(k=>users[k].name).join(', ')+' 초대 예정':room.people.length?room.people.map(k=>users[k].name).join(' · ')+' 공부 중':'친구를 초대할 수 있어요.'}</p>
        <div className="ca-preview">{me}</div>
        <div className="ca-controls">{media}</div>
        <small>모의 체험이며 실제 카메라와 마이크는 사용하지 않아요.</small>
        <div className="ca-line"><b>집중 목표 {target}분</b>{time}</div>
        <button className="ca-primary" data-ca="join" onClick={join}>공부방 입장 <ArrowRight size={19}/></button>
      </>:panel==='create'||panel==='invite'?<>
        {panel==='create'&&<label>공부방 이름<input value={name} onChange={e=>editName(e.target.value)} placeholder="나의 공부방"/></label>}
        <p>{panel==='create'?'초대할 친구를 선택하세요.':'초대를 보낼 친구를 선택하세요.'} &nbsp; {invite.length}명</p>
        {invitees}
        {panel==='create'?<button className="ca-primary" data-ca="create" onClick={()=>{setSent(invite);choose({title:name.trim()||'나의 공부방',topic:'자유 공부',people:[]})}}>입장 준비 <ArrowRight size={17}/></button>:
          <button className="ca-primary" disabled={!invite.length} data-ca="send" onClick={()=>{setSent(sent.concat(invite));open('call')}}>초대 보내기</button>}
      </>:panel==='call'?<>
        <div className="ca-counter"><span>{pause?'일시 정지':elapsed>=target*60?'목표 달성':'집중 중'} · 목표 {target}분</span><b>{clock(elapsed)}</b></div>
        <div className={'ca-grid'+(peek!==null?' ca-picked-cam':'')}>
          {peek===null&&me}
          {room.people.filter(id=>peek===null||id===peek).map(id=><button className="ca-camera" key={id} aria-label={users[id].name+' 책상 확대 전환'} onClick={()=>setPeek(peek===id?null:id)}>
            <img src={users[id].cam} alt=""/><small>{users[id].name} <MicOff size={12}/></small>
          </button>)}
        </div>
        <small>{sent.length?sent.map(k=>users[k].name).join(' · ')+' 초대함':'모의 스터디 · 내 기기에서만 보입니다.'}</small>
        <div className="ca-controls">{media}<button className="ca-control" aria-label={pause?'계속하기':'일시 정지'} onClick={togglePause}>{pause?<Play/>:<Pause/>}</button>
          <button aria-label="공부 종료" data-ca="end" onClick={end} className="ca-control ca-stop"><PhoneOff/></button></div>
      </>:<>
        <div className="ca-counter"><span><Clock3 size={17}/> 오늘 총 집중 시간</span><b>{clock(all)}</b></div>
        <FlowLink to="taskNew" label="다음 스터디 일정 잡기" subject={room.title+' · 함께 공부'}/>
        <h2>오늘의 공부방</h2>
        {log.map((l,i)=><div className="ca-entry" key={i}><div>{l.name}<small>목표 {l.minutes}분 · {l.time>=l.minutes*60?'달성':'종료'}</small></div><b>{clock(l.time)}</b></div>)}
        <button className="ca-primary" onClick={home}>홈으로</button>
      </>}
    </div>}
  </div>
}
