import {useAttachments} from './intake/Attachments'
import {sourceFields,originalText,platforms} from './intake/model'
import {generateFlow} from './screens/flow'
import { useMemo, useState } from 'react'
import {
  ArrowLeft, ArrowRight, ArrowUp, ArrowDown, Check, ChevronDown, ChevronRight, CircleAlert, ClipboardList,
  Lightbulb, ListChecks, MessageSquareText, Minus, Palette, Pencil, Plus, Route, ShieldCheck, Smartphone, Sparkles,
  UserRound, X, Zap, type LucideIcon,
} from 'lucide-react'
import type { Commit, Project } from './types'
import { content, ideas, makeProject, mergeDraft, starter, summarize } from './data'
import { art, palette, setLook, styles } from './visual'
import { vocabulary } from './sim/engine'
import { Dialog } from './Home'
import { suited } from './Styles'
import './plan.css'

type Props = { project: Project; commit: Commit; onNext: () => void; onBack: () => void }
const fields = {
  overview:'프로젝트 정보', idea:'내 아이디어', roles:'사용자', features:'핵심 기능',
  screens:'화면 구성', flow:'사용 흐름', exceptions:'예외 상황', ui:'추천 UI', cautions:'UX 주의점',
  notes:'추가 요청', optional:'선택 기능',
}
type Field = keyof typeof fields
type ListField = Exclude<Field,'overview'|'idea'|'notes'>

const moods = new Map([
  ['Minimal','깔끔한'], ['Modern Dark','차분한'], ['Glassmorphism','투명한'],
  ['Neumorphism','입체적인'], ['Bento Grid','정돈된'], ['Pastel','포근한'],
  ['Retro Pixel','복고풍의'], ['Illustration','발랄한'],
])
function Swatches({p}:{p:Project}) {
  const colors=palette(p)
  return <span className="pkp-swatches" aria-hidden="true">
    {[colors.accent,colors.soft,colors.bg,colors.ink].map((color,i)=><i key={i} style={{background:color}}/>)}
  </span>
}
function MoodDialog({p,close,apply}:{p: Project; close:()=>void; apply:(name:string)=>void}) {
  const [chosen,setChosen] = useState(p.design.palette)
  const suggested = suited(p)
  return <Dialog title="어떤 분위기가 좋으세요?" close={close} width={520}>
    <p>기본 색상과 요소 모양을 함께 바꿔요. 다음 단계에서 다른 스타일도 비교할 수 있어요.</p>
    <div className="pkp-moods">
      {styles.map(s=><button key={s.name} aria-pressed={chosen===s.name} onClick={()=>setChosen(s.name)}>
        <span><Swatches p={setLook(p,s.name)}/>{suggested===s.name&&<small>추천</small>}</span>
        <strong>{moods.get(s.name)} {s.ko}</strong>
        <span>{s.desc}</span>
      </button>)}
    </div>
    <div className="pkp-actions"><button className="btn" onClick={close}>취소</button>
      <button className="btn primary" onClick={()=>apply(chosen)}><Check size={16}/>분위기 적용</button></div>
  </Dialog>
}

// Policy changes update only the controls tied to confirmation. Preserve user-created
// screens, custom ordering, styles and renamed roles.
function changePolicy(p: Project, approval: boolean) {
  const spec = makeProject(ideas[p.kind] + (approval ? '' : ' 즉시 확정'))
  const next = approval ? '관리자 승인' : '즉시 확정'
  const prev = approval ? '즉시 확정' : '관리자 승인'
  const update = (line:string) => line === prev ? next : line
  const screens = p.screens.map(screen => {
    const canonical = spec.screens.find(s => s.id === screen.id)
    if (!canonical) return screen
    const elements = screen.elements.filter(el => approval || !['approve','reject'].includes(el.id)).map(el => {
      if (el.id !== 'request') return el
      return { ...el, label:canonical.elements.find(item => item.id === el.id)?.label || el.label }
    })
    if (approval && screen.id === 'manage') {
      elements.push(...canonical.elements.filter(el => ['approve','reject'].includes(el.id) && !elements.some(item=>item.id===el.id)))
    }
    const name = screen.id === 'manage' && ['승인 관리','확정 현황'].includes(screen.name) ? canonical.name : screen.name
    return { ...screen, name, elements }
  })
  return {
    ...p, screens, rules:{...p.rules, approval},
    plan:{...p.plan, flow:p.plan.flow.map(update), features:p.plan.features.map(update)},
  }
}

