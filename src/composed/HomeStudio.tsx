import {commission,needsPicture,useDrawingOnly,subjectsFor,withArt,type Painting} from './Commission'
import {originalSlot,skipInvalid,visualRequest} from './VisualRequest'
import {generationHints} from './taste'
import {apiFetch,teamServer} from '../ai/connection'
import {useEffect,useRef,useState} from 'react'
import {ArrowRight,Check,LoaderCircle,Monitor,Smartphone} from 'lucide-react'
import {Dialog} from '../Home'
import type {Project} from '../types'
import {TabSummary} from './AppNavigation'
import {Choices} from './Choices'
import {buildComposition} from './generate'
import {validDesign,validComposition,type Composition,type Page,type Plan,type Variant} from './schema'
import {overlap,outlineStyle,avoid} from './distinct'
import {recovery,recoveryLabel,type Attempt} from './recovery'
import './home-studio.css'

type Props={project:Project;brief:string;plan:Plan;apply:(p:Project)=>void;revise:()=>void;close:()=>void
 status:{vision?:boolean;printArt?:boolean;plates?:boolean;plates_max_krw?:number;token:string;model:string;remaining_krw:number;detail_max_krw?:number;taste?:boolean;adaptive?:boolean};message:(code:string)=>string}
type Choice={sourceIndex:number;home:Variant;direction:number;web:boolean;pages:Map<number,Page>}

// The anchor can be in the middle. Never request it again, including on retry.
function nextPages(count:number,pages:Map<number,Page>){
 let offset=0
 while(pages.has(offset))offset++
 const batch=offset+1<count&&!pages.has(offset+1)?2:1
 return {offset,batch}
}

