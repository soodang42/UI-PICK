import { useEffect, useMemo, useRef, useState } from 'react'
import { AlertTriangle, ArrowRight, Check, ChevronDown, ChevronRight, CircleCheck, CircleHelp, ExternalLink, Flag, GripVertical, LocateFixed, Plus, ShieldCheck, SlidersHorizontal, UserRound, type LucideIcon } from 'lucide-react'
import type { Commit, El, Project, Screen } from '../types'
import { Dialog } from '../Home'
import { buildChecklist, caveat, checkRelease, fixes, groups, inspect, makeFix, questions, reviewed, sources, states, type Fix, type Key, type Rule } from './rules'
import './release.css'
export { releaseLines } from './rules'

const remedyContent:Record<Fix,[string,string,string,string]> = {
  account:['계정 관리','프로필과 저장 내역의 삭제를 요청합니다. 보존 대상과 처리 기간은 운영 정책에서 확인하세요.','삭제 요청','삭제 요청 화면을 마쳤어요. 실제 계정은 유지돼요.'],
  report:['게시물 관리','신고 대상과 사유를 선택하세요.','신고 접수','신고 예시를 마쳤어요. 운영자에게 전송되지 않아요.'],
  aiReport:['생성 결과 관리','이 AI 결과물에서 발견한 문제를 선택하세요.','결과 신고','신고 예시를 마쳤어요. 운영자에게 전송되지 않아요.'],
  block:['프로필 관리','이 사용자의 글과 메시지를 숨길까요?','차단하기','차단 예시를 마쳤어요. 실제 계정에는 영향이 없어요.'],
  explain:['사진 사용 안내','예시 AI 제공사에 선택한 사진 한 장을 필터 적용 목적으로 보내고, 처리 직후 삭제하도록 설계했어요.','안내 확인','설명을 확인했어요. 실제 전송은 없어요.'],
  consent:['전송 전 확인','필터 적용을 위해 선택한 사진을 예시 AI 제공사에 보내도 될까요? 거부하면 원본을 유지해요.','허용','허용 선택 예시예요. 사진은 보내지 않아요.'],
  privacy:['나의 정보','처리 목적, 보유 기간과 삭제 예외를 확인한 뒤 권리 행사를 요청하세요.','열람 요청','열람 요청 예시를 마쳤어요.'],
  location:['위치 사용','가까운 매장을 찾기 위해 현재 위치를 사용해도 될까요?','위치 사용','동의 예시예요. 실제 위치는 수집하지 않아요.'],
  checkout:['주문 내역','예시 상품 1개 · 5,000원 · 추가 비용 0원. 결제 전 취소 조건을 확인하세요.','내역 확인','주문을 확인했어요. 실제 결제는 없어요.'],
  guardian:['보호자와 함께 읽어요','서비스에 쓸 별명을 저장하기 전에 보호자에게 함께 확인해 달라고 요청하세요. 거절해도 둘러볼 수 있어요.','보호자 확인 요청','요청 절차를 체험했어요. 실제 보호자 확인·동의는 별도로 구현해야 해요.'],
  aiMark:['AI 사용 안내','이 기능은 생성형 AI로 이미지를 만들어요. 진행하면 결과 옆에 생성 사실이 표시돼요.','예시 결과 보기','생성형 AI로 만든 이미지 · 표시 위치 예시입니다. 실제 생성은 없어요.'],
  plan:['구독 관리','예시 멤버십은 고화질 저장을 제공해요. 매월 4,900원에 자동 갱신돼요. 다음 결제를 중지할까요?','자동 갱신 중지','해지 화면을 체험했어요. 실제 구독과 결제에는 영향이 없어요.'],
}
export function Remedy({p,el}:{p:Project;el:El}) {
  const [step,setStep]=useState(0)
  const [reason,setReason]=useState('부적절한 내용')
  const [subject,setSubject]=useState('콘텐츠')
  const id=el.type.slice(4) as Fix
  if(!Object.hasOwn(fixes,id)||el.action!=='demo'||el.tag!=='release:'+id) return <div className="rl-fix">동작 연결이 필요해요.</div>
  const [heading,example,confirm,done]=remedyContent[id]
  const desc=(id==='explain'||id==='consent')&&p.launch?.provider==='자체 서버'?example.replace('예시 AI 제공사','자체 AI 서버'):example
  const index=fixes[id].variants.indexOf(el.variant||'')
  const report=id==='report'||id==='aiReport'
  const Icon=report?Flag:id==='account'?UserRound:ShieldCheck
  return <div className={'rl-fix rl-fix-'+index} onClick={e=>e.stopPropagation()}>
    {step===0 && <>{index===1&&<div className="rl-fix-card"><Icon size={23}/><b>{heading}</b><small>{p.name} · 시연용</small></div>}
      {index===2&&<div className="rl-track"><span>1</span>안내<ArrowRight size={12}/><span>2</span>선택<ArrowRight size={12}/><span>3</span>완료</div>}
      <button className="rl-start" onClick={()=>setStep(index===2?1:2)}>
        {index===0&&<Icon size={16}/>}{el.label}<ChevronRight size={15}/>
      </button></>}
    {step===1&&<><b>1 / 3 · {heading}</b><p>{desc}</p><div><button onClick={()=>setStep(0)}>돌아가기</button><button onClick={()=>setStep(2)}>다음</button></div></>}
    {step===2&&<><b>{index===2?'2 / 3 · ':''}{el.label}</b><p>{desc}</p>
      {report&&<>
        {id==='report'&&<select aria-label="신고 대상" value={subject} onChange={e=>setSubject(e.target.value)}><option>콘텐츠</option><option>작성자</option></select>}
        <select aria-label="신고 사유" value={reason} onChange={e=>setReason(e.target.value)}><option>부적절한 내용</option><option>스팸</option><option>기타</option></select>
      </>}
      <div><button onClick={()=>setStep(id==='location'||id==='consent'?4:0)}>{id==='location'?'주소 입력':id==='consent'?'거부':'취소'}</button>
        <button className={id==='account'||id==='block'?'rl-danger':''} onClick={()=>setStep(3)}>{confirm}</button></div>
    </>}
    {step>2&&<><b>{step===3?'시연 완료':'대체 경로'}</b><p role="status">{step===3?(report?(id==='report'?subject:'생성 결과')+' · '+reason+' — ':'')+done:id==='location'?'주소로 검색하세요.':'사진을 보내지 않고 원본을 유지해요.'}</p>
      {step===4&&id==='location'&&<input aria-label="동네 입력" placeholder="예시 동네"/>}
      <button className="rl-start" onClick={()=>setStep(0)}>처음으로</button></>}
  </div>
}

