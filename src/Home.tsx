import {appOnlyMessage,requestsWebsite} from './intake/mobile'
import {useAttachments} from './intake/Attachments'
import {readLinks,splitLinks} from './intake/links'
import {ImageBrief} from './intake/ImageBrief'
import {editorPreview,hasServer,localLink} from './ai/connection'
import {ProjectTargets} from './intake/Targets'
import {QuickBrief,quickQuestions} from './intake/QuickBrief'
import {platforms,type OS,type BriefFile} from './intake/model'
import {useRef,useState,useEffect} from 'react'
import {Music2, CalendarCheck, Coffee, ArrowRight, Maximize2, ArrowUpRight, Upload, Pencil, Copy, RotateCcw, Trash2, Plus, Check, Clock3, ChevronRight, X} from 'lucide-react'
import type {Kind, Project} from './types'
import {content,samples} from './data'
import {art} from './visual'
import './home.css'
import {photos} from './screens/photos'

export function Dialog({title,children,close,width}:{title:string,children:React.ReactNode,close:()=>void,width?:number}){
 const dialog=useRef<HTMLDialogElement>(null)
 useEffect(()=>{const d=dialog.current!;d.showModal();return ()=>d.close()},[])
 return <dialog className="u-dialog" aria-label={title} style={{width:width?'min('+width+'px,94vw)':undefined}} ref={dialog} onCancel={e=>{e.stopPropagation();e.preventDefault();close()}} onClick={e=>{if(e.target===e.currentTarget)close()}}>
  <header><h2>{title}</h2><button className="icon-btn" aria-label="닫기" onClick={close}><X size={20}/></button></header>
  <div className="u-dialog-body">{children}</div>
 </dialog>
}
export function Switch({checked,onChange,label}:{checked:boolean,onChange:()=>void,label:string}){
 return <button role="switch" className="u-toggle" aria-checked={checked} onClick={onChange} aria-label={label}><i/></button>
}
const musicIdea='음악을 들을 수 있는 앱을 만들고 싶어'
const diaryIdea='운동 기록 앱을 만들고 싶어. 운동한 날을 달력에 표시하고 달성률을 보고 싶어.'
const cafeIdea='주변 카페를 지도에서 찾고 마음에 드는 곳을 저장하는 앱을 만들고 싶어.'
const photoIdea='좋아하는 아티스트의 포토카드를 찾아보고 내 카드와 교환을 제안하고 채팅하는 앱을 만들고 싶어.'
const recentFirst=(projects:Project[])=>[...projects].sort((a,b)=>b.updated-a.updated)
type BeginDesign=(text?:string,files?:BriefFile[])=>void
export function Home({blank,start,refine,sample,projects,open,all,idea,setIdea,files,setFiles,targets,setTargets}:{files:BriefFile[],setFiles:(f:BriefFile[])=>void,targets:OS[],setTargets:(v:OS[])=>void,blank:()=>void,start:BeginDesign,refine:BeginDesign,sample:(k:Kind,sim?:boolean)=>void,projects:Project[],open:(p:Project)=>void,all:()=>void,idea:string,setIdea:(s:string)=>void}){
 const [error,setError]=useState(false),[expanded,expand]=useState(false)
 const [image,setImage]=useState<File>()
 const [linkBusy,setLinkBusy]=useState(false),[linkError,setLinkError]=useState('')
 const activeLink=useRef<AbortController|null>(null)
 const cancelLink=()=>{activeLink.current?.abort();activeLink.current=null;setLinkBusy(false);setLinkError('')}
 useEffect(()=>()=>activeLink.current?.abort(),[])
 const intake=useAttachments(files,f=>{cancelLink();setFiles(f);setError(false)},file=>{cancelLink();setImage(file)},true)
 const total=files.reduce((n,f)=>n+f.text.length,idea.length)
 const input=useRef<HTMLTextAreaElement>(null)
 const offline=!hasServer
 const update=(value:string)=>{cancelLink();setIdea(value);setError(false)}
 const webRequest=requestsWebsite(splitLinks(idea).text)||files.some(file=>requestsWebsite(file.text))
 const hint=hasServer?'만들고 싶은 앱을 설명하거나 공개 기획 링크를 붙여 넣으세요.':'예) 책을 읽고 기억에 남는 문장을 모으는 따뜻한 느낌의 독서 앱을 만들고 싶어요.'
 const canSuggest=!idea.trim()||[musicIdea,photoIdea,diaryIdea,cafeIdea].includes(idea)
 const pickIdea=(text:string)=>{update(text);input.current?.focus()}
 const [questions,ask]=useState<ReturnType<typeof quickQuestions>>()
 const pending=useRef<string|undefined>(undefined)
 useEffect(()=>{
  if(pending.current===idea){pending.current=undefined;start()}
 },[idea,start])
 const submit=async(fine=false)=>{
  if(intake.busy||activeLink.current||webRequest)return
  if(!idea.trim()&&!files.length){setError(true);input.current?.focus();return}
  const {text,urls}=splitLinks(idea)
  if(urls.length){
   if(!hasServer){setLinkError('링크 본문은 팀 서버에서 읽을 수 있어요. 여기서는 본문을 복사하거나 파일을 첨부해 주세요.');return}
   const controller=new AbortController()
   activeLink.current=controller;setLinkBusy(true);setLinkError('')
   try{
    const imported=await readLinks(urls,controller.signal)
    if(controller.signal.aborted)return
    const next=[...files,...imported.filter(f=>!files.some(old=>old.name===f.name&&old.text===f.text))]
    setFiles(next);setIdea(text)
    const begin=fine?refine:start
    begin(text,next)
   }catch(e){
    if(!controller.signal.aborted)setLinkError(e instanceof Error&&e.name!=='TypeError'?e.message:'링크를 읽지 못했어요. 서버 연결을 확인해 주세요.')
   }finally{
    if(activeLink.current===controller){activeLink.current=null;setLinkBusy(false)}
   }
   return
  }
  if(fine)return refine()
  const missing=!offline&&!files.length&&quickQuestions(idea)
  if(missing)ask(missing)
  else start()
 }
 const confirmBrief=(details:string)=>{
  ask(undefined)
  if(!details)return start()
  pending.current=idea.trimEnd()+'\n\n'+details
  setIdea(pending.current)
 }
 return <main className="home">
  {image&&<ImageBrief file={image} close={()=>setImage(undefined)} attach={brief=>{
   setFiles([...files,brief]);setError(false);setImage(undefined)
  }}/>}
  {questions&&<Dialog title="디자인 방향을 정해 볼까요?" width={540} close={()=>ask(undefined)}>
   <QuickBrief idea={idea} ask={questions} finish={confirmBrief}/>
  </Dialog>}
  <section className="home-hero">
   <div className="home-sky"/><div className="home-dots"/>
   <div className="home-inner">
    <img className="home-cursor" alt="" src={art('other')}/>
    <h1>어떤 <span>화면</span>을 만들까요?</h1>
    <p>{offline?<>시안 3개 중 하나를 골라 대화로 다듬어 보세요. {editorPreview?'편집기에서 AI 대화를 켜면 요청한 부분을 바로 수정할 수 있어요.':localLink?<a href={localLink} target="_blank" rel="noreferrer">AI 서버 열기 ↗</a>:'수정 전후를 비교하고 만든 앱을 직접 실행할 수 있어요.'}</>:'AI와 기획을 정리한 뒤 기기에서 만든 시안 3개를 비교해 보세요.'}</p>
    <div {...intake.drop} className={'home-compose'+(error?' invalid':'')}>
     <ProjectTargets targets={targets} setTargets={setTargets}/>
     <div className="ip-write"><textarea ref={input} value={idea} onChange={e=>update(e.target.value)} aria-label="서비스 아이디어" placeholder={files.length?'첨부한 기획서만으로도 시작할 수 있어요. 추가 요청이 있다면 적어 주세요.':hint} onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.nativeEvent.isComposing&&e.keyCode!==229&&!e.repeat){e.preventDefault();submit()}}}/>
      <button type="button" className="ip-enlarge" aria-label="아이디어 크게 입력" title="넓은 창에서 작성" onClick={()=>expand(true)}><Maximize2 size={16}/></button>
     </div>
     {expanded&&<Dialog title="아이디어 작성" width={760} close={()=>expand(false)}>
      <div className="ip-expanded"><textarea value={idea} aria-label="아이디어 전체 내용" placeholder={hint} onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.nativeEvent.isComposing&&e.keyCode!==229&&!e.repeat){e.preventDefault();expand(false);submit()}}} onChange={e=>update(e.target.value)} autoFocus/>
       <div><span>{idea.length.toLocaleString('ko-KR')}자{files.length?' · 첨부 '+files.length+'개':''}</span><button type="button" className="btn primary" onClick={()=>expand(false)}>작성 완료</button></div>
      </div></Dialog>}
     {intake.list}
      {linkError?<div role="alert" className="ip-issue">{linkError}</div>:webRequest?<div role="alert" className="ip-issue">{appOnlyMessage}</div>:error&&<div role="alert" className="ip-issue">아이디어를 입력하거나 기획서를 첨부해 주세요.</div>}
     <div className="home-tools">
      {intake.button}
      <span className="u-spacer"/>{!!total&&<span className="home-count">{total.toLocaleString('ko-KR')}자</span>}
      <button className="btn pl-home" disabled={webRequest||intake.busy||linkBusy} title="질문 몇 개로 앱을 더 구체적으로 정해요" onClick={()=>void submit(true)}>
        <svg aria-hidden="true" width="19" height="19" viewBox="0 0 20 20" fill="currentColor">
          <path d="M10 1.5c5 0 9 3.45 9 7.9s-4 7.9-9 7.9c-1.22 0-2.39-.2-3.46-.59l-3.6 1.73a.65.65 0 0 1-.91-.78l.96-3.32A7.25 7.25 0 0 1 1 9.4c0-4.45 4-7.9 9-7.9Z"/>
          {[6,10,14].map(cx=><circle key={cx} cx={cx} cy="9.5" r="1.15" fill="var(--panel)"/>)}
        </svg>
        기획 다듬기</button>
      <button className="btn primary large" disabled={webRequest||intake.busy||linkBusy} title="디자인 시작 (Enter) · 줄바꿈 (Shift + Enter)" onClick={()=>void submit()}>{linkBusy?'링크 읽는 중':offline?'시안 만들기':'디자인 시작'}<ArrowRight aria-hidden="true" size={18} strokeWidth={2.3}/></button>
     </div>
    </div>
    {canSuggest&&!files.length&&<div className="home-chips" role="group" aria-label="체험용 아이디어">
     <button className={idea===musicIdea?'active':''} disabled={intake.busy} onClick={()=>{if(idea===musicIdea)start();else{pending.current=musicIdea;pickIdea(musicIdea)}}}><Music2 size={16}/>음악 앱 바로 체험</button>
     <button className={idea===diaryIdea?'active':''} onClick={()=>pickIdea(diaryIdea)}><CalendarCheck size={16}/>운동 기록</button>
     <button className={idea===cafeIdea?'active':''} onClick={()=>pickIdea(cafeIdea)}><Coffee size={16}/>카페 찾기</button>
     <button className={'pk-photo-idea'+(idea===photoIdea?' active':'')} onClick={()=>pickIdea(photoIdea)}><img src={photos[0]} alt=""/>포토카드 교환</button>
    </div>}
   </div>
  </section>
  <div className="home-content">
   <section className="home-examples">
    <header><h2>예제로 시작하기</h2><button onClick={blank}><Plus size={17}/>빈 화면에서 시작<ChevronRight size={16}/></button></header>
    <div className="home-cards">{samples.map((k,i)=>
     <button key={k} className={'home-sample art-'+k} onClick={()=>sample(k)}>
      <span className="home-kind">{['예약','쇼핑','커뮤니티'][i]}</span><strong>{content[k].title}</strong>
      <span className="home-flow">{content[k].desc}</span>
      <span className="home-go"><ArrowUpRight size={20}/></span>
      <img alt="" src={art(k)}/>
     </button>
    )}</div>
   </section>
   {!!projects.length&&<section className="home-recent"><header><h2>최근 프로젝트</h2><button onClick={all}>전체 보기<ChevronRight size={16}/></button></header>{recentFirst(projects).slice(0,3).map(p=><Recent key={p.id} project={p} open={open}/>)}</section>}
  </div>
 </main>
}
function Recent({project:p,open}:{project:Project,open:(p:Project)=>void}){
 const surface=p.surface??'app'
 const webPages=p.web?.pages.length??0
 const detail=[
  surface!=='web'&&platforms(p).join(' + '),
  surface!=='web'&&'화면 '+p.screens.length+'개',
  surface!=='app'&&'웹 페이지 '+webPages+'개',
 ].filter(Boolean).join(' · ')
 return <button className="home-recent-item" onClick={()=>open(p)} title={p.name+' 이어서 편집'}>
  <img src={art(p.kind)} alt="" className={'art-'+p.kind}/>
  <span className="home-file-detail">
   <span className="home-file-title">
    <b>{p.name}</b>
    <em data-surface={surface}>{surface==='web'?'웹':surface==='both'?'앱 + 웹':'앱'}</em>
   </span>
   <small>{detail}</small>
  </span>
  <time><Clock3 size={14}/>{new Date(p.updated).toLocaleString('ko-KR',{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'})}</time>
  <ChevronRight size={17}/>
 </button>
}

const fileActions={
 rename:{title:'이름 변경',icon:Pencil,submit:'저장',message:''},
 copy:{title:'사본 만들기',icon:Copy,submit:'사본 만들기',message:'현재 상태를 복사해 새 프로젝트로 엽니다. 원본은 그대로 유지돼요.'},
 reset:{title:'초기 상태 복원',icon:RotateCcw,submit:'복원',message:'편집한 내용을 초기화하고 원래 아이디어로 다시 시작합니다. 이 작업은 되돌릴 수 없어요.'},
 remove:{title:'삭제',icon:Trash2,submit:'삭제',message:'이 브라우저에서 삭제해요. 내 프로젝트를 나가기 전까지 마지막으로 삭제한 작업을 되돌릴 수 있어요.'},
}
type ProjectAction=keyof typeof fileActions
type ProjectOp=(p:Project)=>void
type ProjectsProps={
 projects:Project[]
 open:ProjectOp
 rename:(p:Project,name:string)=>void
 copy:ProjectOp
 remove:ProjectOp
 restore:ProjectOp
 reset:ProjectOp
 onImport:(f:File)=>void
 onNew:()=>void
}

export function Projects({projects,open,rename,copy,remove,restore,reset,onImport,onNew}:ProjectsProps){
 const input=useRef<HTMLInputElement>(null)
 const [removed,remember]=useState<Project>()
 const [confirm,setConfirm]=useState<{project:Project;action:ProjectAction}|null>(null)
 const [name,setName]=useState('')
 const pending=confirm&&fileActions[confirm.action]
 const close=()=>setConfirm(null)
 const submit=()=>{
  if(!confirm)return
  const {project,action}=confirm
  if(action==='rename'){
   if(!name.trim()||name.trim()===project.name)return
   rename(project,name.trim())
  }else if(action==='remove'){
   remember(project)
   remove(project)
  }else ({copy,reset})[action](project)
  close()
 }
 return <main className="home-files">
  <header>
   <div><h1>내 프로젝트</h1><p className="u-sub">이 브라우저에 자동 저장한 작업을 이어서 편집하세요.</p></div>
   <div className="u-flex">
    <input hidden ref={input} type="file" accept=".json" aria-label="프로젝트 JSON 선택" onChange={e=>{const f=e.target.files?.[0];if(f)onImport(f);e.target.value=''}}/>
    <button className="btn" title="내보내기에서 저장한 프로젝트 파일(.json)" onClick={()=>input.current?.click()}><Upload size={16}/>파일 불러오기</button>
    <button className="btn primary" onClick={onNew}><Plus size={18}/>새 프로젝트</button>
   </div>
  </header>
  {removed&&<div className="home-recover" role="status">
   <span><b>{removed.name}</b> 삭제됨</span>
   <button onClick={()=>{restore(removed);remember(undefined)}}><RotateCcw size={15}/>삭제 되돌리기</button>
  </div>}
  <div className="home-files-list">
   {!!projects.length&&<div className="home-files-summary"><strong>전체 프로젝트 <b>{projects.length}</b></strong>최근 수정순</div>}
   {projects.length?recentFirst(projects).map(p=>
    <div key={p.id} className="home-file-row">
     <Recent project={p} open={open}/>
     <div className="home-file-actions" role="group" aria-label={p.name+' 프로젝트 관리'}>
      {(Object.keys(fileActions) as ProjectAction[]).map(action=>{
       const {title,icon:Icon}=fileActions[action]
       return <button key={action} title={title} aria-label={title} className="icon-btn"
        onClick={()=>{setConfirm({project:p,action});setName(p.name)}}><Icon size={17}/><span>{title}</span></button>
      })}
     </div>
    </div>
   ):<div className="home-empty">
    <img width={78} src={art('other')} alt=""/>
    <h2>새 프로젝트를 시작해 보세요</h2>
    <p className="u-sub">아이디어를 입력하거나 저장해 둔 프로젝트 파일(.json)을 불러오세요.</p>
    <button className="btn primary" onClick={onNew}>아이디어 입력하기<ArrowRight size={17}/></button>
   </div>}
  </div>
  {confirm&&pending&&<Dialog title={confirm.action==='remove'?'프로젝트를 삭제할까요?':pending.title} close={close} width={430}>
   <form onSubmit={e=>{e.preventDefault();submit()}} className="home-file-confirm">
    {confirm.action==='rename'?<label>프로젝트 이름
     <input aria-label="프로젝트 이름" className="u-field" autoFocus value={name} onFocus={e=>e.currentTarget.select()} onChange={e=>setName(e.target.value)}/>
    </label>:<>
     <strong>{confirm.project.name}</strong>
     <p>{pending.message}</p>
    </>}
    <div className="u-flex">
     <button type="button" className="btn" onClick={close}>취소</button>
     <button type="submit" className={'btn primary'+(confirm.action==='remove'?' file-danger':'')}
      disabled={confirm.action==='rename'&&(!name.trim()||name.trim()===confirm.project.name)}>
      <Check size={16}/>{pending.submit}
     </button>
    </div>
   </form>
  </Dialog>}
 </main>
}
