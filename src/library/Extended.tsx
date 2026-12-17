import {useEffect,useRef,useState} from 'react'
import type {ReactNode, PointerEvent, ComponentType} from 'react'
import {ArrowRight, ArrowUpRight, Bell, BookOpen, Check, ChevronDown, ChevronLeft, ChevronRight, ChevronUp, CircleAlert, CircleCheck, Clock, Copy, Eye, EyeOff, Frown, Globe2, Heart, Lock, MapPin, Meh, MessageCircle, Minus, Pencil, Plus, RefreshCw, Search, Send, Share2, Smile, Star, Trash2, Users, X} from 'lucide-react'
import {art} from '../visual'
import './extended.css'
type Props={id:string;label?:string;showcase?:boolean;onResult?:(ok:boolean,text?:string)=>void;guide?:boolean;speed?:number}
const groups:[ComponentType<Props>,string[]][]=[
 [Popups,['typed-confirmation','checklist-dialog','top-banner','inline-notice','progress-toast','multi-select-sheet','expanding-sheet','summary-sheet','share-sheet','searchable-sheet']],
 [Controls,['split-button','speed-dial']],
 [Chat,['chat-bubbles','quoted-reply','message-reaction','comment-thread','retry-message']],
 [Billing,['price-table','plan-cards','renewal-notice','cancel-subscription','coupon-selector']],
 [Forms,['compact-form','step-form','floating-label','verification-code','password-reveal','live-validation','address-suggestions','consent-group','audience-picker','draft-recovery','partial-success']],
 [Motion,['onboarding-tour','flip-card','stacked-cards']],
 [Workflow,['waiting-queue','sold-out-options','permission-fallback','feature-tour','sentiment-survey','batch-inbox','order-review']]
]
const extendedIds=new Map(groups.flatMap(([part,ids])=>ids.map(id=>[id,part] as const)))
export const extended=(id:string)=>extendedIds.has(id)
const toggleItem=(list:number[],i:number)=>list.includes(i)?list.filter(v=>v!==i):[...list,i]
function Choices({values,selected,onPick}:{values:string[];selected:number[];onPick:(i:number)=>void}){
  return <div className="ldx-chips">{values.map((text,i)=><button key={text} aria-pressed={selected.includes(i)} onClick={()=>onPick(i)}>
    {selected.includes(i)&&<Check/>}{text}</button>)}</div>
}
function Done({text,reset}:{text:string;reset:()=>void}){
  return <div className="ldx-result"><CircleCheck/><strong role="status">{text}</strong><button className="ld-link" onClick={reset}>다시 체험</button></div>
}
function Popups({id,showcase,label,onResult}:Props){
  const [open,setOpen]=useState(!!showcase)
  const [value,setValue]=useState('')
  const [result,setResult]=useState('')
  const [picks,setPicks]=useState<number[]>([])
  const [expanded,setExpanded]=useState(false)
  const [progress,setProgress]=useState(0)
  const [paused,setPaused]=useState(!!showcase&&!onResult)
  const start=useRef<number>(0)
  const control=useRef<HTMLButtonElement>(null)
  const first=useRef<HTMLDivElement>(null)
  const touched=useRef(false)
  const progressToast=id==='progress-toast'
  const sheet=id.endsWith('-sheet')
  const prompt=id==='typed-confirmation'||id==='checklist-dialog'
  const inline=id==='inline-notice'
  const banner=id==='top-banner'
  const add=(i:number)=>setPicks(toggleItem(picks,i))
  const finish=(text='',ok=!!text)=>{
    if(onResult)return onResult(ok,text)
    setResult(text);setOpen(false);setExpanded(false);setValue('');setPicks([]);setProgress(0)
    requestAnimationFrame(()=>control.current?.focus({preventScroll:true}))
  }
  useEffect(()=>{
    if(!open||!progressToast||paused)return
    if(progress>=5){
      const timer=setTimeout(()=>finish('예시 파일 5개 처리 완료'),900)
      return ()=>clearTimeout(timer)
    }
    const timer=setTimeout(()=>setProgress(n=>n+1),600)
    return ()=>clearTimeout(timer)
  },[open,progressToast,progress,paused])
  useEffect(()=>{
    if(open&&touched.current&&first.current)first.current.querySelector<HTMLElement>('input,button:not([disabled])')?.focus({preventScroll:true})
  },[open])
  if(!open)return <div className="ld-stack"><button ref={control} className="ld-btn ld-primary" onClick={()=>{touched.current=true;setOpen(true);setPaused(false)}}>
    {label||(prompt?'확인하기':progressToast?'처리 시작':banner||inline?'안내 보기':'시트 열기')}</button>{result&&<small role="status">{result}</small>}</div>
  const dismiss=<button aria-label="닫기" className="ldx-close" onClick={()=>finish()}><X/></button>
  let body:ReactNode
  switch(id){
    case 'typed-confirmation':body=<><strong><Trash2/>‘삭제’를 입력하세요</strong>
      <input aria-label="확인 단어" value={value} onChange={e=>setValue(e.target.value)} placeholder="삭제"/>
      <div className="ld-row"><button className="ld-btn" onClick={()=>finish()}>취소</button><button className="ld-btn ld-alert" disabled={value!=='삭제'} onClick={()=>finish('예시 항목 삭제됨')}>삭제 확인</button></div></>;break
    case 'checklist-dialog':body=<><strong>제출 전 확인</strong>
      {['입력한 이름이 맞아요','날짜를 확인했어요'].map((s,i)=><label key={s}><input type="checkbox" checked={picks.includes(i)} onChange={()=>add(i)}/>{s}</label>)}
      <button className="ld-btn ld-primary" disabled={picks.length!==2} onClick={()=>finish('검토를 마쳤어요')}>제출 · {picks.length}/2</button>{dismiss}</>;break
    case 'top-banner':body=<><strong><Bell/> 운영시간 변경</strong><button className="ld-link" aria-expanded={expanded} onClick={()=>setExpanded(!expanded)}>{expanded?'접기':'자세히'}<ChevronDown/></button>{dismiss}
      {expanded&&<p>금요일은 오후 5시에 마감해요.</p>}</>;break
    case 'inline-notice':body=<><strong>수령 방식</strong><span>택배로 받기</span>
      <div className="ldx-notice"><CircleAlert/><span>선택한 지역은 배송이 어려워요.</span></div>
      <button className="ld-link" onClick={()=>finish('직거래로 변경했어요')}>직거래로 바꾸기 <ArrowRight/></button></>;break
    case 'progress-toast':body=<><strong role="status">{progress===5?'처리 완료':paused?'일시 정지':'처리 중'} · {progress}/5</strong>
      <progress max={5} value={progress} aria-label="처리한 예시 파일 수"/>
      <div className="ld-row"><button className="ld-link" disabled={progress===5} onClick={()=>setPaused(!paused)}>{paused?'계속':'잠시 멈춤'}</button>
        <button className="ld-link" onClick={()=>finish(progress+'개 완료 · 나머지 중단',false)}>중단</button></div></>;break
    case 'multi-select-sheet':body=<><strong>추가 서비스</strong>
      <Choices values={['스파','보습','발톱']} selected={picks} onPick={add}/>
      <button className="ld-btn ld-primary" onClick={()=>finish(picks.map(i=>['스파','보습','발톱'][i]).join(' · ')||'선택 없음')}>{picks.length}개 적용</button>{dismiss}</>;break
    case 'expanding-sheet':body=<><button className="ldx-handle" aria-expanded={expanded} aria-label="시트 높이 조절"
        onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);start.current=e.clientY}}
        onPointerUp={e=>{const d=e.clientY-(start.current??e.clientY);setExpanded(Math.abs(d)>15?d<0:!expanded)}}
        onClick={e=>{if(e.detail===0)setExpanded(!expanded)}}>{expanded?<ChevronDown/>:<ChevronUp/>}</button>
      <strong>방문 안내</strong>{expanded?<><p>금요일 오후 2시<br/>도착하면 데스크에 알려주세요.</p><button className="ld-link" onClick={()=>finish('확인했어요')}>확인</button></>:<small>위로 당기거나 눌러 보세요</small>}{dismiss}</>;break
    case 'summary-sheet':body=<><button aria-expanded={expanded} className="ldx-total" onClick={()=>setExpanded(!expanded)}>예상 합계 <b>45,000원</b>{expanded?<ChevronUp/>:<ChevronDown/>}</button>
      {expanded&&<p>기본 미용 40,000원<br/>보습 관리 5,000원</p>}
      <button className="ld-btn ld-primary" onClick={()=>finish('확인 완료 · 결제 없음')}>내역 확인</button>{dismiss}</>;break
    case 'share-sheet':body=<><strong><Share2/>초대할 사람</strong>
      <div className="ldx-friends">{['하늘','다온','보람'].map((name,i)=><button key={name} aria-pressed={picks.includes(i)} onClick={()=>add(i)}>
        <b>{picks.includes(i)?<Check/>:name[0]}</b>{name}</button>)}</div>
      <button className="ld-btn ld-primary" disabled={!picks.length} onClick={()=>finish(picks.map(i=>['하늘','다온','보람'][i]).join(', ')+'에게 초대 링크 · 전송 없음')}>공유 미리보기</button>{dismiss}</>;break
    default:{
      const list=['서초점','서울숲점','성수점'].filter(s=>s.includes(value))
      body=<><strong><Search/>지점 찾기</strong><input aria-label="지점 이름" placeholder="예) 서울" value={value} onChange={e=>setValue(e.currentTarget.value)}/>
        <div className="ldx-chips">{list.map(s=><button key={s} onClick={()=>finish(s+' 선택')}>{s}</button>)}{!list.length&&<small>다른 지점을 입력해 보세요.</small>}</div>{dismiss}</>
    }
  }
  return <div ref={first} className={'ldx-box'+(sheet?' ldx-sheet':'')+(banner?' ldx-banner':'')+(progressToast?' ldx-progress':'')} data-expanded={expanded}
    onKeyDown={e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();finish()}}}>{body}</div>
}

