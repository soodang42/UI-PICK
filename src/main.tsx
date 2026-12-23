import {guardProject} from './edits/locks'
import {GapHub} from './gaps/GapHub'
import {Consistency} from './edits/DesignReview'
import {ShieldCheck,CheckCheck} from 'lucide-react'
import {LogOut} from 'lucide-react'
import WebEditor from './web/WebEditor'
import {Composer} from './composed/Composer'
import {Choices,Regenerate} from './composed/Choices'
import {localComposition,prefersComposition} from './composed/local'
import {localCoverage} from './composed/coverage'
import {validComposition} from './composed/schema'
import {useAttachments} from './intake/Attachments'
import {normalizeProject,readBackup,storedProject,startDesign,linkWarnings} from './project/model'
import {isMobileProject,requireMobileProject} from './intake/mobile'
import {both,combine,withTargets,sourceFields,originalText,designBrief,platforms,type OS,type BriefFile} from './intake/model'
import {useEffect,useMemo,useState,useRef} from 'react'
import {createRoot} from 'react-dom/client'
import {Lock,Unlock,CloudCheck,ChevronDown,Moon,Sun,FolderOpen,Settings2,Layers,CheckCircle2,Plus,PanelsTopLeft,LayoutGrid,Play,FileCode2,ClipboardList,Check,Palette,Undo2,Redo2,ArrowLeft,Smartphone,ChevronRight} from 'lucide-react'
import type {El,Project,Kind} from './types'
import {makeProject,ideas,uid,summarize,content,samples} from './data'
import {art} from './visual'
import './base.css'
import {Dialog,Home,Projects,Switch} from './Home'
import Plan from './Plan'
import Library from './library/Library'
import {projectClosed,projectSaved,recommendationApplied} from './ai/session'
import {localPreview,hasServer,teamServer} from './ai/connection'
import {labelFor,pattern} from './Picker'
import {describePattern} from './library/registry'
import Compare from './library/Compare'
import Simulation from './sim/Simulation'
import Export from './export/Export'
import {Versions} from './project/VersionDialog'
import {isPopup,overlayFor} from './Overlay'
import {isButton} from './triggers'
import Editor from './Editor'
import Styles from './Styles'
import './shell.css'
import {generateFlow} from './screens/flow'
import {suited} from './Styles'
import Studio from './screens/Studio'
import './start.css'
import {Planner} from './planning/Planner'
import {localPlan} from './planning/model'
import {newPlan,quickDesign,replan,upgradeKind} from './planning/creation'
import {applyName,oldPlaceholder,proposedName} from './intake/names'
import {Naming} from './intake/Naming'
import {CharacterEditor} from './character/Editor'
import {Smile} from 'lucide-react'
import {applyTaste} from './preference/model'
import {setLook} from './visual'
import {Routes} from './routes/Routes'
import './studioNav.css'
import {Route, ListChecks,PenLine,X} from 'lucide-react'

