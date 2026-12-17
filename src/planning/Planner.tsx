import {useEffect,useMemo,useRef,useState} from 'react'
import {ArrowRight,Check,ChevronRight,CircleCheck,ClipboardList,FileText,HelpCircle,Layers,LoaderCircle,Palette,Plus,RotateCcw,ShieldCheck,Sparkles,Trash2} from 'lucide-react'
import type {Project,Taste} from '../types'
import {Dialog} from '../Home'
import {originalText} from '../intake/model'
import {recommendationRequested,projectClosed} from '../ai/session'
import {Tournament} from '../preference/Tournament'
import {describeTaste} from '../preference/model'
import {Links} from './Links'
import {categories,type Category,type Planning,type PlanItem,type Topic} from './types'
import {item,localPlan,mergeAnalysis,resolve,label,targets,roleNames,authNames,type AnalysisResult} from './model'
import './planning.css'
import {newPlan} from './creation'
import {domains,profile} from './profiles'
import {Customize} from '../open/Presentation'

export const hasServer=location.protocol==='http:'&&['127.0.0.1','localhost'].includes(location.hostname)
const sources={typed:'내 설명',answer:'직접 결정',file:'첨부 문서',rule:'기본 제안',ai:'AI 제안'}
const views=['기획 확인','질문에 답하기','디자인 취향']
type Props={p:Project;existing:boolean;close:()=>void;save:(plan:Planning,taste:Taste|undefined,measured:boolean,generate?:boolean)=>void}
const messages:Record<string,string>={
  invalid_input:'전화번호, 이메일 주소, 코드 등을 지우고 다시 시도해 주세요.',
  quota:'이 모델의 이용 한도에 도달했어요.',budget:'이 PC에서 정한 예산을 모두 사용했어요.',
  auth:'모델 이용 권한을 확인해 주세요.',rate_limit:'요청이 많아요. 잠시 후 다시 시도해 주세요.',
  timeout:'응답이 늦어 요청을 중단했어요.',schema:'답변 형식이 맞지 않아 원래 기획을 유지했어요.'
}
function Consent({p,taste,exit,done,begin}:{p:Project;taste?:Taste;exit:()=>void;done:(d:AnalysisResult)=>void;begin:(token:string)=>void}){
  const docs=[{name:'직접 쓴 설명',text:originalText(p)},...(p.attachments||[]),
    ...(taste?[{name:'선택한 디자인 취향',text:describeTaste(taste)}]:[])].filter(f=>f.text.trim())
  const [checked,choose]=useState(docs.map((_,i)=>i===0&&!!originalText(p).trim()||!!taste&&i===docs.length-1))
  const collect=(flags:boolean[])=>docs.filter((_,i)=>flags[i]).map(f=>f.text.trim()).join('\n\n')
  const [excerpt,write]=useState(()=>collect(checked))
  const [status,setStatus]=useState<{model:string;token:string;warning:boolean}>()
  const [waiting,wait]=useState(false)
  const [error,issue]=useState('')
  const active=useRef<AbortController|null>(null)
  useEffect(()=>{
    const controller=new AbortController()
    const timer=setTimeout(()=>controller.abort(),6000)
    fetch('/api/status',{mode:'same-origin',redirect:'error',cache:'no-store',signal:controller.signal})
      .then(r=>r.json()).then(v=>{if(v.available)setStatus(v);else issue('키 설정과 남은 예산을 확인해 주세요.')})
      .catch(()=>issue('AI 서버에 연결할 수 없어요. 기획은 그대로 이어갈 수 있어요.')).finally(()=>clearTimeout(timer))
    return ()=>{clearTimeout(timer);controller.abort();active.current?.abort();active.current=null}
  },[])
  const send=async()=>{
    if(!status||waiting||active.current)return
    const ctl=new AbortController()
    active.current=ctl
    const timer=setTimeout(()=>ctl.abort(),42000)
    wait(true);issue('');begin(status.token)
    try{
      const r=await fetch('/api/analyze',{method:'POST',mode:'same-origin',redirect:'error',cache:'no-store',
        headers:{'X-UI-Pick':status.token,'Content-Type':'application/json'},signal:ctl.signal,
        body:JSON.stringify({text:excerpt.trim(),project_id:p.id,surface:p.surface||'app',consent:true})})
      const data=await r.json()
      if(ctl!==active.current)return
      if(!r.ok||data.source!=='ai'||!Array.isArray(data.findings)||!Array.isArray(data.questions)){
        issue(messages[data.error]||'AI 분석을 마치지 못했어요. 기존 기획은 그대로예요.');return
      }
      done(data)
    }catch{
      if(ctl===active.current)issue(ctl.signal.aborted?messages.timeout:'연결을 확인해 주세요. 작성 중인 기획은 유지돼요.')
    }finally{clearTimeout(timer);if(ctl===active.current){wait(false);active.current=null}}
  }
  return <Dialog title="AI에 보낼 내용 확인" width={580} close={exit}>
    <div className="pl-consent">
      <p>선택한 자료를 아래에 모아 드려요. 민감한 내용은 지우고 필요한 부분만 남겨 주세요.</p>
      <div className="pl-docs">{docs.map(({name},i)=><label key={i}>
        <input type="checkbox" checked={checked[i]} disabled={waiting} onChange={()=>{
          const next=checked.map((v,j)=>j===i?!v:v)
          const source=docs[i].text.trim()
          choose(next)
          if(next[i])write([excerpt,source].filter(Boolean).join('\n\n'))
          else write(excerpt.includes(source)?excerpt.replace(source,'').trim(): '')
        }}/>{name}
      </label>)}</div>
      <textarea className="u-field" aria-label="AI 분석에 보낼 내용" value={excerpt} disabled={waiting} onChange={e=>write(e.target.value)}/>
      <small>{targets[p.surface||'app']} · {excerpt.length.toLocaleString('ko-KR')}자
        {excerpt.length>6000&&' · 원문은 유지돼요. 한 번에 보낼 부분을 6,000자 이내로 골라 주세요.'}</small>
      {excerpt.length>6000&&<button className="btn small" onClick={()=>write(excerpt.slice(0,6000))}>앞 6,000자만 선택</button>}
      <div className="pl-safe"><ShieldCheck size={18}/><span>{status?status.model+' 사용 예정':'연결 확인 중'} · 제작 대상과 위 문구만 전송해요. 파일 이름과 원문 전체는 자동 전송하지 않아요. 전송 후 취소해도 비용이 발생할 수 있어요.
      {status?.model.startsWith('gemini')&&' 공개 가능한 내용만 입력하세요.'}{status?.warning&&' 예산이 얼마 남지 않았어요.'}</span></div>
      {error&&<p role="alert">{error}</p>}
      <div className="pl-bottom"><button className="btn" onClick={exit}>{waiting?'요청 취소':'돌아가기'}</button>
        <button className="btn primary" onClick={send} disabled={!status||waiting||!excerpt.trim()||excerpt.length>6000}>
          {waiting?<><LoaderCircle size={16} className="pl-spinner"/>분석하고 있어요</>:<><Sparkles size={16}/>동의하고 분석하기</>}
        </button></div>
    </div>
  </Dialog>
}

