import {FlowLink} from '../../account'
import {useAppNav} from '../../AppNav'
import {MyEntry} from '../../account'
import React,{useState,useEffect} from 'react'
import {Anchor,BookOpen,ShipWheel,ChevronLeft,ChevronRight,ArrowLeft,ArrowRight,Check,Flag,Pause,Play,FastForward,Navigation,RotateCcw,Plus,Minus} from 'lucide-react'
import {ports,heading,Chart,Compass,SailPrint} from './art'
import './sail.css'
const common={font:'Pretendard, sans-serif',gap:'16px',duration:'220ms'}
const steps=['항로 · 출항 시각','선상 체크리스트','출항','모의 항적 확인','입항','항해 일지']
export const specs=[
 {id:'sj-sail-01',title:'선교 계기판',action:'나침반을 돌려 목적 항구 고르기',layout:'방위 다이얼과 항해 계기',nav:'항구 선택과 출항 준비',
 theme:{...common,bg:'#081820',surface:'#142B35',ink:'#EFF8F6',muted:'#A3B7BC',accent:'#67E8C7',onAccent:'#092721',line:'#29424F',radius:'14px'},steps:['방위 선택',...steps]},
 {id:'sj-sail-02',title:'연안 해도',action:'해도에서 섬과 기항지 선택',layout:'고지도에 그린 섬과 해협, 항로',nav:'해도에 표시한 섬 누르기',
 theme:{...common,bg:'#F9F3E1',surface:'#F0E8D1',ink:'#193935',muted:'#516456',accent:'#A53822',onAccent:'#FFF9EB',line:'#D8CDAF',radius:'5px'},steps:['지도에서 선택',...steps]},
 {id:'sj-sail-03',title:'선장의 수첩',action:'여행 기록을 펼쳐 다시 떠날 항로 찾기',layout:'바인딩 수첩과 손으로 그린 항해 엽서',nav:'최근 항해나 새 항해 선택',
 theme:{...common,bg:'#FCF9F1',surface:'#EEEDE5',ink:'#1A324B',muted:'#526178',accent:'#144E88',onAccent:'#FFFFFF',line:'#D2DAE0',radius:'12px'},steps:['지난 항로 확인',...steps]},
]
type Trip={route:number;at:number;knots:number;text:string;id:number}
const sample:Trip[]=[{route:0,at:950,knots:6,text:'주황빛 하늘 아래 두 마리 갈매기와 함께.',id:2},{route:2,at:630,knots:4,text:'굽은 해협을 지나는 동안 바다에 안개가 가득했다.',id:1}]
const controls=['목적지와 출항 시각 확인','가상 탑승 인원 등록','항적 기록 켜기']
const clock=(a:number)=>[Math.floor(a/60),Math.floor(a%60)].map(n=>String(n).padStart(2,'0')).join(':')
const duration=(t:Trip)=>Math.round(ports[t.route].distance/t.knots*60)
const getTime=(n:number)=>(n>=60?Math.floor(n/60)+'시간 ':'')+(n%60?n%60+'분':'')
const titles={home:'',plan:'항로 계획',check:'선상 체크리스트',run:'모의 항해',log:'항해 일지',record:'항해 기록'}
type Page=keyof typeof titles
function Facts({trip:t}:{trip:Trip}){
 return <div className="sa-row"><span>총 거리<b>{ports[t.route].distance.toFixed(1)}<small> 해리</small></b></span><span>예상 소요<b>{duration(t)}<small> 분</small></b></span><span>도착 예정<b>{clock(t.at+duration(t))}</b></span></div>
}
export default function App({variant:v,os}:{variant:number;os:'ios'|'android';slot:any}){
 const [page,setPage]=useState<Page>('home')
 const [entries,log]=useState(sample)
 const [trip,update]=useState<Trip>({route:0,at:540,knots:6,text:'',id:3})
 const [last,show]=useState(sample[0])
 const [ticks,set]=useState(0)
 const [paused,pause]=useState(false)
 const [checked,mark]=useState<number[]>([])
 const [arrived,fresh]=useState(false)
 const [stop,confirm]=useState(false)
 const {route,at,knots}=trip
 const info=ports[route]
 const total=duration(trip)
 const progress=ticks/120
 const air=progress===1
 const moving=page==='run'&&!air&&!paused&&!stop
 useEffect(()=>{
   if(!moving)return
   const t=window.setInterval(()=>set(old=>Math.min(120,old+1)),100)
   return ()=>clearInterval(t)
 },[moving])
 function choose(r:number){update({...trip,route:r});mark([])}
 function note(t:Trip){show(t);fresh(false);setPage('record')}
 function back(){
   if(stop){confirm(false);return}
   if(page==='run'){confirm(true);return}
   setPage(page==='check'?'plan':page==='record'?'log':'home')
 }
 function plan(prev?:Trip){
   if(prev)update({...prev,id:entries.length+1,text:''})
   mark([]);setPage('plan')
 }
 function depart(){if(checked.length!==3)return;set(0);pause(false);setPage('run')}
 function arrive(){
   if(!air)return
   log([trip,...entries]);show(trip);update({...trip,id:trip.id+1,text:''})
   fresh(true);mark([]);setPage('record')
 }
 function annotate(text:string){
   const next={...last,text}
   show(next);log(entries.map(q=>q.id===next.id?next:q))
 }
 useAppNav({
   visible:page==='home'||page==='log'||page==='plan',
   home:['나침반','해도','수첩'][v],onHome:()=>setPage('home'),
   tabs:[
     {label:'항로 계획',icon:'route',active:page==='plan',go:()=>plan()},
     {label:'항해 일지',icon:'book',active:page==='log',go:()=>setPage('log')}
   ],
   search:{hint:'항구, 경유지, 항해 일지 검색',items:[
     ...ports.map((p,i)=>({title:p.label,detail:p.water+' 경유 · '+p.distance+'해리',go:()=>{choose(i);plan()}})),
     ...entries.map(q=>({title:'항해 일지 #'+q.id+' · '+ports[q.route].label,detail:q.text||clock(q.at)+' 출항',keywords:clock(q.at),go:()=>note(q)}))
   ]}
 })
 const history=<button data-my-record="" className="sa-history" onClick={()=>setPage('log')} aria-label="전체 항해 일지"><BookOpen size={20}/>일지</button>
 const row=(q:Trip)=><button key={q.id} className="sa-trip" onClick={()=>note(q)}>
   <span>#{String(q.id).padStart(2,'0')}</span><div><b>연안항 → {ports[q.route].label}</b><small>{clock(q.at)} 출항 · {getTime(duration(q))} · {ports[q.route].distance}해리</small></div><ChevronRight size={18}/></button>
 const vars=Object.fromEntries(Object.entries(specs[v].theme).map(([k,c])=>['--ui-'+(k==='onAccent'?'on-accent':k),c])) as React.CSSProperties
 return <div className={'sa-app sa-v'+v} style={vars} data-os={os} onKeyDown={e=>{if(page!=='home'&&e.key==='Escape'){e.preventDefault();e.stopPropagation();back()}}}>
   {page==='home'?v===0?<div className="sa-deck">
    <header><div><ShipWheel size={25}/>MARIN</div><div>{history}<MyEntry/></div></header>
    <section className="sa-course">
     <button aria-label="이전 항로" onClick={()=>choose((route+2)%3)}><ChevronLeft/></button>
     <div><span>목표 방위　/　모의 항해</span><h1>{heading(info.dir)}</h1><b>연안항 <ArrowRight size={14}/> {info.label}</b></div>
     <button aria-label="다음 항로" onClick={()=>choose((route+1)%3)}><ChevronRight/></button>
    </section>
    <button className="sa-wheel" aria-label="다음 목적지로 돌리기" onClick={()=>choose((route+1)%3)}><Compass route={route}/></button>
    <Facts trip={trip}/>
    <button data-qa="start" className="sa-primary" onClick={()=>plan()}><Navigation size={18}/>항로 계획하기</button>
   </div>:v===1?<div className="sa-coast">
    <header><div><Anchor size={21}/>연안 해도</div><div>{history}<MyEntry/></div></header>
    <div className="sa-key"><span>가상 해역　·　제 01 도엽</span><span>COASTAL CHART</span></div>
    <Chart route={route} choose={choose}/>
    <div className="sa-guide"><span><i/>선택한 항로</span><span><i/>다른 항로</span></div>
    <div className="sa-harbour">
     <div><label>{info.water} 경유</label><h2>연안항 → {info.label}</h2></div>
     <strong>{info.distance} <small>해리</small></strong>
    </div>
    <button data-qa="start" className="sa-primary" onClick={()=>plan()}>이 항로로 계획<ArrowRight size={19}/></button>
   </div>:<div className="sa-book">
    <header><div>항해 수첩</div><div><button data-qa="start" className="sa-new" onClick={()=>plan()}><Plus size={17}/>새 항해</button><MyEntry/></div></header>
    <button className="sa-drawing" aria-label="최근 항해 펼치기" onClick={()=>note(entries[0])}>
     <div className="sa-print"><SailPrint/><span>Coastal logbook</span><em>N° {String(entries[0].id).padStart(2,'0')}</em></div>
     <div className="sa-seal"><span>MARIN</span><Anchor size={30}/><span>PORT　01</span></div>
    </button>
    <section className="sa-memo"><div><small>최근 입항 기록</small><h2>{ports[entries[0].route].label} 항해</h2></div>
     <button aria-label="이 항로로 다시 출항" onClick={()=>plan(entries[0])}><RotateCcw size={16}/>다시 가기</button></section>
    <p>{entries[0].text||'입항을 마치고 기록한 항로예요.'}</p>
    <div className="sa-recent"><b>지난 항해 {entries.length}회</b><button data-my-record="" onClick={()=>setPage('log')}>모두 보기<ChevronRight size={15}/></button></div>
    {entries.slice(0,2).map(row)}
   </div>:<section key={page} className="sa-inner" inert={stop}>
    <header><button className="sa-back" data-qa={!stop?'back':undefined} onClick={back} aria-label="뒤로"><ArrowLeft size={20}/></button><b>{titles[page]}</b><span/></header>
    {page==='plan'?<>
     <Chart route={route} choose={choose}/>
     <div className="sa-title"><h2>연안항 → {info.label}</h2><b>{heading(info.dir)}</b></div>
     <Facts trip={trip}/>
     <div className="sa-plan-control"><b>출항 시각</b><button disabled={at<=360} aria-label="30분 앞당기기" onClick={()=>{mark([]);update({...trip,at:Math.max(360,at-30)})}}><Minus size={17}/></button><span>{clock(at)}</span><button disabled={at>=1110} aria-label="30분 미루기" onClick={()=>{mark([]);update({...trip,at:Math.min(1110,at+30)})}}><Plus size={17}/></button></div>
     <div className="sa-plan-control"><b>평균 속도</b>{[4,6,8].map(n=><button key={n} aria-pressed={knots===n} onClick={()=>{mark([]);update({...trip,knots:n})}}>{n}노트</button>)}</div>
     <footer><p>가상 해역과 항해 기록을 체험하는 앱이에요. 실제 항해에 사용할 수 없어요.</p><button className="sa-primary" data-qa="check" onClick={()=>setPage('check')}>출항 준비<ArrowRight size={19}/></button></footer>
    </>:page==='check'?<>
      <div className="sa-title"><h2>{info.label} 출항 준비</h2><b>{checked.length} / 3</b></div>
      <div className="sa-progress"><i style={{width:checked.length/3*100+'%'}}/></div>
      <Facts trip={trip}/>
      <p>모의 항해를 시작하기 전에 세 항목을 확인하세요.</p>
      {controls.map((label,i)=><button key={i} className="sa-task" role="checkbox" aria-checked={checked.includes(i)} onClick={()=>mark(checked.includes(i)?checked.filter(n=>n!==i):[...checked,i])}><span>{checked.includes(i)&&<Check size={18}/>}</span>
        <div><b>{label}</b><small>{[clock(at)+' · '+info.label,'선장 1명과 승객 3명','가상 항적을 일지에 자동 기록'][i]}</small></div></button>)}
      <footer><button className="sa-primary" data-qa="depart" disabled={checked.length!==3} onClick={depart}>{checked.length!==3?'남은 항목 '+(3-checked.length)+'개':'모의 출항'}</button></footer>
    </>:page==='run'?<>
      <div className="sa-title"><h2>{air?'입항 준비 완료':paused?'잠시 정지':info.label+' 항해 중'}</h2><b>{Math.floor(progress*100)}%</b></div>
      <div className="sa-progress"><i style={{width:progress*100+'%'}}/></div>
      <Chart route={route} progress={progress}/>
      <div className="sa-row"><span>가상 시각<b>{clock(at+Math.floor(progress*total))}</b></span><span>남은 거리<b>{((1-progress)*info.distance).toFixed(1)}<small> 해리</small></b></span><span>도착 예정<b>{clock(at+total)}</b></span></div>
      <div className="sa-transport">
       <button disabled={air} onClick={()=>pause(!paused)}>{paused?<Play size={18}/>:<Pause size={18}/>}{paused?'재개':'일시 정지'}</button>
       <button disabled={air} data-qa="advance" onClick={()=>set(old=>Math.min(120,old+30))}><FastForward size={18}/>구간 건너뛰기</button>
      </div>
      <footer><p>실제 위치를 사용하지 않는 12초 항해 모사예요.</p><button data-qa="arrive" disabled={!air} className="sa-primary" onClick={arrive}><Flag size={18}/>입항하고 일지 보기</button></footer>
    </>:page==='record'?<>
      {arrived&&<div className="sa-done" role="status"><Check size={18}/>항해 일지에 추가했어요.</div>}
      <div className="sa-title"><h2>연안항 → {ports[last.route].label}</h2><b>#{String(last.id).padStart(2,'0')}</b></div>
      <Chart route={last.route} progress={1}/>
      <div className="sa-row"><span>출항<b>{clock(last.at)}</b></span><span>입항<b>{clock(last.at+duration(last))}</b></span><span>거리<b>{ports[last.route].distance}<small> 해리</small></b></span></div>
      <label className="sa-write">항해 메모<textarea rows={2} value={last.text} placeholder="이번 항해에서 기억하고 싶은 순간" onChange={e=>annotate(e.target.value)}/></label>
      <FlowLink to="compose" label="항해 이야기 쓰기" subject={'연안항에서 '+ports[last.route].label+'까지 · '+clock(last.at)+' 출항'}/>
      <footer><p>이 체험을 열어 둔 동안 기록과 메모가 유지돼요.</p><button className="sa-primary" onClick={back}>전체 일지 보기<ArrowRight size={18}/></button></footer>
    </>:<>
      <div className="sa-title"><h2>항해 {entries.length}회</h2><b>총 {entries.reduce((m,e)=>m+ports[e.route].distance,0).toFixed(1)} 해리</b></div>
      {entries.map(row)}
      <FlowLink to="date" label="요트 투어 일정 보기" subject="요트 투어"/>
      <footer><button className="sa-primary" onClick={back}>홈으로 돌아가기</button></footer>
    </>}
   </section>}
   {stop&&<div className="sa-dim"><div role="alertdialog" aria-modal="true" aria-label="항해 중단"><h2>항해를 중단할까요?</h2><p>입항 전에 나가면 항적은 기록되지 않아요.</p><button className="sa-primary" data-qa="back" onClick={back}>계속 항해</button><button className="sa-cancel" onClick={()=>{confirm(false);setPage('home')}}>중단하고 돌아가기</button></div></div>}
 </div>
}
