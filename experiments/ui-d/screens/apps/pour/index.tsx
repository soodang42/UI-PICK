import {FlowLink} from '../../account'
import {useAppNav} from '../../AppNav'
import React,{useEffect,useState} from 'react'
import {Coffee,BookOpen,ChevronRight,ChevronLeft,ArrowLeft,ArrowRight,Timer,Minus,Plus,Pause,Play,SkipForward,Check,Trash2,Star,Droplet,History,Notebook} from 'lucide-react'
import {MyEntry} from '../../account'
import {Art,Beans,list} from './Art'
import './pour.css'
export {Art}
const common={font:'Pretendard, sans-serif',gap:'15px',duration:'200ms'}
const steps=['원두와 물 비율','단계별 타이머','맛 평가','추출 일지','기록 삭제']
export const specs=[
 {id:'sj-pour-01',title:'오늘의 한 잔',action:'추천 원두를 넘기며 추출법 확인',layout:'도자기 드리퍼 일러스트와 좌우 레시피 카드',nav:'원두 탐색과 내 기록',steps:['원두 넘겨보기',...steps],
 theme:{...common,bg:'#FFF6E6',surface:'#F7EBD5',ink:'#3D2119',muted:'#7C5B47',accent:'#9B361D',onAccent:'#FFFFFF',line:'#E7D4BA',radius:'18px'}},
 {id:'sj-pour-02',title:'브루 스케일',action:'원두 무게를 조절하고 추출 시작',layout:'야간 계기판과 비율 선택기',nav:'다이얼과 레시피 변경',steps:['무게 조절',...steps],
 theme:{...common,bg:'#09211E',surface:'#16312C',ink:'#FAF9E7',muted:'#B0CABC',accent:'#C4F397',onAccent:'#15382A',line:'#325047',radius:'26px'}},
 {id:'sj-pour-03',title:'테이스팅 북',action:'선호하는 향미를 보고 원두 고르기',layout:'과일과 원두 판화가 붙은 수첩',nav:'원산지 색인과 추출 기록',steps:['향미 고르기',...steps],
 theme:{...common,bg:'#FFFEF9',surface:'#F2F3E9',ink:'#192B20',muted:'#637062',accent:'#215535',onAccent:'#FFFFFF',line:'#DFE4D8',radius:'9px'}}
]
type Log={type:number;dose:number;score:number;memo:string}
const labels={home:'',recipe:'레시피',timer:'추출 중',taste:'추출 완료',records:'나의 추출',remove:'기록 삭제',stop:'추출 취소'}
const phases=['뜸 들이기','첫 번째 푸어','두 번째 푸어','마지막 푸어']
const time=(s:number)=>Math.floor(s/60)+':'+String(s%60).padStart(2,'0')
function Dial({val,frac,unit}:{val:string;frac:number;unit:string}){
 return <div className="pw-dial">
 <svg viewBox="0 0 280 280" width="100%" height="100%" aria-hidden><g transform="translate(140 140)">
  {Array.from({length:90},(_,i)=><path key={i} transform={'rotate('+i*4+')'} d={i%5?'M0 -135v6':'M0 -135v12'} stroke={i/90<frac?'var(--ui-accent)':'var(--ui-muted)'} opacity={i/90<frac?1:.4} strokeWidth={i%5?1:2}/>)}
  <circle r="109" fill="none" stroke="var(--ui-line)" strokeWidth={9}/><circle r="109" transform="rotate(-90)" fill="none" stroke="var(--ui-accent)" strokeWidth={9} strokeDasharray={frac*685+' 800'} strokeLinecap="round"/>
  <circle cx={109*Math.sin(frac*Math.PI*2)} cy={-109*Math.cos(frac*Math.PI*2)} r={6} fill="var(--ui-bg)" stroke="var(--ui-accent)" strokeWidth={3}/>
 </g></svg><div><Droplet size={22}/><strong>{val}</strong><span>{unit}</span></div></div>
}
export default function App({variant:v,os}:{variant:number;os:'ios'|'android';slot:any}){
 const [page,go]=useState<keyof typeof labels>('home')
 const [i,pick]=useState(v===1?1:0),[grams,weigh]=useState(18)
 const [elapsed,tick]=useState(0),[run,play]=useState(false)
 const [memo,write]=useState(''),[score,rate]=useState(4),[logs,save]=useState<Log[]>([]),[del,target]=useState(0)
 const r=list[i],total=grams*r.ratio,ends=r.seconds.map((_,i)=>r.seconds.slice(0,i+1).reduce((a,b)=>a+b,0))
 const duration=ends[3],phase=Math.max(0,ends.findIndex(end=>end>elapsed))
 const amounts=[grams*2,Math.round(total*.45),Math.round(total*.75),total]
 useEffect(()=>{
  if(!run||page!=='timer')return
  const start=Date.now()-elapsed*1000
  const id=window.setInterval(()=>{const n=Math.floor((Date.now()-start)/1000);if(n>=duration){play(false);go('taste')}else tick(n)},160)
  return ()=>window.clearInterval(id)
 },[run,page,duration])
 function open(n:number){pick(n);go('recipe')}
 function start(){tick(0);play(true);go('timer');write('');rate(4)}
 function next(){if(phase===3){play(false);go('taste')}else{play(false);tick(ends[phase])}}
 function back(){switch(page){
  case 'timer':play(false);go('stop');break
  case 'stop':go('timer');break
  case 'taste':tick(duration-1);play(false);go('timer');break
  case 'remove':go('records');break
  default:go('home')
 }}
 useAppNav({visible:page==='home'||page==='records',home:['원두','저울','향미'][v],onHome:()=>go('home'),
  tabs:[{label:'추출 일지',icon:'log',go:()=>go('records'),active:page==='records'}],
  search:{hint:'원두, 산지, 향미',items:list.map((r,k)=>({preview:()=><Beans i={k}/>,title:r.name,detail:r.place+' · '+r.flavor,go:()=>open(k)}))}})
 const account=<aside><button aria-label="나의 추출" data-my-record="" onClick={()=>go('records')}><History size={20}/>{v===0?'기록':''}</button><MyEntry/></aside>
 const dial=<div className="pw-counter"><button aria-label="원두 1g 줄이기" disabled={grams===12} onClick={()=>weigh(grams-1)}><Minus size={20}/></button><strong>{grams} g</strong><button aria-label="원두 1g 늘리기" disabled={grams===30} onClick={()=>weigh(grams+1)}><Plus size={20}/></button></div>
 const vars=Object.fromEntries(Object.entries(specs[v].theme).map(([k,val])=>['--ui-'+k.replace('onAccent','on-accent'),val]))
 return <div className={'pw-app pw-v'+v} data-os={os} style={vars}><div className={'pw-body pw-'+page} key={page}>
 {page==='home'&&v===0&&<>
   <header><b><Coffee/>모닝 드립</b>{account}</header>
   <div className="pw-greeting"><small>오늘의 레시피</small><h1>한 잔의 여유</h1></div>
   <div className="pw-still"><Art v={0}/></div>
   <div className="pw-carousel"><button aria-label="이전 원두" onClick={()=>pick((i+2)%3)}><ChevronLeft/></button><div><h2>{r.name}</h2><p>{r.place} · {r.flavor}</p></div><button aria-label="다음 원두" onClick={()=>pick((i+1)%3)}><ChevronRight/></button></div>
   <div className="pw-kpi"><span>원두 <b>{grams}g</b></span><span>물 <b>{total}g</b></span><span>시간 <b>{time(duration)}</b></span></div>
   <footer><button data-qa="start" className="pw-main" onClick={()=>open(i)}>레시피 열기 <ArrowRight size={19}/></button></footer>
 </>}
 {page==='home'&&v===1&&<>
   <header><b><Timer size={22}/>POUR</b>{account}</header>
   <button className="pw-change" onClick={()=>go('recipe')}>{r.name} · 1:{r.ratio}<ChevronRight size={16}/></button>
   <Dial val={String(total)} frac={grams/30} unit="목표 물 무게 (g)"/>
   <div className="pw-grams">원두 무게</div>{dial}
   <div className="pw-stats"><span>{r.heat}°C</span><span>{time(duration)}</span><span>4단계</span></div>
   <footer><button className="pw-main" data-qa="start" onClick={start}><Play size={18} fill="currentColor"/> 바로 추출</button></footer>
 </>}
 {page==='home'&&v===2&&<>
   <header><b><BookOpen size={20}/>향미 노트</b>{account}</header>
   <div className="pw-index"><h1>어떤 향이<br/>끌리나요?</h1><small>COFFEE<br/>INDEX — 03</small></div>
   {list.map((x,k)=><button key={k} className="pw-tile" data-qa={k===0?'start':undefined} onClick={()=>open(k)}>
    <div><Beans i={k}/></div><span><small>0{k+1}　{x.place}</small><b>{x.flavor}</b><small>{x.heat}°C　·　{time(x.seconds.reduce((a,b)=>a+b,0))}</small></span><ChevronRight size={18}/></button>)}
   <footer><button className="pw-alt" onClick={()=>go('records')}><Notebook size={18}/>내 추출 일지　{logs.length}</button></footer>
 </>}
 {page!=='home'&&<header className="pw-nav"><button data-qa="back" aria-label="뒤로" onClick={back}><ArrowLeft size={21}/></button><b>{labels[page]}</b></header>}
 {page==='recipe'&&<>
   <h1>{r.name}</h1><p>{r.place} · {r.flavor}</p>
   <div className="pw-pick">{list.map((x,k)=><button key={k} aria-pressed={k===i} onClick={()=>pick(k)}>{x.place}</button>)}</div>
   <h2>원두 무게</h2>{dial}
   <div className="pw-row"><span>물 {total}g · {r.heat}°C</span><b>1 : {r.ratio}</b></div>
   <div className="pw-panel">{phases.map((p,n)=><div className="pw-row" key={p}><b>{p}</b><span>{r.seconds[n]}초 · 누적 {amounts[n]}g</span></div>)}</div>
   <footer><button className="pw-main" data-qa="run" onClick={start}><Play size={18}/>추출 시작 · {time(duration)}</button></footer>
 </>}
 {page==='timer'&&<>
  <div className="pw-center"><p>{r.name} · {phase+1} / 4</p><h1>{phases[phase]}</h1></div>
  <Dial val={time(ends[phase]-elapsed)} frac={1-(ends[phase]-elapsed)/r.seconds[phase]} unit={run?'남은 시간':'일시 정지'}/>
  <div className="pw-center"><h2>물 {amounts[phase]-(amounts[phase-1]||0)}g 붓기</h2><p>저울에 {amounts[phase]}g이 될 때까지</p></div>
  <div className="pw-panel pw-row"><span>전체 {time(elapsed)} / {time(duration)}</span><b>{r.heat}°C</b></div>
  <footer><button className="pw-alt" data-qa="pause" onClick={()=>play(!run)}>{run?<><Pause size={18}/>멈춤</>:<><Play size={18}/>계속</>}</button><button className="pw-main" data-qa="next" onClick={next}>{phase===3?'추출 완료':'다음 단계'}<SkipForward size={18}/></button></footer>
 </>}
 {page==='taste'&&<>
    <div className="pw-cup"><Art v={0}/></div><h1>{r.name}</h1><p>원두 {grams}g · 물 {total}g · {r.heat}°C</p>
    <div className="pw-stars">{[1,2,3,4,5].map(n=><button key={n} aria-label={n+'점'} aria-pressed={score===n} onClick={()=>rate(n)}><Star size={28} fill={score>=n?'currentColor':'none'}/></button>)}</div>
    <input aria-label="향미 메모" value={memo} onChange={e=>write(e.target.value)} placeholder="기억하고 싶은 향과 맛"/>
    <footer><button className="pw-main" data-qa="save" onClick={()=>{save([{type:i,dose:grams,score,memo},...logs]);go('records')}}><Check size={20}/>일지에 저장</button></footer>
 </>}
 {page==='records'&&<>
   <h1>내린 커피 {logs.length}잔</h1>
   <FlowLink to="feed" label="다른 사람의 추출 노트"/>
   {!logs.length&&<div className="pw-empty"><Coffee size={38}/><p>추출을 마치면 여기에 기록할 수 있어요.</p></div>}
   {logs.map((x,k)=><div className="pw-panel" key={k}><div className="pw-row"><b>{list[x.type].name} · {x.score}점</b><button aria-label="기록 삭제" onClick={()=>{target(k);go('remove')}}><Trash2 size={18}/></button></div>
   <small>원두 {x.dose}g · 물 {list[x.type].ratio*x.dose}g</small><p>{x.memo}</p><button onClick={()=>{weigh(x.dose);open(x.type)}}>이 레시피로 내리기 <ChevronRight size={16}/></button>
    <FlowLink to="compose" label="추출 노트 공유" subject={list[x.type].name+' · 원두 '+x.dose+'g · 물 '+list[x.type].ratio*x.dose+'g'}/></div>)}
   <footer><button className="pw-main" onClick={()=>go('home')}>홈으로</button></footer>
 </>}
 {(page==='remove'||page==='stop')&&<div className="pw-empty">
  <h2>{page==='remove'?'기록을 삭제할까요?':'추출을 그만할까요?'}</h2>
  <p>{page==='remove'?'선택한 한 잔만 삭제해요.':'지금까지의 추출 시간은 사라져요.'}</p>
  <button className="pw-main" data-qa="confirm" onClick={()=>{if(page==='remove'){save(logs.filter((_,j)=>j!==del));back()}else go('home')}}>{page==='remove'?'기록 삭제':'추출 취소'}</button>
  <button onClick={back}>돌아가기</button></div>}
 </div></div>
}