export default function Plan({project:p,commit,onNext,onBack}: Props) {
  const [mood, setMood] = useState(false)
  const [edit, setEdit] = useState<Field | null>(null)
  const [pending, setPending] = useState<Project | null>(null)
  const { rules, plan } = p
  const transactional = starter(p.kind)&&p.screens.some(s=>s.elements.some(e=>e.action==='request'))
  const {unit} = vocabulary(p)
  const approvalRole = p.kind === 'book' ? '판매자' : p.kind === 'study' ? '모집자' : '관리자'
  const display = (v:string) => v === '관리자 승인' ? approvalRole + ' 승인' : v
  const capacityLabel = p.kind === 'pet' ? '시간대별 정원' : p.kind === 'book' ? '판매 수량' : '모집 정원'
  function save(next: Project, reason: string) {
    const invalidate = next.screens !== p.screens || next.roles !== p.roles || next.rules !== p.rules
    commit(summarize({...next,report:invalidate ? undefined : p.report}),reason)
    setEdit(null)
    setPending(null)
  }
  function applyPolicy(approval: boolean) {
    if (rules.approval === approval) return
    const next = changePolicy(p, approval)
    const affected = p.screens.flatMap(s=>s.elements).filter(el=>['request','approve','reject'].includes(el.id))
    const defaults = makeProject(ideas[p.kind] + (rules.approval ? '' : ' 즉시 확정')).screens.flatMap(s=>s.elements)
    if (p.report || affected.some(el => {
      const original = defaults.find(d=>d.id===el.id)
      return el.label !== original?.label || el.action !== original.action || (el.id!=='request' && !!el.style)
    })) {
      setPending(next)
    } else save(next,approval ? approvalRole + ' 승인으로 변경' : '즉시 확정으로 변경')
  }
  function setCapacity(n:number) {
    if (n !== rules.capacity && Number.isInteger(n) && n > 0 && n <= 99) {
      save({...p,rules:{...rules,capacity:n}}, capacityLabel + ' ' + n + unit)
    }
  }
  function row(field: ListField, Icon: LucideIcon) {
    const values = field==='roles' ? p.roles.map(r=>r.name) : field==='screens' ? p.screens.map(s=>s.name) : plan[field]
    return <button className={'pkp-row pkp-' + field} aria-label={fields[field]+' 수정'} onClick={()=>setEdit(field)}>
      <span className="pkp-key"><Icon size={17}/>{fields[field]}</span>
      <span className="pkp-items">
        {values.map((label,i)=><span key={i}>{field==='flow' && i>0 && <ChevronRight size={13}/>}{display(label)}</span>)}
        {values.length===0 && <span><Plus size={14}/>추가하기</span>}
      </span>
      <Pencil size={14} className="pkp-pencil"/>
    </button>
  }

  return <main className="pkp">
    <header className="pkp-heading">
      <button className="icon-btn" aria-label="홈으로 돌아가기" title="홈으로 돌아가기" onClick={onBack}><ArrowLeft size={19}/></button>
      <div>
        <h1>기획을 확인해 주세요</h1>
        <p>로컬 데모에서 아이디어에 맞는 예시를 불러왔어요.</p>
      </div>
      <div className="pkp-next"><button className="btn primary large" onClick={onNext}>디자인 선택<ArrowRight size={18}/></button></div>
    </header>
    <div className="pkp-columns">
      <section className="pkp-sheet">
        <button className={'pkp-intro art-'+p.kind} onClick={()=>setEdit('overview')} aria-label="프로젝트 정보 수정">
          <span>
            <span className="pkp-source"><Sparkles size={15}/>추천 기획 <span/> {platforms(p).join(' + ')} 앱</span>
            <strong>{p.name}<Pencil size={15}/></strong>
            <span>{plan.purpose}</span>
          </span>
          <img src={art(p.kind)} alt=""/>
        </button>
        <div className="pkp-rows">
          <button className="pkp-row" aria-label="분위기 선택" onClick={()=>setMood(true)}>
            <span className="pkp-key"><Palette size={17}/>분위기</span>
            <span className="pkp-mood"><Swatches p={p}/>{moods.get(p.design.palette)} {styles.find(s=>s.name===p.design.palette)?.ko}</span>
            <Pencil size={14} className="pkp-pencil"/>
          </button>
          {row('roles',UserRound)}
          {row('features',ListChecks)}
          {row('screens',Smartphone)}
          {row('flow',Route)}
          <details>
            <summary>추천 UI와 예외 상황<ChevronDown size={16}/></summary>
            {row('ui',ClipboardList)}
            {row('exceptions',CircleAlert)}
            {row('cautions',Lightbulb)}
          </details>
        </div>
      </section>
      <aside className="pkp-settings">
        <section className="pkp-box">
          <div className="pkp-top"><h2><MessageSquareText size={17}/>내 아이디어</h2>
            <button className="pkp-text" onClick={()=>setEdit('idea')} aria-label="내 아이디어 수정"><Pencil size={13}/>수정</button>
          </div>
          <p className="pkp-idea ip-summary">{p.idea}</p>
          {!!p.attachments?.length&&<button className="ip-manage" onClick={()=>setEdit('idea')}>첨부 파일 {p.attachments.length}개 관리</button>}
        </section>
        <section className="pkp-box pkp-policy">
          <h2>{transactional ? (p.kind==='book'?'거래':p.kind==='study'?'참가':'예약') + (p.kind==='pet'?'을':'를') + ' 어떻게 확정할까요?' : '첫 화면에서 무엇을 강조할까요?'}</h2>
          {transactional ? <>
            <div className="pkp-choices" role="group" aria-label="확정 방식">
              <button aria-pressed={rules.approval} onClick={()=>applyPolicy(true)}><ShieldCheck size={17}/>{approvalRole} 승인</button>
              <button aria-pressed={!rules.approval} onClick={()=>applyPolicy(false)}><Zap size={16}/>즉시 확정</button>
            </div>
            <p className="pkp-note" aria-live="polite">{rules.approval ? '신청은 대기 상태로 접수하고, 승인하면 확정해요.' : '자리가 있으면 신청 즉시 확정하고 승인 단계를 건너뛰어요.'}</p>
            <div className="pkp-capacity">
              <span>{capacityLabel}</span>
              <div className="pkp-counter">
                <button aria-label={capacityLabel+' 줄이기'} disabled={rules.capacity<=1} onClick={()=>setCapacity(rules.capacity-1)}><Minus size={15}/></button>
                <label>
                  <input type="number" aria-label={capacityLabel} key={rules.capacity} min={1} max={99} defaultValue={rules.capacity} onBlur={e=>{
                    setCapacity(e.target.valueAsNumber)
                    e.target.value = String(rules.capacity)
                  }} onKeyDown={e=>{if(e.key==='Enter')e.currentTarget.blur()}}/>{unit}
                </label>
                <button aria-label={capacityLabel+' 늘리기'} disabled={rules.capacity>=99} onClick={()=>setCapacity(rules.capacity+1)}><Plus size={15}/></button>
              </div>
            </div>
          </> : <p className="pkp-note">검색과 저장을 체험할 수 있어요. 이 프로젝트는 다중 사용자 테스트를 지원하지 않아요.</p>}
          <button className="pkp-notes" onClick={()=>setEdit('notes')}>
            {p.notes ? <><Pencil size={14}/><span>{p.notes}</span></> : <><Plus size={15}/>추가 요청 직접 입력</>}
          </button>
        </section>
        <section className="pkp-box">
          <div className="pkp-top"><h2>선택 기능</h2>
            <button className="pkp-text" onClick={()=>setEdit('optional')} aria-label="선택 기능 수정"><Pencil size={13}/>수정</button>
          </div>
          <p className="pkp-note">필요한 기능을 눌러 기획에 추가하세요.</p>
          <div className="pkp-add">
            {plan.optional.length ? plan.optional.map((text,i)=><button key={i} onClick={()=>save({...p,plan:{
              ...plan, optional:plan.optional.filter(v=>v!==text), features:[...new Set([...plan.features,text])],
            }}, '핵심 기능 추가 · '+text)}><Plus size={14}/>{text}</button>) :
              <button onClick={()=>setEdit('features')}><Plus size={14}/>기능 직접 추가</button>}
          </div>
        </section>
      </aside>
    </div>
    {edit && <EditPlan p={p} field={edit} close={()=>setEdit(null)} save={save}/>}
    {mood && <MoodDialog p={p} close={()=>setMood(false)} apply={name=>{
      const next=setLook(p,name)
      save({...next,design:{...next.design,font:p.design.font}},'분위기 선택 · '+name)
      setMood(false)
    }}/>}
    {pending && <Dialog title="확정 방식을 바꿀까요?" close={()=>setPending(null)}>
      <p>{pending.rules.approval ? '신청 버튼이 바뀌고 관리 화면에 승인과 거절 버튼이 추가돼요.' : '신청 버튼이 즉시 확정으로 바뀌고 승인과 거절 버튼은 삭제돼요.'} 나머지 화면은 유지하고 기존 테스트 결과를 초기화해요.</p>
      <div className="pkp-actions"><button className="btn" onClick={()=>setPending(null)}>취소</button>
        <button className="btn primary" onClick={()=>save(pending,pending.rules.approval ? approvalRole+' 승인으로 변경' : '즉시 확정으로 변경')}>변경 적용</button></div>
    </Dialog>}
  </main>
}

