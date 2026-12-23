import {forSharing, projectJSON, typedBrief} from './privacy'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowLeft, ArrowDownToLine, Asterisk, Atom, Braces, Check, ChevronDown, CodeXml, Copy,
  FileJson2, FileText, Layers, MousePointer2, Paperclip, Printer, Smartphone, Sparkles,
  Square, SquareTerminal, X, Eye, Globe2, SlidersHorizontal, List,
} from 'lucide-react'
import type { Project } from '../types'
import { makePrompt, platformNames, serializePrompt, toolNames } from './prompt'
import type { Platform, Prompt, Tool } from './prompt'
import './export.css'
import {Deliver,ExportTabs,type Destination as Output} from './Deliver'

const platformIcon = {
  React: Atom, Flutter: Layers, 'React Native': Smartphone, 'HTML/CSS/JavaScript': CodeXml, '기타': Braces,
}
const toolIcon = { Codex: SquareTerminal, 'Claude Code': Asterisk, Cursor: MousePointer2, Gemini: Sparkles }
type Prefs = { platform: Platform; custom: string; tool: Tool; webPlatform: 'React'|'HTML/CSS/JavaScript' }

const mobilePlatforms=platformNames.filter(p=>p!=='React'&&p!=='HTML/CSS/JavaScript')
function loadPrefs(key: string, project:Project): Prefs {
  try {
    const saved = JSON.parse(localStorage.getItem(key) || 'null')
    if (saved && mobilePlatforms.includes(saved.platform) && toolNames.includes(saved.tool) && typeof saved.custom === 'string'
      && (project.surface!=='web' || saved.platform!=='React Native')) {
      return {...saved,webPlatform:saved.webPlatform==='HTML/CSS/JavaScript'?saved.webPlatform:'React'}
    }
  } catch { /* Browsers can disallow storage on local files. */ }
  return { platform:project.surface==='web'?'React':project.targets?.length===2?'Flutter':'React Native', custom: '', tool: 'Codex', webPlatform:'React' }
}