type Props={p:Project;screen:Screen;commit:Commit;locate:(sid:string,eid:string)=>void;notify:(message:string)=>void;initialGroup?:string}

function FixOptions({p,fix,apply,compare}:{p:Project;fix:Fix;apply:(el:El)=>void;compare?:boolean}) {
  return <div className={compare?'rl-comparison':'rl-list'}>
    {fixes[fix].variants.map((variant,i)=>{
      const el=makeFix(fix,i)
      return <div key={variant} className="rl-choice">
        {compare?<><strong>{variant}</strong><Remedy p={p} el={el}/></>:
          <span draggable onDragStart={e=>{e.dataTransfer.effectAllowed='copy';e.dataTransfer.setData('text/plain','fix:'+JSON.stringify(el))}}>
            <GripVertical size={15}/>{variant}</span>}
        <button aria-label={variant+' 배치 및 연결'} onClick={()=>apply(el)}><Plus size={14}/>{compare?'배치하고 연결':'배치'}</button>
      </div>
    })}
  </div>
}

function References({rule:r}:{rule:Rule}) {
  return <>
    <p>{r.id} · {r.country} · {r.platform}</p>
    {r.refs.map(k=><div key={k} className="rl-ref">
      <a href={sources[k].url} target="_blank" rel="noopener noreferrer">{sources[k].name} {k===r.refs[0]?r.section:''} <ExternalLink size={12}/></a>
      <small>원문 확인 {sources[k].reviewed} · 시행 {sources[k].effective}</small>
    </div>)}
    <small>{r.refs.length?'출처는 온라인에서 열려요. 적용 시점과 예외는 출시 전 다시 확인하세요.':'내장 공식 근거가 없는 분류 질문 또는 미검토 분야예요.'}</small>
  </>
}
const iconFor=(state:number):LucideIcon=>state===0||state===6?AlertTriangle:state===4?CircleCheck:CircleHelp

