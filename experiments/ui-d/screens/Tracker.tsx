import {useContext,useMemo,useState} from 'react'
import {Accessory} from './Accessory'
import {Pref} from './parts'
import {routes} from './member-routes'
import {CalendarDays,Check,CheckCircle2,Clock3,ChevronLeft,ChevronRight,Timer,Repeat2,AlarmClock,ChartLine,Trophy,Trash2,Plus,CalendarCheck2,ArrowUpRight,ClipboardCheck} from 'lucide-react'
import {Line,Choices,Next,Hero,Done,type PageProps} from './Journeys'
import './tracker.css'
import './plus-members.css'
type Task={series?:string,name:string,start:string,end:string,date:number,loop:number,alarm:number,ok:boolean}
type Log={name:string,date:number,minutes:number}
const week='일월화수목금토'.split(''),cycles=['반복 안 함','매일','매주','매월'],reminds=['없음','시작할 때','10분 전','30분 전','하루 전']
const schedule:Task[]=[['주간 계획', '09:00','09:30'],['작업실 모임','14:00','15:20'],['오늘의 기록','20:00','20:20']].map(([name,start,end],i)=>({name,start,end,date:21,loop:i===2?1:0,alarm:i===1?2:0,ok:i===0,series:i===2?'daily':undefined}))
for(let i=22;i<=31;i++)schedule.push({...schedule[2],date:i})
const logs:Log[]=[22,43,27,38,54,20,48].map((minutes,i)=>({name:['아침 집중','함께한 시간','저녁 집중'][i%3],date:15+i,minutes}))
// The studio catalogue keeps its generic examples. Seed each live app only until its own edits exist.
const activityNames:Record<string,[string,string,string]>={
 film:['필름과 배터리 확인','연남점 카메라 픽업','노을빛 거리 촬영'],
 stage:['장비 반입 확인','밴드 사운드 체크','저녁 합주 리허설'],
 walk:['아침 공원 한 바퀴','오후 산책 교대','저녁 산책'],
 clay:['유약 시편 준비','가마 온도 확인','구움색 관찰 메모'],
 campus:['영단어 복습','도서관 캠 스터디','토익 듣기'],
 audio:['골목 새소리','강가의 물결','저녁 기차 소리'],
 book:['교환할 책 포장','동네 책방에서 교환','독서 모임'],
 garden:['온실 환기','관수 장치 확인','저녁 센서 점검'],
 route:['승강기 운행 확인','도서관 우회 경로','귀갓길 동선 확인'],
 dye:['면직물 준비','쪽물 들이기','마른 견본 색 비교'],
 press:['활자 고르기','두 가지 잉크 시험','포스터 교정'],
 orbit:['관측지 날씨 확인','망원경 점검','달 표면 관측'],
 basket:['냉장고 재고 확인','시장에서 채소 사기','가족 장보기 정산'],
 sail:['출항 전 준비','연안항에서 출항','항해일지 정리'],
 tide:['해변 산책','조각 분류','유리 공방 작업'],
 night:['기상 시간 확인','낮잠 알람','잠들기 전 소리 듣기'],
 closet:['출근 코디 고르기','세탁 옷 찾기','내일 입을 옷 준비'],
 boulder:['초록 홀드 연습','경사벽 등반','완등 루트 복습'],
 rail:['출발역으로 이동','열차 탑승','귀가 열차 확인'],
 split:['공동 경비 확인','식사 비용 나누기','여행비 정산'],
 post:['안부 엽서 쓰기','우체통 확인','나에게 편지 보내기'],
 ramen:['오늘 메뉴 확인','대기 등록','방문 후기 쓰기'],
 vinyl:['신보 듣기','레코드 가게 방문','저녁 감상회'],
 mission:['아침 독서 미션','계획표 실천','집중 미션'],
 bouquet:['꽃 배송 알림 확인','꽃다발 받기','꽃병 물 갈기'],
 car:['공기압 확인','정비소 방문','정비 내역 정리'],
 cardcase:['여권과 지갑 챙기기','여행 가방 무게 확인','보조 배터리 충전'],
 choir:['발성 연습','파트별 연습','전곡 맞추기'],
 cinema:['상영 시간 확인','독립 영화 관람','감독과의 대화'],
 circle:['친구에게 안부 보내기','모임 일정 조율','그룹 통화'],
 court:['라켓 점검','복식 경기','저녁 서브 연습'],
 crew:['매장 열기','오후 근무','마감 정리'],
 ferry:['출근길 주행','강변 자전거길','귀갓길 주행'],
 garage:['주차장 찾기','주차 시간 연장','출차 정산'],
 kiosk:['아침 커피 픽업','오후 주문','스탬프 확인'],
 laundry:['세탁물 분류','현관 앞 수거','세탁물 배송 확인'],
 lens:['숲길 탐조','습지 새 관찰','도감 정리'],
 locker:['택배함 확인','반품 접수','보관 물품 수령'],
 loop:['저속 운지 연습','셋잇단음표 연습','템포 올리기'],
 lost:['유실물 센터 확인','분실물 수령','신고 내역 정리'],
 paddle:['집결지 이동','카약 체험','장비 반납'],
 perks:['오늘 식단 확인','점심 식권 사용','잔여 식권 확인'],
 petcam:['아침 급식 확인','낮잠 관찰','카메라 점검'],
 podcast:['출근길 뉴스','산책하며 인터뷰 듣기','잠들기 전 라디오'],
 pour:['아침 핸드드립','산미 비교 추출','디카페인 내리기'],
 rally:['회복 조깅','크루 러닝','저녁 강변 달리기'],
 resale:['입찰가 확인','카메라 상태 문의','낙찰 결과 확인'],
 scanner:['영수증 스캔','문서 정리','파일 내보내기'],
 shelf:['가구 치수 재기','나눔 장소 확인','가구 인계'],
 shelter:['오전 열람실','독해 문제 풀이','저녁 자습'],
 sign:['수평선 찾기','삼분할 구도 연습','역광 촬영 퀴즈'],
 sky:['세탁기 돌리기','햇볕에 빨래 널기','마른 옷 정리'],
 sortit:['유리병 씻기','종이 상자 정리','재활용품 배출'],
 stadium:['입장권 확인','야구장으로 이동','응원 기록 쓰기'],
 stay:['여행 짐 준비','숙소 체크인','내일 일정 확인'],
 stitch:['기초 코 만들기','단수 세며 뜨기','실 정리'],
 studio:['수업 준비물 확인','도예 실습','작품 사진 정리'],
 tailor:['옷 치수 재기','수선실 방문','수선한 옷 찾기'],
 volunteer:['도시락 포장','마을 정원 돌보기','유기견 산책'],
 ward:['아침 사료 주기','공원 산책','저녁 돌봄 인계']
}
const intervals:Record<string,[number,number,number,number]>={
 night:[410,450,480,2940],crew:[180,240,300,1680],shelter:[90,120,80,720],
 pour:[3,5,4,30],ferry:[18,28,21,180],walk:[28,32,20,210],
 sail:[70,120,50,600],volunteer:[60,90,45,510],loop:[12,20,15,120]
}
const sessionTitles:Record<string,[string,string,string]>={
 night:['밤잠','주말 수면','밤잠'],
 clay:['유약 배합','가마 관리','시편 정리'],
 crew:['오전 근무','오후 근무','마감 근무'],
 sail:['연안항 항해','연안 코스','저녁 항해'],
}
function seedAgenda(names:string[]):Task[]{
 const start=['09:00','14:00','20:00'],end=['09:30','15:20','20:20']
 return names.map((name,i)=>({name,date:21,start:start[i],end:end[i],loop:0,alarm:i===1?2:0,ok:i===0}))
}
function seedActivity(key:string,names:string[]):Log[]{
 const minutes=intervals[key]||[22,43,27]
 return [2,4,7,9,11,13,15,16,17,18,19,20,21].map((date,i)=>({name:names[i%3],minutes:minutes[i%3],date}))
}
const make=(date:number):Task=>({name:'',start:'10:00',end:'10:30',date,loop:0,alarm:2,ok:false})
const weekdays=(day:number)=>week[(day+1)%7]
const time=(m:number)=>m<60?m+'분':Math.floor(m/60)+'시간 '+(m%60?m%60+'분':'')
const display=(day:number)=>'12월 '+day+'일 '+weekdays(day)+'요일'
function month(date:number,change:(n:number)=>void,days:Set<number>){
 return <div className="tk-month">{week.map(x=><b key={x}>{x}</b>)}<i/><i/>{Array.from({length:31},(_,i)=><button key={i} aria-pressed={date===i+1} aria-label={i+1+'일'} onClick={()=>change(i+1)}>{i+1}{days.has(i+1)&&<i/>}</button>)}</div>
}
// Preserve a full seven-day window at the edges of this December-only calendar.
const weekStarts=[1,7,14,21,25]
const weekStart=(n:number)=>Math.max(1,Math.min(25,n-n%7))
function CalendarChoice({day,todo,choose,look}:{day:number,todo:Task[],choose:(n:number)=>void,look:string}){
 const [full,expand]=useState(false)
 const [windowStart,shift]=useState(()=>weekStart(day))
 const start=day>=windowStart&&day<windowStart+7?windowStart:weekStart(day)
 const days=new Set(todo.map(t=>t.date))
 const items=Array.from({length:7},(_,i)=>{
  const n=start+i,entries=todo.filter(t=>t.date===n),done=entries.filter(t=>t.ok).length
  const label=look==='sh-week-01'?n+'일\n'+weekdays(n):n+'일 '+weekdays(n)+'요일'
  return {id:String(n),label,detail:entries.length?'일정 '+entries.length+'개 · 완료 '+done+'개':'일정 없음'}
 })
 function pick(n:number){
  shift(n>=start&&n<start+7?start:weekStart(n))
  choose(n)
  expand(false)
 }
 function jump(direction:number){
  const first=weekStarts[weekStarts.indexOf(start)+direction]
  if(first===undefined)return
  shift(first)
  choose(Math.max(first,Math.min(first+6,day+direction*7)))
 }
 const enhanced=look.startsWith('sh-week-')
 const calendar=month(day,pick,days)
 return <>
  {enhanced&&<div className="plus-week-nav">
   <button aria-label="이전 주" disabled={start===1||full} onClick={()=>jump(-1)}><ChevronLeft size={18}/></button>
   <button aria-expanded={full} onClick={()=>expand(!full)}><CalendarDays size={17}/>{full?'주간 일정 보기':'월간 달력 보기'}</button>
   <button aria-label="다음 주" disabled={start===25||full} onClick={()=>jump(1)}><ChevronRight size={18}/></button>
  </div>}
  {full?calendar:<Accessory key={look==='sh-week-03'?start+'-'+day:'days'} slot="week" label="주간 일정" items={items} value={String(day)}
   onSelect={value=>{if(items.some(t=>t.id===value))pick(Number(value))}}>
   {calendar}
  </Accessory>}
 </>
}
export function Tracker({page,data:d,brand,v,set,go,back,close,notify,root}:PageProps){
 const weekLook=useContext(Pref).selected.week||'original'
 const key:string=d.flowApp||'',names=activityNames[key]
 const sample=useMemo(()=>names?seedAgenda(names):schedule,[names])
 const history=useMemo(()=>names?seedActivity(key,sessionTitles[key]||names):logs,[key,names])
 const metric=routes[key]?.insights
 const todo:Task[]=d.todo||sample,day=d.day||21,displayed=todo.map((x,i)=>({...x,i})).filter(x=>x.date===day).sort((a,b)=>a.start.localeCompare(b.start))
 const index=d.idx??(page==="repeatScope"?2:1),task=todo[index]||make(day),draft:Task=d.draftTask||((page==='taskNew'||page==='taskTime')?make(day):task),patch=(x:Partial<Task>)=>set({draftTask:{...draft,...x}})
 const action=(id:string)=>()=>go(id)
 const fresh=()=>{set({draftTask:make(day),idx:-1});go('taskNew')}
 const saveTask=(skip=false)=>{
 if(!draft.name.trim()){notify('일정 이름을 입력해 주세요');return}
 if(draft.end<=draft.start||!draft.start){notify('종료 시간을 확인해 주세요');return}
 const conflict=todo.find((t,i)=>i!==index&&t.date===draft.date&&draft.start<t.end&&draft.end>t.start)
 if(conflict&&!skip){set({conflict:conflict.name});go('overlap');return}
 const newEvent=index===-1||page==='taskNew'
 const series='day-'+draft.date+'-'+(d.sequence||0)
 const next=newEvent?[...todo]:todo.filter((t,i)=>!(task.series&&d.scope===1&&t.series===task.series&&i>index&&t.date>task.date)),n=newEvent?next.length:index
 const isolated=!!task.series&&d.scope!==1&&!newEvent
 next[n]={...draft,series:isolated||!draft.loop?undefined:series,loop:isolated?0:draft.loop}
 const every=[0,1,7,31][next[n].loop]
 if(every)for(let i=draft.date+every;i<=31;i+=every)next.push({...draft,series,date:i,ok:false})
 set({todo:next,sequence:(d.sequence||0)+1,day:draft.date,idx:n,draftTask:null,scope:0});root('taskDetail')
 }
 const taskList=<div className="tk-agenda">{displayed.map((t)=><div key={t.i} className="tk-entry" data-ok={t.ok}><button aria-label={t.name+' 완료 전환'} aria-pressed={t.ok} onClick={()=>{const next=todo.map((x,i)=>i===t.i?{...x,ok:!x.ok}:x);set({todo:next});if(next.filter(x=>x.date===day).every(x=>x.ok))go('dayComplete')}}>{t.ok&&<Check size={14}/>}</button><button onClick={()=>{set({idx:t.i,draftTask:null});go('taskDetail')}}><small>{t.start} – {t.end}</small><b>{t.name}</b>{!!t.loop&&<Repeat2 size={15}/>}</button></div>)}
 {!displayed.length&&<p className="j-note">비어 있는 날이에요. 새 일정을 추가해 보세요.</p>}</div>
 const dates=<div className="tk-day"><button aria-label="전날" disabled={day===1} onClick={()=>set({day:day-1})}><ChevronLeft/></button><b>{display(day)}</b><button aria-label="다음 날" disabled={day===31} onClick={()=>set({day:day+1})}><ChevronRight/></button></div>
 const items:Log[]=d.logs||history,ri=d.ri??items.length-1,log=items[ri]||history[history.length-1],draftLog:Log=d.draftLog||(page==='activityNew'?{name:'',minutes:30,date:21}:log)
 const editLog=(part:Partial<Log>)=>set({draftLog:{...draftLog,...part}}),range=d.range||0,periods=['7일','14일','한 달'],minDate=[15,8,1][range],selected=items.filter(x=>x.date>=minDate),sum=selected.reduce((n,x)=>n+x.minutes,0)
 const goal=d.goal||intervals[key]?.[3]||(page==='milestone'?210:300),percent=Math.min(100,Math.round(sum/goal*100)),arr=Array.from({length:7},(_,i)=>items.reduce((n,t)=>n+(t.date===15+i?t.minutes:0),0))
 const suggested=key==='night'?[360,420,480]:key==='crew'?[120,240,360]:key==='pour'?[3,4,5]:[15,30,60]
 const startLog=()=>{set({draftLog:names?{name:'',date:21,minutes:suggested[1]}:null});go('activityNew')}
 const chart=<div className="tk-bars">{arr.map((x,i)=><button aria-label={15+i+'일 '+x+'분'} key={i} onClick={()=>{set({logDay:15+i});go('breakdown')}} aria-pressed={i+15===(d.logDay||21)}><small>{x}</small><i style={{height:Math.round(x/Math.max(...arr,1)*93)+2}}/><span>{weekdays(i+15)}</span></button>)}</div>
 const ring=<div className="tk-ring" style={{background:'conic-gradient(var(--j-accent) '+percent+'%, var(--j-line) 0)'}}><div><b>{percent}%</b><small>목표 {time(goal)}</small></div></div>
 const logList=(list:Log[])=>list.length?<div className="j-card">{[...list].reverse().map(x=><Line key={items.indexOf(x)} label={x.name} desc={display(x.date)} value={time(x.minutes)} go={()=>{set({ri:items.indexOf(x),draftLog:null});go('activityDetail')}}/>)}</div>:<p className="j-note">아직 기록이 없어요.</p>
 const stat=<div className="tk-sum"><small>{minDate===1?'이번 달':'최근 '+periods[range]} · {selected.length}회</small><strong>{time(sum)}</strong><span>목표까지 {time(Math.max(0,goal-sum))}</span></div>
 switch(page){
 case 'insights':return <><div className="j-row"><h1>{metric||'나의 활동'}</h1><button onClick={action('rangeSelect')}>{periods[range]} <CalendarDays size={17}/></button></div>{v===0?<><div className="tk-paper">{stat}{chart}</div></>:v===1?<><div className="tk-metrics">{ring}{stat}</div>{chart}</>:<>{stat}<div className="tk-strip">{arr.map((n,i)=><button key={i} onClick={()=>{set({logDay:15+i});go('breakdown')}}><span>{weekdays(15+i)}</span><b style={{background:'conic-gradient(var(--j-strong) '+Math.min(100,n/Math.max(60,...arr)*100)+'%,var(--j-line) 0)'}}><i>{n}</i></b></button>)}</div><small>최근 일주일 · 분 단위</small></>}
 <div className="j-card"><Line label="활동 내역" value={selected.length+'개'} Icon={ChartLine} go={action('activityList')}/><Line label="목표 설정" value={percent+'%'} Icon={Trophy} go={action('goal')}/></div><div className="j-foot"><Next go={startLog}>기록 추가</Next></div></>
 case 'breakdown':return <><Hero label="일주일 활동">{display(d.logDay||21)}</Hero>{chart}{logList(items.filter(x=>x.date===(d.logDay||21)))}<Next muted go={()=>root('insights')}>전체 통계</Next></>
 case 'rangeSelect':return <><Hero Icon={CalendarDays}>어느 기간을 볼까요?</Hero>{periods.map((x,i)=><Line key={i} label={x} desc={'12월 '+[15,8,1][i]+'일부터 오늘까지'} selected={range===i} go={()=>set({range:i})}/>)}<div className="j-foot"><Next go={()=>root('insights')}>통계에 반영</Next></div></>
 case 'activityList':return <><Hero label={selected.length+'개의 활동'}>{time(sum)}</Hero>{logList(selected)}<Next go={startLog}>새 기록</Next></>
 case 'activityDetail':return <><Hero Icon={Timer} label={display(log.date)}>{log.name}</Hero><div className="tk-paper"><div className="tk-sum"><small>{metric||'집중한 시간'}</small><strong>{time(log.minutes)}</strong></div></div><Line label="기록 수정" go={()=>{set({draftLog:log});go('editRecord')}}/><Line danger Icon={Trash2} label="기록 삭제" go={action('eraseRecord')}/><Next muted go={()=>root('activityList')}>목록으로</Next></>
 case 'activityNew':case 'editRecord':return <><label className="j-field">무엇을 했나요?<input value={draftLog.name} onChange={e=>editLog({name:e.target.value})} placeholder="활동 이름"/></label><label className="j-field">12월 날짜<input type="number" min="1" max="21" value={draftLog.date||''} onChange={e=>editLog({date:+e.target.value})}/></label><Hero Icon={Timer} label="활동 시간">{time(draftLog.minutes)}</Hero><input aria-label="활동 시간" type="range" min="1" max={key==='night'?900:key==='crew'?720:180} value={draftLog.minutes} onChange={e=>editLog({minutes:+e.target.value})}/><Choices items={suggested.map(time)} selected={suggested.indexOf(draftLog.minutes)} change={i=>editLog({minutes:suggested[i]})}/><div className="j-foot"><Next disabled={!draftLog.name.trim()||!Number.isInteger(draftLog.date)||draftLog.date<1||draftLog.date>21} go={()=>{const next=items.slice(),n=page==='activityNew'?items.length:ri;next[n]=draftLog;set({logs:next,ri:n,draftLog:null});root(next.filter(x=>x.date>=minDate).reduce((a,x)=>a+x.minutes,0)>=goal?'milestone':'activityDetail')}}>저장하기</Next></div></>
 case 'eraseRecord':return <Done Icon={Trash2} title="기록을 지울까요?" caption={log.name+' · '+time(log.minutes)+'이 통계에서도 사라져요.'}><Next warn go={()=>{set({logs:items.filter((_,i)=>i!==ri),ri:null});root(items.length===1?'emptyRecords':'activityList')}}>삭제하기</Next><Next muted go={back}>취소</Next></Done>
 case 'goal':return <>{ring}<Hero label={periods[range]+' 활동 목표'}>{time(goal)}</Hero><input aria-label="목표 시간" type="range" min="30" max={key==='night'?5040:key==='crew'?3360:720} step="15"  value={goal} onChange={e=>set({goal:+e.target.value})}/><div className="j-foot"><Next go={()=>root(goal<=sum?'milestone':'insights')}>목표 저장</Next></div></>
 case 'milestone':return <Done Icon={Trophy} title="목표를 채웠어요" caption={time(sum)+'을 함께했어요.'}><Next go={action('goal')}>새 목표 세우기</Next><Next muted go={()=>root('insights')}>내 활동 보기</Next></Done>
 case 'emptyRecords':return <Done Icon={ClipboardCheck} title="첫 기록을 남겨보세요" caption="활동을 하나씩 남기면 나의 패턴을 볼 수 있어요."><Next go={()=>{set({logs:[]});startLog()}}>첫 기록 추가</Next></Done>
 case 'agenda':return <><div className="j-row"><h1>12월{routes[key]?.agenda&&<small className="tk-context">{routes[key].agenda}</small>}</h1><button onClick={()=>{set({day:21});go('dayList')}}>오늘 <ArrowUpRight size={17}/></button></div>
    <CalendarChoice key={weekLook} look={weekLook} day={day} todo={todo} choose={n=>set({day:n})}/>
    {dates}{taskList}<Next go={fresh}>일정 추가</Next></>
 case 'dayList':return <>{dates}<Hero Icon={CalendarCheck2} label="오늘의 진행">{displayed.filter(t=>t.ok).length} / {displayed.length} 완료</Hero>{taskList}<div className="j-foot"><Next go={fresh}>일정 추가</Next><Next muted go={()=>root('agenda')}>월간 달력</Next></div></>
 case 'taskNew':case 'taskEdit':return <><Hero label={display(draft.date)}>{page==='taskNew'?'무엇을 할까요?':'일정 바꾸기'}</Hero><label className="j-field">일정 이름<input placeholder="제목을 적어 주세요" value={draft.name} onChange={e=>patch({name:e.target.value})}/></label><div className="j-card"><Line Icon={Clock3} label="시간" value={draft.start+' – '+draft.end} go={()=>{patch({});go('taskTime')}}/><Line Icon={Repeat2} label="반복" value={cycles[draft.loop]} go={()=>{patch({});go('repeat')}}/><Line Icon={AlarmClock} label="알림" value={reminds[draft.alarm]} go={()=>{patch({});go('taskAlarm')}}/></div><div className="j-foot"><Next disabled={!draft.name.trim()} go={()=>task.loop&&page==='taskEdit'?(set({idx:index}),go('repeatScope')):saveTask()}>저장하기</Next></div></>
 case 'taskTime':return <><Hero Icon={Clock3}>시간 선택</Hero>{(['start','end'] as const).map((key,i)=><label className="j-field" key={key}>{i?'종료':'시작'}<input type="time" value={draft[key]} onChange={e=>patch({[key]:e.target.value})}/></label>)}{draft.end<=draft.start&&<p className="j-red">종료 시간을 시작보다 늦게 잡아주세요.</p>}<Next disabled={!draft.start||draft.end<=draft.start} go={back}>선택 완료</Next></>
 case 'repeat':case 'taskAlarm':{const repeat=page==='repeat',values=repeat?cycles:reminds;return <><Hero Icon={repeat?Repeat2:AlarmClock}>{repeat?'얼마나 자주 반복할까요?':'언제 알려드릴까요?'}</Hero><div className="j-card">{values.map((x,i)=><Line label={x} key={x} selected={(repeat?draft.loop:draft.alarm)===i} go={()=>patch(repeat?{loop:i}:{alarm:i})}/>)}</div><Next go={back}>선택 완료</Next></>}
 case 'taskDetail':return <><Hero label={display(task.date)} Icon={CalendarDays}>{task.name||'새 일정'}</Hero><div className="tk-paper"><div className="tk-sum"><small>예정 시간</small><strong>{task.start} – {task.end}</strong></div></div><Line label={cycles[task.loop]} Icon={Repeat2}/><Line label={reminds[task.alarm]} Icon={AlarmClock}/><div className="j-grid"><Next muted go={()=>{set({draftTask:task});go('taskEdit')}}>수정하기</Next><Next muted go={action('taskRemove')}>삭제하기</Next></div><div className="j-foot"><Next go={()=>root('agenda')}>달력 보기</Next></div></>
 case 'overlap':return <Done Icon={Clock3} title="시간이 겹쳐요" caption={'‘'+(d.conflict||sample[1].name)+'’ 일정과 시간이 겹쳐요.'}><Next go={back}>다시 조정</Next><Next muted go={()=>saveTask(true)}>그래도 저장</Next></Done>
 case 'repeatScope':return <><Hero Icon={Repeat2}>어디까지 변경할까요?</Hero>{['이 일정만','이후 반복 일정까지'].map((x,i)=><Line label={x} key={i} selected={(d.scope??0)===i} go={()=>set({scope:i,idx:index})}/>)}<Next go={()=>{saveTask(true);notify((d.scope?'이후 반복 일정도':'이 일정만')+' 수정했어요')}}>변경 적용</Next></>
 case 'taskRemove':return <Done Icon={Trash2} title="일정을 삭제할까요?" caption={task.name+' · '+task.start}><Next warn go={()=>{set({todo:todo.filter((_,i)=>i!==index)});root('agenda')}}>삭제하기</Next><Next muted go={back}>돌아가기</Next></Done>
 default:return <Done Icon={CheckCircle2} title="모두 마쳤어요" caption={display(day)+' 일정을 전부 완료했어요.'}><Next go={()=>root('agenda')}>달력으로</Next></Done>
 }
}
