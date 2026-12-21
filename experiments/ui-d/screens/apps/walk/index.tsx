import {FlowLink} from '../../account'
import {useAppNav} from '../../AppNav'
import {MyEntry} from '../../account'
import {useState,useEffect,useRef,type CSSProperties} from 'react'
import {PawPrint,History,ArrowUpRight,ArrowRight,Check,ChevronRight,ChevronLeft,Footprints,MapPin,MapPinned,MapPinOff,Route,Timer,NotebookPen,Sun,Moon,CloudSun,UserRound,ShieldCheck,LockKeyhole,Send} from 'lucide-react'
import d0 from '../../assets/dog0.webp'
import d1 from '../../assets/dog1.webp'
import d2 from '../../assets/dog2.webp'
import d3 from '../../assets/dog3.webp'
import {Park} from './map'
import './walk.css'

const common={font:'Pretendard, sans-serif',gap:'16px',duration:'210ms'}
const flow=['교대자 확인','위치 공개 범위','산책 메모','인계 기록과 취소']
export const specs=[
 {id:'sj-walk-01',title:'토리의 산책첩',action:'오늘의 산책 사진과 메모 넘기기',layout:'사진첩과 오늘의 산책 통계',nav:'사진 선택과 기록장',
  theme:{...common,bg:'#fff7e4',surface:'#fffdf8',ink:'#42261b',muted:'#815f4c',accent:'#bd421e',onAccent:'#fffaf0',line:'#eadfca',radius:'20px'},steps:['산책 사진 선택',...flow]},
 {id:'sj-walk-02',title:'발자국 지도',action:'지도에서 다음 사람이 볼 범위 확인하기',layout:'놀이터를 지나는 산책 경로와 공개 범위 패널',nav:'지도 위 조작과 하단 요약',
  theme:{...common,bg:'#dcecae',surface:'#fffef4',ink:'#303d20',muted:'#5c6d44',accent:'#be4b16',onAccent:'#fffef4',line:'#c8dbad',radius:'18px'},steps:['내 경로 확인',...flow]},
 {id:'sj-walk-03',title:'우리집 교대표',action:'다음 산책을 맡을 사람부터 정하기',layout:'아침·오후·저녁 산책 시간표',nav:'시간대 선택과 담당자 변경',
  theme:{...common,bg:'#f8faff',surface:'#ffffff',ink:'#162e5b',muted:'#5b6884',accent:'#2552cb',onAccent:'#ffffff',line:'#dbe3ef',radius:'14px'},steps:['교대 일정',...flow]},
]
const album=[d0,d1,d2,d3]
const labels=['공원 입구','잔디밭 달리기','함께 걷기','쉬는 시간']
const names=['서현','정민','아빠']
const range=[
 {label:'위치 숨기기',detail:'시간, 거리, 사진과 메모만 보여요.',icon:MapPinOff},
 {label:'공원 이름만',detail:'솔빛공원이라는 장소만 알려 줘요.',icon:MapPinned},
 {label:'산책 경로까지',detail:'출발·도착 지점과 걸어온 길이 보여요.',icon:Route},
]
type Entry={person:string,access:number,note:string,src:number,when:string}
const sample:Entry={person:'나',access:0,note:'아침 사료 잘 먹었어요. 물통 챙겼어요.',src:2,when:'오전 8:00'}
const suggestions=['물 마셨어요','배변했어요','왼발 확인해 주세요']