function Controls({id,label}:Props){
  const [open,setOpen]=useState(false)
  const [choice,setChoice]=useState('')
  const speed=id==='speed-dial'
  const choose=(s:string)=>{setChoice(s);setOpen(false)}
  return <div className={speed?'ldx-speed':'ldx-split'} onKeyDown={e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();setOpen(false)}}}>
    {open&&<div className="ldx-more">{(speed?['메모 작성','파일 첨부','링크 추가']:['사본 저장','임시 저장']).map((s,i)=>
      <button key={s} onClick={()=>choose(s)}>{i===0?<Pencil/>:i===1?<Copy/>:<ArrowUpRight/>}{s}</button>)}</div>}
    {!open&&<small role="status">{choice}</small>}
    {speed?<button className="ld-btn ld-round ld-primary" aria-label="빠른 작업" aria-expanded={open} onClick={()=>setOpen(!open)}>{open?<X/>:<Plus/>}</button>:
      <div className="ld-row"><button className="ld-btn ld-primary" onClick={()=>choose('저장 완료')}>{label||'저장'}</button><button aria-label="다른 저장 방법" className="ld-btn ld-primary" aria-expanded={open} onClick={()=>setOpen(!open)}><ChevronDown/></button></div>}
  </div>
}
function Chat({id}:Props){
  const [messages,setMessages]=useState<string[]>([])
  const [value,setValue]=useState('')
  const [open,setOpen]=useState(false)
  const [reaction,react]=useState(-1)
  const [retry,setRetry]=useState(false)
  const [done,complete]=useState(false)
  const [read,setRead]=useState(false)
  const last=messages.at(-1)
  useEffect(()=>{
    if(!retry)return
    const t=setTimeout(()=>{setRetry(false);complete(true)},700)
    return ()=>clearTimeout(t)
  },[retry])
  useEffect(()=>{
    if(!messages.length)return
    const t=setTimeout(()=>setRead(true),1000)
    return ()=>clearTimeout(t)
  },[messages])
  const submit=()=>{
    if(!value.trim())return
    setMessages(prev=>[...prev,value.trim()])
    setValue('');setRead(false)
  }
  const input=<div className="ldx-compose">
    <input aria-label="메시지" placeholder="예시 답장" value={value} maxLength={40} onKeyDown={e=>{if(e.key==='Enter'&&!e.nativeEvent.isComposing)submit()}} onChange={e=>setValue(e.target.value)}/>
    <button className="ld-btn ld-primary" disabled={!value.trim()} onClick={submit} aria-label="대화에 추가"><Send/></button>
  </div>
  if(id==='message-reaction')return <div className="ldx-box ldx-chat">
    <span className="ldx-incoming">금요일에 만나요!</span>
    <div className="ldx-reactions">{[Heart,Star,Smile].map((I,i)=><button key={i} aria-label={['좋아요','최고','웃음'][i]} aria-pressed={reaction===i} onClick={()=>react(reaction===i?-1:i)}>
      <I fill={reaction===i?'currentColor':'none'}/>{[3,2,0][i]+Number(i===reaction)}</button>)}</div>
  </div>
  if(id==='retry-message')return <div className="ldx-box ldx-chat">
    {open?<input aria-label="수정할 문구" value={value} placeholder="도착했어요!" onChange={e=>setValue(e.target.value)}/>:<span className="ldx-outgoing">{value||'도착했어요!'}</span>}
    <small role="status">{done?'전송 완료 · 예시':retry?'다시 보내는 중':'연결 끊김 · 전송 실패'}</small>
    <div className="ld-row">{!done&&!retry?<><button className="ld-link" onClick={()=>setOpen(!open)}>{open?'확인':'수정'}</button>
      <button className="ld-link" onClick={()=>{setOpen(false);setRetry(true)}}><RefreshCw/>다시 보내기</button></>:done&&<button className="ld-link" onClick={()=>complete(false)}>다시 체험</button>}</div>
  </div>
  if(id==='comment-thread')return <div className="ldx-box ldx-thread">
    <button aria-expanded={open} onClick={()=>setOpen(!open)}>주차장이 있나요? <MessageCircle/> {1+messages.length}</button>
    {open&&<><div className="ldx-threaded"><span>맞은편에 있어요.</span>{messages.map((s,i)=><span key={i}>{s}</span>)}</div>{input}</>}
  </div>
  if(id==='quoted-reply')return <div className="ldx-box ldx-chat">
    <button className="ldx-incoming" aria-expanded={open} onClick={()=>setOpen(!open)}>몇 시에 볼까요? <MessageCircle/></button>
    {last?<div className="ldx-outgoing"><blockquote>몇 시에 볼까요?</blockquote>{last}</div>:open?<><small>위 메시지에 답장 중</small>{input}</>:<small>말풍선을 눌러 답해 보세요.</small>}
    {last&&<button className="ld-link" onClick={()=>setMessages([])}>다른 답장</button>}
  </div>
  return <div className="ldx-box ldx-chat">
    <div className="ldx-conversation" role="log" ref={el=>{if(el)el.scrollTop=el.scrollHeight}}>
      <span className="ldx-incoming">안녕하세요!</span>
      <span className="ldx-incoming">지금 출발할까요?</span>
      {messages.map((s,i)=><span className="ldx-outgoing" key={i}>{s}</span>)}
      {last&&<small>{read?'읽음':'전달됨'}</small>}
    </div>{input}
  </div>
}
function Billing({id}:Props){
  const [choice,setChoice]=useState(0)
  const [stage,setStage]=useState(0)
  if(id==='price-table')return <div className="ldx-box">
    <Choices values={['한 달','1년']} selected={[choice]} onPick={setChoice}/>
    <table><thead><tr><th>조건</th><th>기본</th><th>프로</th></tr></thead>
      <tbody><tr><th>저장</th><td>3개</td><td>50개</td></tr><tr><th>가격</th><td>무료</td><td>{choice?'50,000':'5,000'}원</td></tr></tbody></table>
  </div>
  if(id==='plan-cards')return <div className="ldx-box">
    <div className="ldx-plans">{['기본','플러스'].map((s,i)=><button aria-pressed={choice===i} key={s} onClick={()=>setChoice(i)}>
      {i?<Star/>:<BookOpen/>}<b>{s}</b><small>{i?'월 5,000원':'무료'}</small></button>)}</div>
    <small role="status">{choice?'무제한 저장 · 매월 갱신':'월 3개 저장 · 갱신 없음'}</small>
  </div>
  if(id==='renewal-notice')return <div className="ldx-box">
    <strong><Clock/>2027년 1월 1일 갱신</strong><span>월 5,000원 · 예시</span>
    <label>알림<select value={choice} onChange={e=>setChoice(+e.target.value)}>
      <option value={0}>끄기</option><option value={1}>하루 전</option><option value={7}>일주일 전</option></select></label>
    {choice>0&&<small role="status">12월 {32-choice}일 알림 예정 · 시연</small>}
  </div>
  if(id==='coupon-selector')return <div className="ldx-box">
    <strong>할인권 선택</strong><Choices values={['없음','1천원','20%']} selected={[choice]} onPick={setChoice}/>
    <div className="ldx-total">예상 합계 <b role="status">{['12,000','11,000','9,600'][choice]}원</b></div>
  </div>
  return <div className="ldx-box"><strong>{['플러스 이용 중','자동 갱신을 멈출까요?','해지됨 · 이용 기간 남음','구독 복원 완료'][stage]}</strong>
    <p>12월 31일까지 이용 가능</p>
    {stage===1?<div className="ld-row"><button className="ld-btn" onClick={()=>setStage(0)}>유지</button><button className="ld-btn ld-alert" onClick={()=>setStage(2)}>해지 확정</button></div>:
      <button className="ld-btn ld-primary" onClick={()=>setStage((stage+1)%4)}>{['구독 해지','','구독 복원','다시 체험'][stage]}</button>}
    <small>예시 상품 · 실제 변경 없음</small>
  </div>
}

