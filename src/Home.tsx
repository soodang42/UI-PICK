import {useAttachments} from './intake/Attachments'
import {Targets} from './intake/Targets'
import {platforms,type OS,type BriefFile} from './intake/model'
import {useRef,useState,useEffect} from 'react'
import {PawPrint, BookOpen, Coffee, Users, ArrowRight, Maximize2, ArrowUpRight, Sparkles, Play, Upload, FolderOpen, Copy, RotateCcw, Trash2, Plus, Check, Clock3, ChevronRight, X} from 'lucide-react'
import type {Kind, Project} from './types'
import {content,ideas,samples} from './data'
import {art} from './visual'
import './home.css'
import {photos} from './screens/photos'

export function Dialog({title,children,close,width}:{title:string,children:React.ReactNode,close:()=>void,width?:number}){
 const dialog=useRef<HTMLDialogElement>(null)
 useEffect(()=>{const d=dialog.current!;d.showModal();return ()=>d.close()},[])
 return <dialog className="u-dialog" style={{width:width?'min('+width+'px,94vw)':undefined}} ref={dialog} onCancel={e=>{e.preventDefault();close()}} onClick={e=>{if(e.target===e.currentTarget)close()}}>
  <header><h2>{title}</h2><button className="icon-btn" aria-label="닫기" onClick={close}><X size={20}/></button></header>
  <div className="u-dialog-body">{children}</div>
 </dialog>
}
export function Switch({checked,onChange,label}:{checked:boolean,onChange:()=>void,label:string}){
 return <button role="switch" className="u-toggle" aria-checked={checked} onClick={onChange} aria-label={label}><i/></button>
}
const names=['반려동물 미용 예약','중고 전공책 거래','스터디 모집','동네 카페 추천']
const icons=[PawPrint,BookOpen,Users,Coffee]
const options=[...samples,'cafe' as Kind]
export function Home({blank,start,sample,projects,open,all,idea,setIdea,files,setFiles,targets,setTargets}:{files:BriefFile[],setFiles:(f:BriefFile[])=>void,targets:OS[],setTargets:(v:OS[])=>void,blank:()=>void,start:()=>void,sample:(k:Kind,sim?:boolean)=>void,projects:Project[],open:(p:Project)=>void,all:()=>void,idea:string,setIdea:(s:string)=>void}){
 const [error,setError]=useState(false),[expanded,expand]=useState(false)
 const intake=useAttachments(files,f=>{setFiles(f);setError(false)})
 const total=files.reduce((n,f)=>n+f.text.length,idea.length)
 const input=useRef<HTMLTextAreaElement>(null)
 const submit=()=>{if(intake.busy)return;if(idea.trim()||files.length)start();else{setError(true);input.current?.focus()}}
 return <main className="home">
  <section className="home-hero">
   <div className="home-sky"/><div className="home-dots"/>
   <div className="home-inner">
    <img className="home-cursor" alt="" src={art('other')}/>
    <h1>어떤 서비스를 만들고 싶으세요?</h1>
    <p>아이디어를 적거나 기획서를 첨부하면 필요한 화면을 순서대로 추천해요.</p>
    <div {...intake.drop} className={'home-compose'+(error?' invalid':'')}>
     <div className="ip-write"><textarea ref={input} value={idea} onChange={e=>{setIdea(e.target.value);setError(false)}} aria-label="서비스 아이디어" placeholder={files.length?'첨부한 기획서만으로도 시작할 수 있어요. 추가 요청이 있다면 적어 주세요.':'예) 반려동물 미용실을 예약하고, 예약 현황을 확인하는 앱을 만들고 싶어.'} onKeyDown={e=>{if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)&&!e.nativeEvent.isComposing){e.preventDefault();submit()}}}/>
      <button type="button" className="ip-enlarge" aria-label="아이디어 크게 입력" title="넓은 창에서 작성" onClick={()=>expand(true)}><Maximize2 size={16}/></button>
     </div>
     {expanded&&<Dialog title="아이디어 작성" width={760} close={()=>expand(false)}>
      <div className="ip-expanded"><textarea value={idea} aria-label="아이디어 전체 내용" placeholder="만들 앱의 목적, 사용자와 원하는 화면을 자유롭게 적어 주세요." onChange={e=>{setIdea(e.target.value);setError(false)}} autoFocus/>
       <div><span>{idea.length.toLocaleString('ko-KR')}자{files.length?' · 첨부 '+files.length+'개':''}</span><button type="button" className="btn primary" onClick={()=>expand(false)}>작성 완료</button></div>
      </div></Dialog>}
     {intake.list}
     {error&&<div role="alert" className="ip-issue">아이디어를 입력하거나 기획서를 첨부해 주세요.</div>}
     <div className="home-tools">
      {intake.button}
      <Targets value={targets} change={setTargets}/>
      <span className="u-spacer"/>{!!total&&<span className="home-count">{total.toLocaleString('ko-KR')}자</span>}
      <button className="btn primary large" disabled={intake.busy} title="디자인 시작 (Ctrl + Enter)" onClick={submit}><Sparkles size={18} strokeWidth={2.1}/>디자인 시작<ArrowRight size={18}/></button>
     </div>
    </div>
    <div className="home-chips"><button className="pk-photo-idea" onClick={()=>{setError(false);setIdea('좋아하는 아티스트의 포토카드를 찾아보고 내 카드와 교환을 제안하고 채팅하는 앱을 만들고 싶어.');input.current?.focus()}}><img src={photos[0]} alt=""/>포토카드 교환</button>{options.map((k,i)=>{const Icon=icons[i];return <button key={k} className={idea===ideas[k]?'active':''} onClick={()=>{setError(false);setIdea(ideas[k]);input.current?.focus()}}><Icon size={16}/>{names[i]}</button>})}</div>
   </div>
  </section>
  <div className="home-content">
   <section className="home-examples">
    <header><h2>샘플로 체험하기</h2><button onClick={blank}><Plus size={17}/>빈 화면에서 시작<ChevronRight size={16}/></button></header>
    <div className="home-cards">{samples.map((k,i)=>
     <button key={k} className={'home-sample art-'+k} onClick={()=>sample(k)}>
      <span className="home-kind">{['Booking','Marketplace','Community'][i]}</span><strong>{content[k].title}</strong>
      <span className="home-flow">{content[k].desc}</span>
      <span className="home-go"><ArrowUpRight size={20}/></span>
      <img alt="" src={art(k)}/>
     </button>
    )}</div>
   </section>
   {!!projects.length&&<section className="home-recent"><header><h2>최근 프로젝트</h2><button onClick={all}>전체 보기<ChevronRight size={16}/></button></header>{projects.slice(0,3).map(p=><Recent key={p.id} project={p} open={open}/>)}</section>}
  </div>
 </main>
}
function Recent({project:p,open}:{project:Project,open:(p:Project)=>void}){
 return <button className="home-recent-item" onClick={()=>open(p)}><img src={art(p.kind)} alt="" className={'art-'+p.kind}/><span><b>{p.name}</b><small>{p.design.shape} · 화면 {p.screens.length}개 · {platforms(p).join(" + ")}</small></span><time><Clock3 size={14}/>{new Date(p.updated).toLocaleString('ko-KR',{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'})}</time><ChevronRight size={17}/></button>
}
export function Projects({projects,open,copy,remove,reset,onImport,onNew}:{projects:Project[],open:(p:Project)=>void,copy:(p:Project)=>void,remove:(p:Project)=>void,reset:(p:Project)=>void,onImport:(f:File)=>void,onNew:()=>void}){
 const input=useRef<HTMLInputElement>(null)
 const [confirm,setConfirm]=useState<[Project,boolean]|null>(null)
 return <main className="home-files"><header><div><h1>내 프로젝트</h1><p className="u-sub">이 브라우저에 자동 저장한 작업을 이어서 편집하세요.</p></div>
  <div className="u-flex"><input hidden ref={input} type="file" accept=".json" onChange={e=>{const f=e.target.files?.[0];if(f)onImport(f);e.target.value=''}}/><button className="btn" onClick={()=>input.current?.click()}><Upload size={16}/>JSON 불러오기</button><button className="btn primary" onClick={onNew}><Plus size={18}/>새 프로젝트</button></div></header>
  <div className="home-files-list">{projects.length?projects.map(p=><div key={p.id} className="u-flex"><Recent project={p} open={open}/><div className="u-flex"><button title="사본 만들기" className="icon-btn" onClick={()=>copy(p)}><Copy size={17}/></button><button title="초기 상태 복원" className="icon-btn" onClick={()=>setConfirm([p,true])}><RotateCcw size={17}/></button><button title="삭제" className="icon-btn" onClick={()=>setConfirm([p,false])}><Trash2 size={17}/></button></div></div>):<div className="home-empty"><img style={{width:78}} src={art("other")} alt=""/><h2>새 프로젝트를 시작해 보세요</h2><p className="u-sub">아이디어를 입력하거나 저장해 둔 JSON을 불러올 수 있어요.</p><button className="btn primary" onClick={onNew}>아이디어 입력하기<ArrowRight size={17}/></button></div>}</div>
  {confirm&&<Dialog title={confirm[1]?'초기 상태로 복원할까요?':'프로젝트를 삭제할까요?'} close={()=>setConfirm(null)}><p>‘{confirm[0].name}’의 {confirm[1]?'디자인과 편집 내용을 초기화합니다. 원래 아이디어로 다시 시작할 수 있어요.':'저장된 작업이 삭제돼요. 이 작업은 되돌릴 수 없어요.'}</p><div className="u-flex" style={{justifyContent:'end',marginTop:20}}><button className="btn" onClick={()=>setConfirm(null)}>취소</button><button className="btn primary" onClick={()=>{(confirm[1]?reset:remove)(confirm[0]);setConfirm(null)}}><Check size={16}/>{confirm[1]?'복원':'삭제'}</button></div></Dialog>}
 </main>
}
