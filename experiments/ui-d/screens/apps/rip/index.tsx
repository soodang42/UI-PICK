import {useEffect,useState} from 'react'
import {ArrowLeft,ArrowRight,AudioLines,Check,ChevronRight,Disc3,FolderOpen,Minus,Pause,Play,Plus,RotateCcw,SlidersHorizontal,Square} from 'lucide-react'
import {MyEntry} from '../../account'
import {useAppNav} from '../../AppNav'
import {Art,Wave} from './Art'
import './rip.css'
export {Art}

const shared={font:'Pretendard, sans-serif',duration:'200ms',gap:'16px'}
const steps=['LP 녹음','곡 구분','잡음 제거','음원 변환']
const flow=[...steps,'곡 목록 확인','변환 보관함','다른 면 변환']
export const specs=[
 {id:'sj-rip-01',title:'나의 턴테이블',action:'LP 한 면을 변환하며 남은 시간 확인하기',layout:'오렌지색 턴테이블과 단계 표시등',nav:'턴테이블과 보관함',steps:flow,theme:{...shared,bg:'#F8F4EB',surface:'#FFFEFA',ink:'#2F241F',muted:'#776156',line:'#E6DACF',accent:'#BF4119',onAccent:'#FFFFFF',radius:'18px'}},
 {id:'sj-rip-02',title:'파형 편집실',action:'파형을 보며 노래의 시작 시각 맞추기',layout:'스테레오 파형과 작업별 진행 상태',nav:'편집실과 곡 구간',steps:flow,theme:{...shared,bg:'#101316',surface:'#1B2125',ink:'#F5F8F8',muted:'#A7B5BA',line:'#343E42',accent:'#D2FF55',onAccent:'#141D09',radius:'10px'}},
 {id:'sj-rip-03',title:'음반 기록실',action:'변환한 LP의 곡 목록과 재생 시간 확인하기',layout:'인쇄한 재킷과 곡 순서표',nav:'음반과 변환 기록',steps:flow,theme:{...shared,bg:'#F8F6ED',surface:'#FFFFFF',ink:'#142D59',muted:'#526281',line:'#D3D7D8',accent:'#1645A2',onAccent:'#FFFFFF',radius:'5px'}}
]

const album='여름의 조각',artist='서하 트리오'
const catalog=[
 {titles:['물결 사이로','오후 네 시','바다의 우편함','여름의 끝'],points:[0,243,523,765,1080]},
 {titles:['유리창 너머','해질 무렵','산책하는 달','다시 만날 바다'],points:[0,276,542,783,1032]}
]
const fmt=(s:number)=>[Math.floor(s/60),Math.floor(s%60)].map(n=>String(n).padStart(2,'0')).join(':')
const mark=(i:number)=>'AB'[i]+'면'
const confirmAt=7,finishAt=14
const stageAt=(t:number)=>t<4?0:t<=confirmAt?1:t<11?2:t<finishAt?3:4
type Page='home'|'edit'|'record'|'reset'