function Forms({id,label}:Props){
  const [name,setName]=useState('')
  const [note,setNote]=useState('')
  const [pick,setPick]=useState(0)
  const [checks,setChecks]=useState<number[]>([])
  const [step,setStep]=useState(0)
  const [show,setShow]=useState(false)
  const [saved,save]=useState('')
  const nameField=<input value={name} aria-label="별명" placeholder="별명" maxLength={12} onChange={e=>setName(e.target.value)}/>
  const noteField=<input value={note} aria-label="신청 사유" placeholder="신청 사유" maxLength={25} onChange={e=>setNote(e.target.value)}/>
  let body:ReactNode
  switch(id){
    case 'compact-form':
      body=step?<><strong>입력 내용 확인</strong><p>{name} · {note}</p><button className="ld-link" onClick={()=>setStep(0)}>다시 수정</button></>:
        <>{nameField}{noteField}<button className="ld-btn ld-primary" disabled={!name.trim()||!note.trim()} onClick={()=>setStep(1)}>검토하기</button></>;break
    case 'step-form':
      body=<><strong>{step+1} / 3 · {['별명','신청 사유','입력 완료'][step]}</strong>
        {step===0?nameField:step===1?noteField:<p>{name} · {note}</p>}
        <div className="ld-row">{step>0&&<button className="ld-btn" onClick={()=>setStep(step-1)}>이전</button>}
          {step<2&&<button className="ld-btn ld-primary" disabled={!(step===0?name:note).trim()} onClick={()=>setStep(step+1)}>다음</button>}</div></>;break
    case 'floating-label':body=<label className="ldx-float"><input placeholder=" " value={name} onChange={e=>setName(e.target.value)}/><span>{label||'별명'}</span></label>;break
    case 'verification-code':
      body=<><strong>예시 번호 2468</strong>
        <label className="ldx-code">{[0,1,2,3].map(i=><span key={i} data-fill={name[i]?'yes':'no'}>{name[i]||'·'}</span>)}
          <input inputMode="numeric" aria-label="예시 번호 네 자리" value={name} onChange={e=>setName(e.target.value.replace(/[^0-9]/g,'').slice(0,4))}/></label>
        <small role="status">{name.length<4?'네 자리를 입력하세요':name==='2468'?'번호가 일치해요':'다시 확인해 주세요'}</small></>;break
    case 'password-reveal':
      body=<><strong>표시 방식 체험</strong>
        <div className="ldx-compose"><input type={show?'text':'password'} readOnly value="sample-123" aria-label="가상 비밀번호"/>
          <button aria-label={show?'숨기기':'표시'} aria-pressed={show} onClick={()=>setShow(!show)}>{show?<EyeOff/>:<Eye/>}</button></div>
        <small>실제 비밀번호를 입력하지 않아요.</small></>;break
    case 'live-validation':body=<><strong>아이디 형식</strong><input aria-label="영문과 숫자 아이디" value={name} placeholder="예) sample04" onChange={e=>setName(e.target.value)}/>
      <div className="ldx-validation" role="status">{[[name.length>=5,'5자 이상'],[/^[a-zA-Z0-9]+$/.test(name),'영문·숫자만']].map(([ok,text])=>
        <span key={String(text)} data-valid={ok}>{ok?<Check/>:<CircleAlert/>}{text}</span>)}</div></>;break
    case 'address-suggestions':{
      const choices=['솔빛로 12','솔빛로 24','산들길 8'].filter(s=>s.includes(name.trim()))
      body=<><input value={name} placeholder="예시 주소 · 솔빛로" aria-label="주소" onChange={e=>{setName(e.target.value);setShow(false)}}/>
        {show?<small role="status">선택 완료 · {name}</small>:<div className="ldx-address">
          {choices.map(s=><button key={s} onClick={()=>{setName(s);setShow(true)}}>{s}<ArrowUpRight/></button>)}
          {!choices.length&&<button onClick={()=>setShow(true)}>직접 입력한 주소 사용</button>}
        </div>}</>;break
    }
    case 'consent-group':
      body=<><label><input type="checkbox" checked={checks.length===2} ref={el=>{if(el)el.indeterminate=checks.length===1}} onChange={e=>setChecks(e.target.checked?[0,1]:[])}/><b>전체 동의</b></label>
        {['이용 약관 (필수)','소식 받기 (선택)'].map((s,i)=><label key={s}><input type="checkbox" checked={checks.includes(i)} onChange={()=>setChecks(toggleItem(checks,i))}/>{s}</label>)}
        <small role="status">{checks.includes(0)?'필수 항목 동의 완료':'필수 항목을 확인하세요.'}</small></>;break
    case 'audience-picker':body=<><strong>볼 수 있는 사람</strong><div className="ldx-friends">
      {[Lock,Users,Globe2].map((I,i)=><button key={i} aria-pressed={pick===i} onClick={()=>setPick(i)}><I/>{['나만','친구','전체'][i]}</button>)}</div>
      <small role="status">{['나만 볼 수 있어요.','연결된 친구에게만 보여요.','누구에게나 공개돼요.'][pick]}</small></>;break
    case 'draft-recovery':
      body=saved?<><strong>임시 글이 있어요.</strong>
        <small>이 체험 화면에만 보관해요.</small>
        <div className="ld-row"><button className="ld-btn" onClick={()=>save('')}>버리기</button><button className="ld-btn ld-primary" onClick={()=>{setName(saved);save('')}}>글 복구</button></div></>:
        <><input aria-label="임시 글" value={name} placeholder="내용을 작성하세요" onChange={e=>setName(e.target.value)}/>
          <button className="ld-btn" disabled={!name.trim()} onClick={()=>{save(name);setName('')}}>임시 저장 후 닫기</button></>;break
    default:body=<><strong role="status">예시 메모 {checks.length+1}/3개 전송</strong>{['메모 1','메모 2','메모 3'].map((s,i)=>
      <div key={s} className="ldx-total">{s}{i===0||checks.includes(i)?<span>완료 <Check/></span>:
        <button className="ld-link" onClick={()=>setChecks([...checks,i])}>연결 실패 · 재시도</button>}</div>)}</>
  }
  return <div className="ldx-box">{body}</div>
}
function Motion({id,guide,speed=1}:Props){
  const [page,setPage]=useState(0)
  const [flipped,flip]=useState(false)
  const start=useRef(0)
  const last=page===2
  const tour=id==='onboarding-tour'
  useEffect(()=>{
    if(!guide||tour)return
    const timer=setTimeout(()=>id==='flip-card'?flip(true):setPage(1),720/speed)
    return ()=>clearTimeout(timer)
  },[guide,tour,id,speed])
  const previous=()=>setPage(tour?Math.max(page-1,0):(page+2)%3)
  const next=()=>setPage(tour?page+1:(page+1)%3)
  const pointerDown=(e:PointerEvent<HTMLDivElement>)=>{e.currentTarget.setPointerCapture(e.pointerId);start.current=e.clientX}
  const pointerUp=(e:PointerEvent<HTMLDivElement>)=>{
    const x=e.clientX-start.current
    if(x>30)previous()
    if(x< -30)next()
  }
  if(id==='flip-card')return <button className="ldx-flip" aria-pressed={flipped} onClick={()=>flip(!flipped)}>
    <span key={String(flipped)}><small>{flipped?'정답':'오늘의 단어'}</small><b>{flipped?'고르다':'pick'}</b>{flipped?'앞면으로':'정답 보기'}</span>
  </button>
  if(tour)return page===3?<Done text="안내를 마쳤어요" reset={()=>setPage(0)}/>:<div className="ldx-box ldx-tour">
    <div className="ldx-tour-copy" key={page} onPointerDown={pointerDown} onPointerUp={pointerUp}>
      <img src={art((['book','study','pet'] as const)[page])} alt="" draggable="false"/>
      <div><small>{page+1} / 3</small><strong>{['마음에 드는 수업 찾기','가능한 시간 고르기','함께 시작하기'][page]}</strong></div></div>
    <div className="ld-row"><button aria-label="이전 안내" disabled={page===0} onClick={previous}><ChevronLeft/></button><button className="ld-link" onClick={()=>setPage(3)}>건너뛰기</button>
      <button className="ld-btn ld-primary" onClick={next}>{last?'시작':'다음'}</button></div>
  </div>
  return <div className="ld-stack">
    <div className="ldx-deck" onPointerDown={pointerDown} onPointerUp={pointerUp}>
      <span key={page}><img src={art((['study','pet','book'] as const)[page])} alt="" draggable="false"/>
        {['스터디','미용 예약','전공책'][page]}</span>
    </div>
    <div className="ld-row"><button aria-label="이전 카드" onClick={previous}><ChevronLeft/></button>
      <small role="status">{page+1} / 3</small><button aria-label="다음 카드" onClick={next}><ChevronRight/></button></div>
  </div>
}

