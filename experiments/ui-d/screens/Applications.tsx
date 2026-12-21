import {type LucideIcon,Bookmark,CalendarDays,Cat,Check,CheckCircle2,CircleAlert,ClipboardCheck,Clock3,DoorOpen,Flower2,Hourglass,Inbox,MessageCircle,Monitor,NotebookPen,Save,Shell,Sun,Ticket,UserRound,Users,Video,Vote} from 'lucide-react'
import {Hero,Done,Line,Choices,Next,type PageProps} from './Journeys'
import './applications.css'

type Form={person:number,time:number,parts:number[],extra:number,agree:boolean}
const blank:Form={person:-1,time:-1,parts:[],extra:0,agree:false}
const example:Form={person:1,time:0,parts:[0,2],extra:1,agree:true}
// In-app forms reuse the draft and review steps, while the catalogue retains the workshop example.
const samples:Record<string,string[]>={
 stage:['리허설 공간 이용 신청','공간','이용 시간','필요 장비','연습실을 쓸 시간과 준비할 장비를 알려 주세요.','A 연습실|B 무대|녹음실','10:00|14:00|18:00','무선 마이크|건반|보면대|모니터 스피커','별도 요청 없음|사운드 체크|의자 추가|조명 점검'],
 route:['이동 경로 제보','제보 위치','확인 시각','통행 불편','어느 지점에서 어떤 불편을 겪었나요? 위치와 상태를 선택하세요.','역 출구|횡단보도|보행로','오늘 오전|오늘 오후|어제','승강기 고장|높은 턱|경사로 없음|공사로 통제','추가 정보 없음|우회 가능|도움 필요|통행 불가'],
 crew:['근무 신청','근무일','희망 시간','희망 업무','희망하는 근무일과 시간대를 고르고 맡을 수 있는 업무를 알려 주세요.','월요일|수요일|금요일','오픈|오후|마감','주문 접수|음료 제조|재고 정리|매장 관리','별도 요청 없음|교육 필요|연장 가능|교대 가능'],
 sortit:['배출 정보 수정 요청','품목','해당 지역','수정할 내용','안내가 달랐던 품목과 지역을 골라 주세요. 실제 배출 기준은 관할 기관에 확인하세요.','생수병|음료 캔|우유 팩|주스병','초록동|별빛동|온유동','배출 요일|재질 구분|수거함 위치|배출 방법','추가 정보 없음|표시와 다름|수거함 이전|안내 누락'],
 tailor:['맞춤 수선 신청','맡길 옷','상담 시간','수선 항목','수선할 옷과 상담 시간을 정하고 수선 항목을 골라 주세요.','바지|셔츠|치마','10:00|14:00|17:30','길이 조정|너비 조정|안감 보수|단추 교체','별도 요청 없음|피팅 희망|원단 보관|견적 먼저']
}
const defaultNames=['다온','겨울','마루']
const defaultTimes=['오전 10시','오후 2시','오후 6시']
const defaultParts=['처음 시작하기','활용 사례','기능 실습','질문과 답변']
const defaultComments=['추가 요청 없음','자료 미리 받기','자막 요청','쉬는 시간 요청']
const avatars=[Sun,Cat,Flower2]
const icons=[DoorOpen,NotebookPen,Monitor,MessageCircle]
function Intro({brand,v,Icon,title}:{brand:string,v:number,Icon:LucideIcon,title:string}){
 const label=<div><small>{brand} · {title==='사용자 워크숍'?'가상 모임':'체험용'}</small><h1>{title}</h1></div>
 const art=<svg className="frs-doodle" viewBox="0 0 170 145" aria-hidden="true">
 <g transform="rotate(12 85 72)"><rect x="39" y="17" width="103" height="120" rx="12" fill="currentColor" opacity=".25"/></g>
 <g transform="rotate(-9 85 72)">
 <rect x="27" y="15" width="100" height="120" rx="12" fill="var(--j-surface)" stroke="currentColor" strokeWidth="2.5"/>
 <path d="M49 52H91M49 67H105M49 82H88" stroke="currentColor" strokeWidth="5" strokeLinecap="round" opacity=".6"/>
 <rect x="55" y="7" width="40" height="19" rx="6" fill="currentColor"/>
 <circle cx="107" cy="109" r="24" fill="var(--j-accent)"/>
 <path d="M96 110L104 117L118 101" fill="none" stroke="var(--j-on)" strokeLinecap="round" strokeLinejoin="round" strokeWidth="5"/></g>
 <path d="M147 30L159 18M151 45L166 41" stroke="currentColor" strokeWidth="4" strokeLinecap="round"/>
 </svg>
 return <section className="frs-intro">{v===1?<><Icon size={34}/>{label}</>:v===2?<>{art}{label}</>:<>{label}{art}</>}</section>
}
function Options({v,values,picked,choose,symbols,multi=false}:{v:number,values:string[],picked:number[],choose:(i:number)=>void,symbols:LucideIcon[],multi?:boolean}){
 if(v===1)return <div className="j-card">{values.map((x,i)=><Line label={x} key={x} selected={picked.includes(i)} go={()=>choose(i)} Icon={symbols[i]}/>)}</div>
 if(v===2&&!multi)return <Choices items={values} selected={picked[0]} change={choose}/>
 return <div className={'frs-tiles'+(values.length>3?' frs-double':'')}>{values.map((x,i)=>{
 const Mark=symbols[i],on=picked.includes(i)
 return <button key={x} onClick={()=>choose(i)} aria-pressed={on}><Mark size={24}/><b>{x}</b>{on&&<Check size={14}/>}</button>
 })}</div>
}
export function Applications({page,v,brand,Icon,go,root,back,notify,set,data:d}:PageProps){
 const sample=samples[d.flowApp],report=['sortit','route'].includes(d.flowApp)
 const [title,who,when,what,why]=sample||['사용자 워크숍','참여자','시간','관심 항목','사용자들과 함께 주요 기능을 배워요. 주제와 참여 시간을 골라 신청하세요.']
 const names=sample?.[5].split('|')||defaultNames,times=sample?.[6].split('|')||defaultTimes,parts=sample?.[7].split('|')||defaultParts,comments=sample?.[8].split('|')||defaultComments
 const skip=['formReview','formSent','formCancel'].includes(page)
 const value:Form=d.frsValue??(skip?example:page==='formDraft'?{...example,parts:[],agree:false}:page==='formInvalid'?{...blank,time:0}:page==='formPick'||page==='formComment'||page==='formClose'?{...example,parts:page==='formComment'?[0]:[],agree:false}:blank)
 const patch=(p:Partial<Form>)=>set({frsValue:{...value,...p}})
 const jump=(screen:string)=>{patch({});go(screen)}
 const notice=<p className="j-note">가상 신청서예요. 개인 정보 입력이나 외부 전송 없이 이 화면에서만 진행해요.</p>
 const closed=d.frsClosed??false
 const slots=(d.frsSeats??4) as number
 const submitted=!!d.frsSent
 const label=names[value.person],time=times[value.time]
 const complete=!!(label&&time&&value.parts.length)
 const partNames=value.parts.map(i=>parts[i]).join(' · ')
 const steps=(index:number)=><div className="frs-progress"><span>{index} / 4</span>{[1,2,3,4].map(i=><i className={i<=index?'frs-on':''} key={i}/>)}</div>
 const leave=<Next muted id="leave" go={()=>jump('formClose')}>작성 중 닫기</Next>
 const cancel=<Next id="cancel" muted go={back}>취소</Next>
 const agreement=<button className="frs-agree" aria-pressed={value.agree} onClick={()=>patch({agree:!value.agree})}><i>{value.agree&&<Check size={16}/>}</i>가상 신청 내용을 확인했어요</button>
 const info=(edit=false)=><div className="j-card">
  <Line Icon={UserRound} label={who} value={label??'미선택'} go={edit?()=>jump('formFields'):undefined}/>
  <Line Icon={Clock3} label={when} value={time??'미선택'} go={edit?()=>jump('formFields'):undefined}/>
  <Line Icon={Vote} label={what} value={partNames||'선택 전'} go={edit?()=>jump('formPick'):undefined}/>
  <Line Icon={MessageCircle} label="요청" value={comments[value.extra]} go={edit?()=>jump('formComment'):undefined}/>
 </div>
 const facts=sample?<section className="j-card"><Line Icon={Icon} label={who} desc={names.join(' · ')}/><Line Icon={NotebookPen} label={what} desc={parts.join(' · ')}/></section>:<section className="j-card"><Line label="온라인으로 50분" Icon={Video} desc="시간대는 신청할 때 고를 수 있어요."/><Line label="남은 자리" value={closed?'마감':slots+'명'} Icon={Users}/></section>
 const wait=!!d.frsWaiting
 const participant=<Options v={v} values={names} symbols={sample?[Icon,Icon,Icon,Icon]:avatars} picked={[value.person]} choose={person=>patch({person,agree:false})}/>
 function clear(){set({frsValue:blank,frsDraft:null})}
 function pick(i:number){
  if(value.parts.includes(i))patch({parts:value.parts.filter(k=>k!==i),agree:false})
  else if(value.parts.length>=2)notify('두 가지만 골라 주세요. 선택한 항목을 누르면 해제돼요.')
  else patch({parts:[...value.parts,i],agree:false})
 }
 switch(page){
 case 'formStart':return <>
  <Intro title={title} brand={brand} v={v} Icon={Icon}/>
  {v===1&&facts}
  <p className="j-sub">{why}</p>
  {v!==1&&facts}
  {d.frsDraft&&<Line label="작성하던 신청서" value="이어 쓰기" Icon={Save} go={()=>go('formDraft')}/>}
  {notice}
  <div className="j-foot">
   {submitted?<Next go={()=>go('formSent')}>내 접수 확인</Next>:closed?<Next go={()=>go('formClosed')}>대기 현황</Next>:
   <Next go={()=>{set({frsValue:blank});go('formFields')}}>신청 시작</Next>}
   {!closed&&!submitted&&!sample&&<Next muted id="closed" go={()=>go('formClosed')}>마감 회차 보기</Next>}
  </div>
 </>
 case 'formFields':case 'formInvalid':{
  const bad=page==='formInvalid',invalid=!label||!time
  const warn=<div className="frs-invalid" role="alert"><CircleAlert size={20}/>{invalid?'선택하지 않은 필수 항목이 있어요.':'필수 항목을 모두 채웠어요.'}</div>
  return <>
   {steps(1)}
   {bad?warn:<h1>{sample?title:'참여자와 시간 선택'}</h1>}
   <h2>{sample?who:'가상 참여자'} {bad&&!label&&<em className="frs-needed">필수</em>}</h2>{participant}
   <h2>{sample?when:'참여 시간'} {bad&&!time&&<em className="frs-needed">필수</em>}</h2>
   <Options v={v} picked={[value.time]} values={times} symbols={[Sun,Clock3,Shell]} choose={time=>patch({time,agree:false})}/>
   {notice}
   <div className="j-foot"><Next disabled={bad&&invalid} go={()=>jump(invalid?'formInvalid':'formPick')}>항목 선택으로</Next>{leave}</div>
  </>
 }
 case 'formPick':return <>
  {steps(2)}<h1>{sample?what:'무엇이 궁금한가요?'}</h1>
  <p className="j-sub">한두 가지를 선택하세요. 다시 누르면 해제돼요.</p>
  <Options v={v} values={parts} symbols={sample?[Icon,Icon,Icon,Icon]:icons} picked={value.parts} choose={pick} multi/>
  <b className="frs-count" aria-live="polite">{value.parts.length} / 2 선택</b>
  <div className="j-foot"><Next disabled={!value.parts.length} go={()=>jump('formComment')}>추가 요청</Next>{leave}</div>
 </>
 case 'formComment':return <>
  {steps(3)}<h1>필요한 게 있나요?</h1><p className="j-sub">선택한 요청을 신청서에 함께 기록해요.</p>
  <Options v={v} values={comments} symbols={[Check,Inbox,Monitor,Clock3]} picked={[value.extra]} choose={extra=>patch({extra})}/>
  <div className="j-foot"><Next go={()=>jump('formReview')}>신청서 확인</Next>{leave}</div>
 </>
 case 'formClose':return <>
  <Hero Icon={Save} caption="임시 저장하면 창을 닫기 전까지 이어서 작성할 수 있어요.">작성을 멈출까요?</Hero>
  {info()}
  <div className="j-foot"><Next go={()=>{set({frsDraft:value,frsValue:value});root('formDraft');notify('이 창에 임시 저장했어요.')}}>임시 저장</Next>
   <Next id="discard" muted go={()=>{clear();root('formStart');notify('작성한 내용을 지웠어요.')}}>저장하지 않고 나가기</Next>
   <Next id="keep" muted go={back}>계속 작성하기</Next></div>
 </>
 case 'formDraft':return <>
  <Hero Icon={Bookmark} label="임시 저장" caption="이어서 작성하거나 새로 시작할 수 있어요.">작성하던 신청서</Hero>{info()}
  <div className="j-foot"><Next go={()=>{set({frsValue:d.frsDraft??value});root(!time||!label?'formFields':!value.parts.length?'formPick':'formComment')}}>이어서 작성</Next>
   <Next id="clear" warn go={()=>{clear();root('formStart');notify('임시 저장 내용을 지웠어요.')}}>임시 저장 삭제</Next>
   <Next id="start" muted go={()=>{set({frsDraft:d.frsDraft??value});root('formStart')}}>처음 화면</Next></div>
 </>
 case 'formReview':return <>
  {steps(4)}<h1>{report?'이대로 접수할까요?':'이대로 신청할까요?'}</h1><small className="j-sub">수정하려는 항목을 누르세요.</small>
  {info(true)}{agreement}{notice}
  <div className="j-foot"><Next disabled={!complete||!value.agree} go={()=>{
   if(closed){jump('formClosed');return}
   set({frsSent:true,frsValue:value,frsDraft:null,frsSeats:Math.max(0,slots-1),frsWaiting:false});root('formSent')
  }}>가상 신청 접수</Next>{leave}</div>
 </>
 case 'formSent':return <>
  <section className="frs-receipt"><ClipboardCheck size={38}/><small>가상 접수 번호 W-042</small><h1>{report?'접수를 마쳤어요.':'신청을 마쳤어요.'}</h1><b>{brand} {title}</b></section>
  {info()}{notice}
  <div className="j-foot"><Next go={()=>{set({frsValue:value,frsSent:true,frsSeats:d.frsSeats??3});root('formStart')}}>신청 안내 보기</Next>
  <Next id="withdraw" muted go={()=>jump('formCancel')}>신청 철회</Next></div>
 </>
 case 'formCancel':return <>
  <Hero Icon={Ticket} caption={sample?'접수한 내용을 취소하고 처음부터 다시 작성할 수 있어요.':'접수한 신청서를 취소하면 자리가 반환돼요.'}>신청을 철회할까요?</Hero>
  {info()}<div className="j-foot"><Next warn go={()=>{clear();set({frsSent:false,frsSeats:d.frsSeats===undefined?4:slots+1});root('formStart');notify('신청을 철회했어요.')}}>철회 확정</Next>
   <Next id="keep" muted go={()=>{patch({});root('formSent')}}>신청 유지</Next></div>
 </>
 case 'formClosed':return <>
  <Hero Icon={Hourglass} label="주말 회차 · 마감" caption="현재 자리가 없어요. 대기 명단에 이름을 올릴 수 있어요.">정원이 찼어요.</Hero>
  <div className="j-card"><Line label="주말 워크숍" desc="오전 10시 · 온라인" Icon={CalendarDays}/><Line label="대기 상태" value={wait?'2번째':'등록 전'} Icon={Users}/></div>
  <div className="j-foot"><Next go={()=>go('formWait')}>{wait?'내 대기 보기':'대기 등록하기'}</Next>
   <Next id="start" muted go={()=>root('formStart')}>다른 회차 보기</Next></div>
 </>
 case 'formWait':return wait?<Done Icon={CheckCircle2} title="대기 2번째예요." caption={names[d.frsWaitName]+' · 주말 오전 10시 · 실제 접수나 알림은 없어요.'}>
   <Next go={()=>root('formClosed')}>회차 상태 보기</Next><Next muted id="cancel" go={()=>{set({frsWaiting:false});root('formClosed');notify('대기를 취소했어요.')}}>대기 취소</Next></Done>:<>
  <Hero Icon={Hourglass} label="주말 오전 10시">대기할 참여자 선택</Hero>
  <Options values={names} symbols={avatars} picked={[d.frsWaitName??-1]} v={v} choose={frsWaitName=>set({frsWaitName})}/>{notice}
  <div className="j-foot"><Next disabled={d.frsWaitName==null} go={()=>set({frsWaiting:true})}>가상 대기 등록</Next>{cancel}</div>
 </>
 }
}