export default function App({variant:v,os}:{variant:number,os:'ios'|'android',slot:any}){
 const [page,go]=useState<Page>('home')
 const [side,select]=useState(0)
 const [discs,setDiscs]=useState(()=>catalog.map((x,i)=>({...x,time:i?0:confirmAt})))
 const [running,run]=useState(false)
 const [draft,edit]=useState(catalog[0])
 const [track,pick]=useState(1)
 const disc=discs[side],{time,titles,points}=disc
 const total=points.at(-1)!,stage=stageAt(time),done=stage===4,review=time===confirmAt
 const percent=Math.floor(100*time/finishAt)
 const left=Math.ceil(finishAt-time),sideName=mark(side),other=1-side
 const saved=discs.filter(x=>x.time===finishAt)
 const status=done?'변환 완료':review?'곡 구간 확인':!time?'녹음 준비':!running?'일시정지':steps[stage]+' 중'
 const detail=done?'4곡 · FLAC · '+fmt(total):review?'4곡 감지 · 변환 약 7초':time===0?'33⅓ RPM · 스테레오':'약 '+left+'초 남음'
 const change=(t:number)=>{
  setDiscs(prev=>prev.map((d,i)=>i===side?{...d,time:t}:d))
  run(t!==confirmAt&&t!==finishAt)
 }
 useEffect(()=>{
  if(!running)return
  const timer=window.setTimeout(()=>change(Math.min(finishAt,time+.25)),250)
  return ()=>window.clearTimeout(timer)
 },[running,time,side])
 const open=(i:number)=>{
  if(side!==i)run(false)
  select(i);go('home')
 }
 const editor=(index=1)=>{
  run(false);edit({titles,points});pick(index);go('edit')
 }
 const updates=draft.titles.every(t=>t.trim().length>0)
 const apply=()=>{
  const changed=draft.points.some((p,i)=>p!==points[i])
  setDiscs(prev=>prev.map((d,i)=>i===side?{...d,points:draft.points,titles:draft.titles.map(t=>t.trim()),time:changed&&time>confirmAt?confirmAt:time}:d))
  go('home')
 }
 const shift=(s:number)=>edit({...draft,points:draft.points.map((p,i)=>i===track?p+s:p)})
 const home=()=>go('home')
 const reset=()=>{run(false);go('reset')}
 const start=()=>running?run(false):change(review?confirmAt+.25:time||.25)
 useAppNav({
  visible:page==='home'||page==='record',home:['턴테이블','편집실','음반'][v],onHome:home,
  tabs:[
   {label:'곡 구간',icon:'tune',go:()=>editor()},
   {label:'보관함',icon:'folder',active:page==='record',record:true,go:()=>go('record')}
  ],
  search:{hint:'음반, 가수, 곡 이름',items:discs.flatMap((d,i)=>[
   {title:album+' · '+mark(i),detail:artist+' · '+fmt(d.points.at(-1)!),go:()=>open(i)},
   ...d.titles.map((t,k)=>({title:t,detail:mark(i)+' · '+fmt(d.points[k])+' – '+fmt(d.points[k+1]),keywords:artist+' '+album,
    go:()=>{run(false);select(i);edit({titles:d.titles,points:d.points});pick(k);go('edit')}}))
  ])}
 })
 const mast=<header className="rip-mast">
  <b>{v===0?<><Disc3 size={25}/>소리판</>:v===1?<><AudioLines size={25}/>CUTLINE</>:<>Marée</>}</b>
  <span>LP 변환 체험</span><MyEntry/>
 </header>
 const sub=(title:string)=><header className="rip-sub"><button data-qa="back" aria-label="이전 화면" onClick={home}><ArrowLeft size={22}/></button>{title}</header>
 const art=<div className="rip-art"><Art v={v} side={'AB'[side]} spin={running}/></div>
 const label=<div className="rip-album">
  <h1>{album}</h1>
  <p>{artist}　·　{sideName}　·　{fmt(total)}</p>
 </div>
 const trail=<ol className="rip-steps" aria-label="LP 변환 단계">
  {steps.map((step,i)=>{
   const active=stage===i,complete=stage>i
   const state=complete?'완료':active?review?'확인 필요':!time?'준비':running?'진행 중':'일시정지':'대기'
   return <li key={step} aria-label={step+' '+state} aria-current={active?'step':undefined} data-state={complete?'done':active?'now':'next'}>
    <i>{complete?<Check size={14} strokeWidth={3}/>:v===1?'0'+(i+1):i+1}</i>
    <b>{step}</b>{v===1&&!done&&<span>{state}</span>}
   </li>
  })}
 </ol>
 const progress=<div className="rip-meter" role="progressbar" aria-label="전체 변환 진행률" aria-valuenow={percent}>
  <i style={{width:percent+'%'}}/>
 </div>
 const statusRow=<div className="rip-status">
  <div><h2 aria-live="polite">{status}</h2><p>{detail}</p></div>
  <strong>{percent}<em>%</em></strong>
 </div>
 const tracks=<div className="rip-tracks" data-qa="tracks">
  {titles.map((title,i)=><button key={i} onClick={()=>editor(i)}>
   <span>{'AB'[side]}{i+1}</span><b>{title}</b>
   {done&&<small>{fmt(points[i])} – {fmt(points[i+1])}</small>}
   <time>{fmt(points[i+1]-points[i])}</time><ChevronRight size={15}/>
  </button>)}
 </div>
 const controls=<footer>
  {done?<><button className="rip-secondary" data-qa="record" onClick={()=>go('record')}><FolderOpen size={18}/>보관함</button>
   <button className="rip-primary" data-qa="next" onClick={()=>open(other)}>{mark(other)} {discs[other].time===finishAt?'결과 보기':discs[other].time?'이어가기':'변환 준비'}<ArrowRight size={18}/></button></>:
   <><button className="rip-secondary" data-qa={review||!time?'edit':'stop'} onClick={()=>review||!time?editor():reset()}>
    {review||!time?<><SlidersHorizontal size={17}/>구간 수정</>:<><Square size={13} fill="currentColor"/>중단</>}
   </button>
   <button className="rip-primary" data-qa={running?'pause':'start'} onClick={start}>
    {running?<><Pause size={16} fill="currentColor"/>일시정지</>:review?<>4곡 변환하기<ArrowRight size={18}/></>:<><Play size={16} fill="currentColor"/>{time?'이어서 변환':sideName+' 녹음 시작'}</>}
   </button></>}
 </footer>
 const wave=<div className="rip-wave">
  <div className="rip-row"><b>{album}　·　{sideName}</b><small>24 BIT　48 kHz</small></div>
  <Wave points={points} position={time/finishAt}/>
 </div>
 return <div className={'rip-app rip-v'+v} data-system={os}>
  <div className={'rip-body rip-'+page} key={page+side+done}>
   {page==='home'&&<>
    {mast}
    {done?<div className="rip-result" data-qa="result">
     <div className="rip-success"><Check size={17} strokeWidth={3}/>변환 완료 · 보관함에 저장됨</div>
     <div className="rip-finished"><div>{v===1?<Wave points={points} position={1}/>:<Art v={v} side={'AB'[side]}/>}</div>{label}</div>
     {trail}
     <div className="rip-row"><h2>변환된 곡 4개</h2><small>FLAC · 24 bit</small></div>
     {tracks}
     <button className="rip-retry" data-qa="retry" onClick={reset}><RotateCcw size={15}/>{sideName} 다시 녹음</button>
    </div>:v===0?<>
      {label}{art}
      <div className="rip-card">{statusRow}{progress}{trail}</div>
    </>:v===1?<>
     {statusRow}{progress}{wave}{trail}
    </>:<>
     {art}{label}
     <div className="rip-sheet">
      <div className="rip-row"><h2 aria-live="polite">{status} · {percent}%</h2><small>{detail}</small></div>
      {progress}{trail}
     </div>
     {tracks}
    </>}
    {controls}
   </>}
   {page==='edit'&&<>
    {sub('곡 구간 편집')}
    <div className="rip-row"><h2>{album} · {sideName}</h2><small>4곡 · {fmt(total)}</small></div>
    <div className="rip-editor-wave"><Wave points={draft.points} position={draft.points[track]/total}/></div>
    <div className="rip-choose">{draft.titles.map((t,i)=><button key={i} aria-pressed={track===i} onClick={()=>pick(i)}>{'AB'[side]}{i+1}<time>{fmt(draft.points[i])}</time></button>)}</div>
    <label className="rip-title">곡 이름
     <input maxLength={24} value={draft.titles[track]} onChange={e=>edit({...draft,titles:draft.titles.map((t,i)=>i===track?e.target.value:t)})}/>
    </label>
    <div className="rip-row"><b>시작 시각</b><small>길이 {fmt(draft.points[track+1]-draft.points[track])}</small></div>
    <div className="rip-shift">
     <button aria-label="1초 앞당기기" disabled={!track||draft.points[track]<=draft.points[track-1]+1} onClick={()=>shift(-1)}><Minus size={18}/></button>
     <strong>{fmt(draft.points[track])}</strong>
     <button aria-label="1초 늦추기" disabled={!track||draft.points[track]>=draft.points[track+1]-1} onClick={()=>shift(1)}><Plus size={18}/></button>
    </div>
    <p>{!updates?'빈 곡 이름을 입력해 주세요.':!track?'첫 곡은 녹음 시작 시각에 고정돼요.':time>confirmAt?'구간을 바꾸면 새 경계에 맞춰 다시 변환해야 해요.':'시작 시각을 바꾸면 앞 곡의 끝도 함께 바뀌어요.'}</p>
    <footer><button className="rip-primary" disabled={!updates} data-qa="apply" onClick={apply}><Check size={19}/>변경 적용</button></footer>
   </>}
   {page==='reset'&&<>
    {sub('녹음 다시 시작')}
    <div className="rip-message"><RotateCcw size={40}/><h1>{sideName}을 다시 녹음할까요?</h1>
     <p>이 면의 {done?'변환 결과':'진행 상황'}와 수정한 구간을 지우고 처음부터 시작해요. {mark(other)}은 그대로 유지돼요.</p></div>
    <footer><button className="rip-secondary" data-qa="cancel" onClick={home}>취소</button>
     <button className="rip-primary" data-qa="restart" onClick={()=>{setDiscs(prev=>prev.map((d,i)=>i===side?{...catalog[i],time:.25}:d));run(true);home()}}>다시 녹음</button>
    </footer>
   </>}
   {page==='record'&&<>
    {sub('변환 보관함')}
    <h1>{saved.length*4}곡 보관 중</h1>
    <p>이 체험에서 변환을 마친 곡이 자동으로 저장돼요.</p>
    {discs.map((d,i)=><button key={i} className="rip-item" data-qa={'side'+i} onClick={()=>open(i)}>
     <div><Art v={2} side={'AB'[i]}/></div>
     <span><b>{album} · {mark(i)}</b><small>{d.time===finishAt?'완료 · 4곡':!d.time?'녹음 전':d.time===confirmAt?'곡 구간 확인':side===i&&running?'변환 중':'일시정지'} · {fmt(d.points.at(-1)!)}</small></span><ChevronRight size={19}/>
    </button>)}
    <footer><button className="rip-primary" data-qa="home" onClick={home}>{sideName} {done?'결과':'작업'} 보기<ArrowRight size={18}/></button></footer>
   </>}
  </div>
 </div>
}