function Workflow({id}:Props){
  const [index,choose]=useState(0)
  const [message,setMessage]=useState('')
  const [answer,answerWith]=useState('')
  const [picks,pick]=useState<number[]>([])
  const [quantity,adjust]=useState([1,1])
  const reset=()=>{setMessage('');answerWith('');choose(0);pick([]);adjust([1,1])}
  if(message)return <Done text={message} reset={reset}/>
  let body:ReactNode
  switch(id){
    case 'waiting-queue':
      body=<><strong><Users/>내 앞의 대기 인원</strong><b className="ldx-number" key={index} role="status">{index===3?'입장 가능':(3-index)+'명'}</b>
        <button className="ld-btn ld-primary" onClick={()=>index===3?setMessage('입장했어요'):choose(index+1)}>{index===3?'입장하기':'앞사람 입장 체험'}</button></>;break
    case 'sold-out-options':
      body=index?<><strong>구매 가능한 대안</strong>
        {['같은 책 · 중고 8,000원','새 개정판 · 14,000원'].map(s=><button className="ld-btn" key={s} onClick={()=>setMessage(s+' 선택')}>{s}</button>)}
        <button className="ld-link" onClick={reset}>이전 상품</button></>:
        <><strong>디자인의 이해 · 품절</strong>
          <button className="ld-btn ld-primary" onClick={()=>choose(1)}>다른 상품 찾기 <ArrowRight/></button>
          <button className="ld-link" onClick={()=>setMessage('알림 선택 · 실제 발송 없음')}><Bell/>재입고 알림 체험</button></>;break
    case 'permission-fallback':
      body=index?<><strong>지역 직접 선택</strong>
        {['서초동','연남동'].map(s=><button className="ld-btn" key={s} onClick={()=>setMessage(s+' 주변 보기')}>{s}<ChevronRight/></button>)}
        <button className="ld-link" onClick={reset}>처음으로</button></>:
        <><strong><MapPin/>주변을 찾을까요?</strong><p>선택한 위치로 매장을 찾아요. 실제 기기 권한을 요청하지 않아요.</p>
          <div className="ld-row"><button className="ld-btn" onClick={()=>choose(1)}>거부</button><button className="ld-btn" onClick={()=>setMessage('예시 위치 · 서초동')}>허용</button></div></>;break
    case 'feature-tour':
      body=<><strong>도구 연습 · {index+1}/3</strong>
        <div className="ldx-coach">{[Plus,Pencil,Heart].map((Icon,i)=><button key={i} disabled={index!==i} aria-label={['추가','수정','저장'][i]} onClick={()=>index===2?setMessage('도구 연습을 마쳤어요'):choose(index+1)}><Icon/></button>)}</div>
        <p key={index} role="status">{['더하기를 눌러 새로 만들어요.','연필로 내용을 수정해요.','하트를 눌러 저장해요.'][index]}</p>
        <button className="ld-link" onClick={()=>setMessage('안내를 종료했어요')}>안내 끝내기</button></>;break
    case 'sentiment-survey':
      body=<><strong>사용하기 어땠나요?</strong><div className="ldx-friends">{[Frown,Meh,Smile].map((Icon,i)=>
        <button key={i} aria-pressed={index===i+1} onClick={()=>choose(i+1)}><Icon/>{['불편','보통','편리'][i]}</button>)}</div>
        {index>0&&<div className="ldx-compose"><input value={answer} aria-label="평가 이유" placeholder="한 줄 의견 (선택)" onChange={e=>answerWith(e.target.value)}/>
          <button className="ld-btn ld-primary" onClick={()=>setMessage(['','불편','보통','편리'][index]+' · '+(answer||'의견 없음'))}>확인</button></div>}</>;break
    case 'batch-inbox':
      body=<>{['오늘의 안내','수업 공지','주간 소식'].map((s,i)=>
        <label key={s}><input type="checkbox" checked={picks.includes(i)} onChange={()=>pick(toggleItem(picks,i))}/>{s}</label>)}
        <button className="ld-btn ld-primary" disabled={!picks.length} onClick={()=>setMessage(picks.length+'개 보관 · '+(3-picks.length)+'개 남음')}>{picks.length}개 보관하기</button></>;break
    default:{
      const prices=[2000,3500]
      const won=(n:number)=>n.toLocaleString('ko-KR')+'원'
      body=<>{['노트','펜 세트'].map((s,i)=><div className="ldx-product" key={s}><span>{s}<small>{won(prices[i]*quantity[i])}</small></span>
        {[-1,1].map(d=><button key={d} aria-label={s+(d>0?' 늘리기':' 줄이기')} disabled={quantity[i]+d<0||quantity[i]+d>9}
          onClick={()=>adjust(quantity.map((n,j)=>i===j?n+d:n))}>{d>0?<Plus/>:<Minus/>}</button>)}
        <b>{quantity[i]}</b></div>)}
        <div className="ldx-total">예상 합계 <b role="status">{won(prices.reduce((sum,v,i)=>sum+v*quantity[i],0))}</b></div></>
    }
  }
  return <div className="ldx-box">{body}</div>
}

export function Extended(props:Props){
  const Part=extendedIds.get(props.id)
  return Part?<Part {...props}/>:null
}
