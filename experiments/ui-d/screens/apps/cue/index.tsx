import {useEffect,useLayoutEffect,useRef,useState} from 'react'
import {ArrowLeft,AudioLines,Check,ChevronDown,ChevronRight,ChevronUp,Drama,MoonStar,Pause,Play,Spotlight,Undo2} from 'lucide-react'
import {useAppNav} from '../../AppNav'
import {FlowLink,MyEntry} from '../../account'
import {Art,Wave} from './Art'
import './cue.css'
export {Art}

const shared={font:'Pretendard, sans-serif',duration:'160ms',gap:'16px'}
const steps=['한 번에 큐 기록','최근 두 시각 확인','되돌리기','큐 기록','대사와 메모 확인']
export const specs=[
 {id:'sj-cue-01',title:'달빛 무대',action:'무대를 보며 조명 큐 찍기',layout:'무대 조명과 대사 한 줄, 최근 두 큐',nav:'무대와 큐 기록',steps:['리허설 무대',...steps],theme:{...shared,bg:'#100F1E',surface:'#201E34',ink:'#FAF8FF',muted:'#B7B3CE',line:'#35324C',accent:'#CFBAFF',onAccent:'#24143F',radius:'17px'}},
 {id:'sj-cue-02',title:'대본 여백',action:'대사 줄을 짚어 조명 큐 남기기',layout:'현재 줄이 강조된 연극 대본과 두 개의 시간 표식',nav:'대본과 대사 검색',steps:['현재 대사 선택',...steps],theme:{...shared,bg:'#F9F5EB',surface:'#FFFCF4',ink:'#28211B',muted:'#75685E',line:'#D7CFC1',accent:'#AD3124',onAccent:'#FFF9EE',radius:'7px'}},
 {id:'sj-cue-03',title:'라이브 콘솔',action:'시간축에 조명·음향·무대 큐 찍기',layout:'파형과 타임코드, 종류별 기록 패드',nav:'콘솔과 시간 검색',steps:['타임코드 확인',...steps],theme:{...shared,bg:'#181D1E',surface:'#242A2C',ink:'#F5F9F7',muted:'#B0BDBC',line:'#394345',accent:'#B5FA81',onAccent:'#132615',radius:'11px'}}
]
const types=[
 {name:'조명',code:'LX',Icon:Spotlight},
 {name:'음향',code:'SFX',Icon:AudioLines},
 {name:'무대',code:'STG',Icon:Drama}
]
const lines=[
 ['지문','승강장에 바람이 분다.'],['서윤','다시 여기까지 왔네.'],['도하','아직도 기다려?'],
 ['서윤','오늘이 마지막이래.'],['지문','멀리서 기적이 울린다.'],['도하','저기, 달이 뜬다.'],
 ['서윤','이제 떠날 시간이야.'],['지문','서윤, 가방을 든다.'],['도하','잘 가. 편지할게.'],
 ['지문','열차 소리가 가까워진다.'],['서윤','기다리고 있을게.'],['지문','문이 닫히고 천천히 암전.']
]
type Entry={id:number,kind:number,ms:number,line:number,memo:string}
const preset:Entry[]=[
 {id:4,kind:0,ms:1112840,line:4,memo:'승강장 상부 조명 60%'},
 {id:3,kind:1,ms:1105310,line:3,memo:'바람 소리 줄이기'},
 {id:2,kind:2,ms:1092610,line:1,memo:'벤치 위치 확인'},
 {id:1,kind:0,ms:1080300,line:0,memo:'객석 소등'}
]
const pad=(n:number)=>String(n).padStart(2,'0')
const timestamp=(ms:number)=>[Math.floor(ms/60000),Math.floor(ms/1000)%60].map(pad).join(':')+'.'+pad(Math.floor(ms/10)%100)
const title=(cue:Entry)=>types[cue.kind].name+' '+pad(cue.id)
const textAt=(line:number)=>lines[line].join('  ')
type Clock={base:number,since:number|null}
const elapsed=(clock:Clock)=>clock.base+(clock.since===null?0:performance.now()-clock.since)

function Counter({clock}:{clock:Clock}){
 const [now,tick]=useState(()=>elapsed(clock))
 useEffect(()=>{
  if(clock.since===null)return
  const timer=window.setInterval(()=>tick(elapsed(clock)),40)
  return ()=>window.clearInterval(timer)
 },[clock])
 const [whole,fraction]=timestamp(clock.since===null?clock.base:now).split('.')
 return <time className="cue-clock" aria-label="리허설 경과 시간">{whole}<span>.{fraction}</span></time>
}

