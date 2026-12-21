import {FlowLink} from '../../account'
import {useAppNav} from '../../AppNav'
import {useEffect,useRef,useState} from 'react'
import {ArrowLeft,ArrowRight,Bookmark,ChevronRight,History,Minus,Music2,Pause,Play,Plus,Search,X} from 'lucide-react'
import {MyEntry} from '../../account'
import {Art} from './Art'
import './loop.css'
export {Art}
const shared={font:'Pretendard, sans-serif',gap:'14px',duration:'180ms'},steps=['속도와 박자','강조할 박 선택','연습','프리셋 저장','기록 불러오기']
export const specs=[
 {id:'sj-loop-01',title:'나무 박자기',action:'눈금으로 속도 조절',layout:'나무 메트로놈과 템포 다이얼',nav:'속도에서 연습으로',steps:['속도 선택',...steps],theme:{...shared,bg:'#F9EFD9',ink:'#39261D',surface:'#FFFBEE',muted:'#795D48',line:'#E5CBB1',accent:'#7A371C',onAccent:'#FFFFFF',radius:'14px'}},
 {id:'sj-loop-02',title:'맥박',action:'손으로 박자를 두드려 측정',layout:'발광 패드와 탭 간격 표시',nav:'탭 템포에서 재생으로',steps:['탭 템포',...steps],theme:{...shared,bg:'#191922',ink:'#F8FAFF',surface:'#262633',muted:'#C6C0D3',line:'#3A3746',accent:'#FF7367',onAccent:'#261923',radius:'25px'}},
 {id:'sj-loop-03',title:'연습 모음',action:'저장한 패턴을 찾아 바로 연주',layout:'드럼 삽화와 리듬별 색인',nav:'프리셋 선택',steps:['리듬 검색',...steps],theme:{...shared,bg:'#E6E9FC',ink:'#252549',surface:'#FFFFFF',muted:'#585E87',line:'#CFD4F4',accent:'#424DAC',onAccent:'#FFFFFF',radius:'16px'}}
]
type Tempo={title:string,bpm:number,beats:number,accent:number[]}
const presets:Tempo[]=[{title:'느린 발라드',bpm:72,beats:4,accent:[0]},{title:'세 박자 왈츠',bpm:90,beats:3,accent:[0]},{title:'밴드 리허설',bpm:116,beats:4,accent:[0,2]},{title:'빠른 스윙',bpm:144,beats:6,accent:[0,3]}]
const pages={home:'',run:'연습실',save:'프리셋 저장',list:'프리셋 모음',record:'연습 기록'}
const clamp=(n:number)=>Math.max(30,Math.min(240,Math.round(n)))
export default function App({variant:v,os}:{variant:number;os:'ios'|'android';slot:any}){
 const [page,go]=useState<keyof typeof pages>('home'),[cfg,C]=useState<Tempo>(presets[v]),[items,S]=useState(presets),[log,L]=useState<(Tempo&{total:number})[]>([])
 const [title,T]=useState(''),[query,Q]=useState(''),[playing,P]=useState(false),[beat,B]=useState(-1),[total,N]=useState(0),[taps,H]=useState<number[]>([])
 const a=useRef<AudioContext|null>(null),{bpm,beats,accent}=cfg
 const setBpm=(x:number)=>C({...cfg,bpm:clamp(x)})
 const tap=()=>{
  const t=performance.now(),next=[...taps.filter(x=>t-x<6000),t].slice(-6)
  H(next)
  if(next.length>=2)setBpm(60000*(next.length-1)/(t-next[0]))
 }
 const record=()=>{if(total>0)L([{...cfg,total},...log]);P(false);N(0);B(-1)}
 const run=(t:Tempo)=>{C(t);go('run');H([])}
 const toggle=()=>{
  if(!playing){if(!a.current&&window.AudioContext)a.current=new AudioContext();void a.current?.resume().catch(()=>{})}
  P(!playing)
 }
 useEffect(()=>()=>{void a.current?.close()},[])
 useEffect(()=>{
  if(!playing)return
  let pos=beat,start=performance.now(),handle=0
  const emit=()=>{
   pos=(pos+1)%beats
   B(pos);N(n=>n+1)
   const c=a.current
   if(c){
    const osc=c.createOscillator(),g=c.createGain(),t=c.currentTime,strong=accent.includes(pos)
    osc.frequency.value=strong?1380:850
    g.gain.setValueAtTime(strong?.105:.054,t);g.gain.exponentialRampToValueAtTime(.0001,t+.07)
    osc.connect(g);g.connect(c.destination);osc.start(t);osc.stop(t+.08)
   }
   start=Math.max(start+60000/bpm,performance.now()+32);handle=window.setTimeout(emit,start-performance.now())
  }
  emit();return()=>clearTimeout(handle)
 },[playing,bpm,beats,accent])
 const back=()=>{if(page==='run')record();go(page==='save'?'run':'home')}
 const accents=<div className="lpq-acc">{Array.from({length:beats},(_,j)=><button aria-label={(j+1)+'박 강조'} className={playing&&j===beat?'lpq-lit':''} key={j} aria-pressed={accent.includes(j)} onClick={()=>C({...cfg,accent:accent.includes(j)?accent.filter(x=>x!==j):[...accent,j]})}>{j+1}</button>)}</div>
 const meter=<div className="lpq-meter"><button aria-label="속도 낮추기" disabled={bpm<=30} onClick={()=>setBpm(bpm-1)}><Minus/></button><span><strong>{bpm}</strong> BPM</span><button aria-label="속도 높이기" disabled={bpm>=240} onClick={()=>setBpm(bpm+1)}><Plus/></button></div>
 const range=<input type="range" aria-label="BPM 조절" min="30" max="240" value={bpm} onChange={e=>setBpm(+e.target.value)}/>
 const pick=(t:Tempo,i:number,used?:number)=><button key={i} className="lpq-item" onClick={()=>run(t)}>
   <i>{t.beats}/4</i><span><b>{t.title}</b><small>{t.bpm} BPM · {used?used+'박 연습':(t.accent.map(x=>x+1).join(', ')||'강조 없음')+(t.accent.length?'박 강조':'')}</small></span><ChevronRight size={16}/></button>
 const found=items.filter(t=>(t.title+t.bpm).replaceAll(' ','').includes(query.replaceAll(' ','')))
 const list=<><label className="lpq-search"><Search size={18}/><input type="search" aria-label="프리셋 검색" placeholder="리듬 이름, BPM 검색" value={query} onChange={e=>Q(e.target.value)}/>{query&&<button aria-label="지우기" onClick={()=>Q('')}><X size={15}/></button>}</label>
  {found.map((t,i)=>pick(t,i))}
  {!found.length&&<p>일치하는 리듬이 없어요. 다른 속도를 검색하세요.</p>}</>
 useAppNav({visible:['home','list','record'].includes(page),home:v===2?'프리셋':'박자',onHome:()=>go('home'),
  tabs:[...(v===2?[]:[{label:'프리셋 찾기',icon:'search',active:page==='list',go:()=>go('list')}]),{label:'연습 일지',icon:'log',active:page==='record',go:()=>go('record')}]})
 const action=()=>{if(v===2)run(found[0]||cfg);else run(cfg)}
 return <div className={'lpq-app lpq-v'+v} data-system={os}><div className="lpq-body" key={page}>
 {page==='home'?<>
  <header><b><Music2 size={23}/>{['박자공방','TAP.','리듬노트'][v]}</b><aside><button data-my-record="" onClick={()=>go('record')}><History size={17}/>기록</button><MyEntry/></aside></header>
  {v===0?<><div className="lpq-art"><Art v={0}/></div>{meter}{range}
   <div className="lpq-row"><b>{beats}/4박자</b><button onClick={()=>go('list')}><Bookmark size={16}/>프리셋</button></div>{accents}
  </>:v===1?<><h1>박자를 두드려 보세요</h1>
   <button className="lpq-tap" data-qa="tap" onClick={tap}><Art v={1}/><span>TAP</span></button>
   {meter}<p>{taps.length>1?'최근 '+taps.length+'회 간격으로 계산했어요.':'두 번 이상 누르면 빠르기를 계산해요.'}</p>
   <div className="lpq-row"><button onClick={()=>go('list')}>프리셋</button><button onClick={()=>{H([]);C(presets[1])}}>초기화</button></div>
  </>:<>
   <div className="lpq-banner"><h1>오늘은<br/>어떤 리듬?</h1><div><Art v={2}/></div></div>{list}
  </>}
  <footer><button className="lpq-main" data-qa="start" onClick={action}><ArrowRight size={17}/>{v===2?((found[0]||cfg).bpm+' BPM으로 시작'):'연습실 열기'}</button></footer>
 </>:<>
  <header className="lpq-nav"><button data-qa="back" aria-label="이전 화면" onClick={back}><ArrowLeft size={21}/></button><b>{pages[page]}</b></header>
  {page==='run'&&<>
   <div className="lpq-row"><b>{cfg.title}</b><button data-qa="preset" onClick={()=>{P(false);T('');go('save')}}><Bookmark size={18}/>프리셋 저장</button></div>
   {meter}{range}
   <div className="lpq-row"><button data-qa="tap" onClick={tap}>탭 템포</button><small>30 – 240 BPM</small></div>
   <div className="lpq-pick">{[2,3,4,6].map(x=><button key={x} aria-pressed={beats===x} onClick={()=>{C({...cfg,beats:x,accent:[0]});B(-1)}}>{x}/4</button>)}</div>
   {accents}<small>강조할 박을 누르면 더 높은 음으로 들려요.</small>
   <div className="lpq-session"><button aria-label={playing?'일시 정지':'재생'} data-qa="play" onClick={toggle}>{playing?<Pause size={30} fill="currentColor"/>:<Play size={30} fill="currentColor"/>}</button>
    <b>{total}박 연습</b></div>
   <footer><button data-qa="finish" disabled={!total} className="lpq-main" onClick={()=>{record();go('record')}}>기록하고 마치기</button></footer>
  </>}
  {page==='save'&&<>
   <h1>{bpm} BPM · {beats}/4</h1><label>프리셋 이름<input value={title} onChange={e=>T(e.target.value)} placeholder="곡이나 연습 이름"/></label>
   {items.some(x=>x.title===title.trim())&&<p>같은 이름의 프리셋을 수정해요.</p>}
   <footer><button className="lpq-main" data-qa="save" disabled={!title.trim()} onClick={()=>{const t={...cfg,title:title.trim()};S([t,...items.filter(x=>x.title!==t.title)]);C(t);go('run')}}>저장하고 돌아가기</button></footer>
  </>}
  {page==='list'&&<>{list}<footer><button className="lpq-alt" onClick={back}>홈으로</button><button className="lpq-main" onClick={()=>run(cfg)}>직접 설정</button></footer></>}
  {page==='record'&&<>
   <h1>연습 {log.length}회</h1><p>완료한 연습의 마지막 설정을 다시 열 수 있어요.</p>
   {log.map((r,i)=>pick(r,i,r.total))}
   <FlowLink to="taskNew" label="연습 일정과 알림 만들기" subject={cfg.title+' · '+bpm+' BPM 연습'}/>
   <FlowLink to="goal" label="주간 활동 시간 목표" subject="박자 연습"/>
   <footer><button className="lpq-alt" data-qa="home" onClick={back}>홈으로</button><button className="lpq-main" onClick={()=>{Q('');go('list')}}>프리셋 보기</button></footer>
  </>}
 </>}
 </div></div>
}