export default function Release({p,screen,commit,locate,notify,initialGroup='전체'}:Props){
  const container=useRef<HTMLDivElement>(null)
  const previous=useRef<Rule[]>([])
  const checks=useMemo(()=>checkRelease(p,previous.current),[p])
  const [open,setOpen]=useState('')
  const [compare,setCompare]=useState<Fix|null>(null)
  const [filters,setFilters]=useState(false)
  const [section,setSection]=useState(initialGroup)
  const [stateFilter,setStateFilter]=useState('')
  const [placement,setPlacement]=useState('')
  const [checklist,setChecklist]=useState(false)
  const [details,setDetails]=useState<Rule|null>(null)
  const [delta,setDelta]=useState('')
  useEffect(()=>{
    const last=previous.current
    if(last.length){
      const count=checks.filter(r=>!last.includes(r)).length+last.filter(r=>!checks.some(c=>c.id===r.id)).length
      if(count)setDelta('관련 항목 '+count+'건 갱신')
    }
    previous.current=checks
  },[checks])
  const ctx=useMemo(()=>inspect(p),[p])
  const active=checks.filter(r=>r.state!==5)
  const skipped=checks.filter(r=>r.state===5&&!r.basis.endsWith(' 모름'))
  const problems=active.filter(r=>r.state===0)
  const pending=active.filter(r=>![0,4].includes(r.state))
  const rank=[0,4,1,2,3,6,5]
  const score=(r:Rule)=>r.id.endsWith('-version')?9:r.id.startsWith('ASK-')?7:rank.indexOf(r.state)
  const sorted=[...active].sort((a,b)=>score(a)-score(b))
  const shownGroup=active.some(r=>r.group===section)?section:'전체'
  const scoped=sorted.filter(r=>shownGroup==='전체'||r.group===shownGroup)
  const selected=stateFilter&&scoped.some(r=>String(r.state)===stateFilter)?stateFilter:''
  const visible=scoped.filter(r=>!selected||String(r.state)===selected)
  const targets=p.screens.filter(s=>ctx.access.has(s.id))
  const dest=targets.find(s=>s.id===placement)||targets.find(s=>s.id===screen.id)||targets[0]
  const priority=visible.find(r=>r.state!==4)
  const tasks=buildChecklist(ctx.platforms)
  function selectGroup(group:string){
    setSection(group);setStateFilter('');setOpen('')
  }
  function change(key:string,value:string) {
    const launch={...p.launch}
    if(value)launch[key]=value
    else delete launch[key]
    commit({...p,launch},'출시 점검 · '+(key==='platforms'?'플랫폼':questions[key as Key][0])+' '+(value||'화면에서 추론'))
  }
  function apply(el:El) {
    if(!dest)return
    const next={...p,screens:p.screens.map(s=>s.id===dest.id?{...s,elements:[...s.elements,el]}:s)}
    commit(next,el.label+' 배치 및 연결 · '+el.variant)
    setCompare(null)
    notify(dest.name+'에 '+el.label+' 동작을 연결했어요. 실제 처리는 따로 확인하세요.')
    locate(dest.id,el.id)
  }
  function field(key:Key) {
    const [label,...options]=questions[key]
    return <label key={key} className="rl-question">
      <span>{label}</span>
      <select data-key={key} aria-label={label} value={p.launch?.[key]||''} onChange={e=>change(key,e.target.value)}>
        <option value="">{ctx.inferred[key]?ctx.inferred[key]+' · '+(key==='country'?'기본':'추론'):'선택하세요'}</option>
        {options.map(opt=><option key={opt}>{opt}</option>)}
      </select>
    </label>
  }
  const basic:Key[]=['account','review','payment','photo']
  const extra=ctx.enabled.filter(k=>!basic.includes(k))
  const follow=extra.filter(k=>k==='country'?ctx.digital||p.launch?.country:['program','provider','abroad','license'].includes(k))
  const conditionFor=(r:Rule)=>r.id.endsWith('-digital')?(ctx.values.country==='모름'?'country':'program'):r.id==='KR-retention'?'provider':r.key
  function focusQuestion(r:Rule){
    const key=conditionFor(r)
    setFilters(true)
    requestAnimationFrame(()=>{
      const input=container.current?.querySelector<HTMLSelectElement>('select[data-key="'+key+'"]')
      input?.focus({preventScroll:true});input?.scrollIntoView({block:'center'})
    })
  }
  return <div className="rl" ref={container}>
    <div className="rl-title"><ShieldCheck size={17}/>출시 전 점검<span>내장 기준으로 점검</span></div>
    <p className="rl-summary">{p.name} · {ctx.values.country} · 화면 {p.screens.length}개<br/>설계 예비 점검이며 법률 판단이나 심사 결과를 보장하지 않아요.</p>
    <div className="rl-platforms" role="group" aria-label="출시 플랫폼">
      {['iOS','Android','웹'].map(platform=>{
        const on=ctx.platforms.includes(platform)
        return <button key={platform} aria-pressed={on} disabled={on&&ctx.platforms.length===1}
          title={on&&ctx.platforms.length===1?'한 개 이상 선택하세요.':platform}
          onClick={()=>change('platforms',(on?ctx.platforms.filter(v=>v!==platform):[...ctx.platforms,platform]).join(','))}>
          {on&&<Check size={13}/>}{platform}</button>
      })}
    </div>
    <div className="rl-scopes" role="group" aria-label="분야별 점검 결과">
      {groups.map(group=>{
        const rows=active.filter(r=>r.group===group)
        if(!rows.length)return null
        const unresolved=rows.filter(r=>r.state!==4).length
        return <button key={group} aria-pressed={shownGroup===group} onClick={()=>selectGroup(shownGroup===group?'전체':group)}>
          <span>{group}</span><b>{unresolved}<small> / {rows.length}</small></b>
        </button>
      })}
    </div>
    <small className="rl-key">남은 항목 / 적용 항목 · 분야를 눌러 모아 보세요.</small>
    <div className="rl-conditions">
      {basic.map(field)}
      {!filters&&follow.map(field)}
      <button className="rl-more" aria-expanded={filters} onClick={()=>setFilters(!filters)}>
        <SlidersHorizontal size={14}/>{filters?'추가 조건 접기':'국가와 추가 조건'}<ChevronDown size={14}/>
      </button>
      {filters&&extra.map(field)}
    </div>
    <div className="rl-counts" aria-live="polite">
      <strong>설계 충돌 {problems.length}건</strong><span>미확인 {pending.length}건</span>
      <small>{delta||'조건을 바꾸면 관련 항목을 다시 점검해요.'}</small>
    </div>
    {priority&&<button className="rl-priority" onClick={()=>{
      const id=priority.id
      setOpen(id)
      requestAnimationFrame(()=>container.current?.querySelector('#release-'+id)?.scrollIntoView({block:'nearest'}))
    }}>
      먼저 확인할 항목 <b>{priority.name}</b><ChevronRight size={14}/>
    </button>}
    <button className="rl-audit" onClick={()=>setChecklist(true)}>실제 빌드·제출 확인 목록 <b>{tasks.length}건</b><ChevronRight size={14}/></button>
    <div className="rl-filter">
      <select aria-label="점검 기준" value={shownGroup} onChange={e=>selectGroup(e.target.value)}>
        {['전체',...groups].filter(g=>g==='전체'||active.some(r=>r.group===g)).map(g=><option key={g}>{g}</option>)}
      </select>
      <select aria-label="점검 상태" value={selected} onChange={e=>setStateFilter(e.target.value)}>
        <option value="">모든 상태</option>
        {states.map((state,i)=>scoped.some(r=>r.state===i)&&<option key={state} value={i}>{state}</option>)}
      </select>
    </div>
    <small>{visible.length}건 · {reviewed} 기준 · 시행일은 항목별 확인</small>
    {visible.map(r=>{
      const activeRow=open===r.id,Icon=iconFor(r.state)
      return <div key={r.id} id={'release-'+r.id} className={'rl-item rl-state-'+r.state}>
        <button className="rl-row" aria-expanded={activeRow} onClick={()=>setOpen(activeRow?'':r.id)}>
          <Icon size={16}/><span><strong>{r.name}</strong><small>{r.group} · {states[r.state]}</small></span><ChevronDown size={14}/>
        </button>
        {activeRow&&<div className="rl-body">
          <p className="rl-basis">영향도 {r.priority} · 근거 {r.basis}</p>
          <p>{r.state===4?'시연 화면의 접근 경로와 연결만 확인했어요.':r.state===0?'연결된 시연 경로를 찾지 못했어요. '+r.edit:r.condition}</p>
          {r.connected&&r.state!==4&&<p className="rl-note">시연 UI가 연결돼 있어요. 실제 처리와 제출은 별도로 확인해야 해요.</p>}
          {r.state===0&&r.hit&&!ctx.access.has(r.hit.screen.id)&&<p className="rl-note">일반 이용자가 이 화면으로 이동하는 연결을 찾지 못했어요.</p>}
          {r.hit&&<button className="rl-link" onClick={()=>locate(r.hit!.screen.id,r.hit!.el.id)}><LocateFixed size={14}/>{r.hit.screen.name} · {r.hit.el.label}</button>}
          {r.state===1&&conditionFor(r)&&ctx.enabled.includes(conditionFor(r)!)&&<button className="rl-link" onClick={()=>focusQuestion(r)}>앱 조건 확인하기<ArrowRight size={13}/></button>}
          {r.fix&&!dest&&<p>일반 사용자가 접근할 수 있는 화면을 먼저 연결하세요.</p>}
          {r.fix&&dest&&!r.connected&&r.state!==6&&<>
            {targets.length>1&&<label className="rl-question"><span>배치할 화면</span>
              <select aria-label="배치할 화면" value={dest.id} onChange={e=>setPlacement(e.target.value)}>
                {targets.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}
              </select></label>}
            <button className="rl-compare" onClick={()=>setCompare(r.fix!)}>수정 UI 비교 <ArrowRight size={14}/></button>
            <small>끌어 놓거나 {dest.name}에 배치하고 연결하세요.</small>
            <FixOptions fix={r.fix} p={p} apply={apply}/>
          </>}
          <button className="rl-link" onClick={()=>setDetails(r)}>근거와 재검사 방법<ChevronRight size={13}/></button>
        </div>}
      </div>
    })}
    <details className="rl-skipped"><summary>제외 이유 보기</summary>
      {!ctx.platforms.includes('iOS')&&<p>iOS를 선택하지 않아 Apple 심사 항목을 제외했어요.</p>}
      {!ctx.platforms.includes('Android')&&<p>Android를 선택하지 않아 Google Play 항목을 제외했어요.</p>}
      {skipped.map(r=><button key={r.id} onClick={()=>setDetails(r)}><b>{r.group} · {r.name}</b><small>{r.basis} · 해당 없음</small></button>)}
    </details>
    <p className="rl-foot">{caveat} 업종별 허가, 거래 책임과 분쟁 가능성은 전문가 검토가 필요해요.</p>
    {checklist&&<Dialog title="실제 빌드·제출 확인 목록" close={()=>setChecklist(false)} width={540}>
      <div className="rl-details">
        <p>현재 대상 · {ctx.platforms.join(' / ')} · {ctx.values.country}</p>
        <p>실제 앱과 콘솔을 열어 대조할 항목입니다. 모두 미검증 상태로 지시서에 포함돼요.</p>
        <ul className="rl-tasks">{tasks.map(task=><li key={task}><CircleHelp size={16}/><span>{task}</span></li>)}</ul>
        <p>{caveat}</p>
      </div>
    </Dialog>}
    {details&&<Dialog title={details.name} close={()=>setDetails(null)} width={510}>
      <div className="rl-details">
        <b>{details.group} · {states[details.state]}</b>
        <p>영향도 {details.priority} · 근거 {details.basis}</p>
        <dl>{[
          ['관련 화면',details.hit ? details.hit.screen.name+' · '+details.hit.el.label : '프로젝트 전체 · 연결된 요소 미확인'],
          ['적용 조건',details.condition],['예상 영향',details.impact],['편집할 내용',details.edit],
          ['개발·운영 확인',details.verify],['재검사 방법',details.recheck],
        ].map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
        <References rule={details}/>
        <p>{caveat}</p>
      </div>
    </Dialog>}
    {compare&&dest&&<Dialog title={fixes[compare].label+' UI 비교'} close={()=>setCompare(null)} width={880}>
      <p>각 시안을 직접 눌러 보세요. 선택하면 ‘{dest.name}’ 화면에 연결돼요. 실제 요청은 전송되지 않아요.</p>
      <FixOptions p={p} fix={compare} compare apply={apply}/>
    </Dialog>}
  </div>
}
