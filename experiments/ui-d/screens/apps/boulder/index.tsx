import {FlowLink} from '../../account'
import {useAppNav} from '../../AppNav'
import {MyEntry} from '../../account'
import React,{useState} from 'react'
import {ArrowRight,ArrowUpRight,ArrowLeft,ChevronRight,Mountain,Flag,NotebookPen,History,Check,Minus,Plus,Undo2,Flame,Star,ChartNoAxesColumn,Footprints} from 'lucide-react'
import {routes,Wall,Print} from './wall'
import './style.css'
const common={font:'Pretendard, sans-serif',gap:'14px',duration:'200ms'}
const steps=['루트 상세','시도 홀드 수 조절','시도 또는 완등 등록','내 등반 기록','최근 기록 되돌리기']
export const specs=[
 {id:'sj-boulder-01',title:'네온 월',action:'암벽 위에 강조할 홀드 색 선택',layout:'다각형 실내 암벽의 루트 미리보기',nav:'색상과 난이도 선택',
 theme:{...common,bg:'#16171D',surface:'#25262F',ink:'#FBFBFA',muted:'#B5B7C1',accent:'#DAFA52',onAccent:'#16171D',line:'#3B3C46',radius:'14px'},steps:['암벽 선택',...steps]},
 {id:'sj-boulder-02',title:'완등 카드',action:'오늘 비어 있는 도장 칸에 도전하기',layout:'도장 모음과 난이도별 기록 카드',nav:'등반권과 기록 전환',
 theme:{...common,bg:'#F1F5FF',surface:'#FFFFFF',ink:'#14213A',muted:'#556781',accent:'#1751EB',onAccent:'#FFFFFF',line:'#CBD5EF',radius:'21px'},steps:['도장 확인',...steps]},
 {id:'sj-boulder-03',title:'사암 클럽',action:'루트별 등반 방식을 보고 고르기',layout:'판화 포스터와 번호가 있는 등반 목록',nav:'루트별 목록 이동',
 theme:{...common,bg:'#FAEEDB',surface:'#F1DFC5',ink:'#291F1A',muted:'#70574B',accent:'#AA3118',onAccent:'#FFFFFF',line:'#DCC6A8',radius:'3px'},steps:['목록에서 선택',...steps]},
]
type Log={idx:number;step:number;note:string}
export default function App({variant:v,os,slot}:{variant:number;os:'ios'|'android';slot:any}){
 const [idx,pick]=useState(1),[page,go]=useState('home')
 const [logs,save]=useState<Log[]>([{idx:0,step:8,note:'오른발로 지지하기'},{idx:1,step:4,note:'왼손 반동'},{idx:0,step:6,note:''}])
 const [step,set]=useState(5),[note,write]=useState(''),[undo,allow]=useState(false)
 const r=routes[idx],top=(k:number)=>logs.some(x=>x.idx===k&&x.step===8)
 const tries=(k:number)=>logs.filter(x=>x.idx===k).length
 const count=routes.filter((_,k)=>top(k)).length
 const theme=specs[v].theme
 const style=Object.fromEntries(Object.entries(theme).map(([k,val])=>['--ui-'+(k==='onAccent'?'on-accent':k),val]))
 function open(i:number){pick(i);go('route');set(5);write('')}
 function submit(){save([{idx,step,note:note.trim()},...logs]);allow(true);go('log')}
 function back(){go(page==='try'?'route':'home')}
 const history=()=>go('log')
 const home=()=>go('home')
 useAppNav({visible:page==='home'||page==='log',home:['암장','등반권','루트'][v],onHome:home,
  tabs:[{label:'등반 일지',icon:'log',go:history,active:page==='log',record:v===1}],
  search:{hint:'루트 이름, 난이도, 시도 메모',items:routes.map((a,k)=>({preview:()=><i style={{background:a.color}}/>,title:a.name,detail:a.grade+' · '+a.type+' · '+a.angle,keywords:logs.filter(l=>l.idx===k).map(l=>l.note).join(' '),go:()=>open(k)}))}})
 const progress=<button data-my-record={page==='home'?'':undefined} className="bo-history" aria-label="내 기록" onClick={history}><History size={20}/> 기록</button>
 const header=<header className="bo-row"><button aria-label="돌아가기" data-qa="back" onClick={back}><ArrowLeft size={22}/></button><b>{page==='route'?'루트 상세':page==='try'?'시도 기록':'내 등반 기록'}</b>{page==='log'?<Mountain/>:progress}</header>
 return <div className={'bo-app bo-v'+v} data-os={os} style={style}>
 <div key={page} className={'bo-body bo-'+page}>
 {page==='home'&&v===0&&<>
  <header className="bo-row"><b><Mountain color="#DAFA52"/>CRUX</b><aside style={{display:"flex",alignItems:"center",gap:13}}>{progress}<MyEntry style={{minHeight:34}}/></aside></header>
  <div className="bo-row"><h1>성수점 <small>1층</small></h1><span>오늘 {count}루트 완등</span></div>
  <div className="bo-rock"><Wall index={idx}/></div>
  <div className="bo-colors">{routes.map((a,k)=><button key={k} aria-label={a.name} style={{borderColor:idx===k?a.color:undefined}} aria-pressed={idx===k} onClick={()=>pick(k)}><i style={{background:a.color}}/>{a.grade}</button>)}</div>
  <div className="bo-best"><Flag size={15}/>{top(idx)?'완등':tries(idx)?'최고 '+Math.max(...logs.filter(x=>x.idx===idx).map(x=>x.step))+' / 8':'첫 도전'}<span>{r.holds.map((_,k)=><i style={{background:logs.some(x=>x.idx===idx&&x.step>k)?r.color:'#41414F'}} key={k}/>)}</span></div>
  <div className="bo-lead"><h2>{r.name}</h2><span>{r.zone}벽 · {r.type} · {r.angle}</span></div>
  <button className="bo-primary" data-qa="start" onClick={()=>open(idx)}>이 루트 도전하기 <ArrowRight/></button>
 </>}
 {page==='home'&&v===1&&<>
  <header className="bo-row"><b><ChartNoAxesColumn/>오름북</b><span style={{marginLeft:"auto",marginRight:11}}>성수 1층</span><MyEntry style={{minHeight:34}}/></header>
  <div className="bo-pass">
   <div className="bo-row"><strong>오늘의 등반권</strong><span>12.21 MON</span></div>
   <h1>{count}<em> / 4</em> <small>루트 완등</small></h1>
   <div className="bo-stamps">{routes.map((a,k)=><button key={k} aria-label={a.name+' 기록 보기'} data-qa={k===1?'start':undefined} className={top(k)?'bo-stamped':''} onClick={()=>open(k)}>{top(k)?<><Star fill="currentColor" size={26}/><small>{a.grade} TOP</small></>:<><Plus size={22}/>{a.grade}</>}</button>)}</div>
   <div className="bo-stub"><Flame size={17}/> 총 시도 {logs.length}회 <span/> {4-count?'남은 도장 '+(4-count)+'개':'모두 완등했어요!'}</div>
  </div>
  <div className="bo-row"><h2>루트별 기록</h2><span>{routes.length}개</span></div>
  <div className="bo-grid">{routes.map((a,k)=><button key={k} onClick={()=>open(k)}><span style={{background:a.color}}>{a.grade}</span><b>{a.name}</b><small>{tries(k)?tries(k)+'회 시도':'첫 도전'}</small>{top(k)?<Check color="#1751EB"/>:<ChevronRight size={18}/>}</button>)}</div>
 </>}
 {page==='home'&&v===2&&<>
  <header className="bo-row"><b>GRIP CLUB.</b><aside style={{display:"flex",alignItems:"center",gap:13}}>{progress}<MyEntry style={{minHeight:34}}/></aside></header>
  <div className="bo-art"><Print/><div>SEONGSU <br/> BOULDERING <br/> CLUB <b>✳</b></div></div>
  <div className="bo-row"><h2>오늘의 루트</h2><span>성수점　/　1F</span></div>
  {[1,2,0,3].map(k=><button className="bo-item" key={k} data-qa={k===1?'start':undefined} onClick={()=>open(k)}>
   <em>{routes[k].grade}</em><span><strong>{routes[k].name}</strong><small>{routes[k].type} · {routes[k].angle}</small></span>{top(k)?<Flag fill="#AA3118" color="#AA3118" size={18}/>:<ArrowUpRight size={20}/>}
  </button>)}
 </>}
 {page!=='home'&&header}
 {(page==='route'||page==='try')&&<>
   <div className="bo-row"><h1>{r.name}</h1><b>{r.grade}</b></div>
   <p>{r.zone}벽 · {r.type} · {r.angle}　{tries(idx)}회 시도</p>
   <div className="bo-rock"><Wall index={idx} step={page==='try'?step:8}/></div>
   {page==='route'?<>
    <div className="bo-row"><b><Footprints size={18}/>홀드 8개</b><span>{top(idx)?'완등한 루트':'최고 '+Math.max(0,...logs.filter(x=>x.idx===idx).map(x=>x.step))+'개'}</span></div>
    <button data-qa="attempt" className="bo-primary" onClick={()=>go('try')}>시도 기록하기 <ArrowRight size={19}/></button>
    <div className="bo-colors">{routes.map((r,k)=><button key={k} aria-label={'루트 '+r.name} aria-pressed={idx===k} onClick={()=>open(k)}><i style={{background:r.color}}/>{r.grade}</button>)}</div>
    <FlowLink to="compose" label="루트 이야기 쓰기" subject={r.grade+' · '+r.name+' 도전'}/>
   </>:<>
    <div className="bo-row"><h2>잡은 홀드</h2><button className="bo-shortcut" data-qa="top" onClick={()=>set(8)}><Flag size={17}/> 완등</button></div>
    <div className="bo-picker"><button aria-label="홀드 줄이기" disabled={step===0} onClick={()=>set(step-1)}><Minus/></button><strong>{step} / 8</strong><button aria-label="홀드 늘리기" disabled={step===8} onClick={()=>set(step+1)}><Plus/></button></div>
    <input aria-label="시도 메모" placeholder="다음 시도를 위한 메모" value={note} onChange={e=>write(e.target.value)}/>
    <button className="bo-primary" data-qa="save" onClick={submit}>{step===8?'완등':'시도'} 저장하기 <Check size={18}/></button>
   </>}
 </>}
 {page==='log'&&<>
  <h1>오늘 {logs.length}회 시도</h1><p>완등 {count}개 · 남은 루트 {4-count}개</p>
  <FlowLink to="date" label="다음 암장 방문 예약" subject="클라이밍 입장"/>
  {undo&&<button className="bo-undobtn" data-qa="undo" onClick={()=>{save(logs.slice(1));allow(false)}}><Undo2 size={18}/>방금 추가한 기록 취소</button>}
  {logs.map(({idx:i,step:n,note:txt},j)=><button className="bo-entry" key={j} onClick={()=>open(i)}><div className="bo-row"><b>{routes[i].grade}　{routes[i].name}</b><strong>{n===8?'완등':n+' / 8'}</strong></div>
   <div className="bo-line">{Array.from({length:8},(_,l)=><i className={l<n?'bo-filled':''} key={l}/>)}</div>{txt&&<span>{txt}</span>}</button>)}
 </>}
 </div></div>
}
