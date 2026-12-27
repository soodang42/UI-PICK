import {generationHints} from './taste'
import {useEffect,useRef,useState} from 'react'
import {ArrowRight,LoaderCircle,Monitor,MonitorSmartphone,ShieldCheck,Smartphone} from 'lucide-react'
import {Dialog} from '../Home'
import {originalText,requestSizeMessage} from '../intake/model'
import {projectClosed,recommendationRequested} from '../ai/session'
import {apiFetch,hasServer,localLink,teamConnectionError,teamNotice,teamServer} from '../ai/connection'
import type {Project} from '../types'
import {validComposition,validDesign,type Composition,type Design,type Plan} from './schema'
import {localComposition} from './local'
import {Choices} from './Choices'
import {HomeStudio} from './HomeStudio'

import {recovery,recoveryLabel,type Attempt} from './recovery'
import {overlap,avoid,outlineStyle} from './distinct'
type Work={plan:Plan;offset:number;design?:Design;cost:number;batch:number;independent?:boolean}
type Status={vision?:boolean;freeCanvas?:boolean;homeFirst?:boolean;taste?:boolean;adaptive?:boolean;explore?:boolean;staged?:boolean;independent?:boolean;available:boolean;token:string;model:string;compose:boolean;compose_max_krw:number;detail_max_krw?:number;remaining_krw:number}
// A direction may require smaller batches after a provider output limit. Keep
// all successful pages and resume the first direction with the fewest pages.
function progressFor(work:Work){
 const total=work.plan.screens.length
 const counts=work.independent?[0,1,2].map(i=>work.design?.variants[i]?.pages.length??0):[work.offset]
 const rounds=counts.reduce((n,done)=>n+Math.ceil((total-done)/work.batch),0)
 return {rounds,direction:counts.indexOf(Math.min(...counts)),done:counts.reduce((a,b)=>a+b,0),max:total*counts.length}
}
const messages:Record<string,string>={
 size:requestSizeMessage,
 missing_flow:'AI가 화면별 사용 순서를 완성하지 못했어요. 작성한 내용은 그대로 남아 있어요.',
 missing_layout:'AI가 요청한 세부 구성을 완성하지 못했어요. 기존 요청으로 다시 시도할 수 있어요.',
 budget:'지금은 AI 제작을 이용할 수 없어요. 잠시 후 다시 시도해 주세요.',missing_key:'서버에 AI 키가 연결되지 않았어요.',quota:'AI 사용 한도에 도달했어요.',
 auth:'AI 키 설정을 확인해 주세요.',timeout:'응답을 기다리다 시간이 초과됐어요.',network:'AI 서버와 연결할 수 없어요.',
 invalid_input:'개인정보나 코드가 포함됐는지 확인하고, 공개할 수 있는 문장만 선택해 주세요.',
 output_limit:'시안이 길어져 끝까지 받지 못했어요. 입력한 내용은 유지했어요. 같은 화면부터 다시 만들 수 있어요.',
 missing_camera:'생성된 시안에 요청한 카메라가 빠졌어요.',excluded_camera:'제외한 카메라가 시안에 포함됐어요.',
 target:'버튼과 화면이 올바르게 연결되지 않았어요.',repeat:'배치가 겹치는 시안이 있어요. 처음부터 다시 만들 때는 ‘세 시안을 각각 설계’를 선택해 보세요.',
 session:'서버가 다시 시작됐어요. 창을 닫고 다시 열어 주세요.',
 schema:'AI가 보낸 화면 구성을 안전하게 열 수 없어요.'
}
function serverMessage(code:string){return messages[code]||'완성된 시안을 받지 못했어요. 다시 시도해 주세요.'}
type Props={auto?:boolean;p:Project;close:()=>void;apply:(next:Project)=>void;initial?:Composition;planBrief?:string}
export function Composer({auto,p,close,apply,initial,planBrief}:Props){
 const [brief,edit]=useState(planBrief||originalText(p))
 const [status,connect]=useState<Status|null>()
 const started=useRef(false)
 const [working,busy]=useState(false)
 const [job,stage]=useState<Work>()
 const [amount,amountTo]=useState(3)
 const [progress,describe]=useState('')
 const checkpoint=job&&progressFor(job)
 const rounds=job&&checkpoint?checkpoint.rounds+(amount-3)*Math.ceil(job.plan.screens.length/3):1
 const [deep,setDeep]=useState(true)
 const detailed=deep&&status?.detail_max_krw!=null
 const ceiling=detailed?status!.detail_max_krw!:status?.compose_max_krw??0
 const [issue,report]=useState('')
 const [viewingFinished,viewFinished]=useState(false)
 const [elapsed,count]=useState(0)
 const [result,show]=useState<{draft:Composition;note?:string}|undefined>(initial?{draft:initial,note:'저장된 결과'}:undefined)
 const controller=useRef<AbortController|undefined>(undefined)
 const surface=p.surface||'app'
 const Icon=surface==='web'?Monitor:surface==='both'?MonitorSmartphone:Smartphone
 const n=brief.length
 const excerpt=brief.trim()
 useEffect(()=>{
  if(!hasServer||initial){connect(null);return}
  const ctl=new AbortController()
  const timeout=setTimeout(()=>ctl.abort(),5000)
  apiFetch('/api/status',{signal:ctl.signal}).then(r=>r.ok?r.json():null)
   .then(s=>connect(s?.compose&&s?.token?s:null)).catch(()=>connect(null)).finally(()=>clearTimeout(timeout))
  return ()=>{clearTimeout(timeout);ctl.abort();controller.current?.abort()}
 },[])
 useEffect(()=>{
  if(!working)return
  const start=Date.now()
  const timer=setInterval(()=>count(Math.floor((Date.now()-start)/1000)),500)
  return ()=>clearInterval(timer)
 },[working])
 useEffect(()=>{
  if(!auto||started.current||initial||!status?.available||!status.staged||!detailed||!excerpt||ceiling>status.remaining_krw)return
  started.current=true
  void create()
 },[status,auto])
 function leave(){
  controller.current?.abort()
  projectClosed(p.id)
  close()
 }
 async function create(){
  if(!status?.available||!excerpt||controller.current)return
  if(ceiling*rounds>status.remaining_krw){report(serverMessage('budget'));return}
  const ctl=controller.current=new AbortController()
  busy(true);report('');count(0);recommendationRequested(p.id,status.token)
  let timeout:ReturnType<typeof setTimeout>|undefined
  let current=job
  let cost=job?.cost||0,remaining=status.remaining_krw
  const staged=detailed&&status.staged
  let attempt:Attempt|undefined
  function repair(code:string,skip?:string){
   if(!current)return false
   const next=recovery(status?.adaptive,code,attempt,skip)
   if(!next)return false
   const narrower={...current,cost,batch:1}
   if(remaining<ceiling*progressFor(narrower).rounds){stage(narrower);return false}
   current=narrower;stage(current);attempt=next
   return true
  }
  try{
   do{
    const offset=current?.offset||0,plan=current?.plan
    const direction=current?.independent?progressFor(current).direction:undefined
    const label=direction===undefined?'3안':(direction+1)+'번째 시안'
    const total=plan?.screens.length||0,batch=current?.batch||3,end=Math.min(total,offset+batch)
    describe(!staged?'시안 설계 중':plan?recoveryLabel(attempt)+(offset+1)+'–'+end+' / '+total+' 화면 · '+label+' 제작 중':'필요한 기능과 화면 순서를 정하고 있어요')
    timeout=setTimeout(()=>ctl.abort(),detailed?198000:59000)
    const response=await apiFetch('/api/compose',{method:'POST',signal:ctl.signal,
     headers:{'X-UI-Pick':status.token,'Content-Type':'application/json'},
     body:JSON.stringify({...generationHints(surface==='web',status.taste),text:excerpt,project_id:p.id,surface,consent:true,...(detailed?{detailed:true}:{}),
      ...(staged?plan?{phase:'render',outline:plan,offset,batch,direction,...(status.adaptive?{adaptive:true}:{}),
       ...(attempt?{repair:attempt.pass,problem:attempt.reason}:{}),
       ...(status.explore&&direction!==undefined&&current?.design?{
        avoid:[...avoid(current.design.variants,direction),...(attempt?.avoid?[attempt.avoid]:[])].slice(-12),
        continuity:outlineStyle(current.design.variants[direction])}:{})}:{phase:'plan',...(status.homeFirst?{homeFirst:true,...(status.freeCanvas&&surface!=='web'?{freeCanvas:true,...(status.vision?{vision:true}:{})}:{})}:{})}:{})})})
    const data=response.status===413?{error:'size'}:await response.json()
    clearTimeout(timeout)
    if(ctl.signal.aborted)return
    remaining=typeof data.remaining_krw==='number'?data.remaining_krw:Math.max(0,remaining-(Number(data.cost_krw)||0))
    connect({...status,remaining_krw:remaining})
    cost+=Number(data.cost_krw)||0
    if(current)stage({...current,cost})
    if(!response.ok||data.mode!=='ai'||data.source!=='ai'||!data.design){
     if(repair(data.error))continue
     if(current&&data.error==='output_limit'&&batch>1)stage({...current,cost,batch:1})
     report(serverMessage(data.error||'schema'));return
    }
    if(staged&&!plan){
     if(!data.design.screens?.length){report(serverMessage('schema'));return}
     amountTo(3)
     const independent=!!(status.explore&&status.independent&&remaining>=3*ceiling*Math.ceil(data.design.screens.length/3))
     stage({plan:data.design,offset:0,batch:3,cost,independent});return
    }
    const part=data.design
    if(!validDesign(part,plan?.screens.map(s=>s.name),direction===undefined?3:1)){if(repair('schema'))continue;report(serverMessage('schema'));return}
    let design:Design=part
    if(plan){
     if(part.variants.some(v=>v.pages.length!==end-offset||v.pages.some((x,i)=>x.name!==plan.screens[offset+i].name))){if(repair('missing_flow'))continue;report(serverMessage('missing_flow'));return}
     const variants=current?.design?.variants.slice()||[]
     const repeated=!offset&&part.variants.find((v,i)=>direction!==undefined?
      variants.some(old=>overlap(old,v)):status.adaptive&&part.variants.slice(0,i).some(old=>overlap(old,v)))
     if(repeated){
      if(repair('repeat',outlineStyle(repeated)))continue
      report((direction===undefined?'일부':(direction+1)+'번째')+' 시안의 첫 화면 구성이 앞 시안과 같아요. 이 시안부터 다시 시도해 주세요.');return
     }
     attempt=undefined
     for(const [i,variant] of part.variants.entries()){
      const slot=direction??i,previous=variants[slot]
      variants[slot]=previous?{...previous,pages:[...previous.pages,...variant.pages]}:variant
     }
     design={name:plan.name,variants}
     const completed=direction===undefined?end:Math.min(...[0,1,2].map(i=>variants[i]?.pages.length??0))
     if(completed<total){
      current={plan,offset:completed,design,cost,batch,independent:direction!==undefined}
      stage(current)
      if(remaining<ceiling*progressFor(current).rounds){report(serverMessage('budget'));return}
      continue
     }
    }
    if(!validDesign(design)){report(serverMessage('target'));return}
    stage(undefined)
    show({draft:{design,index:0,origin:'ai',model:status.model,prompt:excerpt,outline:plan}})
    return
   }while(!ctl.signal.aborted)
  }catch{report(serverMessage(ctl.signal.aborted?'timeout':'network'))}
  finally{clearTimeout(timeout);controller.current=undefined;busy(false)}
 }
 const textForLocal=brief===originalText(p)?p.idea:excerpt||p.idea
 if(job&&status?.homeFirst)return <HomeStudio project={p} plan={job.plan} brief={excerpt} close={leave}
  revise={()=>{stage(undefined);report('');amountTo(3)}} apply={apply} status={status} message={serverMessage}/>
 if(result)return <Choices p={p} draft={result.draft} initialExtra={amount-3} note={result.note} close={leave} revise={()=>{report('');show(undefined)}} apply={apply}/>
 // Keep the checkpoint, including any unfinished pages, separate from the gallery.
 const finished=job?.independent&&job.design&&issue&&!working?{
  design:{...job.design,variants:job.design.variants.filter(v=>v.pages.length===job.plan.screens.length)},
  index:0,origin:'ai' as const,model:status?.model,prompt:excerpt,outline:job.plan
 }:undefined
 const completed=finished&&validComposition(finished)?finished:undefined
 if(viewingFinished&&completed)return <Choices p={p} draft={completed} partial note="완성된 시안만 표시 중" close={()=>viewFinished(false)} apply={apply}/>
 const canPay=!!status?.available&&ceiling*rounds<=status.remaining_krw
 if(auto&&!started.current&&!initial&&(status===undefined||status?.available&&status.staged&&detailed&&ceiling<=status.remaining_krw&&!!excerpt))return <Dialog title="화면 기획을 준비하고 있어요" width={500} close={leave}><div className="co-wait"><LoaderCircle size={28}/></div></Dialog>
 return <Dialog title={working?'AI가 시안을 설계하고 있어요':job?'이 화면들로 만들까요?':'디자인 요청 확인'} width={605} close={leave}>
  <section className="co-compose">
   <div className="co-summary"><Icon size={17}/>{{app:'앱',web:'웹사이트',both:'앱 + 웹사이트'}[surface]}<span>{working?'UI PICK · AI 디자인':'요청에 맞춰 화면과 배치를 새로 설계해요.'}</span></div>
   {working?<div className="co-wait" role="status"><LoaderCircle size={32}/><b>{progress} · {elapsed}초</b>
     {checkpoint?<progress aria-label="화면 제작 진행률" max={checkpoint.max} value={checkpoint.done}/>:<span>{excerpt.slice(0,120)}</span>}<small>완료될 때까지 이 창을 열어 두세요.</small>
    </div>:job?<div className="co-plan">
     <strong>{job.plan.name} · 필요한 화면 {job.plan.screens.length}개</strong>
     <ol>{job.plan.screens.map((x,i)=><li key={x.name}><b>{i<job.offset?'✓ ':''}{x.name}</b><small>{x.goal}</small></li>)}</ol>
     <details><summary>세 가지 디자인 방향</summary>{job.plan.directions.map(d=><p key={d}>{d}</p>)}</details>
     {!teamServer&&status?.explore&&<div className="co-amount">
      <strong>받아볼 시안</strong>
      <div role="group" aria-label="받아볼 시안 수">{[3,6,9].map(n=><button type="button" key={n} aria-pressed={n===amount} onClick={()=>amountTo(n)}>{n}개</button>)}</div>
     </div>}
     {status?.independent&&<label className="co-detail co-independent">
      <input type="checkbox" aria-label="세 시안을 각각 설계" checked={!!job.independent} disabled={!!checkpoint?.done}
       onChange={e=>{stage({...job,independent:e.target.checked});report('')}}/>
      <span><b>세 시안을 각각 설계</b><small>시안마다 따로 요청해요. 제작 요청이 세 배로 늘어요.</small></span>
     </label>}
     {job.independent&&checkpoint?.done?<small>총 {checkpoint.max}개 중 {checkpoint.done}개 완성 · {checkpoint.direction+1}번째 시안부터 이어서 만들어요.</small>:
      <small>{teamServer?'시안 3개를 만들어요.':amount>3?'먼저 3개를 보여주고 나머지 '+(amount-3)+'개를 하나씩 이어서 만들어요.':'먼저 3개를 만들어요. 완성된 시안을 보고 더 요청할 수 있어요.'}</small>}
     {status?.adaptive&&<small>응답이 끊기거나 구성이 겹치면 해당 부분만 최대 두 번 다시 요청해요.</small>}
     {issue&&<p role="alert">{issue}</p>}
     {!canPay&&issue!==serverMessage('budget')&&<p role="alert">{serverMessage('budget')}</p>}
     {completed&&<button className="btn" onClick={()=>viewFinished(true)}>완성된 {completed.design.variants.length}개 먼저 보기</button>}
     <footer><button className="btn" onClick={()=>{stage(undefined);report('');amountTo(3)}}>요청 다시 쓰기</button>
      <button className="btn primary" disabled={!canPay} onClick={create}>{checkpoint?.done?'이어서 제작':'전체 화면 만들기'}<ArrowRight size={16}/></button></footer>
    </div>:<>
    <textarea aria-label="AI에 보낼 요청" value={brief} onChange={e=>edit(e.target.value)} placeholder="공개해도 되는 내용만 입력해 주세요."/>
    <div className="co-extras">{p.attachments?.map((a,i)=><button key={i} onClick={()=>edit([brief,a.text].filter(Boolean).join('\n\n'))}>+ {a.name} 내용 넣기</button>)}
      <small>{n.toLocaleString('ko-KR')}자</small></div>
    {status?.detail_max_krw!=null&&<label className="co-detail"><input type="checkbox" checked={deep} onChange={e=>setDeep(e.target.checked)}/><span><b>정밀 설계</b><small>{deep?'화면 목록을 먼저 확인한 다음 세 가지 시안을 만들어요.':'짧은 요청으로 기본 요소를 조합해요.'}</small></span></label>}
    {status===undefined?<p role="status">AI 연결 확인 중…</p>:!canPay?<p role="alert">{status?serverMessage(status.model?'budget':'missing_key'):!hasServer?'HTML 파일은 오프라인용이에요. AI를 사용하려면 UI PICK 서버에서 열어 주세요.':teamServer?teamConnectionError:'AI 생성 서버가 연결되지 않았어요. UI PICK 서버에서 열어 주세요.'} 자동으로 다른 시안을 만들지 않아요.</p>:
    <div className="co-privacy"><ShieldCheck size={19}/><span><b>{status!.model}</b>
     {teamServer?teamNotice:'위 문구와 제작 대상만 AI에 보내요.'} 첨부 파일은 직접 넣은 부분만 포함돼요. 카메라 영상은 전송하지 않아요.</span></div>}
    {status===null&&localLink&&<a href={localLink} target="_blank" rel="noreferrer">이 PC의 AI 서버에서 열기 ↗</a>}
    {issue&&<p role="alert">{issue}</p>}
    <footer>
     <button className="btn" onClick={()=>{projectClosed(p.id);show({draft:{design:localComposition(textForLocal,surface),origin:'local',prompt:textForLocal,index:0}})}}>기기에서만 조합</button>
     <button className="btn primary" disabled={!canPay||!excerpt} onClick={create}>AI로 시안 만들기<ArrowRight size={17}/></button>
    </footer>
   </>}
  </section>
 </Dialog>
}
