import {useEffect, useMemo, useRef, useState} from 'react'
import {Activity, AlertTriangle, ArrowRight, ArrowUpRight, Check, ChevronDown, ChevronRight, CircleCheck, CircleHelp, Clock3, FileCheck2, Info, ListChecks, Minus, MousePointer2, Pause, Play, Plus, RotateCcw, ShieldCheck, SkipForward, Users, Wrench, X} from 'lucide-react'
import type {Actor, Commit, Project, Step} from '../types'
import {Device, Avatar} from './Device'
import {conditions, findElement, flawed, initial, perform, vocabulary, who} from './engine'
import type {Event,State} from './engine'
import {explanation,flowsFor,report,transactional} from './flows'
import type {Flow} from './flows'
import './sim.css'

type Props={
  project:Project
  commit:Commit
  onLocate:(screenId:string,elementId:string)=>void
  onSample?:()=>void
}
type Dialog={type:'fix'}|{type:'event';event:Event}|{type:'help'}
const at=(time:number)=>new Date(time).toTimeString().slice(0,8)
function command(p:Project,step:Step) {
  const item=findElement(p,step.elementId)
  const target=step.subject?who(p,step.subject)+' ':''
  const name=item?.el.label || ({request:'요청',approve:'승인',reject:'거절',cancel:'취소'} as Record<string,string>)[step.elementId] || step.elementId
  return target+name
}
const equivalent=(a:State,b:State)=>JSON.stringify(a.logs.map(e=>e.step))===JSON.stringify(b.logs.map(e=>e.step))
function location(p:Project,id:string){return p.screens.find(s=>s.id===id)?.name||'연결 없음'}

