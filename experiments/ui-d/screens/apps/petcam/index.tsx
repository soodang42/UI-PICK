import {FlowLink} from '../../account'
import {useAppNav} from '../../AppNav'
import {useLayoutEffect,useState,useRef,type CSSProperties} from 'react'
import {ArrowLeft,ChevronRight,Bell,Bookmark,CalendarClock,Camera,Check,Heart,HeartPulse,Pause,Play,RotateCw,Wifi,WifiOff,Expand,ArrowUpRight,PawPrint} from 'lucide-react'
import {MyEntry} from '../../account'
import {Art} from './Art'
import './petcam.css'
import {useEffect} from 'react'
import {pics} from './Art'
export {Art} from './Art'
const steps=["가상 미리보기","이벤트 탐색","저장","연결 끊김","재시도","활동 알림"]
export const specs=[
 {"id":"sj-petcam-01","title":"홈 모니터","action":"오늘의 마지막 장면 확인","layout":"어두운 화면 위에 넓은 사진과 재생 도구","nav":"카메라, 이벤트, 저장","theme":{"bg":"#111d25","surface":"#1c2b35","ink":"#f7fcff","muted":"#b4c8cf","accent":"#79e5bf","onAccent":"#092c20","line":"#31424f","font":"Pretendard, sans-serif","radius":"20px","gap":"14px","duration":"210ms"},steps},
 {"id":"sj-petcam-02","title":"장면 보관실","action":"사진 한 장으로 활동 살펴보기","layout":"따뜻한 필름 사진첩과 당일 장면","nav":"사진첩과 시간 순서","theme":{"bg":"#fff9f0","surface":"#fffffc","ink":"#40241b","muted":"#795c4d","accent":"#a53e1d","onAccent":"#ffffff","line":"#eadcc9","font":"Pretendard, sans-serif","radius":"15px","gap":"14px","duration":"210ms"},steps},
 {"id":"sj-petcam-03","title":"움직임 리포트","action":"활동량을 시간대로 확인","layout":"활동 그래프와 선택한 시간의 장면","nav":"시간 선택, 가상 모니터","theme":{"bg":"#f6f4ff","surface":"#ffffff","ink":"#2d254c","muted":"#635d7c","accent":"#563eae","onAccent":"#ffffff","line":"#ded9f3","font":"Pretendard, sans-serif","radius":"23px","gap":"14px","duration":"210ms"},steps}
]
const brands=["지켜봄","두부의 장면","꼬리 신호"]
const titles={"home":"","cam":"가상 미리보기","list":"활동 타임라인","detail":"장면 상세","saved":"저장한 순간","disconnected":"연결 끊김","alerts":"활동 알림","online":"재연결 완료"}
type Page=keyof typeof titles