type Page='home'|'script'|'log'|'detail'
export default function App({variant:v,os}:{variant:number,os:'ios'|'android',slot:any}){
 const [page,go]=useState<Page>('home'),[origin,returnTo]=useState<Page>('home')
 const [line,focus]=useState(5),[list,save]=useState(preset),[draft,edit]=useState(preset[0])
 const [clock,setClock]=useState<Clock>(()=>({base:1126250,since:performance.now()}))
 const [filter,setFilter]=useState(-1),[notice,announce]=useState('')
 const feedbackTimer=useRef<number|undefined>(undefined)
 const currentLine=useRef<HTMLButtonElement>(null)
 useLayoutEffect(()=>{
  const node=currentLine.current,scroll=node?.parentElement
  if(node&&scroll)scroll.scrollTop=node.offsetTop-(scroll.clientHeight-node.offsetHeight)/2
 },[line,page])
 useEffect(()=>()=>window.clearTimeout(feedbackTimer.current),[])
 const running=clock.since!==null
 const visible=filter<0?list:list.filter(item=>item.kind===filter)
 function report(message:string){
  announce(message)
  window.clearTimeout(feedbackTimer.current)
  feedbackTimer.current=window.setTimeout(()=>announce(''),1600)
 }
 function add(kind:number){
  if(!running)return
  const entry={id:list[0].id+1,kind,ms:elapsed(clock),line,memo:''}
  save(prev=>[entry,...prev])
  report(title(entry)+' 기록됨')
 }
 function undo(){
  if(list.length<=preset.length)return
  report(title(list[0])+' 취소됨')
  save(list.slice(1))
 }
 function open(item:Entry){
  returnTo(page)
  edit(item)
  go('detail')
 }
 function log(){setFilter(-1);go('log')}
 function choose(n:number){focus(n);go('home')}
 useAppNav({
  visible:page!=='detail',home:['무대','대본','콘솔'][v],onHome:()=>go('home'),
  tabs:[
   {label:v===1?'원문':'대본',icon:'book',active:page==='script',go:()=>go('script')},
   {label:'큐 기록',icon:'history',active:page==='log',go:log}
  ],
  search:{hint:'큐 종류, 대사, 시간 검색',items:[
   ...list.map(item=>({title:title(item)+' · '+timestamp(item.ms),detail:item.memo||textAt(item.line),keywords:types[item.kind].code+' '+textAt(item.line),go:()=>open(item)})),
   ...lines.map(([actor,text],i)=>({title:text,detail:actor+' · '+(i+1)+'행',keywords:'달의 정거장 대본',go:()=>choose(i)}))
  ]}
 })
 const timer=<div className="cue-timer">
  <Counter clock={clock}/>
  <button data-qa="timer" aria-label={running?'리허설 일시정지':'리허설 재개'} onClick={()=>setClock({base:elapsed(clock),since:running?null:performance.now()})}>
   {running?<Pause fill="currentColor" size={17}/>:<Play size={18} fill="currentColor"/>}
  </button>
 </div>
 const header=<header className="cue-head">
  <b>{v===0?<><MoonStar size={23}/>달빛무대</>:v===1?<>Aside<span>.</span></>:<><i/>Q·LIVE</>}</b>
  <span data-running={running}>{running?'리허설 중':'일시정지'}</span><MyEntry/>
 </header>
 const scene=<div className="cue-scene">
  <div><h1>달의 정거장</h1><small>2막 3장</small></div>{timer}
 </div>
 const arrows=<div className="cue-arrows">
  <button aria-label="이전 대사" disabled={!line} onClick={()=>focus(line-1)}><ChevronUp size={19}/></button>
  <button aria-label="다음 대사" disabled={line===lines.length-1} onClick={()=>focus(line+1)}><ChevronDown size={19}/></button>
 </div>
 const dialogue=<div className="cue-dialogue">
  <button onClick={()=>go('script')} aria-label={'대본 펼치기 · '+textAt(line)}><small>{lines[line][0]}</small><strong>{lines[line][1]}</strong></button>{arrows}
 </div>
 function script(full:boolean){
  const start=full?0:Math.max(0,Math.min(line-2,lines.length-5))
  return <section className="cue-paper">
   <div className="cue-bar"><b>2막 3장　승강장</b>{arrows}</div>
   <div className="cue-lines">{lines.slice(start,full?lines.length:start+5).map(([name,text],j)=>{
    const n=start+j
    return <button key={n} data-line={n} aria-pressed={line===n} onClick={()=>focus(n)}
     ref={full&&line===n?currentLine:undefined}>
     <small>{pad(n+1)}</small><b>{name}</b><span>{text}</span>
    </button>
   })}</div>
  </section>
 }
 function itemRow(item:Entry){
  const {Icon,code}=types[item.kind]
  return <button key={item.id} className="cue-row" data-kind={item.kind} onClick={()=>open(item)}>
   <i>{v===2?code:<Icon size={17}/>}</i><b>{title(item)}</b>
   {page==='log'&&<small>{item.memo||textAt(item.line)}</small>}
   <time>{timestamp(item.ms)}</time><ChevronRight size={16}/>
  </button>
 }
 const recent=<section className="cue-recent" aria-label="최근 두 큐">
  <div className="cue-bar">
   <button data-my-record="" onClick={log}>최근 큐 <ChevronRight size={15}/></button>
   <span role="status">{notice}</span>
   <button data-qa="undo" disabled={list.length<=preset.length} onClick={undo}><Undo2 size={15}/>되돌리기</button>
  </div>
  <div className="cue-latest">{list.slice(0,2).map(itemRow)}</div>
 </section>
 const pads=<div className="cue-pads">
  {types.map(({name,Icon,code},kind)=><button key={code} data-qa={['start','sound','stage'][kind]} aria-label={name+' 큐 기록'} disabled={!running} onClick={()=>add(kind)}>
   <Icon size={kind===0?27:22}/><b>{name}{kind===0?' 큐 기록':''}</b>{v===2&&<small>{code}</small>}
  </button>)}
 </div>
 const back=<header className="cue-back">
  <button data-qa="back" aria-label="뒤로" onClick={()=>go(page==='detail'?origin:'home')}><ArrowLeft size={21}/></button>
  <b>{{home:'',script:'전체 대본',log:'큐 기록',detail:'큐 상세'}[page]}</b>{page==='script'&&timer}
 </header>
 return <div className={'cue-app cue-v'+v} data-os={os}><div key={page} className={'cue-body cue-'+page}>
  {page==='home'?<>
   {header}
   {v===0&&<><div className="cue-stage"><Art v={0}/></div>{scene}{dialogue}{recent}{pads}</>}
   {v===1&&<>{scene}{script(false)}{recent}{pads}</>}
   {v===2&&<>
    <div className="cue-monitor">
     {scene}
     <div className="cue-wave"><Wave/></div>
     <div className="cue-readout"><span>−15s</span><span>−10s</span><span>−5s</span><span>NOW</span><span>+5s</span></div>
    </div>
    {recent}{dialogue}{pads}
   </>}
  </>:<>
   {back}
   {page==='script'&&<>{script(true)}{recent}{pads}</>}
   {page==='log'&&<>
    <div className="cue-take"><small>달의 정거장　/　2막 3장</small><h1>리허설 3회차 · {visible.length}건</h1></div>
    <div className="cue-filter">{['전체',...types.map(t=>t.name)].map((name,i)=><button key={name} aria-pressed={filter===i-1} onClick={()=>setFilter(i-1)}>{name}</button>)}</div>
    <div className="cue-list">{visible.map(itemRow)}{visible.length===0&&<p>아직 기록한 큐가 없어요.</p>}</div>
    <button className="cue-submit" data-qa="home" onClick={()=>go('home')}>리허설로 돌아가기</button>
   </>}
   {page==='detail'&&<>
    <div className="cue-take"><small>리허설 3회차　/　{title(draft)}</small><h1>{timestamp(draft.ms)}</h1></div>
    <div className="cue-source"><small>2막 3장 · {draft.line+1}행</small><p>{textAt(draft.line)}</p></div>
    <b>큐 종류</b>
    <div className="cue-filter">{types.map(({name,Icon},kind)=><button key={name} aria-pressed={kind===draft.kind} onClick={()=>edit({...draft,kind})}><Icon size={17}/>{name}</button>)}</div>
    <label>메모<textarea placeholder="다음 리허설에서 확인할 내용" maxLength={150} value={draft.memo} onChange={e=>edit({...draft,memo:e.currentTarget.value})}/></label>
    <FlowLink to="files" label="리허설 자료" subject={'달의 정거장 · '+title(draft)}/>
    <button className="cue-submit" data-qa="save" onClick={()=>{
     save(list.map(item=>item.id===draft.id?draft:item))
     if(filter!==draft.kind)setFilter(-1)
     report(title(draft)+' 저장됨')
     go(origin)
    }}><Check size={19}/>저장하기</button>
   </>}
  </>}
 </div></div>
}
