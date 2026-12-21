import {FlowLink} from '../../account'
import {useAppNav} from '../../AppNav'
import {useState,useLayoutEffect,useRef,type CSSProperties} from 'react'
import {ArrowLeft,ArrowUpRight,Bell,BellOff,CalendarCheck,ChevronRight,Clock,Footprints,Heart,History,PawPrint,Pill,Plus,Soup,UsersRound} from 'lucide-react'
import {MyEntry} from '../../account'
import {Art,photos,Pup} from './Art'
import './ward.css'
export {Art} from './Art'
const basic={font:'Pretendard, sans-serif',gap:'13px',duration:'220ms'}
const steps=['급식·산책 일정','약 알림 설정','가족 담당 지정','인계 메모','인수 확인','돌봄 완료·기록']
export const specs=[
 {id:'sj-ward-01',title:'두부의 하루',action:'시간 순서대로 할 일을 확인하기',layout:'강아지 일러스트와 오늘의 돌봄 목록',nav:'완료 수와 가족 내역',theme:{...basic,bg:'#fff9ef',surface:'#ffffff',ink:'#41261f',muted:'#825e4c',accent:'#ac371a',onAccent:'#ffffff',line:'#eddccd',radius:'18px'},steps},
 {id:'sj-ward-02',title:'가족 당번표',action:'가족별 산책과 급식 담당자 확인',layout:'반려견 사진과 인계 상태별 가족 탭',nav:'가족 선택과 공동 기록',theme:{...basic,bg:'#f1f7f4',surface:'#ffffff',ink:'#173931',muted:'#4f7069',accent:'#116351',onAccent:'#ffffff',line:'#d5e6df',radius:'14px'},steps},
 {id:'sj-ward-03',title:'돌봄 시계',action:'알림과 가까운 일정을 확인하기',layout:'하루 진행 시계와 다음 돌봄 요약',nav:'알림 서랍과 시간 변경',theme:{...basic,bg:'#17182c',surface:'#252741',ink:'#fffaff',muted:'#b8b7d4',accent:'#faca8d',onAccent:'#301f19',line:'#3b3c59',radius:'24px'},steps}
]
const people=['나','엄마','동생'],icons=[Soup,Pill,Footprints],kind=['급식','복약','산책']
type Job={id:number,k:number,time:string,title:string,owner:number,alarm:boolean,status:'완료'|'예정'|'인수 대기'|'인수 확인',memo:string,old?:number}
function make(id:number,k:number,time:string,title:string,owner:number):Job{return {id,k,time,title,owner,alarm:true,status:'예정',memo:''}}
const tasks:Job[]=[{...make(0,0,'08:00','아침 급식',0),status:'완료',memo:'깨끗하게 다 먹었어요.'},make(1,1,'13:20','복약 확인',1),make(2,2,'17:00','저녁 산책',2),make(3,0,'19:00','저녁 급식',0)]
const headings={home:'',detail:'돌봄 상세',edit:'일정 수정',new:'일정 추가',hand:'담당자 인계',accept:'인수 확인',history:'돌봄 기록',alarms:'알림 관리',all:'오늘의 일정',check:'완료 확인'}
type Page=keyof typeof headings
export default function Ward({variant:v}:{variant:number,os:'ios'|'android',slot:any}){
 const style=Object.fromEntries(Object.entries(specs[v].theme).map(([k,t])=>['--wd-'+k,t])) as CSSProperties
 const [all,update]=useState(tasks),[who,filter]=useState(-1),[log,add]=useState(['08:00 아침 급식 완료 · 나'])
 const [chosen,pick]=useState(1),[trail,path]=useState<Page[]>(['home']),[draft,edit]=useState(tasks[1])
 const seq=useRef(4),root=useRef<HTMLDivElement>(null)
 const pg=trail.at(-1)!,job=all.find(j=>j.id===chosen)!,list=all.slice().sort((a,b)=>a.time.localeCompare(b.time))
 const done=all.filter(j=>j.status==='완료').length,next=list.find(j=>j.status!=='완료'),pending=list.filter(j=>j.status==='인수 대기')
 useLayoutEffect(()=>{root.current?.scrollTo(0,0)},[pg])
 const go=(p:Page)=>path(t=>[...t,p])
 const back=()=>path(t=>t.slice(0,-1))
 const home=()=>path(['home'])
 function show(j:Job){pick(j.id);go('detail')}
 function start(){edit(make(seq.current,0,'12:00','',0));go('new')}
 function save(j:Job,label:string){
  const fresh=pg==='new'
  if(fresh)seq.current++
  update(fresh?[...all,j]:all.map(item=>item.id===j.id?j:item))
  pick(j.id);filter(-1)
  add([j.time+' '+j.title+' · '+label+' · '+people[j.owner]+(j.memo?' — '+j.memo:''),...log])
  path(['home','detail'])
 }
 const details=(j:Job)=>{const Icon=icons[j.k];return <><i className={'wd-icon wd-i'+j.k}><Icon size={21}/></i><span><b>{j.title}</b><small>{j.time} · {people[j.owner]}{j.alarm?' · 알림':''}</small></span></>}
 const row=(j:Job,first=false)=><button key={j.id} className="wd-row" data-job={j.id} data-qa={first?'start':undefined} onClick={()=>show(j)}>
  {details(j)}<em className={j.status==='완료'?'wd-ok':j.status==='인수 대기'?'wd-pending':''}>{j.status}</em><ChevronRight size={16}/>
 </button>
 const heading=<header><strong><PawPrint/>{['포포 케어','우리가족 돌봄','하루 보살핌'][v]}</strong><button data-my-record="" aria-label="지난 돌봄 보기" onClick={()=>go('history')}><History size={20}/></button><button aria-label="일정 추가" onClick={start}><Plus size={22}/></button><MyEntry/></header>
 const choices=(a:string[],n:number,set:(i:number)=>void)=><div className="wd-tabs">{a.map((s,i)=><button key={s} aria-pressed={n===i} onClick={()=>set(i)}>{s}</button>)}</div>
 const a=<><div className="wd-meet"><section><small>두부 · 3살</small><h2>오늘도 잘<br/>부탁해요!</h2><b><Heart size={16} fill="currentColor"/>{done} / {all.length} 완료</b></section><Pup/></div>
  <h3>오늘 할 일</h3><div className="wd-scroll">{list.map(j=>row(j,j.id===(next||list[0]).id))}</div></>
 const b=<><div className="wd-profile"><img src={photos[0]} alt="두부"/><span>우리 집 토리<small>가족 {people.length}명 · 인수 대기 {pending.length}건</small></span></div>
  <div className="wd-title"><h2>오늘의 당번</h2><UsersRound/></div>{choices(['전체',...people],who+1,i=>filter(i-1))}
  <div className="wd-scroll">{list.filter(j=>who<0||j.owner===who).sort((a,b)=>Number(a.status==='완료')-Number(b.status==='완료')).map((j,i)=><button key={j.id} className="wd-person" data-qa={i===0?'start':undefined} onClick={()=>show(j)}><img alt="" src={photos[j.k]}/><span>{j.title}<small>{j.time} · {people[j.owner]}</small></span><em>{j.status}</em></button>)}
   {who>=0&&!all.some(j=>j.owner===who)&&<p>맡은 일정이 없어요.</p>}</div></>
 const c=<><div className="wd-dial"><div style={{background:'conic-gradient(#faca8d '+100*done/all.length+'%, #383857 0)'}}><span>오늘의 돌봄<b>{done} / {all.length}</b>완료</span></div></div>
  <button className="wd-next" data-qa="start" onClick={()=>show(next||list[0])}><small>{next?'다음 할 일 · '+next.time:'모든 돌봄 완료'}</small><strong>{next?.title||'오늘의 기록'}</strong><ArrowUpRight/></button>
  <div className="wd-scroll">{list.filter(j=>j!==next).map(j=>row(j))}</div></>
 const cancel=<button className="wd-soft" onClick={back}>취소</button>
 const entry=<div className="wd-row wd-summary">{details(job)}<em>{job.status}</em></div>
 const hint=<small className="wd-note">가상 가족 일정 · 알림과 인계는 이 창에서만 표시돼요.</small>
 useAppNav({
   visible:['home','all','alarms','history'].includes(pg),home:['두부','우리 가족','돌봄'][v],onHome:home,my:false,
   tabs:[
     {label:'일정',icon:'calendar',active:pg==='all',go:()=>path(['home','all'])},
     {label:'알림',icon:'bell',active:pg==='alarms',go:()=>path(['home','alarms'])},
     {label:'돌봄 기록',icon:'history',active:pg==='history',go:()=>path(['home','history'])}
   ],
   search:{hint:'일정, 시간, 담당자 또는 메모',items:list.map(j=>({
     preview:()=><img src={photos[j.k]} alt=""/>,title:j.title,detail:[j.time,people[j.owner],j.status].join(' · '),keywords:kind[j.k]+' '+j.memo,
     go:()=>show(j)
   }))}
 })
 return <div ref={root} className={'wd-root wd-'+v} style={style}>
  {pg==='home'?<div className="wd-home">{heading}{[a,b,c][v]}{hint}</div>:<div className="wd-page">
   <header><button data-qa="back" aria-label="뒤로" onClick={back}><ArrowLeft size={22}/></button><strong>{headings[pg]}</strong></header>
   {pg==='all'?<>{list.map(j=>row(j))}<button className="wd-primary" onClick={start}>일정 추가</button></>:pg==='history'?<>
     <h3>인수 대기 · {pending.length}건</h3>{pending.map(j=>row(j))}<FlowLink to="teamSpace" label="돌봄 가족 관리" subject="두부 돌봄"/>
     <h3>최근 활동</h3>{log.map((s,i)=><p className="wd-log" key={i}>{s}</p>)}
   </>:pg==='alarms'?<>
    <p>알림을 켠 일정이 이곳에 표시돼요. 실제 기기 알림은 울리지 않아요.</p>
    {list.filter(j=>j.alarm&&j.status!=='완료').map(j=>row(j))}
    {!list.some(j=>j.alarm&&j.status!=='완료')&&<p>남아 있는 알림이 없어요.</p>}
    <FlowLink to="quiet" label="방해 금지 시간 설정" subject="돌봄 알림"/>
    <button className="wd-primary" onClick={()=>go('all')}>전체 일정에서 설정</button>
   </>:pg==='new'||pg==='edit'?<>
    <h3>돌봄 종류</h3>{choices(kind,draft.k,k=>edit({...draft,k}))}
    <label>할 일<input placeholder="돌봄 내용" value={draft.title} onChange={e=>edit({...draft,title:e.target.value})}/></label>
    <label>예정 시간<input type="time" value={draft.time} onChange={e=>edit({...draft,time:e.target.value})}/></label>
    {pg==='new'&&<><h3>담당자</h3>{choices(people,draft.owner,owner=>edit({...draft,owner}))}</>}
    <button className="wd-alarm" aria-label="알림 설정" aria-pressed={draft.alarm} onClick={()=>edit({...draft,alarm:!draft.alarm})}>
     {draft.alarm?<Bell size={19}/>:<BellOff size={19}/>}시간 알림<b>{draft.alarm?'켜짐':'꺼짐'}</b></button>{hint}
    <button className="wd-primary" disabled={!draft.title.trim()||!draft.time} onClick={()=>save({...draft,title:draft.title.trim()},pg==='new'?'일정 추가':'일정 수정')}>저장</button>{cancel}
   </>:<>{entry}
    {pg==='detail'?<>
      <section className="wd-summary"><p><Clock size={17}/>{job.time} · {kind[job.k]} · 알림 {job.alarm?'켜짐':'꺼짐'}</p>
       <p><UsersRound size={17}/>{job.old!==undefined&&people[job.old]+' → '}{people[job.owner]} · {job.status}</p>
       <p>{job.memo||'남긴 메모가 없어요.'}</p></section>
      <FlowLink to="talk" label="가족에게 메시지" subject={job.title+' · 돌봄 가족'}/>
      {job.status==='인수 대기'?<button className="wd-primary" onClick={()=>go('accept')}>인수 확인</button>:job.status==='완료'?<button className="wd-primary" onClick={()=>save({...job,status:'예정'},'완료 취소')}>완료 취소</button>:<>
       <button className="wd-primary" onClick={()=>go('check')}>돌봄 완료</button>
       <button className="wd-wide" onClick={()=>{edit({...job,owner:(job.owner+1)%people.length,memo:''});go('hand')}}>담당자 인계</button></>}
      {job.status!=='완료'&&<button className="wd-wide" onClick={()=>{edit(job);go('edit')}}>시간·알림 수정</button>}
      <button className="wd-soft" onClick={home}>홈으로</button>
    </>:pg==='hand'?<>
      <h3>누구에게 맡길까요?</h3><div className="wd-tabs">{people.map((n,i)=>i===job.owner?null:<button key={n} aria-pressed={draft.owner===i} onClick={()=>edit({...draft,owner:i})}>{n}</button>)}</div>
      <label>인계 메모<textarea value={draft.memo} onChange={e=>edit({...draft,memo:e.target.value})} placeholder="다음 담당자에게 남길 말"/></label>
      <button className="wd-primary" onClick={()=>save({...draft,old:job.owner,status:'인수 대기'},'인계 요청')}>인계 요청</button>{cancel}
    </>:pg==='accept'?<>
     <h2>{people[job.owner]} 담당으로 확인할까요?</h2><p>{job.memo||'메모 없음'}</p>{hint}
     <button className="wd-primary" onClick={()=>save({...job,status:'인수 확인'},'인수 확인')}>인수하기</button>
     <button className="wd-wide" onClick={()=>save({...job,owner:job.old??0,old:undefined,status:'예정'},'인계 철회')}>인계 철회</button>{cancel}
    </>:<>
     <h2>완료한 일정인가요?</h2><p>중복 돌봄을 막기 위해 담당자와 시간을 확인해 주세요.</p>
     <button className="wd-primary" onClick={()=>save({...job,status:'완료'},'완료')}>완료 확정</button>{cancel}
    </>}
   </>}
  </div>}
 </div>
}
