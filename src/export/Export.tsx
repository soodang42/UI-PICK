import {releaseLines} from '../release/rules'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowLeft, ArrowDownToLine, Asterisk, Atom, Braces, Check, ChevronDown, CodeXml, Copy,
  FileCode2, FileJson2, FileText, Layers, MousePointer2, Paperclip, Printer, Smartphone, Sparkles,
  Square, SquareTerminal, X,
} from 'lucide-react'
import type { Project } from '../types'
import { makePrompt, platformNames, serializePrompt, toolNames } from './prompt'
import type { Platform, Prompt, Tool } from './prompt'
import './export.css'

const platformIcon = {
  React: Atom, Flutter: Layers, 'React Native': Smartphone, 'HTML/CSS/JavaScript': CodeXml, '기타': Braces,
}
const toolIcon = { Codex: SquareTerminal, 'Claude Code': Asterisk, Cursor: MousePointer2, Gemini: Sparkles }
type Prefs = { platform: Platform; custom: string; tool: Tool }

function loadPrefs(key: string, project:Project): Prefs {
  try {
    const saved = JSON.parse(localStorage.getItem(key) || 'null')
    if (saved && platformNames.includes(saved.platform) && toolNames.includes(saved.tool) && typeof saved.custom === 'string') {
      return saved
    }
  } catch { /* Browsers can disallow storage on local files. */ }
  return { platform:project.targets?.length===2?'Flutter':'React', custom: '', tool: 'Codex' }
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
  const key = 'ui-pick.export.' + project.id
  const [prefs, setPrefs] = useState(() => loadPrefs(key, project))
  const { platform, custom, tool } = prefs
  const [markdown, setMarkdown] = useState(false)
  const [copied, setCopied] = useState(false)
  const manual = useRef<HTMLDialogElement>(null)
  const preview = useRef<HTMLDivElement>(null)
  const Icon = platformIcon[platform]
  const doc = useMemo(()=>makePrompt(project, platform, custom, tool),[project,platform,custom,tool])
  const plain = useMemo(()=>serializePrompt(doc, false),[doc])
  const md = useMemo(()=>serializePrompt(doc, true),[doc])
  const source = markdown ? md : plain
  const base = project.name.trim().slice(0, 64) || 'UI PICK'
  const incomplete = platform === '기타' && !custom.trim()
  const fileCount = project.attachments?.length || 0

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

  function showMaterials() {
    const section=preview.current?.querySelector<HTMLElement>('.pick-materials')
    section?.focus({preventScroll:true})
    section?.scrollIntoView({block:'start'})
  }

  return <div className="pick-export">
    <div className="pick-export-heading">
      <button className="icon-btn" onClick={onBack} aria-label="이전 단계로" title="이전 단계로"><ArrowLeft size={19}/></button>
      <div>
        <h1>개발 지시서</h1>
        <p>{doc.targets.join(' · ')} 앱의 설계와 테스트 기록을 전달하세요.
          {fileCount>0 && !markdown && <button className="pick-source-shortcut" onClick={showMaterials}>
            <Paperclip size={13}/>첨부 {fileCount}개 원문 보기
          </button>}
        </p>
      </div>
    </div>
    <div className="pick-export-grid">
      <aside className="pick-export-options" aria-label="지시서 설정">
        <div className="pick-export-fields">
          <label className="pick-export-label">
            개발 환경
            <span className="pick-export-select">
              <Icon size={18} aria-hidden="true"/>
              <select value={platform} aria-label="개발 환경" onChange={e => change({ platform:e.target.value as Platform })}>
                {platformNames.map(p => <option key={p}>{p}</option>)}
              </select>
              <ChevronDown size={16} aria-hidden="true"/>
            </span>
          </label>
          {platform === '기타' && <input className="pick-export-custom" placeholder="사용할 개발 환경을 입력하세요" value={custom}
            aria-label="직접 입력할 개발 환경" maxLength={80} onChange={e => change({ custom:e.target.value })}/>}
          {fileCount>0&&<p className="ip-export-note">첨부 본문 전체가 지시서와 프로젝트 JSON에 들어가요. 공유 전에 원문을 확인하세요.</p>}
          <fieldset>
            <legend>개발 도구</legend>
            <div className="pick-export-tools">{toolNames.map(name => {
              const ToolIcon = toolIcon[name]
              return <button key={name} aria-pressed={tool === name} onClick={() => change({tool:name})}>
                <ToolIcon size={17} aria-hidden="true"/>{name}
              </button>
            })}</div>
          </fieldset>
          <button className="btn primary pick-export-copy" disabled={incomplete} onClick={copy}>
            {copied ? <><Check size={17}/>복사 완료</> : <><Copy size={17}/>지시서 복사</>}
          </button>
          <p role="status">{incomplete ? '개발 환경을 입력하면 복사할 수 있어요.' : copied ?
            tool + '의 입력창에 붙여넣으세요.' : (markdown ? 'Markdown' : '일반 텍스트') + ' 형식으로 전체 내용을 복사합니다.'}</p>
        </div>
        <div className="pick-export-files">
          <h2>파일로 저장</h2>
          <div>
            <button disabled={incomplete} onClick={() => download(base + '-개발지시서.txt','\ufeff' + plain,'text/plain')}>
              <FileText size={17}/>TXT<ArrowDownToLine size={14}/>
            </button>
            <button disabled={incomplete} onClick={() => download(base + '-개발지시서.md',md,'text/markdown')}>
              <FileCode2 size={17}/>Markdown<ArrowDownToLine size={14}/>
            </button>
            <button onClick={() => download(base + '-프로젝트.json',JSON.stringify({version:1,project,launchReview:releaseLines(project)},null,2),'application/json')}>
              <FileJson2 size={17}/>JSON<ArrowDownToLine size={14}/>
            </button>
            <button disabled={incomplete} onClick={() => window.print()} title="인쇄 창에서 PDF로 저장을 선택하세요.">
              <Printer size={17}/>PDF 인쇄
            </button>
          </div>
          <p>JSON으로 저장하면 프로젝트를 다시 불러올 수 있어요. PDF는 인쇄 창에서 저장하세요.</p>
        </div>
      </aside>
      <div className="pick-export-paper">
        <div className="pick-export-bar">
          <span><FileText size={16}/>미리보기<small>{source.length.toLocaleString('ko-KR')}자</small></span>
          <div role="group" aria-label="미리보기 형식">
            <button aria-pressed={!markdown} onClick={() => setMarkdown(false)}>문서</button>
            <button aria-pressed={markdown} onClick={() => setMarkdown(true)}>Markdown</button>
          </div>
        </div>
        <div className={'pick-export-reader' + (markdown ? ' is-source' : '')} ref={preview} tabIndex={0} aria-label="지시서 본문">
          <DocumentView doc={doc}/>
          {markdown && <pre>{md}</pre>}
        </div>
      </div>
    </div>
    <dialog className="pick-export-dialog" aria-label="지시서 직접 복사" ref={manual}>
      <button className="icon-btn" aria-label="닫기" onClick={() => manual.current?.close()}><X size={18}/></button>
      <h2>지시서 직접 복사</h2>
      <p>브라우저가 자동 복사를 차단했어요. 선택된 내용을 Ctrl+C로 복사하거나 길게 눌러 복사를 선택하세요.</p>
      <textarea aria-label="복사할 지시서" readOnly value={source} onFocus={e => e.target.select()}/>
    </dialog>
  </div>
}