function download(name: string, content: string, mime: string) {
  const url = URL.createObjectURL(new Blob([content], { type: mime + ';charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = name.replace(/[\\/:*?"<>|\u0000-\u001F]/g, '-')
  document.body.append(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 30000)
}

async function copyText(value: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(value)
    return true
  } catch { /* Chrome can deny clipboard access in file:// tabs. */ }
  const current = document.activeElement
  const field = document.createElement('textarea')
  field.value = value
  field.style.cssText = 'position:fixed;left:0;top:0;opacity:0;width:1px;height:1px;'
  field.readOnly = true
  document.body.append(field)
  try {
    field.focus({ preventScroll: true })
    field.select()
    field.setSelectionRange(0, value.length)
    return document.execCommand('copy')
  } catch {
    return false
  } finally {
    field.remove()
    if (current instanceof HTMLElement) current.focus({ preventScroll: true })
  }
}

function DocumentView({ doc }: {doc: Prompt}) {
  return <article className="pick-script">
    <h2>{doc.title}</h2>
    <p>{doc.intro}</p>
    {doc.sections.map((s, i) => <section key={s.title} className={s.materials?'pick-materials':undefined} tabIndex={s.materials?-1:undefined}>
      <h3><span>{String(i + 1).padStart(2, '0')}</span>{s.title}</h3>
      {s.text && <p>{s.text}</p>}
      {s.rows && <dl>{s.rows.map(([label, value]) =>
        <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
      )}</dl>}
      {s.list && <ul>{s.list.map((line, index) =>
        <li key={index} className={/^\d+\. /.test(line) ? 'is-step' : ''}>{line}</li>
      )}</ul>}
      {s.groups?.map((group, index) => <div className="pick-script-group" key={index}>
        <h4>{group.title}</h4>
        <ul>{group.list.map((line, j) => <li key={j}>{line}</li>)}</ul>
      </div>)}
      {s.checks && <ul>{s.checks.map((line, index) =>
        <li className="is-check" key={index}><Square size={13} aria-hidden="true"/>{line}</li>
      )}</ul>}
      {s.materials?.map((m,index)=><div className="pick-material" key={index}>
        <h4>{m.label}{m.filename!==undefined&&<span>{m.filename}</span>}</h4>
        <div className="pick-material-text">{m.body}</div>
      </div>)}
    </section>)}
  </article>
}

type Props = {project: Project; onBack: () => void}

export default function Export(props: Props) {
  return <ExportPane key={props.project.id} {...props}/>
}

function ExportPane({ project, onBack }: Props) {
  const [output,setOutput]=useState<Output>('code')
  const key = 'ui-pick.export.' + project.id + (project.surface==='web'?'.web':'')
  const [prefs, setPrefs] = useState(() => loadPrefs(key, project))
  const { platform, custom, tool, webPlatform } = prefs
  const mixed=project.surface==='both'
  // Review choices apply only to this visit. Never persist consent to share files.
  const [keepTyped,setKeepTyped]=useState(true)
  const [included,setIncluded]=useState<Set<number>>(()=>new Set())
  const [review,setReview]=useState<{name:string;text:string}>()
  const reviewDialog=useRef<HTMLDialogElement>(null)
  const typed=useMemo(()=>typedBrief(project),[project])
  const reviewed=useMemo(()=>forSharing(project,keepTyped,included),[project,keepTyped,included])
  const [markdown, setMarkdown] = useState(false)
  const [copied, setCopied] = useState(false)
  const [settings,setSettings]=useState(platform==='기타'&&!custom.trim())
  const manual = useRef<HTMLDialogElement>(null)
  const preview = useRef<HTMLDivElement>(null)
  const Icon = platformIcon[platform]
  const [scope,setScope]=useState('')
  const full=useMemo(()=>makePrompt(reviewed, platform, custom, tool, webPlatform),[reviewed,platform,custom,tool,webPlatform])
  const choices=full.sections.flatMap(section=>(section.groups||[]).map((group,i)=>({section,group,key:section.title+i})))
  const doc=useMemo(()=>{
    const choice=choices.find(x=>x.key===scope)
    if(!choice)return full
    return {...full,title:full.title+' · '+choice.group.title,
      intro:full.intro+' 작업 범위는 선택한 화면 하나입니다. 연결된 다른 화면은 유지하세요.',
      sections:full.sections.flatMap(s=>s===choice.section?[{...s,groups:[choice.group]}]:
        ['디자인과 접근성','구현 순서와 검증'].includes(s.title)?[s]:[])}
  },[full,scope])
  const plain = useMemo(()=>serializePrompt(doc, false),[doc])
  const md = useMemo(()=>serializePrompt(doc, true),[doc])
  const source = markdown ? md : plain
  const base = reviewed.name.trim().slice(0, 64) || 'UI PICK'
  const incomplete = platform === '기타' && !custom.trim()
  const fileCount = project.attachments?.length || 0
  const excluded=fileCount-included.size+Number(!!typed&&!keepTyped)
  const designCount=[
    project.surface!=='web'&&'앱 화면 전체 '+project.screens.length+'개',
    project.web&&'웹 페이지 '+project.web.pages.length+'개'
  ].filter(Boolean).join(' · ')
  const Destination=toolIcon[tool]

  function sourceOption(name:string, text:string, selected:boolean, toggle:(value:boolean)=>void, direct=false) {
    const fullLabel=direct?'직접 입력한 원문':name+' 원문'
    return <div className="pick-privacy-row">
      <label>
        <input type="checkbox" aria-label={fullLabel+' 포함'} checked={selected} onChange={e=>toggle(e.target.checked)}/>
        <span title={name}>{name}</span>
      </label>
      <button type="button" aria-label={fullLabel+' 확인'} title="원문 확인" onClick={()=>{
        setReview({name,text})
        reviewDialog.current?.showModal()
      }}><Eye size={15}/></button>
    </div>
  }

  function change(next: Partial<Prefs>) {
    const updated = { ...prefs, ...next }
    setPrefs(updated)
    try { localStorage.setItem(key, JSON.stringify(updated)) } catch { /* In-memory selection remains usable. */ }
  }

  useEffect(() => {
    setCopied(false)
    if (preview.current) preview.current.scrollTop = 0
  }, [source])

  useEffect(() => {
    if (!copied) return
    const timer = window.setTimeout(() => setCopied(false), 2400)
    return () => window.clearTimeout(timer)
  }, [copied])

  async function copy() {
    if (await copyText(source)) {
      setCopied(true)
      return
    }
    manual.current?.showModal()
    manual.current?.querySelector('textarea')?.select()
  }

  function jumpTo(section?:HTMLElement|null) {
    if(!section)return
    section.tabIndex=-1
    section.focus({preventScroll:true})
    section.scrollIntoView({block:'start'})
  }

  return <div className="pick-export">
    <div className="pick-export-heading">
      <button className="icon-btn" onClick={onBack} aria-label="이전 단계로" title="이전 단계로"><ArrowLeft size={19}/></button>
      <div>
        <h1>{output==='brief'?'AI에 전달할 개발 지시서':'디자인 내보내기'}</h1>
        <p>{output==='brief'?designCount+' · '+doc.targets.join(' · '):reviewed.name+' · '+designCount}
          {output==='brief' && included.size>0 && !markdown && <button className="pick-source-shortcut" onClick={()=>jumpTo(preview.current?.querySelector<HTMLElement>('.pick-materials'))}>
            <Paperclip size={13}/>첨부 {included.size}개 원문 보기
          </button>}
        </p>
      </div>
      <ExportTabs value={output} change={setOutput}/>
    </div>
    {output!=='brief'?<Deliver p={reviewed} mode={output}/>:<div className="pick-export-grid">
      <aside className="pick-export-options" aria-label="지시서 설정">
        <div className="pick-export-fields">
          <div className="pick-target">
            <span><Destination size={21}/></span>
            <div><strong>{tool}용 지시서</strong><small role="status">{incomplete?'개발 환경 입력 필요':copied?tool+'에 붙여넣으세요.':markdown?'마크다운 형식':'일반 텍스트'}</small></div>
            <button className="btn small" aria-controls="pick-settings" aria-label={settings?'지시서 설정 닫기':'지시서 설정 변경'} aria-expanded={settings} onClick={()=>setSettings(!settings)}>
              <SlidersHorizontal size={15}/>{settings?'닫기':'설정'}
            </button>
          </div>
          <div id="pick-settings" hidden={!settings}>
            <fieldset>
              <legend>개발 AI</legend>
              <div className="pick-export-tools">{toolNames.map(name => {
                const ToolIcon = toolIcon[name]
                return <button key={name} aria-pressed={tool === name} onClick={() => change({tool:name})}>
                  <ToolIcon size={17} aria-hidden="true"/>{name}
                </button>
              })}</div>
            </fieldset>
            <label className="pick-export-label">
              {mixed?'앱 개발 환경':'개발 환경'}
              <span className="pick-export-select">
                <Icon size={18} aria-hidden="true"/>
                <select value={platform} aria-label="개발 환경" onChange={e => change({ platform:e.target.value as Platform })}>
                  {mobilePlatforms.map(p => <option key={p}>{p}</option>)}
                </select>
                <ChevronDown size={16} aria-hidden="true"/>
              </span>
            </label>
            {platform === '기타' && <input className="pick-export-custom" placeholder="사용할 개발 환경을 입력하세요" value={custom}
              aria-label="직접 입력할 개발 환경" maxLength={80} onChange={e => change({ custom:e.target.value })}/>}
            {mixed&&<label className="pick-export-label pick-web-choice">웹 개발 환경
              <span className="pick-export-select">
                <Globe2 size={18} aria-hidden="true"/>
                <select value={webPlatform} aria-label="웹 개발 환경" onChange={e=>change({webPlatform:e.target.value as Prefs['webPlatform']})}>
                  <option>React</option>
                  <option>HTML/CSS/JavaScript</option>
                </select>
                <ChevronDown size={16} aria-hidden="true"/>
              </span>
            </label>}
          </div>
          {(typed||fileCount>0)&&<fieldset className="pick-privacy">
            <legend>함께 보낼 원문 <span>{included.size+Number(!!typed&&keepTyped)} / {fileCount+Number(!!typed)}</span></legend>
            <div className="pick-privacy-items">
              {typed&&sourceOption('직접 입력',typed,keepTyped,setKeepTyped,true)}
              {project.attachments?.map((file,index)=><div key={index}>
                {sourceOption(file.name,file.text,included.has(index),checked=>{
                  const next=new Set(included)
                  if(checked)next.add(index)
                  else next.delete(index)
                  setIncluded(next)
                })}
              </div>)}
            </div>
            {excluded>0?<p>화면 이름이나 직접 편집한 문구에 원문 일부가 남을 수 있어요. 공유하기 전에 확인해 주세요.</p>:
              <p>선택한 원문과 편집 내용이 지시서와 백업에 담겨요.</p>}
          </fieldset>}
          {!!choices.length&&<label className="pick-export-label">지시서 범위
            <select value={scope} onChange={e=>setScope(e.target.value)} style={{maxWidth:'100%'}}>
              <option value="">전체 설계</option>
              {choices.map(x=><option key={x.key} value={x.key}>{x.group.title}</option>)}
            </select>
          </label>}
          {scope&&<small>선택한 화면과 공통 구현 지침만 담아요. JSON은 전체 설계를 백업해요.</small>}
          <button className="btn primary pick-export-copy" disabled={incomplete} onClick={copy} data-copied={copied}>
            {copied ? <><Check size={17}/>복사 완료</> : <><Copy size={17}/>지시서 복사</>}
          </button>
          {incomplete&&<p>설정에서 개발 환경을 입력해 주세요.</p>}
        </div>
        <div className="pick-export-files">
          <h2>프로젝트 백업</h2>
          <button className="pick-backup" aria-label="JSON" aria-describedby="pick-backup-purpose" onClick={() => download(base + '-프로젝트.json',projectJSON(reviewed),'application/json')}>
            <FileJson2 size={19}/><span id="pick-backup-purpose">다시 편집할 파일 저장</span><small>JSON</small><ArrowDownToLine size={15}/>
          </button>
          {excluded>0&&<p>선택하지 않은 원문 {excluded}개와 변경 이력{project.planning?'은 제외돼요. AI 요약과 질문·답변도 백업하지 않아요.':'은 제외돼요.'}</p>}
          <h2>지시서 저장</h2>
          <div>
            <button aria-label="TXT" aria-description="텍스트 파일로 저장" title="텍스트 파일로 저장 (TXT)" disabled={incomplete} onClick={() => download(base + '-개발지시서.txt','\ufeff' + plain,'text/plain')}>
              <ArrowDownToLine size={15}/>텍스트
            </button>
            <button aria-label="Markdown" aria-description="마크다운 파일로 저장" title="마크다운 파일로 저장 (MD)" disabled={incomplete} onClick={() => download(base + '-개발지시서.md',md,'text/markdown')}>
              <ArrowDownToLine size={15}/>마크다운
            </button>
            <button aria-label="PDF 인쇄" disabled={incomplete} onClick={() => window.print()} title="인쇄 창에서 PDF로 저장을 선택하세요.">
              <Printer size={15}/>PDF
            </button>
          </div>
        </div>
      </aside>
      <div className="pick-export-paper">
        <div className="pick-export-bar">
          <span><FileText size={16}/>미리보기<small>{source.length.toLocaleString('ko-KR')}자</small></span>
          {!markdown&&<label className="pick-toc"><List size={15}/>목차<ChevronDown size={13}/>
            <select aria-label="내용 바로가기" value="" onChange={e=>{
              if(e.currentTarget.value)jumpTo(preview.current?.querySelectorAll<HTMLElement>('.pick-script section')[Number(e.currentTarget.value)])
            }}>
              <option disabled value="">목차</option>
              {doc.sections.map((s,i)=><option key={s.title} value={i}>{s.title}</option>)}
            </select>
          </label>}
          <div role="group" aria-label="미리보기 형식">
            <button aria-pressed={!markdown} onClick={() => setMarkdown(false)}>문서</button>
            <button aria-pressed={markdown} onClick={() => setMarkdown(true)}>마크다운</button>
          </div>
        </div>
        <div className={'pick-export-reader' + (markdown ? ' is-source' : '')} ref={preview} tabIndex={0} aria-label="지시서 본문">
          <DocumentView doc={doc}/>
          {markdown && <pre>{md}</pre>}
        </div>
      </div>
    </div>}
    <dialog className="pick-export-dialog pick-review-dialog" aria-label="원문 확인" ref={reviewDialog} onClose={()=>setReview(undefined)}>
      <button className="icon-btn" aria-label="닫기" onClick={()=>reviewDialog.current?.close()}><X size={18}/></button>
      <h2>{review?.name}</h2>
      <p>민감한 정보가 있다면 이 원문의 선택을 해제하세요.</p>
      <div tabIndex={0}>{review?.text}</div>
    </dialog>
    <dialog className="pick-export-dialog" aria-label="지시서 직접 복사" ref={manual}>
      <button className="icon-btn" aria-label="닫기" onClick={() => manual.current?.close()}><X size={18}/></button>
      <h2>지시서 직접 복사</h2>
      <p>브라우저가 자동 복사를 차단했어요. 선택된 내용을 Ctrl+C로 복사하거나 길게 눌러 복사를 선택하세요.</p>
      <textarea aria-label="복사할 지시서" readOnly value={source} onFocus={e => e.target.select()}/>
    </dialog>
  </div>
}