export default function App({variant:v,os}:{variant:number,os:'ios'|'android',slot:any}){
 const t=specs[v].theme
 const style=Object.fromEntries(Object.entries(t).map(([k,c])=>['--wo-'+k,c])) as CSSProperties
 const [view,open]=useState<'home'|'write'|'history'|'route'|'entry'>('home')
 const [person,setPerson]=useState(names[0])
 const [access,setAccess]=useState(0)
 const [photo,pick]=useState(0)
 const [note,edit]=useState('')
 const [details,setDetails]=useState<Entry>(sample)
 const [saved,save]=useState<Entry|null>(null)
 const [removing,remove]=useState(false)
 const ref=useRef<HTMLDivElement>(null)
 const next=saved?.person||person
 const Access=range[access].icon
 function detail(e:Entry){setDetails(e);open('entry')}
 function start(){if(saved)detail(saved);else open('write')}
 function send(){
   const e={person,access,note:note.trim(),src:photo,when:'오후 2:15'}
   save(e)
   detail(e)
 }
 useEffect(()=>{ref.current?.scrollTo(0,0);remove(false)},[view])
 const profileStyle=v===1?{background:'#fffdf4ed'}:undefined
 useAppNav({visible:['home','history','route'].includes(view)&&!removing,home:['산책','지도','교대'][v],onHome:()=>open('home'),
  tabs:[{label:'산책길',icon:'map',go:()=>open('route'),active:view==='route'},{label:'인계 일지',icon:'log',go:()=>open('history'),active:view==='history'}],
  search:{hint:'산책한 사람, 인계 메모',items:[...(saved?[saved]:[]),sample].map(e=>({preview:()=><img src={album[e.src]} alt=""/>,title:(e===sample?'정민':'나')+' → '+e.person+' · '+e.when,detail:e.note||labels[e.src],go:()=>detail(e)}))}})
 const log=<button data-my-record="" className="wo-log" aria-label="인계 기록" onClick={()=>open('history')}><History size={20}/>{v!==1&&'인계 기록'}</button>
 const cta=<button className="wo-main" data-qa="start" onClick={start}>
   {v===0?<NotebookPen size={19}/>:null}
   {saved?'인계 내용 보기':v===0?'인계장 쓰기':v===1?'위치 공개 범위 정하기':'다음 산책 맡기기'}
   {v===2?<ArrowUpRight/>:v===1?<ArrowRight size={20}/>:null}
 </button>
 const stats=<div className="wo-stats">
   <span><i><Timer size={16}/>산책 시간</i><b>32<small>분</small></b></span>
   <span><i><Route size={16}/>이동 거리</i><b>2.1<small>km</small></b></span>
   <span><i><Footprints size={16}/>걸음 수</i><b>3,284<small>걸음</small></b></span>
 </div>
 const gallery=<div className="wo-album">{album.map((src,i)=><button key={i} aria-label={labels[i]} aria-pressed={photo===i} onClick={()=>pick(i)}>
   <img src={src} alt=""/>{photo===i&&<span><Check size={13} strokeWidth={3}/></span>}
 </button>)}</div>
 const heading=view==='write'?'산책 인계':view==='route'?'내 산책 경로':view==='history'?'인계 기록':saved===details?'인계 완료':'지난 인계'
 const accessInfo=(e:Entry)=>e.access===0?'위치 비공개':e.access===1?'솔빛공원':'솔빛공원 · 전체 경로'
 return <div className={'wo-root wo-v'+v} style={style} ref={ref} data-os={os}>
  {view==='home'?(v===0?<div className="wo-book">
    <div className="wo-line"><strong><PawPrint fill="currentColor" size={22}/> 산책첩</strong><span style={{display:'inline-flex',alignItems:'center',gap:11}}>{log}<MyEntry style={profileStyle}/></span></div>
    <div className="wo-print">
      <img key={photo} src={album[photo]} alt={'토리의 '+labels[photo]}/>
      <div className="wo-sticker"><PawPrint size={22} fill="currentColor"/>TORI</div>
      <span>토리와 오후 산책 <i>14:15 – 14:47</i></span>
    </div>
    {gallery}{stats}
    <button className="wo-recipient" onClick={start}><span><UserRound size={19}/></span>
      <b>다음 산책은 {next}<small>저녁 7시 · {saved?'인계 완료':range[access].label}</small></b>
      <ChevronRight size={19}/></button>
    {cta}
   </div>:v===1?<div className="wo-mapview">
    <div className="wo-mapbox">
      <Park precise/>
      <div className="wo-line"><div><Route size={18}/> 내 산책 경로</div><span style={{display:'inline-flex',alignItems:'center',gap:11}}>{log}<MyEntry style={profileStyle}/></span></div>
      <span className="wo-lock"><LockKeyhole size={14}/> 나만 보는 지도</span>
    </div>
    <div className="wo-drawer">
      <div className="wo-line"><strong>솔빛공원 산책</strong><span>오후 2:15</span></div>
      {stats}
      <div className="wo-privacy"><Access size={21}/><div><small>{next}에게 보이는 위치</small><b>{range[access].label}</b></div></div>
      {cta}
    </div>
   </div>:<div className="wo-plan">
     <div className="wo-line"><b>오늘의 교대</b><span style={{display:'inline-flex',alignItems:'center',gap:11}}>{log}<MyEntry style={profileStyle}/></span></div>
     <div className="wo-team"><strong>토리의 하루</strong><span>산책 2회 완료</span></div>
     <div className="wo-timeline">
       {[{key:'아침',when:'08:00',owner:'정민',icon:Sun,src:d2},{key:'오후',when:'14:15',owner:'나',icon:CloudSun,src:d1},{key:'저녁',when:'19:00',owner:next,icon:Moon,src:d3}].map(({key,when,owner,icon:Icon,src},i)=>
         <button key={key} className={'wo-stage wo-stage'+i} onClick={()=>i===0?detail(sample):i===1?open('route'):start()}>
           <span><i><Icon size={17}/></i><b>{when}</b></span>
           <div><img src={src} alt=""/><span><b>{key} · {owner}</b><small>{i===0?'인계 메모':i===1?'32분 · 2.1km':saved?'인계 완료':'교대 예정'}</small></span><ChevronRight size={18}/></div>
         </button>)}
     </div>
     <div className="wo-planfoot">
       <div className="wo-line"><b>저녁 산책 담당</b><span><Access size={15}/>{range[access].label}</span></div>
       <div className="wo-people">{names.map(n=><button key={n} disabled={!!saved&&n!==next} aria-pressed={n===next} onClick={()=>setPerson(n)}>{n===next&&<Check size={16}/>}{n}</button>)}</div>
       {cta}
     </div>
   </div>):<div className="wo-sub">
    <div className="wo-top"><button data-qa="back" aria-label="뒤로" onClick={()=>open('home')}><ChevronLeft size={24}/></button><b>{heading}</b></div>
    {view==='write'?<>
      <h3>저녁 7시, 누가 산책하나요?</h3>
      <div className="wo-people">{names.map(n=><button key={n} aria-pressed={person===n} onClick={()=>setPerson(n)}>{person===n&&<Check size={16}/>}{n}</button>)}</div>
      <h3>{person}에게 공유할 위치</h3>
      <div className="wo-scope">{range.map(({label,detail,icon:Icon},i)=><button key={label} data-wo="range" aria-pressed={access===i} onClick={()=>setAccess(i)}>
        <Icon size={20}/><span>{label}<small>{detail}</small></span>{access===i&&<Check size={18}/>}
      </button>)}</div>
      {access>0&&<div className="wo-mini"><Park precise={access===2}/></div>}
      <h3>사진과 메모</h3>{gallery}
      <textarea rows={3} value={note} aria-label="산책 메모" onChange={e=>edit(e.target.value)} placeholder="다음 산책에서 챙길 점을 적어 주세요."/>
      <div className="wo-tags">{suggestions.map(s=><button key={s} aria-pressed={note.includes(s)} onClick={()=>edit(note.includes(s)?note.replace(s,'').trim():[note.trim(),s].filter(Boolean).join(' '))}>{s}</button>)}</div>
      <small>가상 산책 기록으로 이 기기에서만 체험해요.</small>
      <button className="wo-main" data-wo="send" onClick={send}><Send size={18}/>{person}에게 인계하기</button>
    </>:view==='route'?<>
      <div className="wo-large"><Park precise/></div>{stats}<button className="wo-main" onClick={start}>{saved?'인계 내용 보기':'산책 인계하기'}</button>
    </>:view==='history'?<>
      <FlowLink to="teamInvite" label="산책 멤버 초대" subject="산책 인계"/><h3>오늘</h3>{[...(saved?[saved]:[]),sample].map(e=><button key={e.when} className="wo-record" onClick={()=>detail(e)}>
        <img src={album[e.src]} alt=""/><span>{e===sample?'정민':'나'} → {e.person}<small>{e.when} · {accessInfo(e)}</small></span><ChevronRight size={19}/>
      </button>)}
    </>:<>
      <div className="wo-summary"><ShieldCheck size={31}/><strong>{details===sample?'정민':'나'} → {details.person}</strong>
       <small>오늘 {details.when} · {details===sample?'아침':'오후'} 산책</small></div>
      <img className="wo-cover" src={album[details.src]} alt={labels[details.src]}/>
      <div className="wo-notes">
       <b>{details.access?<MapPin size={17}/>:<MapPinOff size={17}/>}{accessInfo(details)}</b>
       <small>{details===sample?'20분 · 1.2km':'32분 · 2.1km'} · {range[details.access].label}</small>
       {details.access>0&&<div className="wo-mini"><Park precise={details.access===2}/></div>}
       {details.note&&<p>{details.note}</p>}
      </div>
      {saved===details&&<small>이 기기의 인계 기록에 저장했어요.</small>}
      <FlowLink to="talk" label="인계 대화 열기" subject={(details===sample?'정민':details.person)+' · 산책 인계'}/>
      {saved===details&&removing?<div className="wo-people"><button onClick={()=>remove(false)}>유지</button><button data-wo="revoke" onClick={()=>{save(null);open('home')}}>인계 취소 확정</button></div>:<>
        <button className="wo-main" onClick={()=>open('home')}>홈으로</button>
        {saved===details&&<button className="wo-undo" onClick={()=>remove(true)}>인계 취소</button>}
      </>}
    </>}
   </div>}
 </div>
}
