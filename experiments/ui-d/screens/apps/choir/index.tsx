import {FlowLink} from '../../account'
import {useAppNav} from '../../AppNav'
import {useState,useRef,useEffect} from 'react'
import {ArrowLeft,ArrowRight,CalendarCheck,Check,ChevronRight,History,Music2,Pause,Play,RotateCcw,Users} from 'lucide-react'
import {MyEntry} from '../../account'
import {Art,Staff,hues} from './Art'
import './choir.css'
export {Art}
const shared={font:'Pretendard, sans-serif',duration:'215ms',gap:'16px'}
const steps=['성부 안내','연습곡 선택','파트 재생','진도 저장','합주 투표','출석','연습 일지']
export const specs=[
 {id:'sj-choir-01',title:'한 소절씩',action:'오늘의 악보를 바로 연습하기',layout:'석양의 악보와 오늘의 소절',nav:'추천곡과 단체 연습',steps:['오늘의 곡',...steps],theme:{...shared,bg:'#FBF6E8',surface:'#FFFDF6',ink:'#3C2724',muted:'#755950',line:'#E8DCCB',accent:'#973C28',onAccent:'#FFFFFF',radius:'15px'}},
 {id:'sj-choir-02',title:'보이스 믹서',action:'성부를 선택하고 내 목소리만 듣기',layout:'네 가지 파형과 성부별 진도표',nav:'성부 선택과 재생',steps:['목소리 선택',...steps],theme:{...shared,bg:'#131827',surface:'#21293E',ink:'#FFFFFF',muted:'#ADBBD1',line:'#34415D',accent:'#BCB6FF',onAccent:'#181629',radius:'14px'}},
 {id:'sj-choir-03',title:'동네 합창 모임',action:'출석과 다음 연습 가능 시간 고르기',layout:'세 단원의 삽화와 합창단 달력',nav:'연습실과 개인 연습',steps:['모임 일정',...steps],theme:{...shared,bg:'#F9E4CD',surface:'#FFF9EF',ink:'#23382F',muted:'#5A645A',line:'#E6D2BC',accent:'#155545',onAccent:'#FFFFFF',radius:'23px'}}
]
const voices=[
 {name:'소프라노',zone:'높은 선율',hint:'맑은 윗소리로 주선율을 이어 가요.'},
 {name:'알토',zone:'중간 선율',hint:'윗소리 아래에서 부드럽게 화음을 채워요.'},
 {name:'테너',zone:'높은 남성 성부',hint:'멜로디에 응답하는 또 하나의 선을 만들어요.'},
 {name:'베이스',zone:'낮은 선율',hint:'낮은 음으로 전체 화음의 중심을 잡아요.'}
]
const songs=[
 {name:'저녁의 노래',line:'창밖에 노을이 져요',bpm:80,notes:[3,4,5,7,6,4,3,2]},
 {name:'푸른 가지',line:'작은 새 날아오르네',bpm:96,notes:[0,2,4,6,7,4,3,2]},
 {name:'봄이 오는 길',line:'봄바람 불어와 안녕',bpm:72,notes:[5,4,2,1,3,2,1,0]}
]
const sessions=['6.12 금　19:00','6.13 토　14:00','6.14 일　10:30']
const notesFor=(song:number,voice:number)=>songs[song].notes.map(x=>Math.max(0,Math.min(7,voice===0?x:voice===1?Math.floor(x*.7)+1:voice===2?7-Math.abs(x-4):Math.floor(x*.5))))
type Page='home'|'practice'|'group'|'vote'|'record'|'choose'
const names={home:'',practice:'파트 연습',group:'합창단 일정',vote:'다음 합주 투표',record:'연습 일지',choose:'성부 선택'}
export default function App({variant:v,os}:{variant:number,os:'ios'|'android',slot:any}){
 const [page,go]=useState<Page>('home'),[voice,V]=useState(v===1?1:0),[song,S]=useState(0)
 const [done,D]=useState<number[]>([]),[votes,B]=useState<number[]>([]),[draft,T]=useState<number[]>([]),[attended,A]=useState(false)
 const [beat,H]=useState(-1),[playing,P]=useState(false),[mix,M]=useState(false),[slow,L]=useState(false)
 const audio=useRef<AudioContext|null>(null)
 const entry=voice*3+song,learned=done.includes(entry),count=(i:number)=>done.filter(n=>Math.floor(n/3)===i).length
 const part=voices[voice],music=songs[song],tempo=slow?Math.floor(music.bpm*.75):music.bpm
 const stop=()=>{P(false);H(-1)}
 const goto=(next:Page)=>{stop();go(next)}
 const back=()=>goto(page==='choose'?'practice':page==='vote'?'group':'home')
 const vote=()=>{T(votes);goto('vote')}
 const start=()=>goto(v===2?'group':'practice')
 const toggle=()=>{
  if(playing){P(false);return}
  if(!audio.current&&window.AudioContext)audio.current=new AudioContext()
  void audio.current?.resume().catch(()=>{})
  H(beat<0||beat===7?0:beat);P(true)
 }
 useEffect(()=>()=>{void audio.current?.close()},[])
 useEffect(()=>{
  if(!playing)return
  const a=audio.current,duration=60/tempo
  const bus=a?.createGain()
  if(a&&bus){
   bus.gain.value=.08;bus.connect(a.destination)
   for(let j=0;j<4;j++)if(mix||voice===j){
    const osc=a.createOscillator(),vol=a.createGain(),now=a.currentTime,n=notesFor(song,j)[beat]
    osc.frequency.value=[329.63,246.94,164.81,110][j]*2**([0,2,4,5,7,9,11,12][n]/12)
    vol.gain.setValueAtTime(.001,now);vol.gain.linearRampToValueAtTime(j===voice?.9:.27,now+.06);vol.gain.exponentialRampToValueAtTime(.001,now+duration*.96)
    osc.connect(vol);vol.connect(bus);osc.start();osc.stop(now+duration)
   }
  }
  const handle=window.setTimeout(()=>beat===7?P(false):H(beat+1),duration*1000)
  return()=>{clearTimeout(handle);bus?.disconnect()}
 },[playing,mix,song,voice,beat,tempo])
 useAppNav({
   visible:['home','record','group'].includes(page),home:['연습실','파트','합창단'][v],onHome:()=>goto('home'),
   tabs:[
     v===2?{label:'연습실',icon:'music',go:()=>goto('practice')}:{label:'합주 일정',icon:'calendar',active:page==='group',go:()=>goto('group')},
     {label:'연습 일지',icon:'history',active:page==='record',go:()=>goto('record')}
   ],
   search:{hint:'곡 이름, 가사, 성부',items:[
     ...songs.map((s,i)=>({preview:()=><span className="an-nr">{s.bpm}<small>BPM</small></span>,title:s.name,detail:s.line+' · '+s.bpm+' BPM',go:()=>{S(i);goto('practice')}})),
     ...voices.map((x,i)=>({title:x.name,detail:x.zone,keywords:x.hint,go:()=>{V(i);goto('practice')}}))
   ]}
 })
 const group=<button className="chr-group" data-qa="group" onClick={()=>goto('group')}>
  <i><CalendarCheck size={22}/></i><span><b>합창단 일정</b><small>{attended?'출석 완료':'오늘 오후 7시'} · {votes.length?'투표 완료':'다음 합주 투표'}</small></span><ChevronRight size={18}/>
 </button>
 const lesson=<button className="chr-group" data-qa="practice" onClick={()=>goto('practice')}>
  <i><Music2 size={21}/></i><span><b>{part.name} 연습</b><small>{music.name} · {count(voice)} / 3곡 완료</small></span><ChevronRight size={18}/>
 </button>
 const mast=<header><b><Music2 size={23}/>{['온음','VOX.','한마음 합창단'][v]}</b>
  <aside><button data-my-record="" onClick={()=>goto('record')}><History size={17}/>일지</button><MyEntry/></aside></header>
 const tracks=(all=false)=><div className="chr-parts">{voices.map((x,i)=><button key={i} aria-pressed={voice===i} onClick={()=>V(i)}>
  <i style={{background:hues[i]}}>{'SATB'[i]}</i><span><b>{x.name}</b><small>{all?x.hint:x.zone}</small></span>
  {voice===i?<Check size={18}/>:<small>{count(i)}/3</small>}</button>)}</div>
 return <div className={'chr-app chr-v'+v} data-system={os}><div className="chr-body" key={page}>
 {page==='home'?<>
  {mast}
  {v===0?<><div className="chr-land"><Art v={0}/><div><small>오늘의 연습곡　·　0{song+1}</small><h1>{music.name}</h1></div></div>
   <div className="chr-row"><h2>{part.name} 악보</h2><small>♩ = {music.bpm}</small></div>
   <div className="chr-score"><Staff notes={notesFor(song,voice)}/></div>
   {group}
  </>:v===1?<><div className="chr-row"><h1>나의 파트</h1><small>진도　{done.length} / 12</small></div>
   <div className="chr-wave"><Art v={1}/></div>
   {tracks()}{group}
  </>:<>
   <div className="chr-chorus"><Art v={2}/></div>
   <div className="chr-panel"><div className="chr-row"><h2>오늘 저녁 합주</h2><b>{attended?'출석 완료':'19:00'}</b></div><p>6월 5일 금요일　·　음악실 2</p>
    <div className="chr-row"><span className="chr-people"><i>선</i><i>민</i><i>유</i>　{attended?14:13}명 출석</span>
     <button className="chr-link" onClick={vote}>{votes.length?'투표 수정':'다음 합주 투표'}<ChevronRight size={16}/></button>
    </div>
   </div>
   {lesson}
  </>}
  <footer><button data-qa="start" className="chr-main" onClick={start}>{v===2?'출석과 일정 확인':v===1?part.name+' 연습하기':'첫 소절 연습하기'}<ArrowRight size={17}/></button></footer>
 </>:<>
 <header className="chr-nav"><button data-qa="back" aria-label="이전 화면" onClick={back}><ArrowLeft size={21}/></button><b>{names[page]}</b></header>
 {page==='choose'&&<>
  <h1>어느 목소리인가요?</h1><p>각 성부의 역할을 확인하고 연습할 파트를 골라요.</p>
  {tracks(true)}<footer><button data-qa="part" className="chr-main" onClick={back}>{part.name}로 연습</button></footer>
 </>}
 {page==='practice'&&<>
  <div className="chr-row"><h1>{part.name}</h1><button className="chr-link" data-qa="choose" onClick={()=>goto('choose')}>파트 안내<ChevronRight size={16}/></button></div>
  <p>{part.hint}</p>
  <div className="chr-pick">{songs.map((x,i)=><button key={i} aria-pressed={song===i} onClick={()=>{stop();S(i)}}>{x.name}</button>)}</div>
  <div className="chr-panel chr-score">
   <div className="chr-row"><small>연습용 8음　·　{tempo} BPM</small><small>{Math.max(0,beat+1)}/8</small></div>
   <Staff notes={notesFor(song,voice)} active={beat}/>
   <div className="chr-lyrics">{music.line.replaceAll(' ','').split('').map((s,i)=><button key={i} aria-pressed={beat===i} onClick={()=>H(i)}>{s}</button>)}</div>
  </div>
  <div className="chr-controls">
   <button aria-pressed={slow} onClick={()=>L(!slow)}>{slow?'0.75배':'1배속'}</button>
   <button className="chr-play" data-qa="play" aria-label={playing?'정지':'재생'} onClick={toggle}>{playing?<Pause fill="currentColor"/>:<Play fill="currentColor"/>}</button>
   <button aria-label="처음으로" onClick={stop}><RotateCcw size={19}/></button>
  </div>
  <div className="chr-pick"><button aria-pressed={!mix} onClick={()=>M(false)}>내 파트만</button><button aria-pressed={mix} onClick={()=>M(true)}>전체 합창</button></div>
  <p>가사를 누르면 그 음부터 들어요. 간단한 연습용 전자음으로 들려드려요.</p>
  <footer><button data-qa="save" className="chr-main" onClick={()=>{D(learned?done.filter(i=>i!==entry):[entry,...done]);goto('record')}}>{learned?'연습 완료 취소':'연습 완료 기록'}</button></footer>
 </>}
 {page==='group'&&<>
  <h1>6월 합창 연습</h1>
  <div className="chr-panel"><small>오늘　·　6월 5일 금요일</small><h2>19:00　음악실 2</h2>
   <p>저녁의 노래와 푸른 가지를 함께 맞춰 봐요.</p>
   <div className="chr-row"><b>출석 {attended?14:13} / 20명</b><button className="chr-link" data-qa="attend" aria-pressed={attended} onClick={()=>A(!attended)}>{attended?'출석 취소':'출석하기'}</button></div></div>
  <button className="chr-group" onClick={vote} data-qa="vote"><i><Users size={21}/></i><span><b>다음 합주 투표</b><small>{votes.length?votes.length+'개 일정 선택':'가능한 시간을 모두 골라요'}</small></span><ChevronRight size={18}/></button>
  {votes.map(k=><div key={k} className="chr-row"><Check size={16}/>{sessions[k]}</div>)}
  <FlowLink to="talk" label="합창단 대화방" subject="한마음 합창단"/>
  {lesson}<p>출석과 투표는 단원들에게 전송되지 않아요.</p>
  <footer><button data-qa="home" className="chr-main" onClick={()=>goto('home')}>홈으로</button></footer>
 </>}
 {page==='vote'&&<>
  <h1>언제 모이면 좋을까요?</h1><p>가능한 날을 모두 선택하세요. 전부 해제하면 투표를 취소해요.</p>
  <div className="chr-votes">{sessions.map((s,k)=>{
   const yes=draft.includes(k),n=[8,11,7][k]+Number(yes)
   return <button key={s} aria-pressed={yes} onClick={()=>T(yes?draft.filter(i=>i!==k):[...draft,k])}><div className="chr-row"><b>{s}</b><span>{n}명 {yes&&'✓'}</span></div><i><b style={{width:n*5+'%'}}/></i></button>
  })}</div>
  <footer><button disabled={!votes.length&&!draft.length} className="chr-main" data-qa="submit" onClick={()=>{B(draft);back()}}>{draft.length?draft.length+'개 일정으로 투표':'투표 취소'}</button></footer>
 </>}
 {page==='record'&&<>
  <h1>완료한 연습 {done.length} / 12</h1><p>파트와 곡별로 연습한 기록이에요.</p>
  {done.length?done.map(n=><button className="chr-group" key={n} onClick={()=>{V(Math.floor(n/3));S(n%3);goto('practice')}}><i><Check size={18}/></i><span>{voices[Math.floor(n/3)].name} · {songs[n%3].name}</span><ChevronRight size={18}/></button>):lesson}
  {group}
  <FlowLink to="taskNew" label="다음 연습 일정 잡기" subject={part.name+' · '+music.name+' 연습'}/>
  <footer><button data-qa="home" className="chr-main" onClick={()=>goto('home')}>홈으로</button></footer>
 </>}
 </>}
 </div></div>
}