export default function Simulation({project:p,commit,onLocate,onSample}:Props) {
  const flows=useMemo(()=>flowsFor(p),[p.kind,p.roles,p.rules,p.screens])
  const [chosen,setChosen]=useState(flows[0].id)
  const [custom,setCustom]=useState<Flow|null>(null)
  const current=custom??flows.find(f=>f.id===chosen)??flows[0]
  const [s,setState]=useState<State>(()=>initial(p))
  const [prior,setPrior]=useState<State>()
  const [playing,setPlaying]=useState(false)
  const [speed,setSpeed]=useState(1)
  const [selected,setSelected]=useState<Actor>(p.roles[0]?.id||'a')
  const [dialog,setDialog]=useState<Dialog>()
  const modal=useRef<HTMLDialogElement>(null)
  const timeline=useRef<HTMLDivElement>(null)
  const lastSaved=useRef<State|null>(null)
  const config=JSON.stringify([p.id,p.screens,p.rules,p.roles])
  const prevConfig=useRef(config)
  const last=s.logs.at(-1)
  const failed=s.logs.filter(e=>e.issue)
  const hasIssue=failed.length>0
  const failure=failed[0]
  const canFix=failure?.issue==='capacity'&&flawed(p)
  const compared=prior&&equivalent(prior,s)
  const passed=compared&&!hasIssue
  const count=s.logs.length
  const finished=count>0&&count>=current.steps.length
  const v=vocabulary(p),withCapacity=transactional(p)
  const canRun=current.steps.length>0
  const manual=current.id==='manual'
  const progress=canRun?count*100/current.steps.length:0

  function reset(start=false,original?:State) {
    setState(initial(p))
    setPrior(original)
    setPlaying(start)
    setDialog(undefined)
    setSelected(p.roles[0]?.id||'a')
  }
  function choose(id:string,autoplay=false) {
    setChosen(id)
    setCustom(null)
    reset(autoplay)
  }
  function repeat() {
    if(!canRun) return
    if(finished) reset(true,prior)
    else setPlaying(!playing)
  }
  function changeCapacity(capacity:number,compare=false){
    const next={...p,rules:{...p.rules,capacity},report:undefined}
    prevConfig.current=JSON.stringify([p.id,next.screens,next.rules,next.roles])
    commit(next,v.limit+' '+capacity+v.unit+'으로 변경')
    choose(compare?'compete':chosen,compare)
    setState(initial(next))
  }
  function apply(){
    const next={...p,rules:{...p.rules,safe:true},report:undefined}
    prevConfig.current=JSON.stringify([p.id,next.screens,next.rules,next.roles])
    commit(next,'승인 시 정원 재확인과 중복 방지 적용')
    setCustom({...current,steps:s.logs.map(e=>e.step)})
    reset(true,s)
  }
  function nextStep(){
    const step=current.steps[count]
    if(!step) return
    setSelected(step.actor)
    setState(perform(p,s,step))
    if(count+1>=current.steps.length) setPlaying(false)
  }
  function runManual(step:Step) {
    const next=perform(p,s,step)
    setPlaying(false)
    setSelected(step.actor)
    setState(next)
    setPrior(undefined)
    setCustom({id:'manual',title:'직접 조작',steps:next.logs.map(e=>e.step),
      initial:current.initial,checks:['화면 이동과 접근 권한','현재 운영 규칙'],
      hint:'스마트폰에서 직접 눌러 만든 순서예요. 처음부터 같은 순서로 재생할 수 있어요.'})
  }
  function open(d:Dialog){
    setPlaying(false)
    setDialog(d)
  }
  function locate(e:Event){
    setDialog(undefined)
    onLocate(e.screenId,e.step.elementId)
  }

  useEffect(()=>{
    if(config===prevConfig.current) return
    prevConfig.current=config
    choose(flows[0].id)
  },[config])
  useEffect(()=>{
    if(!playing||finished||!canRun)return
    const slow=current.steps[count]?.condition==='slow'
    const delay=slow?2200:count===0?460:1440
    const timer=setTimeout(nextStep,delay/speed)
    return ()=>clearTimeout(timer)
  },[playing,count,speed,current,s,finished,canRun])
  useEffect(()=>{
    if(finished&&lastSaved.current!==s&&prevConfig.current===config) {
      lastSaved.current=s
      commit({...p,report:report(p,current,s,compared?prior:undefined)},'가상 테스트 결과 저장')
    }
  },[finished,s])
  useEffect(()=>{
    const el=timeline.current
    if(!el)return
    const active=el.querySelector<HTMLElement>('[aria-current="step"]')
    if(!active) {el.scrollTop=0;return}
    const top=active.getBoundingClientRect().top-el.getBoundingClientRect().top
    if(top+active.offsetHeight>el.clientHeight||top<0) el.scrollTop+=top-8
  },[last,finished])
  useEffect(()=>{
    if(dialog) modal.current?.showModal()
    else modal.current?.close()
  },[dialog])
  const details=dialog?.type==='event'?dialog.event:undefined
  const fixDetails=failure&&explanation(p,failure)
  const heading=canFix?'중복 예약을 발견했어요':hasIssue?'연결과 규칙을 확인하세요':passed?'수정 후 통과':manual?'직접 조작 중':'테스트 통과'
  return <div className="sim-workspace">
    <header className="sim-head">
      <div><h1>가상 사용자 테스트</h1>
        <button className="icon-btn" aria-label="테스트 안내" onClick={()=>open({type:'help'})}><CircleHelp size={17}/></button>
      </div>
      <div>
        {onSample&&withCapacity&&p.kind==='pet'&&!flawed(p)&&!p.sample&&<button className="btn" onClick={onSample}><Play size={14}/>중복 예약 예제 체험</button>}
        {withCapacity&&<div className="sim-capacity">
          <label>{v.limit}</label>
          <button disabled={p.rules.capacity<=1} aria-label={v.limit+' 줄이기'} onClick={()=>changeCapacity(p.rules.capacity-1)}><Minus size={14}/></button>
          <b>{p.rules.capacity}{v.unit}</b>
          <button disabled={p.rules.capacity>=99} aria-label={v.limit+' 늘리기'} onClick={()=>changeCapacity(p.rules.capacity+1)}><Plus size={14}/></button>
        </div>}
        <label className="sim-selector">
          <ListChecks size={18}/>
          <select aria-label="테스트 시나리오" value={current.id} onChange={e=>choose(e.target.value)}>
            {manual&&<option value="manual">직접 조작</option>}
            {flows.map(f=><option key={f.id} value={f.id}>{f.title}</option>)}
          </select>
          <ChevronDown size={15}/>
        </label>
      </div>
    </header>
    <div className="sim-layout">
      <section className="sim-canvas">
        <div className="sim-statusbar">
          <span><Users size={15}/>{p.roles.length}명{p.roles.length>1?'이 상태 공유':'의 화면'}</span>
          {withCapacity&&<div><span>{v.confirmed} <b>{s.confirmed}{v.unit}</b></span><span>잔여 <b className={s.remaining<0?'sim-negative':''}>{s.remaining}{v.unit}</b></span></div>}
        </div>
        <div className="sim-tabs">
          {p.roles.map(r=><button key={r.id} aria-pressed={selected===r.id} onClick={()=>setSelected(r.id)}><Avatar id={r.id}/>{r.name}</button>)}
        </div>
        <div className="sim-devices">
          {p.roles.map(role=><Device key={role.id} p={p} state={s} role={role} selected={selected===role.id} playing={playing} run={runManual}/>)}
        </div>
        <div className="sim-controls">
          <button type="button" className="icon-btn" title="처음으로" aria-label="처음으로" onClick={()=>{setCustom(null);reset()}}><RotateCcw size={17}/></button>
          {finished&&canFix?
            <button className="btn primary sim-play" onClick={()=>open({type:'fix'})}><Wrench size={15}/>수정안 보기</button>
            :<button className="btn primary sim-play" disabled={!canRun} onClick={repeat}>
              {playing?<Pause size={15} fill="currentColor"/>:<Play size={15} fill="currentColor"/>}
              {playing?'일시정지':finished?'다시 실행':count?'이어서 실행':prior?'재검사 시작':'테스트 시작'}
            </button>}
          <button type="button" aria-label="한 단계씩 실행" className="icon-btn" title="한 단계씩 실행" disabled={playing||finished||!canRun} onClick={nextStep}><SkipForward size={18}/></button>
          <label><select aria-label="재생 속도" value={speed} onChange={e=>setSpeed(Number(e.target.value))}>{[0.5,1,1.5,2,3].map(x=><option value={x} key={x}>{x}×</option>)}</select><ChevronDown size={13}/></label>
          <span className="sim-progress"><span><i style={{width:progress+'%'}}/></span>{count} / {current.steps.length}</span>
        </div>
      </section>
      <aside className="sim-inspector">
        <section className={'sim-guide'+(finished?(hasIssue?' sim-problem':' sim-passed'):'')}>
          {!finished?<><div className="sim-eyebrow">
            {prior?<><ShieldCheck size={15}/>같은 조건으로 재검사</>:flawed(p)?<><AlertTriangle size={15}/>설계 오류 시연용 샘플</>:<><Activity size={15}/>시나리오</>}
          </div>
          <h2>{current.title}</h2>
          <p>{current.hint}</p>
          {flawed(p)&&<small>예제에서는 승인 직전 정원 확인을 생략했어요.</small>}
          </>:<>
            <div className="sim-eyebrow" role="status">{hasIssue?<AlertTriangle size={16}/>:<CircleCheck size={16}/>}
              {hasIssue?'재현됨 · '+failed.length+'건':passed?'같은 조건으로 재검사 완료':manual?'실시간 상태':'실행한 조건 확인 완료'}</div>
            <h2>{heading}</h2>
            {hasIssue&&fixDetails?<p>{fixDetails[1]}</p>:<p>{compared?'수정 전 확정 '+prior.confirmed+v.unit+' → 수정 후 '+s.confirmed+v.unit+' · 잔여 '+s.remaining+v.unit:
              manual?last?.reason:current.checks.join(' · ')}</p>}
            {hasIssue&&<button className="sim-link" onClick={()=>open({type:'event',event:failure})}>실패 단계와 근거 보기 <ChevronRight size={14}/></button>}
            {canFix&&<button className="btn primary sim-inspect-fix" onClick={()=>open({type:'fix'})}><Wrench size={15}/>수정안 보기</button>}
            {canFix&&<button className="sim-link" onClick={()=>reset(true)}>같은 조건으로 다시 실행 <RotateCcw size={13}/></button>}
            {!hasIssue&&withCapacity&&p.kind==='pet'&&<div className="sim-followups">
              {p.rules.capacity===1&&<button className="btn" onClick={()=>changeCapacity(2,true)}>정원 2팀으로 비교</button>}
              {current.id!=='cancel'&&<button className="btn" onClick={()=>choose('cancel',true)}>취소와 복구 확인</button>}
            </div>}
          </>}
        </section>
        <div className="sim-timeline-heading"><b><Clock3 size={15}/>행동 기록</b><span>{count} / {current.steps.length} 단계</span></div>
        <div className="sim-timeline" ref={timeline}>
          {current.steps.map((step,i)=>{
            const e=s.logs[i]
            return <button type="button" key={i} disabled={!e} aria-current={last&&last===e?'step':undefined}
              className={'sim-event'+(e?' sim-done':'')+(e?.issue?' sim-event-issue':'')}
              onClick={()=>e&&open({type:'event',event:e})}>
              <span className="sim-index">{e?e.issue?<AlertTriangle size={13}/>:<Check size={13}/>:i+1}</span>
              <div>
                <div><b>{who(p,step.actor)}</b>{e&&<small>{at(e.at)}</small>}</div>
                <span>{command(p,step)}{step.condition&&step.condition!=='normal'?' · '+conditions[step.condition]:''}</span>
                {e&&<small>{e.reason}</small>}
              </div>
              {e&&<ChevronRight size={15}/>}
            </button>
          })}
        </div>
        <p className="sim-foot"><Info size={14}/>로컬 시뮬레이션은 실제 사용자 조사나 서버의 동시성 검증을 대신하지 않아요.</p>
      </aside>
    </div>
    <dialog className="sim-dialog" ref={modal} onCancel={()=>setDialog(undefined)}
      onClick={e=>{if(e.target===e.currentTarget)setDialog(undefined)}}>
      <div>
        <header><h2>{dialog?.type==='fix'?'수정안 미리보기':details?'행동 상세':'테스트 안내'}</h2><button className="icon-btn" aria-label="닫기" onClick={()=>setDialog(undefined)}><X size={18}/></button></header>
        {dialog?.type==='fix'&&failure&&fixDetails&&<>
          <div className="sim-dialog-content">
            <p className="sim-issue-text"><AlertTriangle size={16}/>높음 · 재현됨</p>
            <h3>{fixDetails[0]}</h3>
            <p>{failure.reason} {fixDetails[1]}</p>
            <div className="sim-compare"><div><b>수정 전</b><p>요청할 때만 잔여 수량 확인</p></div><ArrowRight size={16}/><div><b>수정 후</b><p>{fixDetails[2]}</p></div></div>
            <p>다른 요청의 승인 버튼도 함께 잠기고, 신청자에게 마감 사유를 보여줘요. 기존 화면과 디자인은 유지해요.</p>
            <p className="sim-note"><ShieldCheck size={16}/>정원 {p.rules.capacity}{v.unit} · {count}단계 · 같은 순서로 자동 재검사</p>
          </div>
          <footer><button className="btn" onClick={()=>setDialog(undefined)}>취소</button><button className="btn primary" onClick={apply}><Wrench size={15}/>적용하고 다시 검사</button></footer>
        </>}
        {details&&<><div className="sim-dialog-content">
          <p className={details.issue?'sim-issue-text':''}>{details.issue?'높음 · 재현됨':details.blocked?'규칙에 따라 차단':'처리 완료'} · {at(details.at)}</p>
          <h3>{who(p,details.step.actor)} · {command(p,details.step)}</h3>
          <dl>
            <dt>화면</dt><dd>{location(p,details.screenId)}{details.to!==details.screenId?' → '+location(p,details.to):''}</dd>
            <dt>발생 조건</dt><dd>{current.initial} · {conditions[details.step.condition??'normal']}</dd>
            <dt>재현 순서</dt><dd>{s.logs.slice(0,s.logs.indexOf(details)+1).map(e=>who(p,e.step.actor)+' '+command(p,e.step)).join(' → ')}</dd>
            <dt>기대 동작</dt><dd>{details.step.expected}</dd>
            <dt>변경 전</dt><dd>{details.before}</dd>
            <dt>변경 후</dt><dd>{details.after}</dd>
            <dt>판정 근거</dt><dd>{details.reason}</dd>
            {details.issue&&<><dt>사용자 영향</dt><dd>{explanation(p,details)[1]}</dd><dt>개선안</dt><dd>{explanation(p,details)[2]}</dd></>}
          </dl>
        </div><footer>
          {findElement(p,details.step.elementId)&&<button className="btn" onClick={()=>locate(details)}>요소 열기 <ArrowUpRight size={15}/></button>}
          {canFix&&details.issue==='capacity'&&<button className="btn primary" onClick={()=>open({type:'fix'})}>수정안 보기 <ChevronRight size={15}/></button>}
        </footer></>}
        {dialog?.type==='help'&&<div className="sim-dialog-content">
          <h3><Play size={16}/>시나리오 재생</h3><p>테스트를 시작하면 각 화면에서 누른 요소에 표시가 나타나요. 재생을 멈추고 한 단계씩 검사할 수 있어요.</p>
          <h3><MousePointer2 size={16}/>직접 조작</h3><p>스마트폰에서 버튼을 눌러 직접 요청하거나 승인해 보세요. 새 시나리오를 고르거나 처음으로 돌아가면 테스트 상태가 초기화돼요.</p>
          <h3><FileCheck2 size={16}/>검증 범위</h3><p>편집한 화면과 허용한 동작에 로컬 규칙을 적용해요. 연결 끊김, 응답 지연, 정보 누락은 가정한 입력 조건이에요. 실제 운영 서버나 사람을 대상으로 한 시험은 별도로 필요해요.</p>
          {withCapacity&&<p>상단의 {v.limit}을 바꾸면 프로젝트에 저장되고 현재 테스트가 초기화돼요.</p>}
        </div>}
      </div>
    </dialog>
  </div>
}
