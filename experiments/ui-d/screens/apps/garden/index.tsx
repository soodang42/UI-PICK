import {FlowLink} from '../../account'
import {useAppNav} from '../../AppNav'
import {MyEntry} from '../../account'
import {useRef,useState,useEffect,type CSSProperties} from 'react'
import {Activity,ArrowUpRight,ArrowRight,ClipboardList,ChevronLeft,ChevronRight,TriangleAlert,Sun,Check,Leaf,Clock,UserRound,Droplets,Thermometer,Sprout,Radio} from 'lucide-react'
import g0 from '../../assets/green0.webp'
import g1 from '../../assets/green1.webp'
import g2 from '../../assets/green2.webp'
import g3 from '../../assets/green3.webp'
import {Garden,Trend} from './vectors'
import './garden.css'

const common={font:'Pretendard, sans-serif',gap:'16px',duration:'230ms'}
const flow=['구역 상태','센서 이상 확인','담당자와 메모 지정','인계 일지']
export const specs=[
 {id:'sj-garden-01',title:'온도 관제실',action:'시간별 온도 변화를 훑어 이상 시각 확인',layout:'고대비 센서 그래프와 구역 전환',nav:'구역 탭과 시간 슬라이더',
  theme:{...common,bg:'#151716',surface:'#212522',ink:'#f3f6f4',muted:'#aeb8b1',accent:'#ff9d68',onAccent:'#271e17',line:'#3e4540',radius:'12px'},steps:['시간대별 추이',...flow]},
 {id:'sj-garden-02',title:'식물 관찰장',action:'작물 사진을 선택해 온실 상태 살피기',layout:'식물별 사진 모음과 점검 알림',nav:'사진 선택과 작업 일지',
  theme:{...common,bg:'#fffcf5',surface:'#ffffff',ink:'#203724',muted:'#65725e',accent:'#27533a',onAccent:'#fffefa',line:'#e0e4d8',radius:'24px'},steps:['작물 고르기',...flow]},
 {id:'sj-garden-03',title:'온실 배치도',action:'입체 배치도 위의 온실을 눌러 측정값 확인',layout:'구역별 위치와 환경 요약 패널',nav:'도면 바로 선택과 인계 내역',
  theme:{...common,bg:'#122239',surface:'#1b324b',ink:'#f1f6ff',muted:'#abc0d8',accent:'#c3d3ff',onAccent:'#0d1d33',line:'#354c64',radius:'19px'},steps:['온실 위치 선택',...flow]},
]
const zones=[
 {code:'A',name:'열대 식물',src:g0,rh:75,light:840,l:[21.7,22,21.5,22.1,22.5,22.8,23.6,23.9,23.6,24.2,24.8,24.6,24.8]},
 {code:'B',name:'몬스테라',src:g1,rh:68,light:610,l:[21,21.4,22,22.5,23.2,22.3,23,23.9,23.7,23.4,23.2,23.5,23.3]},
 {code:'C',name:'방울토마토',src:g2,rh:61,light:1150,l:[23,24,23.6,24.7,24.4,25.1,26.6,25.2,26.1,28.6,29.2,31.8,32.4]},
 {code:'D',name:'버터헤드',src:g3,rh:66,light:920,l:[20.4,20.9,21,21.3,21.7,23.4,23.6,22.6,22.8,22.1,21.9,21.6,22.1]},
]
const positions=[[50,7],[15,27],[84,27],[50,82]]
const stamp=(idx:number)=>'1'+Math.floor(1+idx/12)+':'+String((idx*5)%60).padStart(2,'0')
const operators=['박유리','이한결','조은우']
const hot=zones.findIndex(x=>x.l[12]>28)
const preset='환기창 개방 상태와 센서 온도를 다시 확인해 주세요.'
type Handoff={name:string,memo:string}
export default function App({variant:v,os}:{variant:number,os:'ios'|'android',slot:any}){
 const t=specs[v].theme
 const style=Object.fromEntries(Object.entries(t).map(([k,c])=>['--ga-'+k,c])) as CSSProperties
 const [idx,pick]=useState(hot)
 const [probe,time]=useState(12)
 const [panel,open]=useState<'home'|'detail'|'assign'|'history'>('home')
 const [ack,setAck]=useState(false)
 const [owner,setOwner]=useState(operators[0])
 const [memo,edit]=useState(preset)
 const [active,handoff]=useState<Handoff|null>(null)
 const [confirm,warn]=useState(false)
 const ref=useRef<HTMLDivElement>(null)
 const z=zones[idx]
 const hotZone=zones[hot]
 const status=active?'인계 완료':ack?'확인 완료':'고온 경고'
 const hotText=active?active.name+' 담당':ack?'담당자를 지정하세요':'기준보다 4.4°C 높아요'
 const detailLabel=idx===hot?(active?'인계 내용 확인':ack?'담당자에게 인계':'고온 경고 확인'):'센서 상태 보기'
 useEffect(()=>{ref.current?.scrollTo(0,0);warn(false)},[panel])
 function select(k:number){pick(k);time(12)}
 function details(k:number){select(k);open('detail')}
 function submit(){handoff({name:owner,memo:memo.trim()});open('history')}
 useAppNav({visible:!confirm&&(panel==='home'||panel==='history'),home:['온실','센서','구역'][v],onHome:()=>open('home'),
  tabs:[{label:'인계 일지',record:true,icon:'check',active:panel==='history',go:()=>open('history')}],
  search:{hint:'구역 또는 작물 이름',items:zones.map((z,i)=>({preview:()=><img src={z.src} alt=""/>,title:z.name,detail:z.code+' 구역 · '+z.l[12]+'°C · 습도 '+z.rh+'%',go:()=>details(i)}))}})
 const stats=<div className="ga-stats">
  <span><i><Thermometer size={16}/>기온</i><b>{z.l[12]}<small>°C</small></b></span>
  <span><i><Droplets size={16}/>습도</i><b>{z.rh}<small>%</small></b></span>
  <span><i><Sun size={16}/>조도</i><b>{z.light.toLocaleString('ko-KR')}<small>lx</small></b></span>
 </div>
 const start=<button className="ga-primary" data-qa="start" onClick={()=>details(idx)}>{detailLabel}<ArrowRight size={19}/></button>
 const graph=<div className={'ga-graph'+(idx===hot?' ga-high':'')}>
   <div className="ga-reading"><strong>{z.l[probe].toFixed(1)}<em>°C</em></strong><div><Clock size={14}/>{stamp(probe)}</div></div>
   <div className="ga-caption">관리 기준 20–28°C <span>{z.l[probe]>28?'+'+(z.l[probe]-28).toFixed(1)+'°C 초과':'정상 범위'}</span></div>
   <Trend values={z.l} idx={probe} onPick={time}/>
   <div className="ga-axis"><span>11:00</span><span>11:30</span><span>12:00</span></div>
 </div>
 return <div className={'ga-root ga-v'+v} ref={ref} style={style} data-os={os}>
  {panel==='home'?(v===0?<div className="ga-station">
    <div className="ga-line"><strong><Activity size={24}/>센서 모니터</strong><div style={{display:'inline-flex',gap:10,alignItems:'center'}}><MyEntry /></div></div>
    <div className="ga-tabs">{zones.map((a,i)=><button key={i} aria-pressed={i===idx} onClick={()=>select(i)} aria-label={a.code+'동'}>
      {i===hot&&<i/>}{a.code}동</button>)}</div>
    <div className="ga-line"><b>{z.name}</b><span className="ga-meta">센서 {z.code}–01</span></div>
    {graph}
    <button className="ga-pulse" onClick={()=>details(hot)}>
      <span>{active?<Check/>:<TriangleAlert/>}</span>
      <div><b>C동 · {status}</b><small>{hotText}</small></div><ChevronRight size={19}/>
    </button>
    {start}
  </div>:v===1?<div className="ga-notebook">
    <div className="ga-line"><strong><Leaf size={21} fill="currentColor"/>온실 일기</strong><div style={{display:'inline-flex',gap:10,alignItems:'center'}}><MyEntry /></div></div>
    <div className="ga-date">한낮의 온실 <small>낮 12시 관찰</small></div>
    <div className="ga-pictures">
      {[2,0,1,3].map(k=><button key={k} className={'ga-photo ga-photo'+k} aria-label={zones[k].name+' 센서 보기'} data-qa={k===hot?'start':undefined} onClick={()=>details(k)}>
        <img src={zones[k].src} alt=""/>
        <div><span>{zones[k].code}동{hot===k&&' · '+status}</span><strong>{zones[k].name}</strong></div>
        <b>{zones[k].l[12]}°</b>
      </button>)}
    </div>
    <button className="ga-action" onClick={()=>details(hot)}>
      <span><small>C동 방울토마토</small><b>{active?active.name+' 담당자에게 인계함':ack?'인계할 담당자를 골라 주세요':'기온이 28°C를 넘었어요'}</b></span>
      <ArrowUpRight size={23}/>
    </button>
  </div>:<div className="ga-site">
    <div className="ga-line"><strong><Sprout size={23}/>온실 배치도</strong><div style={{display:'inline-flex',gap:10,alignItems:'center'}}><MyEntry /></div></div>
    <div className="ga-blueprint">
      <img src={z.src} alt={z.name}/><div><small><Radio size={14}/> 12:00 · 센서 {z.code}–01</small><b>{z.code}동 {z.name}</b></div>
      <span className={idx===hot?'ga-alarm':''}>{idx===hot?status:'정상'}</span></div>
    <div className="ga-map">
      <Garden selected={idx}/>
      {zones.map((a,k)=><button key={k} aria-pressed={idx===k} aria-label={a.code+'동'} onClick={()=>select(k)} style={{left:positions[k][0]+'%',top:positions[k][1]+'%'}}>
       {a.code} · {a.l[12]}°</button>)}
    </div>
    <div className="ga-controls">{stats}{start}</div>
  </div>):<div className="ga-sub">
   <div className="ga-line"><button aria-label="뒤로" data-qa="back" onClick={()=>open(panel==='assign'?'detail':'home')}><ChevronLeft size={23}/></button>
   <strong>{panel==='assign'?'담당자 인계':panel==='history'?'인계 일지':z.code+'동 · '+z.name}</strong></div>
   {panel==='detail'?<>
     <div className="ga-state"><span>{idx===hot?<TriangleAlert/>:<Check/>}</span><div><b>{idx===hot?status:'정상 범위'}</b>
       <small>{idx===hot?'11시 45분부터 28°C 초과':'기온, 습도, 조도 모두 정상이에요.'}</small></div></div>
     {stats}{graph}
     {idx===hot?(active?<button className="ga-primary" onClick={()=>open('history')}>인계 일지 보기</button>:<>
       <button className="ga-check" aria-pressed={ack} onClick={()=>setAck(!ack)} data-ga="ack"><i>{ack&&<Check size={17}/>}</i>고온 경고를 확인했어요</button>
       <button className="ga-primary" disabled={!ack} data-ga="next" onClick={()=>open('assign')}>담당자에게 인계<ArrowRight size={18}/></button>
     </>):<button className="ga-primary" onClick={()=>details(hot)}>C동 고온 경고 확인<ArrowRight size={18}/></button>}
   <FlowLink to="taskNew" label="다음 점검 예약" subject={z.code+'동 '+z.name+' 점검'}/>
   </>:panel==='assign'?<>
    <div className="ga-state"><TriangleAlert/><div><b>C동 방울토마토 · {hotZone.l[12]}°C</b><small>센서 C–01 · 12:00 측정</small></div></div>
    <h3>다음 담당자</h3>
    {operators.map((person,index)=><button key={person} className="ga-person" data-ga="person" aria-pressed={owner===person} onClick={()=>setOwner(person)}>
     <UserRound size={20}/><span>{person}<small>{['온실 담당','시설 담당','재배 담당'][index]}</small></span>
     {owner===person&&<Check size={20}/>}</button>)}
    <h3>확인할 내용</h3><textarea rows={3} aria-label="인계 메모" value={memo} onChange={e=>edit(e.target.value)}/>
    <small>이 기기 안에서 인계를 체험할 수 있어요.</small>
    <button className="ga-primary" disabled={!memo.trim()} data-ga="submit" onClick={submit}>{owner} 담당자에게 인계</button>
   </>:<>
     <h3>오늘</h3>
     {active?<div className="ga-saved">
       <img src={hotZone.src} alt="방울토마토"/>
       <b>C동 고온 · {active.name} 담당</b>
       <small>오늘 낮 12시 · 32.4°C · 인계 완료</small>
       <p>{active.memo}</p><FlowLink to="talk" label="담당자에게 연락" subject={active.name+' · 온실 C동'}/>
       {confirm?<div className="ga-choice"><button onClick={()=>warn(false)}>유지</button><button data-ga="cancel" onClick={()=>{warn(false);handoff(null)}}>인계 취소 확정</button></div>
       :<button className="ga-cancel" onClick={()=>warn(true)}>인계 취소</button>}
     </div>:<small>오늘 인계한 기록이 없어요.</small>}
     <button className="ga-primary" onClick={()=>open('home')}>홈으로</button>
   </>}
   </div>}
 </div>
}