type EditProps = {p: Project; field: Field; close: () => void; save: (next: Project, reason: string) => void}
function EditPlan({p,field,close,save}: EditProps) {
  const [text,setText] = useState(field==='overview'?p.plan.purpose:field==='idea'?originalText(p):p.notes || '')
  const [name,setName] = useState(p.name)
  const locked = field==='roles' || field==='screens'
  const initial = field==='roles' ? p.roles.map(r=>r.name) : field==='screens' ? p.screens.map(s=>s.name) :
    field==='overview'||field==='idea'||field==='notes' ? null : p.plan[field]
  const [list,setList] = useState(initial || [])
  const [keep,setKeep] = useState(true)
  const [regenerate,setRegenerate] = useState(false)
  const [files,setFiles]=useState(p.attachments||[])
  const intake=useAttachments(files,setFiles)
  const fieldsIn=useMemo(()=>sourceFields(text,field==='idea'?files:[]),[text,files,field])
  const draft = useMemo(()=>field==='idea' && fieldsIn.idea.trim() ? makeProject(fieldsIn.idea,false,p.device) : null,[field,fieldsIn,p.device])
  const sameKind = draft?.kind===p.kind && !!draft.screens.find(s=>s.id==='manage')===!!p.screens.find(s=>s.id==='manage')
  const values = list.map(v=>v.trim())
  const duplicate = new Set(values).size!==values.length && field!=='flow'
  const valid = initial ? values.every(Boolean) && !duplicate : field==='notes'||(!intake.busy && fieldsIn.idea.trim() && (field!=='overview'||name.trim()))
  function apply() {
    let next = p
    if (field==='overview') next = {...p,name:name.trim(),plan:{...p.plan,purpose:text.trim()}}
    else if (field==='idea') {
      if (!draft) return
      if (regenerate) {
        next = generateFlow(mergeDraft(p, draft, sameKind && keep))
        if (sameKind && keep && draft.rules.shipping && !p.rules.shipping) {
          const shipButton = draft.screens.find(s=>s.id==='home')?.elements.find(el=>el.id==='ship')
          if (shipButton) next.screens = next.screens.map(s=>{
            if (s.id!=='home' || s.elements.some(el=>el.id==='ship')) return s
            const elements = [...s.elements]
            const at = elements.findIndex(el=>el.id==='request')
            elements.splice(at<0 ? elements.length : at,0,shipButton)
            return {...s,elements}
          })
        }
        next = {...next,notes:sameKind&&keep?p.notes:'',selectedScreen:'home',sample:false,source:'로컬 기획'}
      }
      next={...next,...fieldsIn}
    }
    else if (field==='notes') next = {...p,notes:text.trim()}
    else if (field==='roles') next = {...p,roles:p.roles.map((r,i)=>({...r,name:values[i]}))}
    else if (field==='screens') next = {...p,screens:p.screens.map((s,i)=>({...s,name:values[i]})),plan:{...p.plan,flow:p.plan.flow.map(v=>{
      const at=p.screens.findIndex(s=>s.name===v)
      return at>=0?values[at]:v
    })}}
    else next = {...p,plan:{...p.plan,[field]:values}}
    save(next,regenerate?'아이디어로 기획 다시 만들기':fields[field]+' 수정')
  }
  const move = (i:number,d:number) => {
    const copy = [...list]
    copy.splice(i+d,0,...copy.splice(i,1))
    setList(copy)
  }
  return <Dialog title={fields[field]+' 수정'} close={close} width={510}>
    <div className="pkp-modal" {...(field==='idea'?intake.drop:{})}>
      {initial ? <>
        <p>{locked ? '기존 역할과 동작은 유지하고 이름만 바꿔요.' :
          field==='features'?'기능 목록은 개발 지시서에 반영돼요. 실제 버튼과 동작은 편집기에서 설정하세요.':
          field==='optional'?'선택하기 전까지 미결정 기능으로 기록돼요.':'항목을 수정하거나 원하는 내용을 추가하세요.'}</p>
        {list.map((item,i)=><div className="u-flex" key={i}>
          <input aria-label={fields[field]+' '+(i+1)} className="u-field" value={item} maxLength={100}
            placeholder="내용을 입력하세요" onChange={e=>setList(list.map((v,j)=>i===j?e.target.value:v))}/>
          {field==='flow' && <>
            <button className="icon-btn" aria-label={(i+1)+'번째 단계 위로'} disabled={i===0} onClick={()=>move(i,-1)}><ArrowUp size={15}/></button>
            <button className="icon-btn" aria-label={(i+1)+'번째 단계 아래로'} disabled={i===list.length-1} onClick={()=>move(i,1)}><ArrowDown size={15}/></button>
          </>}
          {!locked && <button className="icon-btn" aria-label={(i+1)+'번째 항목 삭제'} onClick={()=>setList(list.filter((_,j)=>j!==i))}><X size={16}/></button>}
        </div>)}
        {!locked && <button className="btn ghost" onClick={()=>setList([...list,''])}><Plus size={16}/>항목 추가</button>}
        {duplicate && <p role="alert">같은 이름이 있어요. 서로 다른 이름을 입력하세요.</p>}
      </> : <>
        {field==='overview' && <label>프로젝트 이름<input className="u-field" value={name} maxLength={45} onChange={e=>setName(e.target.value)}/></label>}
        <label>{field==='overview'?'서비스 목적':fields[field]}
          <textarea className="u-field" aria-label={field==='overview'?'서비스 목적':fields[field]} rows={4} value={text} placeholder="개발 지시서에 넣을 내용을 적어 주세요." onChange={e=>setText(e.target.value)}/>
        </label>
        {field==='idea'&&<div className="ip-aux">{intake.list}{intake.button}</div>}
        {field==='notes' && <p>추가 요청은 개발 지시서에 함께 담겨요.</p>}
        {field==='idea' && draft && <>
          <label className="pkp-check"><input type="checkbox" checked={regenerate} onChange={e=>setRegenerate(e.target.checked)}/>수정한 아이디어로 기획 다시 만들기</label>
          {regenerate ? <div className="pkp-diff">
            <strong>{p.name} → {draft.name}</strong>
            <p>{content[draft.kind].title} · {draft.plan.roles.join(', ')}</p>
            <p>{draft.plan.screens.join(' · ')}</p>
            {starter(draft.kind)&&draft.screens.some(s=>s.id==='manage')&&<p>{draft.rules.approval?'승인 후 확정':'즉시 확정'} · {draft.rules.capacity}{vocabulary(draft).unit}</p>}
            {sameKind && <label className="pkp-check"><input type="checkbox" checked={keep} onChange={e=>setKeep(e.target.checked)}/>기존 화면의 요소와 추가 요청 유지</label>}
            <p>기획과 운영 규칙을 새로 만들고 테스트 기록을 초기화해요. {sameKind&&keep ? '새 정책과 맞지 않는 요소는 제거돼요.' : '기존 화면과 추가 요청은 초기화돼요.'} 디자인은 유지해요.</p>
          </div> : <p>아이디어 문구만 바꾸고 기획과 화면은 유지해요.</p>}
        </>}
      </>}
    </div>
    <div className="pkp-actions"><button className="btn" onClick={close}>취소</button><button className="btn primary" disabled={!valid} onClick={apply}><Check size={16}/>{regenerate?'다시 만들기':'저장'}</button></div>
  </Dialog>
}