import {DraftRoom} from './studio/DraftRoom'
import {MessageCircle, GitFork, CircleCheck, PanelsTopLeft as Desk, Grid2X2, PlusCircle} from 'lucide-react'
import './studio/studio.css'
type View='review'|'pick'|'screens'|'editor'|'home'|'projects'|'library'|'plan'|'styles'|'compare'|'simulation'|'export'|'loading'
function load(key:string,other:any){
 try{return JSON.parse(localStorage.getItem('uipick.v1.'+key)||'null')??other}catch{return other}
}
function store(key:string,value:any){
 try{localStorage.setItem('uipick.v1.'+key,JSON.stringify(value));return true}catch{return false}
}
// If a large document hits the browser quota, keep a single copy of its text.
// Older desktop and mixed projects stay in storage unchanged, outside this editor.
const archived:unknown[]=[]
function saveList(list:Project[]){
 if(store('projects',[...list,...archived]))return true
 if(!list.some(p=>p.attachments?.length))return false
 return store('projects',[...list.map(p=>{
  if(p.attachments?.length&&typeof p.typedIdea==='string'&&combine(p.typedIdea,p.attachments)===p.idea)
   return {...p,idea:'',compactBrief:true}
  return p
 }),...archived])
}
function boot(){
 const projects:Project[]=[]
 const rejected:unknown[]=[]
 let message=''
 let raw:unknown
 try{raw=JSON.parse(localStorage.getItem('uipick.v1.projects')??'[]')}
 catch{return {projects,active:undefined,blocked:true,message:'기존 저장 목록을 읽을 수 없어 덮어쓰지 않았어요. JSON으로 작업을 보관하세요.'}}
 for(const item of Array.isArray(raw)?raw:[raw]){
  try{
   const p=storedProject(item)
   if(!isMobileProject(p)){archived.push(item);continue}
   if(projects.some(x=>x.id===p.id))throw new Error('프로젝트 번호 중복')
   projects.push(p)
  }catch{rejected.push(item)}
 }
 // Keep incompatible entries outside the live list so autosave cannot destroy them.
 if(rejected.length&&!store('recover.'+Date.now(),rejected))message='백업 공간이 부족해 자동 저장이 중지됐어요.'
 const active=projects.find(p=>p.id===load('active',''))||projects[0]
 return {projects,active,blocked:!!message,message:message||(rejected.length?'열 수 없는 프로젝트를 브라우저 복구용 보관함에 따로 보존했어요.':'')}
}
const insecureSite=!localPreview&&!hasServer&&location.protocol==='http:'
const init=insecureSite?{projects:[],active:undefined,blocked:true,message:''}:boot()
function embedded(){
 const text=document.getElementById('uipick-draft')?.textContent
 if(!text)return
 try{
  const data=JSON.parse(text)
  if(typeof data.idea==='string'&&data.surface==='app'&&validComposition(data.composition))
   return {project:newDesign(makeProject(data.idea)),composition:data.composition}
 }catch{/* An invalid embedded draft must not block unrelated projects. */}
}
const shared=insecureSite?undefined:embedded()
function newDesign(base:Project){
 return startDesign(base,'app')
}
function emptyDesign(targets:OS[]){
 const m=withTargets(makeProject('새 프로젝트'),targets)
 return newDesign({...m,mode:'blank',screens:[{...m.screens[0],name:'첫 화면',elements:[]}]})
}
function WebBrief({p,save,close}:{p:Project;save:(p:Project)=>void;close:()=>void}){
 const [text,setText]=useState(originalText(p))
 const [docs,setDocs]=useState(p.attachments||[])
 const files=useAttachments(docs,setDocs)
 return <Dialog title="기획 원문과 첨부" width={680} close={close}>
  <div className="ip-expanded u-web-brief" {...files.drop}>
   <p>기획 자료만 수정해요. 이미 편집한 화면은 그대로 유지되고 외부로 전송되지 않아요.</p>
   <textarea aria-label="기획 원문" value={text} onChange={e=>setText(e.target.value)}/>
   {files.list}
   <footer>{files.button}<button className="btn primary" disabled={files.busy||(!text.trim()&&!docs.length)} onClick={()=>save({...p,...sourceFields(text,docs)})}>기획 자료 저장</button></footer>
  </div>
 </Dialog>
}
function Brand(){
 return <div className="u-brand"><svg viewBox="0 0 36 36" fill="none" aria-hidden="true"><rect x="1" y="1" width="34" height="34" rx="10.5" fill="#285AFF"/><path d="M10 9.5v9a6.5 6.5 0 0 0 6.5 6.5" stroke="white" strokeWidth="4.3" strokeLinecap="round"/><path d="M16 10.8a1.1 1.1 0 0 1 1.58-1.2l12 6.5c.9.48.73 1.8-.25 2.05l-5.19 1.29-1.66 5.2c-.3.97-1.68 1.04-2.08.1z" fill="white"/></svg><span>UI PICK</span></div>
}
function App(){
 const [list,setList]=useState(init.projects),[id,setId]=useState(init.active?.id||'')
 const [targets,setTargets]=useState<OS[]>(both),[files,setFiles]=useState<BriefFile[]>([])
 const starterPreview=useMemo(()=>emptyDesign(targets),[targets])
 const p=list.find(x=>x.id===id)??list[0]??starterPreview
 const webActive=p.activeSurface==='web'
 const [exportFrom,setExportFrom]=useState<View>('editor')
 const [view,setView]=useState<View>(init.active?'editor':'home')
 const [modal,setModal]=useState(shared?'compose':''),[menu,setMenu]=useState(false)
 const [dismissed,dismiss]=useState('')
 const [draft,setDraft]=useState<Project|undefined>(shared?.project)
 const [autoPlan,setAutoPlan]=useState(false)
 // The AI request was opened by the design start, not chosen by the person.
 const [routed,setRouted]=useState(false)
 const [planBrief,setPlanBrief]=useState('')
 const [dark,setDark]=useState(!!load('dark',false)),[motion,setMotion]=useState(!!load('motion',true))
 const [fav,setFav]=useState<string[]>(()=>{const a=load('favorites',[]);return Array.isArray(a)?a:[]})
 const [pending,setPending]=useState<{el:El;ranked:boolean}>()
 const [replaceSection,setReplaceSection]=useState<string>()
 const [focusSection,setFocusSection]=useState<string>()
 const resetBrief=()=>{setIdea('');setFiles([]);setTargets(both)}
 const [idea,setIdea]=useState(''),[toast,setToast]=useState(''), [saved,setSaved]=useState(true)
 const [screen,setScreen]=useState(p.selectedScreen||'home'),[sel,setSel]=useState('')
 const undo=useRef<Project[]>([]),redo=useRef<Project[]>([]),toastTimer=useRef(0)
 const last=useRef({reason:'',at:0})
 const go=(to:View,sectionId?:string)=>{
  if(view==='review'&&to!=='review')setDraft(undefined)
  if(to==='export'&&view!=='export')setExportFrom(view)
  // A round trip to Export must not change a replacement into an insertion.
  if(to!=='export')setReplaceSection(to==='library'?(sectionId??(view==='export'?replaceSection:undefined)):undefined)
  setFocusSection(to==='editor'?sectionId??replaceSection:undefined)
  setToast('');setMenu(false);setModal('');setView(to);window.scrollTo(0,0)
 }
 const notify=(message:string)=>{clearTimeout(toastTimer.current);setToast(message);toastTimer.current=window.setTimeout(()=>setToast(''),2600)}
 const toggleFav=(x:string)=>setFav(a=>a.includes(x)?a.filter(y=>y!==x):[...a,x])
 const open=(project:Project,to:View='editor')=>{
  const x=normalizeProject(project)
  if(x.composed?.origin==='ai')recommendationApplied(x)
  if(project!==p){undo.current=[];redo.current=[];last.current={reason:'',at:0}}
  setPending(undefined);setId(x.id);setScreen(x.selectedScreen||x.screens[0].id);setSel('')
  setList(l=>[x,...l.filter(y=>y.id!==x.id)]);go(to)
 }
 const removeProject=(x:Project)=>{
  const next=list.filter(y=>y.id!==x.id)
  if(x.id===p.id||!next.length){
   const first=next[0]
   undo.current=[];redo.current=[];last.current={reason:'',at:0}
   setId(first?.id||'');setScreen(first?.selectedScreen||first?.screens[0].id||'home');setSel('')
   setPending(undefined)
  }
  setList(next)
 }
 const restoreProject=(x:Project)=>{
  if(list.some(y=>y.id===x.id))return
  if(!list.length){
   setId(x.id);setScreen(x.selectedScreen||x.screens[0].id);setSel('')
  }
  setList(items=>[...items,x])
  notify('프로젝트를 복원했어요')
 }
 const sample=(k:Kind,sim=false)=>{
  const base=withTargets(makeProject(ideas[k],true),view==='home'?targets:platforms(p))
  open(newDesign(summarize(generateFlow(base))),sim?'simulation':'editor')
 }
 const blank=()=>{
  open(emptyDesign(targets))
 }
 const resetProject=(x:Project)=>{
  const m=withTargets({...makeProject(x.idea,x.sample,x.device),id:x.id,revision:(x.revision||1)+1,attachments:x.attachments,typedIdea:x.typedIdea},platforms(x),x.device)
  const fresh=x.mode==='blank'?{...m,mode:'blank',screens:[{...m.screens[0],name:'첫 화면',elements:[]}]}:x.surface==='web'?m:summarize(generateFlow(m,x.sample?undefined:suited(m)))
  open(x.planning?newPlan(startDesign({...fresh,name:x.name},x.surface||'app'),x.planning):quickDesign(startDesign(fresh,x.surface||'app')))
 }
 const rename=(x:Project,name:string)=>{
  if(x.id===p.id){
   commit(applyName(x,name),'프로젝트 이름 변경')
   return notify('프로젝트 이름을 변경했어요')
  }
  const next=normalizeProject(summarize({...applyName(x,name),updated:Date.now(),revision:(x.revision||1)+1}))
  setList(l=>l.map(y=>y.id===x.id?next:y))
  notify('프로젝트 이름을 변경했어요')
 }
 const prepare=()=>{
  const fields=sourceFields(idea,files)
  const base=withTargets({...makeProject(fields.idea),...fields},targets)
  return newDesign(summarize(generateFlow(base,suited(base))))
 }
 // Design start: compose on this device first (three homes, up to nine), shown
 // in the comparison popup.
 // When a server is available and the device result misses the brief, hand
 // the brief to AI the way the start button always did: the screen plan is
 // drafted first and the full build still waits for the person's go-ahead.
 const design=(compare:false|'quick'=false)=>{
  if(!compare){
   const base=newDesign(withTargets({...makeProject(combine(idea,files)),...sourceFields(idea,files)},targets))
   const coverage=hasServer?localCoverage(base.idea):undefined
   if(coverage&&!coverage.ok){
    setAutoPlan(!files.length);setDraft(base);setPlanBrief('');setRouted(true);setModal('compose')
    notify(coverage.unrecognized?'요청한 기능을 기기에서 알아보기 어려워 AI 설계로 준비했어요.':'기기 시안이 요청을 다 반영하지 못해 AI 설계로 준비했어요.')
    return
   }
   // Show the device drafts in the comparison popup over the home; picking one opens the editor.
   setDraft(base);setModal('local');return
  }
  const base=prepare()
  if(prefersComposition(base.idea)){setDraft(base);setModal('local');return}
  const fresh=quickDesign(base)
  if(fresh.planning?.composition?.origin==='suggestion'&&fresh.planning.composition.topic==='나의 관심사'){
   setDraft(base);setModal('planning');return
  }
  open(fresh,'loading')
  resetBrief()
 }
 const commit=(edited:Project,reason:string,ranked=false)=>{
  const guarded=guardProject(p,edited,/^(요소 잠금|레이어 잠금|웹 섹션 잠금|속성 잠금)/.test(reason))
  edited=guarded.project
  if(guarded.blocked.length)notify(guarded.blocked.slice(0,3).join(' · '))
  const now=Date.now()
  const same=reason===last.current.reason&&now-last.current.at<550&&!/^(AI|비교|조합)/.test(reason)&&/색상|입력|크기|속성|글꼴|여백|위치|수치/.test(reason)
  if(!same){undo.current=[...undo.current.slice(-59),p];redo.current=[]}
  last.current={reason,at:now}
  const changed=JSON.stringify([edited.rules,edited.screens,edited.roles,edited.web])!==JSON.stringify([p.rules,p.screens,p.roles,p.web])
  const history=[...(same?p.history.slice(0,-1):p.history),reason].slice(-100)
  const next=normalizeProject(summarize({...edited,revision:(p.revision||1)+1,updated:now,history,report:changed&&edited.report===p.report?undefined:edited.report}))
  if(ranked)recommendationApplied(next)
  if(!list.length)setId(next.id)
  if(next.selectedScreen&&next.selectedScreen!==p.selectedScreen){setScreen(next.selectedScreen);setSel('')}
  setList(l=>[next,...l.filter(x=>x.id!==next.id)])
 }
 const revert=(forward=false)=>{
  const from=forward?redo.current:undo.current,to=forward?undo.current:redo.current
  const prev=from.pop();if(!prev)return
  last.current={reason:'',at:0};to.push(p)
  const restored=normalizeProject({...prev,revision:(p.revision||1)+1,updated:Date.now()})
  setScreen(restored.selectedScreen!)
  if(restored.selectedScreen!==screen||!restored.screens.find(s=>s.id===screen)?.elements.some(el=>el.id===sel))setSel('')
  setList(l=>[restored,...l.filter(x=>x.id!==prev.id)])
  notify(forward?'다시 실행했어요':'변경을 되돌렸어요')
 }
 const page=(sid:string)=>{
  if(sid!==screen)last.current={reason:'',at:0}
  setScreen(sid);setSel('');setList(l=>l.map(x=>x.id===p.id?normalizeProject({...x,selectedScreen:sid}):x))
 }
 const current=p?.screens.find(s=>s.id===screen)??p?.screens[0]
 const webPage=p.web?.pages.find(page=>page.id===p.web?.selectedPage)
 const replacing=webPage?.sections.find(s=>s.id===replaceSection)
 function placeMany(items:El[],ranked:boolean){
  if(!items.length||items.some(el=>!pattern(el.type)))return
  const additions=items.map(el=>({...el,id:uid()}))
  if(webActive&&p.web&&webPage){
   if(replaceSection&&(!replacing?.pattern||replacing.locked||items.length!==1))return notify('교체할 섹션과 잠금 상태를 확인해 주세요.')
   const parts=additions.map(el=>({kind:'pattern' as const,id:uid(),title:pattern(el.type)!.name,body:'',pattern:el}))
   const sections=webPage.sections.slice()
   if(replacing?.pattern){
    const old=pattern(replacing.pattern.type)
    const keepLabel=old&&replacing.pattern.label!==labelFor(p,old)&&
     describePattern(old.id)?.actions[0]===describePattern(parts[0].pattern.type)?.actions[0]
    sections[sections.indexOf(replacing)]={...replacing,
     title:replacing.title===old?.name?parts[0].title:replacing.title,
     pattern:{...parts[0].pattern,id:replacing.pattern.id,
      label:keepLabel?replacing.pattern.label:parts[0].pattern.label}}
   }else{
    const footer=sections.findIndex(section=>section.kind==='footer')
    sections.splice(footer<0?sections.length:footer,0,...parts)
   }
   const pages=p.web.pages.map(page=>page===webPage?{...page,sections}:page)
   const message=replacing?'웹 UI 교체':'웹 UI '+parts.length+'개 추가'
   commit({...p,web:{...p.web,pages}},message,ranked)
   go('editor',replacing?.id??parts[0].id);notify(message+' 완료')
   return
  }
  const elements=additions.map(el=>isPopup(el.type)?{
   id:el.id,type:'button',label:el.label+' 열기',action:'notify' as const,
   overlay:overlayFor(el)
  }:el)
  addToScreen(elements,ranked)
 }
 function addToScreen(elements:El[],ranked=false){
  commit({...p,screens:p.screens.map(s=>s.id===current.id?{...s,elements:[...s.elements,...elements]}:s)},elements.length===1?elements[0].label+' 추가':'UI 조합 '+elements.length+'개 추가',ranked)
  setSel(elements[0].id);go('editor');notify(current.name+' 화면에 추가했어요')
 }
 function place(el:El,ranked:boolean){
  if(!webActive&&isPopup(el.type)&&current.elements.some(isButton)){setPending({el,ranked});go('editor');return}
  placeMany([el],ranked)
 }
 function applyCancel(ux:Project['ux']){
  const target=p.screens.find(s=>s.elements.some(el=>el.action==='cancel'))
  const button=target?.elements.find(el=>el.action==='cancel')
  if(!target||!button){
   const type={modal:'modal',sheet:'bottom-sheet',toast:'snackbar',page:'full-screen'}[ux]
   addToScreen([{id:uid(),type:'button',label:'취소하기',action:'notify',overlay:{type}}])
   return
  }
  commit({...p,ux,selectedScreen:target.id},'취소 방식 변경')
  setScreen(target.id);setSel(button.id);go('editor');notify('취소 동작을 적용했어요')
 }
 async function onImport(f:File){
  try{
   const imported=requireMobileProject(readBackup(await f.text()))
   open({...imported,id:uid(),updated:Date.now()})
   notify(linkWarnings(imported).length?'사본으로 열었어요. 설정에서 화면 연결을 확인하세요.':'사본으로 불러왔어요')
  }catch(e){notify(e instanceof Error?e.message:'UI PICK 프로젝트 JSON을 확인해 주세요.')}
 }
 useEffect(()=>()=>projectClosed(p.id),[p.id])
 useEffect(()=>{if(init.blocked){setSaved(false);return}
   const ok=saveList(list)
   if(ok){store('active',list[0]?p.id:'');projectSaved(p)}
   setSaved(ok)
 },[list,id])
 useEffect(()=>{if(init.message)notify(init.message)},[])
 useEffect(()=>{
  if(!saved&&view!=='loading')notify('자동 저장이 어려워요. 창을 닫기 전에 내보내기에서 프로젝트 JSON을 보관하세요.')
 },[saved,view])
 useEffect(()=>{store('favorites',fav)},[fav])
 useEffect(()=>{document.documentElement.dataset.theme=dark?'dark':'light';document.documentElement.dataset.motion=motion?'on':'off';store('dark',dark);store('motion',motion)},[dark,motion])
 useEffect(()=>{
  if(view!=='loading')return
  const timer=setTimeout(()=>go('editor'),380);return ()=>clearTimeout(timer)
 },[view])
 useEffect(()=>{
  const outside=(e:MouseEvent)=>{if(!(e.target as HTMLElement).closest('.u-menu-wrap'))setMenu(false)}
  const key=(e:KeyboardEvent)=>{if(e.key==='Escape')setMenu(false)}
  document.addEventListener('click',outside);document.addEventListener('keydown',key)
  return()=>{document.removeEventListener('click',outside);document.removeEventListener('keydown',key)}
 },[])
 const isHome=view==='review'||view==='home'||view==='projects'||view==='loading'||(!list.length&&['compare','library','screens'].includes(view))
 const nav=(v:View,title:string,I:any)=><button key={v} aria-current={view===v||v==='editor'&&view==='review'?'page':undefined} className={view===v||v==='editor'&&view==='review'||v==='screens'&&view==='pick'||v==='editor'&&view==='styles'||v==='library'&&view==='compare'?'on':''} onClick={()=>{if(v==='editor'&&view==='review')return;if(v==='editor'&&!list.length)blank();else go(v)}}><I size={17}/>{title}</button>
 const back=()=>go('editor')
 const contentView=view==='export'?exportFrom:view
 const planning=()=>{setDraft(undefined);setMenu(false);setModal('planning')}
 const routes=()=>{setMenu(false);setModal('routes')}
 const [webChat,toggleWebChat]=useState(true)
 const canUndo=undo.current.length>0,canRedo=redo.current.length>0
 const upgrade=useMemo(()=>list.length&&!p.composed?upgradeKind(p):undefined,[p])
 const needsName=useMemo(()=>!p.composed&&oldPlaceholder(p),[p])
 const designAgain=()=>{
  const fields=sourceFields(originalText(p),p.attachments||[])
  const base=newDesign(withTargets({...makeProject(fields.idea),...fields},platforms(p)))
  setMenu(false);setAutoPlan(false);setPlanBrief(p.composed?.prompt||'');setDraft({...base,activeSurface:p.activeSurface});setModal('compose')
 }
 const redoDraft=()=>{
  const plan=localPlan(p)
  const fresh=newPlan({...p,id:uid(),updated:Date.now(),revision:1,history:[],report:undefined},plan)
  open(fresh,webActive?'editor':'screens')
  notify('새 프로젝트에 만들었어요. 원본은 내 프로젝트에 남아 있어요.')
 }
 return <Regenerate.Provider value={!hasServer||shared?undefined:designAgain}>
  <header className={'u-bar studio-header'+(!isHome?' has-project':'')}>
   <button onClick={()=>go('home')} aria-label="UI PICK 홈"><Brand/></button>
   <nav className="u-nav" aria-label="메인 메뉴">
    {nav('home','새 프로젝트',Plus)}{nav('editor','편집기',Desk)}
    {nav('library','디자인 모음',Grid2X2)}{nav('projects','내 프로젝트',FolderOpen)}
   </nav>
   <div className="u-util">
    {isHome&&!hasServer&&<span className="sl-mode"><span/>기기 모드</span>}
    {view==='projects'&&<button className="btn small" onClick={()=>setModal('versions')}>버전 복원</button>}
    {!isHome&&<span className="u-save" title="이 브라우저에만 저장됩니다"><CircleCheck size={15}/>{saved?'이 기기에 저장됨':'임시 작업'}</span>}
    <button className="icon-btn" title={dark?'라이트 모드':'다크 모드'} onClick={()=>setDark(!dark)}>{dark?<Sun size={19}/>:<Moon size={19}/>}</button>
    <button className="icon-btn u-settings" title="설정" onClick={()=>setModal('settings')}><Settings2 size={19}/></button>
    {!isHome&&<button className="btn primary u-export" onClick={()=>go(view==='export'?exportFrom:'export')}>{view==='export'?<><ArrowLeft size={16}/>{exportFrom==='editor'?'편집기로':'돌아가기'}</>:<><FileCode2 size={17}/>내보내기</>}</button>}
   </div>
  </header>
  {!isHome&&<div className="project-nav">
   <div className="u-menu-wrap">
    <button className="u-current" title={p.name+' · 프로젝트 메뉴'} onClick={()=>setMenu(!menu)} aria-expanded={menu}><span className="u-top-name">{p.name}</span><ChevronDown size={15}/></button>
    {menu&&<div className="u-menu">
     <button onClick={()=>{setMenu(false);setModal('versions')}}><CloudCheck/>버전 저장·복원</button>
     <button onClick={()=>{setMenu(false);setModal('versions')}}><CloudCheck/>버전 저장·복원</button>
     <button onClick={()=>go('home')}><Plus/>새 프로젝트</button><button onClick={()=>go('projects')}><FolderOpen/>내 프로젝트</button>
     {hasServer&&!shared&&<button onClick={designAgain}><PanelsTopLeft/>AI로 새 시안 만들기</button>}
     <button onClick={()=>{setMenu(false);setModal('naming')}}><PenLine/>이름 추천</button>
     <button onClick={()=>{setMenu(false);setModal('character')}}><Smile/>캐릭터 만들기</button>
     {upgrade&&<button onClick={redoDraft}><PanelsTopLeft/>새 화면 구성 만들기</button>}
     <button onClick={()=>{setMenu(false);setDraft(undefined);setModal('planning')}}><ListChecks/>기획과 디자인 취향</button>
     <button onClick={()=>{setMenu(false);setModal('routes')}}><Route/>전체 흐름도</button>
     {webActive?<button onClick={()=>{setMenu(false);setModal('web-brief')}}><ClipboardList/>기획 원문과 첨부</button>:<button onClick={()=>go('plan')}><ClipboardList/>기획 및 운영 규칙</button>}
     <h4>샘플로 새로 시작</h4>
     {samples.map(k=><button key={k} onClick={()=>sample(k)}><img src={art(k)} alt=""/>{content[k].title}</button>)}
     <h4>환경</h4><button onClick={()=>{setMenu(false);setModal('settings')}}><Settings2/>설정</button>
    </div>}
   </div>
   <div className="project-tabs">
    <button aria-label={webActive?'웹 편집':'디자인 편집'} className={view==='editor'?'active':''} onClick={back}><PanelsTopLeft/><span><span className="dr-nav-detail">{webActive?'웹':'디자인'} </span>편집</span></button>
    {!webActive&&<button aria-label="앱 화면" className={view==='pick'||view==='screens'?'active':''} onClick={()=>go('screens')}><Smartphone/><span><span className="dr-nav-detail">앱 </span>화면</span></button>}
    <button aria-label="화면 흐름도" onClick={routes} title="전체 흐름도 열기"><GitFork/><span><span className="dr-nav-detail">화면 </span>흐름도</span></button>
    {!webActive&&<button aria-label="가상 테스트" className={view==='simulation'?'active':''} onClick={()=>go('simulation')}><Play/><span><span className="dr-nav-detail">가상 </span>테스트</span></button>}
    {!webActive&&<button className={modal==='check'?'active':''} aria-haspopup="dialog" onClick={()=>{setMenu(false);setModal('check')}}><ShieldCheck/>점검</button>}
    <button aria-label="기획과 취향" onClick={planning}><ListChecks/><span>기획<span className="dr-nav-detail">과 취향</span></span></button>
   </div>
  </div>}
  {dismissed!==p.id&&(upgrade||needsName)&&(view==='editor'||view==='screens')&&<div className="nm-rescue">
    {upgrade?<><span>{upgrade==='quest'?'미션부터 성장 기록까지':'기획에 맞는 다음 화면을 만들어요'}<small>원본은 그대로 보관해요.</small></span>
      <button className="btn small primary" onClick={redoDraft}>{upgrade==='quest'?'미션 화면 만들기':'새 구성 만들기'}</button></>:
      <><span>추천 이름 ‘{proposedName(p)}’<small>시작 화면과 홈에 함께 적용해요.</small></span>
      <button className="btn small primary" onClick={()=>rename(p,proposedName(p))}>이름 적용</button>
      <button className="btn small" onClick={()=>setModal('naming')}>다른 이름</button></>}
    <button className="icon-btn" aria-label="추천 안내 닫기" onClick={()=>dismiss(p.id)}><X size={16}/></button>
  </div>}
  <div key={contentView+(contentView!=='projects'&&list.length?p.id:'')} className="u-screen" onClickCapture={e=>{if(toast&&!(e.target instanceof HTMLInputElement))setToast('')}}>
   {view==='review'&&draft&&<DraftRoom p={draft} onBrief={setIdea} back={(text)=>{setDraft(undefined);setIdea(text);go('home')}} apply={next=>{setDraft(undefined);open(next);resetBrief()}}/>}
   {view==='home'&&<Home files={files} setFiles={setFiles} targets={targets} setTargets={setTargets} blank={blank} start={design} plan={()=>{setDraft(prepare());setModal('planning')}} sample={sample} projects={list.filter(x=>x.history.length||!x.sample)} open={x=>open(x)} all={()=>go('projects')} idea={idea} setIdea={setIdea}/>}
   {view==='projects'&&<Projects projects={list} rename={rename} open={x=>open(x)} copy={x=>open(summarize({...x,id:uid(),revision:1,name:x.name+' 사본',updated:Date.now()}))} remove={removeProject} restore={restoreProject} reset={resetProject} onImport={onImport} onNew={()=>go('home')}/>}
   {view==='loading'&&<div className="u-load" role="status"><img src={art('other')} alt=""/><h2>앱 화면을 만들고 있어요</h2><span className="u-sub">이 기기에서 만드는 미리보기</span><i className="u-load-line"/></div>}
   {view==='plan'&&<Plan project={p} commit={commit} onNext={()=>go('styles')} onBack={()=>{setIdea(originalText(p));setFiles(p.attachments||[]);setTargets(platforms(p));go('home')}}/>}
   {view==='styles'&&<Styles p={p} commit={commit} onClose={back}/>}
   {(contentView==='screens'||contentView==='pick')&&<Studio p={p} hidden={view==='export'} notify={notify} mode={contentView} update={commit} undo={()=>revert()} redo={()=>revert(true)} canUndo={canUndo} canRedo={canRedo} back={()=>go(list.length?'editor':'home')} edit={id=>{if(!list.length)open({...p,selectedScreen:id});else{page(id);go('editor')}}} use={(next,all)=>{
    if(!list.length)open(summarize(next))
    else{commit(next,all?'앱 화면 전체 연결':'앱 화면 디자인 적용');go('editor')}
    setScreen(next.selectedScreen!);setSel('');notify(all?'앱 화면을 연결했어요. 실행을 눌러 보세요.':'화면을 적용했어요.')
   }}/>}
   {view==='library'&&<Library project={p} replacing={replacing?.pattern} onApply={place} onApplyMany={placeMany} onCompare={()=>go('compare')} favorites={fav} onFavorite={toggleFav}/>}
   {view==='compare'&&<Compare project={p} onBack={()=>go('library')} onApply={applyCancel}/>}
   {view==='editor'&&webActive&&<WebEditor chat={webChat} onChat={toggleWebChat} planning={planning} p={p} commit={commit} copyProject={next=>open(next)} go={go} focusSection={focusSection} notify={notify} canUndo={canUndo} canRedo={canRedo} revert={revert}/>}
   {view==='editor'&&!webActive&&<Editor request={modal==='locate'?modal:undefined} handled={()=>setModal('')} planning={planning} pending={pending?.el} clearPending={()=>setPending(undefined)} p={p} copyProject={next=>open(next)} commit={pending?.ranked?(next,reason)=>commit(next,reason,true):commit} screen={current} page={page} sel={sel} select={setSel} canUndo={canUndo} canRedo={canRedo} revert={revert} favorites={fav} toggleFav={toggleFav} notify={notify} go={go}/>}
   {view==='simulation'&&<Simulation project={p} commit={commit} onLocate={(sid,eid)=>{page(sid);setSel(eid);back()}} onSample={()=>sample('pet',true)}/>}
   {view==='export'&&<Export project={p} onBack={()=>go(exportFrom)}/>}
   {modal==='versions'&&<Versions current={isHome?undefined:p} close={()=>setModal('')} open={x=>{setModal('');open({...x,id:uid(),updated:Date.now()})}} apply={x=>{commit(x,'버전 부분 복원');setModal('');go('editor')}}/>}
  </div>
  {toast&&<div role="status" className="u-toast">{toast.endsWith('잠금 해제 완료')?<Unlock size={18}/>:toast.startsWith('잠긴 요소')||toast.endsWith('잠금 완료')?<Lock size={18}/>:<CheckCircle2 size={18}/>}{toast}</div>}
  {modal==='compose'&&draft&&<Composer auto={autoPlan} p={draft} planBrief={planBrief} initial={shared?.project===draft?shared.composition:undefined} close={()=>{setRouted(false);if(routed)setModal('local');else{setModal('');setDraft(undefined)}}} apply={next=>{
    setRouted(false);setDraft(undefined);open(next);resetBrief()
  }}/>}
  {modal==='alternatives'&&p.composed&&<Choices p={p} draft={p.composed} close={()=>setModal('')} apply={next=>{
    commit(next,'다른 디자인 시안 적용');setScreen(next.selectedScreen||next.screens[0].id);setSel('');setModal('')
  }}/>}
  {modal==='local'&&draft&&<Choices p={draft} draft={{design:localComposition(draft.idea,draft.surface),index:0,origin:'local'}} close={()=>{setModal('');setDraft(undefined)}} apply={next=>{
    setDraft(undefined);open(next);resetBrief()
  }}/>}
  {modal==='planning'&&<Planner p={draft||p} existing={!draft} close={()=>{setModal('');setDraft(undefined)}} save={(plan,taste,measured,generate)=>{
    if(draft&&generate){
      const style=taste?'스타일 '+[taste.color,taste.font,taste.structure,'모서리 '+taste.radius,'간격 '+taste.spacing,taste.motion].join(', '):''
      setAutoPlan(false);setPlanBrief(designBrief(draft,plan.items,style));setModal('compose');return
    }
    if(draft&&prefersComposition(draft.idea)){setModal('local');return}
    const built=draft?newPlan(draft,plan):replan(p,plan)
    const next=taste?applyTaste(draft?setLook(built,'Minimal'):built,taste):built
    if(draft){
      const normalized=normalizeProject(next)
      if(measured)recommendationApplied(normalized)
      setDraft(undefined);setModal('');resetBrief()
      undo.current=[];redo.current=[];last.current={reason:'',at:0}
      setPending(undefined);setId(normalized.id);setScreen(normalized.selectedScreen!);setSel('')
      setList(old=>[normalized,...old]);go('loading')
    }else{
      commit(next,'기획과 디자인 취향 반영',measured);go('editor');notify('기획을 반영했어요. 기존 편집은 유지했어요.')
    }
  }}/>}
  {modal==='naming'&&<Naming p={p} close={()=>setModal('')} save={name=>rename(p,name)}/>}
  {modal==='character'&&<CharacterEditor p={p} close={()=>setModal('')} commit={commit}/>}
  {modal==='check'&&<GapHub p={p} screen={current} commit={commit} undo={()=>revert()}
   locate={(sid,eid)=>{page(sid);setSel(eid);go('editor');setModal('locate')}}
   dialog={{close:()=>setModal(''),actions:<div className="dr-check-tools">
    <button onClick={()=>setModal('consistency')}><CheckCheck/>디자인 일관성 검사<ChevronRight/></button>
    <button onClick={routes}><GitFork/>화면 연결 점검<ChevronRight/></button>
   </div>}}/>}
  {modal==='consistency'&&<Consistency p={p} commit={commit} close={()=>setModal('')}/>}
  {modal==='routes'&&<Routes p={p} close={()=>setModal('')} commit={commit} edit={(surface,sid)=>{
    setList(old=>old.map(x=>x.id===p.id?normalizeProject(surface==='web'&&x.web?
      {...x,activeSurface:'web',web:{...x.web,selectedPage:sid}}:{...x,activeSurface:'app',selectedScreen:sid}):x))
    if(surface==='app')setScreen(sid)
    setSel('');setPending(undefined);go('editor')
  }}/>}
  {modal==='web-brief'&&<WebBrief p={p} close={()=>setModal('')} save={next=>{commit(next,'기획 자료 변경');setModal('');notify('기획 자료를 저장했어요')}}/>}
  {modal==='settings'&&<Dialog title="환경 설정" close={()=>setModal('')}>
    <p>{!hasServer?'오프라인 시연판에서는 기기 안의 규칙과 샘플만 사용해요.':'시안 생성과 기획, 추천에서 직접 전송을 승인한 내용만 AI가 처리해요. 카메라 미리보기는 기기 안에서만 작동해요.'}</p>
    {teamServer&&<p>AI 요청은 팀 서버를 거쳐 처리돼요. 프로젝트와 개인 취향은 이 브라우저에 저장돼요. 같은 브라우저 프로필을 쓰는 사람도 열 수 있으니 각자 개인 프로필을 사용해 주세요.</p>}
    <div className="u-row"><strong>다크 모드</strong><Switch label="다크 모드" checked={dark} onChange={()=>setDark(!dark)}/></div>
    <div className="u-row"><strong>화면 애니메이션</strong><Switch label="화면 애니메이션" checked={motion} onChange={()=>setMotion(!motion)}/></div>
    <div className="u-row"><div><strong>{saved?'브라우저에 자동 저장 중':'현재 창에서만 작업 중'}</strong><p>다른 기기에서 이어서 작업하려면 ‘내보내기’에서 ‘다시 편집할 파일 저장’을 선택하세요.</p></div></div>
    {list.length>0&&<details className="u-check"><summary>설계 버전 {p.revision} · 연결 확인 {linkWarnings(p).length}건</summary>
     {linkWarnings(p).map((x,i)=><p key={i}>{x}</p>)}<p>요구사항 {p.requirements?.length}개 · 연결 동작 {p.graph?.length}개</p>
    </details>}
    <button className="btn" onClick={()=>go('projects')}><FolderOpen size={16}/>내 프로젝트 관리</button>
    {teamServer&&<form className="u-row" action="/team/logout" method="post">
     <div><strong>팀 접속</strong><p>로그아웃해도 이 브라우저에 저장한 프로젝트와 취향은 남아요.</p></div>
     <button type="submit" className="btn" style={{flexShrink:0}}><LogOut size={16} aria-hidden/>로그아웃</button>
    </form>}
  </Dialog>}
 </Regenerate.Provider>
}
// Non-local HTTP cannot protect a brief or provide the secure-context APIs
// used by the editor. Do not mount any project or credential entry on it.
createRoot(document.getElementById('root')!).render(insecureSite?
 <main className="home"><section className="home-hero"><div className="home-inner">
  <Brand/><h1>HTTPS 팀 주소로 열어 주세요</h1>
  <p>팀에서 받은 https:// 주소를 확인해 주세요. 이 페이지에서는 아이디어와 로그인 정보를 입력하지 마세요.</p>
 </div></section></main>:<App/>)