export function Planner({p,existing,close,save}:Props){
  const [plan,set]=useState(()=>localPlan(p))
  const preview=useMemo(()=>!existing&&plan.items.some(i=>i.status==='confirmed')?newPlan(p,plan):undefined,[p,plan,existing])
  const [taste,select]=useState(p.taste)
  const [tab,change]=useState(0)
  const [compare,tournament]=useState(false)
  const [ai,consent]=useState(false)
  const [links,showLinks]=useState(false)
  const [custom,write]=useState<Partial<Record<Topic,string>>>({})
  const [newText,add]=useState('')
  const [kind,group]=useState<Category>('feature')
  const [notice,note]=useState('')
  const measured=useRef(false)
  const body=useRef<HTMLDivElement>(null)
  const leave=()=>{if(measured.current)projectClosed(p.id);close()}
  const questions=plan.questions||[]
  const pending=questions.filter(q=>!plan.answers?.[q.topic])
  const confirmed=plan.items.filter(i=>i.status==='confirmed'&&i.text.trim())
  const suggestions=plan.items.filter(i=>i.status==='pending')
  const large=confirmed.some(i=>/큰\s*글|글[자씨].{0,4}크게|저시력|큰\s*폰트/.test(i.text))
  const page=(i:number)=>{change(i);body.current?.scrollTo(0,0)}
  const patch=(it:PlanItem,update:Partial<PlanItem>)=>{
    set(old=>({...old,items:old.items.map(i=>i.id===it.id?{...i,...update}:i)}))
  }
  const addItem=()=>{
    if(!newText.trim())return
    if(plan.items.some(i=>i.text===newText.trim())){note('이미 정리한 내용이에요.');return}
    set({...plan,items:[...plan.items,item(kind,newText.trim(),'answer')]});add('');note('')
  }
  const apply=(generate=false)=>{
    if(newText.trim()){note('작성한 조건을 추가하거나 비워 주세요.');page(0);return}
    const deferred=pending.map(q=>q.topic)
    save({...plan,items:plan.items.map(i=>({...i,text:i.text.trim()})),deferred},taste,measured.current,generate)
  }
  const names=new Map([...p.screens,...p.web?.pages||[]].map(s=>[s.id,s.name]))
  const active=plan.items.filter(i=>i.status!=='excluded')
  const render=(it:PlanItem)=>{
    const ai=it.status==='pending'
    const removed=it.status==='excluded'
    return <div className={'pl-field'+(ai?' suggestion':'')+(removed?' removed':'')} key={it.id}>
      <div className="pl-source"><strong>{categories[it.kind]}</strong><span>{sources[it.source]}</span></div>
      <div className="pl-value">
        <input aria-label={categories[it.kind]+' 내용'} title={it.text} value={it.text} disabled={removed}
          onFocus={e=>e.target.dataset.before=it.text}
          onBlur={e=>{
            const prev=e.target.dataset.before
            if(prev&&prev!==it.text)patch(it,{history:[...it.history,prev],source:'answer'})
          }}
          onChange={e=>patch(it,{text:e.target.value})}/>
        {existing&&<small>{it.screenIds.map(id=>names.get(id)).filter(Boolean).join(' · ')||
          (it.status==='confirmed'?'연결 확인 필요':'미반영')}</small>}
        {!!it.history.length&&<details><summary>이전 내용 {it.history.length}건</summary>{it.history.map((h,k)=><p key={k}>{h}</p>)}</details>}
      </div>
      <div className="pl-manage">
        {ai&&<button className="btn small" onClick={()=>patch(it,{status:'confirmed'})}><Check size={14}/>반영</button>}
        <button className="icon-btn" title={removed?'다시 반영':it.text+' 제외'} onClick={()=>patch(it,{status:removed?'confirmed':'excluded'})}>
          {removed?<RotateCcw size={15}/>:<Trash2 size={15}/>}</button>
      </div>
    </div>
  }
  return <Dialog title={existing?'프로젝트 기획':'기획 다듬기'} width={760} close={leave}>
    <div className="pl-wrap">
      <nav className="pl-steps">{views.map((title,i)=>{
        const Icon=[ClipboardList,HelpCircle,Palette][i]
        return <button key={i} className={tab===i?'on':''} onClick={()=>page(i)} aria-pressed={tab===i}><Icon size={16}/>{title}
          {i===1&&!!pending.length&&<span>{pending.length}</span>}</button>
      })}</nav>
      <div className="pl-scroll" ref={body}>
      {tab===0&&<>
        <div className="pl-lead">
          <div><b>{plan.model?'AI 분석 · '+plan.model:'이 기기에서 정리했어요'}</b>
            <p>{plan.summary||(!existing&&hasServer&&!plan.intent?'앱 이름과 화면 구성까지 제안받으려면 AI로 분석하세요. 전송할 내용은 먼저 확인할 수 있어요.':'문장을 눌러 필요한 내용을 고칠 수 있어요.')}</p></div>
          {hasServer&&<button className="btn" onClick={()=>consent(true)}><Sparkles size={16}/>{plan.model?'다시 분석':'AI로 분석하기'}</button>}
        </div>
        <div className="pl-context">
          <span><Layers size={15}/>{targets[p.surface||'app']}</span>
          <label>이용자 <select aria-label="주요 역할" value={plan.role} onChange={e=>set(resolve(plan,'role',roleNames[e.target.value as Planning['role']]))}>
            {Object.entries(roleNames).map(([k,v])=><option value={k} key={k}>{v}</option>)}</select></label>
          <label>시작 <select aria-label="로그인 조건" value={plan.auth} onChange={e=>set(resolve(plan,'auth',e.target.value==='later'?undefined:authNames[e.target.value as Planning['auth']]))}>
            {Object.entries(authNames).map(([k,v])=><option value={k} key={k}>{v}</option>)}</select></label>
        </div>
        {preview&&<div className="pl-sequence">
          <b>{preview.name}</b>
          {!plan.blueprint&&plan.role!=='admin'&&<label className="pl-domain">분야
            <select aria-label="서비스 분야" value={plan.manualIntent||''} onChange={e=>set({...plan,manualIntent:e.target.value||undefined})}>
              <option value="">자동 · {preview.planning?.composition?.topic||profile(preview.planning?.intent)?.label||'기본 구성'}</option>
              {plan.role==='customer'&&<option value="compose">기능을 직접 조합</option>}
              {domains.map(d=><option key={d.id} value={d.id}>{d.label}</option>)}
            </select>
          </label>}
          <span>{plan.blueprint?'AI 기획 반영':preview.source} · {preview.plan.screens.length}개</span>
          <ol>{preview.plan.screens.map((name,i)=><li key={i}>{name}</li>)}</ol>
          {preview.planning?.composition&&<Customize plan={plan} open={preview.planning.composition} set={set}/>}
          {plan.blueprint&&<button onClick={()=>set({...plan,blueprint:undefined})}>AI 화면 제안 제외</button>}
        </div>}
        {existing&&p.planning&&<button className="pl-tip" onClick={()=>showLinks(true)}><ClipboardList size={15}/>저장된 조건과 화면 연결 보기<ChevronRight size={16}/></button>}
        {suggestions.length>0&&<div className="pl-note"><Sparkles size={16}/>AI 제안 {suggestions.length}개 · 반영을 눌러야 추가돼요.</div>}
        {active.slice().sort((a,b)=>Number(b.source==='ai')-Number(a.source==='ai')).map(render)}
        {plan.items.some(i=>i.status==='excluded')&&<details className="pl-out"><summary>제외한 항목 보기</summary>{plan.items.filter(i=>i.status==='excluded').map(render)}</details>}
        <div className="pl-add"><select aria-label="추가할 조건 종류" value={kind} onChange={e=>group(e.target.value as Category)}>
          {Object.entries(categories).map(([k,name])=><option key={k} value={k}>{name}</option>)}</select>
          <input aria-label="새 조건" placeholder="빠진 내용이 있나요?" value={newText} onChange={e=>add(e.target.value)}
            onKeyDown={e=>{if(!e.nativeEvent.isComposing&&e.key==='Enter')addItem()}}/>
          <button className="btn small" onClick={addItem} disabled={!newText.trim()}><Plus size={15}/>추가</button>
        </div>
        {notice&&<small role="status">{notice}</small>}
      </>}
      {tab===1&&<>
        <div className="pl-lead"><div><b>{pending.length?'화면 구성이 달라지는 선택이에요.':'답변을 모두 확인했어요.'}</b>
          <p>정해지지 않은 항목은 나중에 다시 선택할 수 있어요.</p></div></div>
        {!questions.length&&<div className="pl-empty"><CircleCheck size={27}/>이미 필요한 조건을 알려 주셨어요.</div>}
        {questions.map((q,i)=>{
          const answer=plan.answers?.[q.topic],later=plan.deferred?.includes(q.topic)
          return <section className="pl-q" key={q.topic}>
            <small>{i+1} · {label[q.topic]}{answer?' · '+answer:later?' · 보류 중':''}</small>
            <h3>{q.prompt}</h3>
            <div className="pl-answers">{q.options.map((v,k)=><button className={'btn'+(answer===v?' selected':'')} key={k}
              aria-pressed={v===answer} onClick={()=>set(resolve(plan,q.topic,v))}>{answer===v&&<Check size={15}/>}{v}</button>)}
              <button className={'btn ghost'+(later?' selected':'')} onClick={()=>set(resolve(plan,q.topic))}>나중에 결정</button></div>
            <div className="pl-own"><input aria-label={label[q.topic]+' 직접 입력'} placeholder="직접 입력" value={custom[q.topic]||''}
              onChange={e=>write({...custom,[q.topic]:e.target.value})}/>
              <button className="btn small" disabled={!custom[q.topic]?.trim()} onClick={()=>set(resolve(plan,q.topic,custom[q.topic]?.trim()))}>답변 적용</button></div>
            <button className="pl-tip" onClick={()=>set(resolve(plan,q.topic,q.options[0]))}><Sparkles size={15}/>
              <span><strong>{q.fromAI?'AI 제안':'추천'} · {q.options[0]}</strong> {q.tip}</span><ChevronRight size={15}/></button>
          </section>
        })}
      </>}
      {tab===2&&<div className="pl-visual">
        <div className="pl-preview" aria-hidden="true">{['#3159da','#077864'].map((color,i)=><div key={i} style={{color}}>
          <i/><strong>이번 주 일정</strong><span>월　 화　 수　 목　 금</span><em>일정 추가</em>
        </div>)}</div>
        <h3>{taste?'취향을 골랐어요':'어떤 화면이 더 끌리나요?'}</h3>
        <p>{taste?describeTaste(taste):'둘 중 마음에 드는 디자인을 고르면 색상부터 움직임까지 맞춰 드려요.'}</p>
        <button className="btn" onClick={()=>tournament(true)}><Palette size={16}/>{taste?'취향 다시 고르기':'두 디자인 비교하기'}</button>
        {taste&&hasServer&&<button className="pl-tip" onClick={()=>consent(true)}><Sparkles size={15}/>선택한 취향과 기획을 AI로 비교하기</button>}
      </div>}
      </div>
      <footer className="pl-bottom"><span><FileText size={15}/>{confirmed.length}개 반영{pending.length?' · '+pending.length+'개 미결정':''}</span>
        <button className={'btn'+(tab<2||!existing&&hasServer?' ghost':' primary')} title={!existing?'기기에서만 초안 만들기':undefined} onClick={()=>apply()} disabled={!confirmed.length||active.some(i=>!i.text.trim())}>{existing?'설계에 반영':'이대로 만들기'}</button>
        {!existing&&hasServer&&tab===2&&<button className="btn primary" onClick={()=>apply(true)} disabled={!confirmed.length||active.some(i=>!i.text.trim())}>AI로 시안 만들기</button>}
        {tab<2&&<button className="btn primary" onClick={()=>page(tab===0&&!questions.length?2:tab+1)}>{tab===0&&questions.length?'질문 확인':'취향 선택'}<ArrowRight size={16}/></button>}
      </footer>
    </div>
    {ai&&<Consent p={p} taste={taste} begin={token=>{recommendationRequested(p.id,token);measured.current=true}} exit={()=>consent(false)} done={r=>{set(mergeAnalysis(p,plan,r));consent(false);page(0)}}/>}
    {links&&<Dialog title="조건과 화면 연결" close={()=>showLinks(false)} width={660}><Links p={p}/></Dialog>}
    {compare&&<Tournament initial={taste} large={large} close={()=>tournament(false)} confirm={t=>{select(t);tournament(false)}}/>}
  </Dialog>
}