const events=[
 {pic:2,time:'08:20',title:'현관 앞에 도착',text:'아침 산책을 나갈 준비를 해요.',kind:1},
 {pic:1,time:'10:12',title:'마당에서 뛰는 두부',text:'햇살을 받으며 풀밭을 달려요.',kind:0},
 {pic:0,time:'12:34',title:'카메라 가까이',text:'두부가 렌즈를 바라보고 있어요.',kind:0},
 {pic:3,time:'15:24',title:'편안한 낮잠',text:'두부가 쿠션 옆에서 쉬고 있어요.',kind:2}
]
const groups=['움직임','현관','휴식']
const counts=[2,5,3,6,7,3,4,9,4,7,5,4,6,2,3,2]
export default function Petcam({variant:v}:{variant:number,os:'ios'|'android',slot:any}){
 const style=Object.fromEntries(Object.entries(specs[v].theme).map(([k,x])=>['--pct-'+k,x])) as CSSProperties
 const [trail,path]=useState<Page[]>(['home']),pg=trail.at(-1)!,ref=useRef<HTMLDivElement>(null)
 useLayoutEffect(()=>{ref.current?.scrollTo(0,0)},[pg])
 const home=()=>path(['home']),back=()=>path(t=>t.slice(0,-1)),go=(page:Page)=>path(t=>[...t,page]),replace=(page:Page)=>path(['home',page])
 const finish=<button className="pct-alt" onClick={home}>홈으로</button>
 const cancel=<button className="pct-alt" onClick={back}>취소</button>
 const [frame,move]=useState(3),[on,online]=useState(true),[selected,pick]=useState(2),[saved,save]=useState<number[]>([0])
 const [alerts,setAlerts]=useState([true,false,false]),[draft,edit]=useState(alerts),[filter,choose]=useState(-1)
 const [playing,play]=useState(false),[slot,select]=useState(1)
 useEffect(()=>{if(pg!=='cam'||!playing||!on)return
  const t=window.setInterval(()=>move(i=>(i+1)%events.length),2200)
  return ()=>clearInterval(t)
 },[pg,playing,on])
 const event=events[selected],current=events[frame],ids=[3,2,1,0]
 useAppNav({visible:['home','list','saved'].includes(pg),home:['카메라','오늘','활동'][v],onHome:home,
  tabs:[{label:'타임라인',icon:'clock',active:pg==='list',go:()=>replace('list')},{label:'저장',icon:'bookmark',active:pg==='saved',go:()=>replace('saved')}],
  search:{hint:'장면, 시각 또는 활동 종류',items:ids.map(i=>({preview:()=><img src={pics[events[i].pic]} alt=""/>,title:events[i].title,detail:events[i].time+' · '+groups[events[i].kind],keywords:events[i].text,go:()=>detail(i)}))}})
 function bookmark(i:number){save(saved.includes(i)?saved.filter(k=>k!==i):[i,...saved])}
 function preview(i=3){move(i);play(false);go(on?'cam':'disconnected')}
 function detail(i:number){pick(i);go('detail')}
 function alarm(){edit([...alerts]);go('alerts')}
 const info=<p className="pct-note">저장된 사진으로 구성한 가상 화면이에요. 실제 촬영·연결·알림은 하지 않아요.</p>
 const header=<header><strong>{v===0?<Camera/>:v===1?<PawPrint/>:<HeartPulse/>}{brands[v]}</strong>
 <button onClick={alarm} aria-label="활동 알림"><Bell size={21}/></button><button data-my-record="" aria-label="저장한 순간" onClick={()=>go('saved')}><Bookmark size={20}/></button><MyEntry/></header>
 const status=<span className="pct-status">{on?<Wifi size={15}/>:<WifiOff size={15}/>}{on?'가상 연결':'연결 끊김'}</span>
 const heading=<div className="pct-head"><h2>최근 활동</h2><button onClick={()=>{choose(-1);go('list')}}>타임라인<ChevronRight size={16}/></button></div>
 function row(i:number){const e=events[i];return <button key={i} data-event={i} className="pct-line" onClick={()=>detail(i)}><img alt="" src={pics[e.pic]}/><span><b>{e.title}</b><small>{e.time} · {groups[e.kind]}</small></span>{saved.includes(i)&&<Bookmark size={15} fill="currentColor"/>}<ChevronRight size={16}/></button>}
 function saveButton(i:number){return <button className="pct-alt" aria-pressed={saved.includes(i)} onClick={()=>bookmark(i)}>{saved.includes(i)?<><Check size={18}/>저장 해제</>:<><Bookmark size={18}/>이 순간 저장</>}</button>}
 const action=<button className="pct-main" data-qa="start" onClick={()=>preview(v===2?slot:3)}><Camera size={19}/>{on?'가상 미리보기':'재연결하기'}</button>
 return <div className={'pct-root pct-v'+v} style={style}>
 {pg!=='home'&&<header><button aria-label="뒤로" data-qa="back" onClick={back}><ArrowLeft size={22}/></button><b>{titles[pg]}</b></header>}
 <div ref={ref} className={'pct-page pct-'+pg}>
 {pg==='home'&&<>{header}
 {v===0?<><div className="pct-head"><h1>우리 집 · 두부</h1>{status}</div>
 <button className="pct-screen" data-qa="start" onClick={()=>preview()}>{on?<img src={pics[3]} alt=""/>:<WifiOff size={42}/>}
 <span><i/>가상 프리뷰</span><small>오늘 15:24</small><b><Expand size={20}/></b></button>
 {heading}<div className="pct-group">{row(3)}{row(2)}</div></>:v===1?
 <><div className="pct-head"><h1>오늘의 두부</h1>{status}</div>
 <div className="pct-collage">{[2,3,1].map((i,k)=><button key={i} onClick={()=>detail(i)}><img alt="" src={pics[events[i].pic]}/><span>{events[i].time}</span>{k===0&&<Heart size={25} fill="#f3724e"/>}</button>)}</div>
 {action}{heading}{row(3)}</>:<>
 <div className="pct-profile"><img alt="" src={pics[0]}/><div><small>두부의 하루</small><h1>활동 {events.length}건</h1></div>{status}</div>
 <div className="pct-chart"><div className="pct-head"><b>시간대별 움직임</b><small>가상 기록</small></div>
 <div className="pct-bars">{events.map((e,i)=><button key={i} aria-pressed={slot===i} onClick={()=>select(i)}><span>{counts.slice(i*4,i*4+4).map((n,j)=><i key={j} style={{height:n*10+'%'}}/>)}</span><b>{e.time}</b></button>)}</div>
 {row(slot)}</div>{action}{heading}{row(2)}</>}
 {info}</>}
 {pg==='cam'&&<><div className="pct-head"><h1>두부의 장면</h1>{status}</div>
 <div className="pct-screen"><img src={pics[current.pic]} alt={current.title}/><span><i/>가상 프리뷰</span><small>{current.time} · {frame+1} / 4</small></div>
 <div className="pct-opts"><button onClick={()=>{play(false);move((frame+3)%4)}}>이전</button><button aria-pressed={playing} onClick={()=>play(!playing)}>{playing?<><Pause size={16}/>정지</>:<><Play size={15}/>사진 재생</>}</button><button onClick={()=>{play(false);move((frame+1)%4)}}>다음</button></div>
 {saveButton(frame)}
 <FlowLink to="teamSpace" label="가족 초대와 카메라 공유" subject="두부의 카메라"/>
 <button className="pct-alt" onClick={()=>{play(false);online(false);replace('disconnected')}}><WifiOff size={17}/>연결 끊김 체험</button>{info}</>}
 {pg==='disconnected'&&<><div className="pct-off"><WifiOff size={58}/><h1>연결이 끊겼어요.</h1><p>저장한 사진은 계속 볼 수 있어요.</p></div>
 <button className="pct-main" onClick={()=>{online(true);replace('online')}}><RotateCw size={16}/>다시 연결</button>{finish}{info}</>}
 {pg==='online'&&<><div className="pct-off"><Wifi size={58}/><h1>가상 연결을 복구했어요.</h1></div><button className="pct-main" onClick={()=>replace('cam')}>미리보기로</button>{finish}</>}
 {pg==='list'&&<><h1>오늘의 활동</h1><div className="pct-opts">{['전체',...groups].map((name,i)=><button key={i} aria-pressed={filter===i-1} onClick={()=>choose(i-1)}>{name}</button>)}</div>
 <div className="pct-group">{ids.filter(i=>filter===-1||events[i].kind===filter).map(row)}</div>{info}</>}
 {pg==='detail'&&<><div className="pct-screen"><img src={pics[event.pic]} alt={event.title}/><small>{event.time}</small></div><h1>{event.title}</h1><p>{event.text}</p>{saveButton(selected)}<button className="pct-main" onClick={()=>preview(selected)}><ArrowUpRight size={17}/>미리보기로 이동</button>{finish}</>}
 {pg==='saved'&&<><h1>저장한 순간 {saved.length}개</h1><div className="pct-group">{saved.map(row)}</div>
 {!saved.length&&<button className="pct-main" onClick={()=>{choose(-1);go('list')}}>활동에서 찾기</button>}{info}{finish}</>}
 {pg==='alerts'&&<><h1>어떤 소식을 받을까요?</h1><div className="pct-group">{groups.map((s,i)=><button key={s} className="pct-line" aria-pressed={draft[i]} onClick={()=>edit(draft.map((b,j)=>j===i?!b:b))}><span>{s}</span><i className="pct-switch"/></button>)}</div>
 <p>알림 미리보기</p>{events.filter(e=>draft[e.kind]).map(e=><div key={e.title} className="pct-row"><Bell size={16}/>{e.time} · {e.title}</div>)}
 <FlowLink to="quiet" label="활동 알림 쉬는 시간" subject="활동 알림"/>
 {!draft.some(Boolean)&&<p>활동 알림이 꺼져요.</p>}{info}<button className="pct-main" onClick={()=>{setAlerts(draft);back()}}>알림 저장</button>{cancel}</>}
 </div></div>
}