export function HomeStudio({project,brief,plan,apply,close,revise,status,message}:Props){
 const [homes,setHomes]=useState<Variant[]>([])
 const [choice,select]=useState<Choice>()
 const [gallery,open]=useState(false)
 const [amount,amountTo]=useState(3)
 const [loading,describe]=useState('')
 const [issue,report]=useState('')
 const [elapsed,tick]=useState(0)
 const controller=useRef<AbortController|undefined>(undefined)
 const money=useRef(status.remaining_krw)
 const [illustrate,setIllustrate]=useState(false)
 const [works,setWorks]=useState<Painting[]>()
 const requested=useRef(false)
 const omitted=useRef(new Set<number>())
 // Keep completed work in the planning session, not in the transient gallery.
 // A slot refers to the original brief, including any gaps in the gallery.
 const completed=useRef(new Map<number,Map<number,Page>>())
 const pausedExtra=useRef(0)
 const [artNote,note]=useState('')
 const routes=plan.screens.map(s=>s.name),total=routes.length
 const at=Math.max(0,routes.indexOf('홈'))
 const anchor=routes[at]==='홈'?'홈':'대표 화면'
 const singlePass=!!status.vision&&!!plan.sketches?.some(s=>s.beat)
 const subjects=anchor==='홈'&&status.plates&&project.surface!=='web'?subjectsFor(plan,brief,amount):undefined
 const canPaint=!!subjects&&!!status.plates_max_krw&&money.current>=status.plates_max_krw+amount*(status.detail_max_krw||0)
 const ceiling=status.detail_max_krw||0
 const working=!!loading
 const draft=(variants:Variant[]):Composition=>({design:{name:plan.name,variants},index:0,origin:'ai',model:status.model,prompt:brief,outline:plan})
 useEffect(()=>()=>controller.current?.abort(),[])
 useEffect(()=>{
  if(!working)return
  const started=Date.now()
  const interval=setInterval(()=>tick(Math.floor((Date.now()-started)/1000)),500)
  return ()=>clearInterval(interval)
 },[working])
 function stop(){
  controller.current?.abort()
  controller.current=undefined
  describe('')
 }
 function leave(){stop();close()}
 function returnToPlan(){amountTo(3);open(false);report('')}
 async function run(chosen?:Choice){
  if(controller.current)return
  const ctl=controller.current=new AbortController()
  report('');tick(0);open(false)
  const list=homes.slice()
  let state=chosen
  let attempt:Attempt|undefined
  let narrow=false
  try{
   let art=works
   if(!state&&illustrate&&canPaint&&subjects&&!requested.current&&!list.length){
    requested.current=true
    describe('프로젝트에 어울리는 원화를 그리고 있어요')
    const paint=new AbortController()
    const stopArt=()=>paint.abort()
    ctl.signal.addEventListener('abort',stopArt,{once:true})
    const timer=setTimeout(stopArt,193000)
    try{
     art=await commission(project.id,status.token,subjects,paint.signal,n=>money.current=n,useDrawingOnly(brief))
     if(ctl.signal.aborted)return
     setWorks(art)
    }catch(error){
     const reason=error instanceof Error?error.message:''
     const detail=reason==='organization_verification'?'OpenAI 조직 인증이 필요해요.':
      reason==='image_permission'?'프로젝트 키에 이미지 요청 권한이 없어요.':
      reason==='image_model'?'이 프로젝트에서 이미지 모델을 사용할 수 없어요.':
      reason==='auth'?'이미지 요청 인증을 확인할 수 없어요.':'전용 원화를 받지 못했어요.'
     if(ctl===controller.current)note(detail+' 설계 AI가 벡터 그림으로 계속 만들어요.')
    }finally{
     clearTimeout(timer)
     ctl.signal.removeEventListener('abort',stopArt)
    }
   }
   while(!ctl.signal.aborted){
    if(state&&state.pages.size===total){
     const result=draft([{...state.home,pages:routes.map((_,i)=>state!.pages.get(i)!)}])
     if(!validComposition(result)){report(message('target'));return}
     const next=buildComposition(project,result)
     apply({...next,activeSurface:state.web?'web':'app'})
     return
    }
    const slot=list.length+omitted.current.size
    if(!state&&(slot>=amount||(slot>=3&&list.length>0))){
     if(list.length)open(true)
     else report('완성된 시안이 없어요. 추가 요청은 멈췄어요.')
     return
    }
    if(money.current<ceiling){report(message('budget'));return}
    const {offset,batch:width}=state?nextPages(total,state.pages):{offset:at,batch:1}
    const batch=narrow?1:width
    const direction=state?state.direction:slot%3
    const titles=routes.slice(offset,offset+batch)
    describe(recoveryLabel(attempt)+(state?titles.join(' · ')+' 만드는 중':anchor+' 시안 '+(slot+1)+' / '+Math.max(3,Math.min(amount,slot+1))+' 디자인 중'))
    const skip=attempt?.avoid?[attempt.avoid]:[]
    const timer=setTimeout(()=>ctl.abort(),198000)
    let data,ok=false
    try{
     const response=await apiFetch('/api/compose',{method:'POST',signal:ctl.signal,
      headers:{'X-UI-Pick':status.token,'Content-Type':'application/json'},
      body:await visualRequest({...generationHints(project.surface==='web',status.taste),text:brief,project_id:project.id,surface:project.surface||'app',consent:true,
       detailed:true,phase:'render',homeFirst:true,adaptive:true,outline:plan,offset,batch,direction,galleryIndex:state?(state.home.canvas?state.sourceIndex:undefined):slot,
       ...(!state&&status.printArt&&plan.sketches?.[slot]?.art&&!art?{printArt:true}:{}),
       projectPalette:!state&&needsPicture(plan.sketches?.[slot]?.art)?art?.[slot]?.palette:undefined,
       avoid:state?[]:[...avoid(list),...skip].slice(-12),continuity:state?outlineStyle(state.home):'',
       ...(attempt?{repair:attempt.pass,problem:attempt.reason}:{})},!state&&anchor==='홈'&&status.vision,plan,slot,art)})
     ok=response.ok
     data=response.status===413?{error:'size'}:await response.json()
    }finally{clearTimeout(timer)}
    if(ctl.signal.aborted)return
    money.current=typeof data.remaining_krw==='number'?data.remaining_krw:money.current-(data.cost_krw??ceiling)
    const result=data.design
    let failure=!ok||data.source!=='ai'||data.mode!=='ai'?data.error||'network':validDesign(result,routes,1)?'':'schema'
    const variant:Variant|undefined=failure?undefined:withArt(result.variants[0],!state?art?.[slot]:undefined)
    if(variant){
     if(variant.pages.length!==batch||variant.pages.some((p,i)=>p.name!==titles[i]))failure='missing_flow'
     else if(!state&&list.some(other=>overlap(other,variant)))failure='repeat'
    }
    if(failure||!variant){
     if(!state&&singlePass&&ok&&skipInvalid(failure)){
      omitted.current.add(slot)
      attempt=undefined
      continue
     }
     const retry=recovery(singlePass?false:status.adaptive,failure,attempt,failure==='repeat'?outlineStyle(variant):undefined)
     if(!retry){
      report(failure==='repeat'?'다른 시안과 너무 비슷해요. 완성된 안을 먼저 보거나 새 구성을 요청해 보세요.':message(failure))
      return
     }
     attempt=retry;narrow=true;continue
    }
    attempt=undefined
    if(state){
     const pages=new Map(state.pages)
     variant.pages.forEach((page,i)=>pages.set(offset+i,page))
     completed.current.set(state.sourceIndex,pages)
     state={...state,pages}
     select(state)
    }else{
     list.push(variant)
     setHomes(list.slice())
    }
   }
  }catch{
   if(ctl===controller.current)report(message(ctl.signal.aborted?'timeout':'network'))
  }finally{
   if(ctl===controller.current){controller.current=undefined;describe('')}
  }
 }
 function pick(home:Variant,i:number,web:boolean){
  const sourceIndex=originalSlot(i,omitted.current)
  const pages=completed.current.get(sourceIndex)??new Map([[at,home.pages[0]]])
  const start={home,sourceIndex,direction:sourceIndex%3,web,pages}
  select(start);amountTo(3)
  void run(start)
 }
 if(gallery&&homes.length&&!working)return <Choices omitted={omitted.current} art={works} note={artNote||undefined} p={project} draft={draft(homes)} homePick={pick} apply={apply}
  homeSession={{append:v=>setHomes(previous=>[...previous,v]),paused:pausedExtra.current,
   remember:n=>{pausedExtra.current=n},balance:n=>{money.current=n}}}
  close={returnToPlan} initialExtra={Math.max(0,amount-Math.max(3,homes.length+omitted.current.size))} revise={returnToPlan}/>
 const done=choice?choice.pages.size:homes.length
 return <Dialog title={working?(choice?'선택한 디자인으로 만들고 있어요':anchor+'부터 디자인하고 있어요'):choice?'남은 화면 만들기':'이 화면들로 만들까요?'} width={610} close={working?stop:leave}>
  <section className="co-compose home-studio">
   <div className="co-summary">{project.surface==='web'?<Monitor size={17}/>:<Smartphone size={17}/>}{plan.name}<span>· {total}개 화면</span></div>
   {working?<div className="co-wait" role="status">
    <LoaderCircle size={32}/><b>{loading} · {elapsed}초</b>
    {!works&&!choice&&status.printArt&&homes.some(h=>h.pages[0].blocks.some(b=>b.plane?.artwork))&&
     <div className="art-strip" aria-label="직접 그린 시안별 원화">{homes.map((h,i)=>{
      const painting=h.pages[0].blocks.find(b=>b.plane?.artwork)?.plane?.artwork
      return painting?<img key={i} src={painting} alt=""/>:null
     })}</div>}
    {!!works&&!choice&&<div className="art-strip" aria-label="이번 프로젝트 전용 원화">{works.slice(0,amount).map((w,i)=>needsPicture(plan.sketches?.[i]?.art)&&<img src={w.image} key={i} alt=""/>)}</div>}
    {artNote&&<small>{artNote}</small>}
    <progress aria-label="제작 진행률" value={choice?done:done+omitted.current.size} max={choice?total:Math.max(3,done+omitted.current.size)}/>
    <small>{choice?choice.home.title+' · '+done+'개 화면 완성':anchor+'을 고르면 나머지 화면도 같은 디자인으로 만들어요.'}</small>
    <button className="btn" onClick={stop}>여기서 멈추기</button>
   </div>:<div className="co-plan">
    <strong>{choice?choice.home.title:anchor+'을 먼저 고르고, 나머지는 한 번에 만들어요.'}</strong>
    {!!plan.tabs?.length&&<TabSummary tabs={plan.tabs}/>}
    <ol>{plan.screens.map(({name,goal},i)=><li key={name} data-feature={at===i||undefined}>
     <b>{name}{choice?.pages.has(i)?<Check size={15}/>:at===i&&<em>먼저 디자인</em>}</b><small>{goal}</small>
    </li>)}</ol>
    {!choice&&!homes.length&&<>
     <details><summary>디자인 방향 미리 보기</summary>{(plan.studies?.slice(0,amount)??plan.directions).map(d=><p key={d}>{d}</p>)}</details>
     <div className="co-amount"><strong>{anchor} 시안 수</strong>
      {teamServer?<span>3개</span>:<div role="group" aria-label="받아볼 시안 수">{[3,6,9].map(n=><button type="button" key={n} aria-pressed={n===amount} onClick={()=>amountTo(n)}>{n}개</button>)}</div>}
     </div>
     {canPaint&&!requested.current&&<label className="co-detail project-commission">
      <input type="checkbox" checked={illustrate} onChange={e=>setIllustrate(e.target.checked)}/>
      <span><b>이 앱만의 원화 만들기</b><small>AI가 정한 장면 설명 9개를 OpenAI에 보내 그림 한 세트를 만들어요. 유료 이미지 요청은 한 번만 해요.</small></span>
     </label>}
     {anchor==='홈'&&status.vision&&plan.sketches?.some(s=>s.beat&&(s.asset||illustrate))&&<small>OpenAI가 시안마다 내장 그림이나 새로 만든 원화 한 장을 작게 받아 화면을 설계해요. 개인 사진은 보내지 않아요.</small>}
     {requested.current&&!works&&<small>{artNote||'원화 요청은 반복하지 않아요. 설계 AI가 직접 그림을 그려요.'}</small>}
     <small>{amount>3?'먼저 3개를 보여주고 나머지는 차례대로 추가해요. ':''}{singlePass?'한 번씩만 요청해요. 문제가 생기면 완성된 시안을 먼저 확인할 수 있어요.':'응답이 끊기거나 구성이 겹치면 해당 부분만 최대 두 번 다시 요청해요.'}</small>
    </>}
    {issue&&<p role="alert">{issue}</p>}
    {homes.length>0&&<button className="btn" onClick={()=>{amountTo(3);open(true)}}>{choice?'다른 홈 선택':'완성된 '+anchor+' '+homes.length+'개 보기'}</button>}
    <footer><button className="btn" onClick={revise}>요청 다시 쓰기</button>
     <button className="btn primary" disabled={!choice&&!done&&omitted.current.size>=amount} onClick={()=>void run(choice)}>{done?'이어서 제작':anchor+' 시안 만들기'}<ArrowRight size={16}/></button></footer>
   </div>}
  </section>
 </Dialog>
}
