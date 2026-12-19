import {useEffect,useMemo,useRef,useState} from 'react'
import {ChevronLeft,ChevronRight,ListOrdered} from 'lucide-react'
import {Dialog} from '../Home'
import {Phone} from '../Phone'
import {Preview} from '../concepts/Gallery'
import {initial} from '../sim/engine'
import type {Project,Screen} from '../types'
import {categories,keepNames,interpret,requestedKeep,issues,mix,occlusion,preserve,rankDrafts,recipe,refine,reuse,validRecipe,structuralKey,evidenceFor,type Category,type Draft,type Evidence,type Feedback,type Keep,type Observation,type Recipe} from './model'
import './recommendation.css'

type Props={p:Project;screen:Screen;drafts:Draft[];close:()=>void;apply:(project:Project)=>void;web?:boolean;scope?:'screen'|'project';source?:'ai'|'local'}
const initialTrial=(d:Draft):Observation=>({id:d.id,name:d.name,events:[],occlusion:0})
function Trial({draft,screen,web,observation,change,apply,reject}:{draft:Draft;screen:string;web:boolean;observation:Observation;change:(o:Observation)=>void;apply:()=>void;reject:()=>void}){
 const [round,reset]=useState(0),[sid,visit]=useState(screen)
 const [session,setSession]=useState(()=>initial(draft.project)),[booking,book]=useState(draft.project.booking)
 const root=useRef<HTMLDivElement>(null),[id]=useState(()=>'compare-'+draft.project.id+'-'+draft.id+'-'+crypto.randomUUID())
 const obs=useRef(observation);obs.current=observation
 const report=useRef(change);report.current=change
 const p=useMemo(()=>({...draft.project,id:id+'-'+round,booking}),[draft.project,id,round,booking])
 const current=p.screens.find(s=>s.id===sid)??p.screens.find(s=>s.id===screen)??p.screens[0]
 // Typing in another candidate only changes the comparison log. Leave this
 // candidate's live app and its device session mounted and untouched.
 const device=useMemo(()=>web?<Preview project={p} web live/>:<Phone key={p.id} p={p} screen={current} mode="run" session={session} setSession={setSession} onBook={book} onPage={visit}/>,[web,p,current,session])
 useEffect(()=>{
  const node=root.current!
  const measure=()=>{
   const frame=node.querySelector('.ph-frame,.wb-frame')
   if(!frame)return
   const rect=(el:Element)=>{const r=el.getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height}}
   const percentage=occlusion(rect(frame),Array.from(node.querySelectorAll('.ov-window,.ux-layer>section,.ux-toast')).map(rect))
   if(percentage!==obs.current.occlusion)report.current({...obs.current,occlusion:percentage})
  }
  let task=0
  const update=()=>{cancelAnimationFrame(task);task=requestAnimationFrame(measure)}
  const observer=new MutationObserver(update),resize=new ResizeObserver(update)
  observer.observe(node,{childList:true,subtree:true,attributes:true});resize.observe(node);update()
  return()=>{observer.disconnect();resize.disconnect();cancelAnimationFrame(task)}
 },[round,draft.project])
 function event(e:React.SyntheticEvent,kind:string){
  const target=e.target as HTMLElement
  const control=target.closest('button,input,select,textarea,[role=button]')
  if(!control)return
  // Record the control identity, never typed values, file names or screenshots.
  const name=control.getAttribute('aria-label')||control.closest('[data-element]')?.getAttribute('data-element')||control.textContent?.trim().slice(0,42)||control.tagName
  const next={...obs.current,events:[...obs.current.events,kind+' · '+name]}
  obs.current=next;change(next)
 }
 return <article className="rc-card" data-candidate={draft.id}>
  <header><h3>{draft.name}</h3><button className="btn small" aria-label={draft.name+' 초기화'} onClick={()=>{reset(n=>n+1);visit(screen);setSession(initial(draft.project));book(draft.project.booking);change(initialTrial(draft))}}>개별 초기화</button></header>
  <div className="rc-live" key={round} ref={root} onClickCapture={e=>event(e,'클릭')} onChangeCapture={e=>event(e,'입력')}>
   {device}
  </div>
  <p>실제 조작 {observation.events.length}회 · 현재 가림 {observation.occlusion}%</p>
  <ol className="rc-log" aria-label={draft.name+' 조작 기록'}>{observation.events.map((e,i)=><li key={i}>{e}</li>)}</ol>
  <p>{draft.reason}</p>
  <p className="rc-help">설계 해석 · 정보가 많은 안은 검토에 시간이 더 걸릴 수 있어요. 방해·실수 가능성은 사용자 조사 수치가 아니에요.</p>
  {!p.rules.reversible&&<p>이 프로젝트는 복구할 수 없어 실행 취소 안내를 제한해요.</p>}
  <button className="btn" onClick={reject}>이 안 거절·이유 작성</button><button className="btn primary" onClick={apply}>최종 선택</button>
 </article>
}
export function CompareStudio({p,screen,drafts,close,apply,web=false,scope='screen',source='local'}:Props){
 const [feedback,setFeedback]=useState<Feedback[]>(evidenceFor(p,screen.id)?.feedback??[])
 const [keep,setKeep]=useState<Keep[]>(evidenceFor(p,screen.id)?.keep??(scope==='project'&&!p.composed&&!p.taste?[]:['color','font']))
 const [text,edit]=useState(''),[category,setCategory]=useState<Category|'auto'>('auto'),[rejected,reject]=useState('')
 const [message,note]=useState(''),[theme,setTheme]=useState(drafts[0].id),[chosen,setChosen]=useState<Record<string,string>>({})
 const [observations,observe]=useState<Observation[]>(()=>drafts.map(initialTrial))
 const [mixed,showMixed]=useState(false),[saved,setSaved]=useState<Recipe>(),[reused,setReused]=useState<Project>()
 const [mixWords,writeMix]=useState('')
 const strip=useRef<HTMLDivElement>(null),reason=useRef<HTMLTextAreaElement>(null)
 const [focus,setFocus]=useState(''),[sortTrials,sortByUsage]=useState<Observation[]>([])
 const numbering=useMemo(()=>new Map(drafts.map((d,i)=>[d.id,i+1])),[drafts])
 const slots=useMemo(()=>scope==='project'?[]:[...new Map([...screen.elements,...drafts.flatMap(d=>d.project.screens.find(s=>s.id===screen.id)?.elements??[])].map(e=>[e.id,screen.elements.find(old=>old.id===e.id)??e])).values()],[scope,screen,drafts])
 const prepared=useMemo(()=>{
  const seen=new Set<string>()
  const options=scope==='project'&&!feedback.length&&!keep.length?drafts:drafts.map(d=>({...d,
   project:refine(scope==='project'?{...d.project,design:p.design,taste:p.taste}:p,d.project,screen.id,feedback,keep)}))
  // Whole designs can share their outer navigation and card types, while the
  // layouts, artwork and individual flows inside those cards differ.
  if(scope==='project')return options
  return options.filter(d=>{
   const key=structuralKey(d.project,screen.id)
   if(seen.has(key))return false
   seen.add(key);return true
  })
 },[p,screen.id,drafts,feedback,keep,scope])
 const many=prepared.length>3
 // Keep the active input under the pointer while a long strip is in use.
 // Rank on explicit feedback or sort, never move a card on each keystroke.
 const trialOrder=many?sortTrials:observations
 const ranked=useMemo(()=>rankDrafts(prepared,feedback,trialOrder,evidenceFor(p,screen.id)),[prepared,feedback,trialOrder,p,screen.id])
 const observationsById=new Map(observations.map(t=>[t.id,t]))
 const current=Math.max(0,ranked.findIndex(d=>d.id===focus))
 function go(index:number){
  const row=strip.current,card=row?.querySelectorAll<HTMLElement>('.rc-card')[index]
  if(!row||!card)return
  setFocus(ranked[index].id)
  row.scrollLeft+=card.getBoundingClientRect().left-row.getBoundingClientRect().left-2
 }
 function syncPosition(){
  const row=strip.current
  if(!many||!row)return
  const first=row.querySelector<HTMLElement>('.rc-card')
  if(!first)return
  const stride=first.offsetWidth+parseFloat(getComputedStyle(row).columnGap)
  const left=row.scrollLeft/stride
  if(current<left-.5||current>left+row.clientWidth/stride-.5){
   setFocus(ranked[Math.min(ranked.length-1,Math.max(0,Math.round(left)))]?.id||'')
  }
 }
 const combination=useMemo(()=>scope==='project'?p:reused??mix(p,screen.id,prepared,chosen,theme),[scope,p,screen.id,prepared,chosen,theme,reused])
 const conflicts=scope==='project'?[]:issues(p,combination,screen.id)
 useEffect(()=>{
  observe(previous=>{
   const retained=new Map(previous.map(o=>[o.id,o]))
   return drafts.map(d=>many&&retained.has(d.id)?retained.get(d.id)!:initialTrial(d))
  })
  setFocus('')
  if(strip.current)strip.current.scrollLeft=0
  if(!prepared.some(d=>d.id===theme)){setTheme(prepared[0].id);setChosen({})}
 },[prepared])
 useEffect(()=>{
  try{const value=JSON.parse(localStorage.getItem('uipick.screen-combination')||'null');if(validRecipe(value))setSaved(value)}catch{}
 },[])
 function send(){
  if(!text.trim()){note('바꾸고 싶은 점을 적어 주세요.');return}
  const kinds=category==='auto'?interpret(text):[category]
  if(!kinds.length){note('뜻을 한 가지로 정하기 어려워요. 배치·정보량·강조·취향·제약 중 해당 항목을 골라 주세요.');return}
  if(many)sortByUsage(observations)
  setKeep([...new Set([...keep,...requestedKeep(text)])])
  setFeedback([...feedback,...kinds.map(c=>({id:crypto.randomUUID(),category:c,text:text.trim(),candidate:rejected||undefined}))]);edit('');reject('');note('거절 사유를 반영했어요. 유지 조건과 충돌하면 유지 조건이 우선해요.');setReused(undefined)
 }
 function finish(project:Project,selected:string,sources:Evidence['sources']){
  const base=scope==='project'?{...project,design:p.design,taste:p.taste}:p
  const safe=preserve(base,project,screen.id,keep),errors=issues(base,safe,screen.id)
  if(errors.length){note(errors.join(' '));return}
  const evidence:Evidence={screen:screen.id,selected,feedback,keep,trials:observations,order:ranked.map(d=>d.id),sources,types:safe.screens.find(s=>s.id===screen.id)!.elements.map(e=>e.type)}
  const comparisons={...p.comparisons,[screen.id]:evidence}
  const webHome=scope==='project'&&safe.web?.pages[0]
  if(webHome)comparisons[webHome.id]={...evidence,screen:webHome.id,sources:webHome.sections.flatMap(s=>s.pattern?[{element:s.pattern.id,candidate:selected}]:[])}
  apply({...safe,comparisons})
 }
 function words(){
  const next={...chosen},clauses=mixWords.split(/[,，;\n]|그리고/),missing:string[]=[]
  for(const clause of clauses){
   const n=clause.match(/(?:시안\s*)?([0-9]+)\s*(?:번|안)/)
   const original=n&&drafts[Number(n[1])-1]
   const draft=original&&prepared.find(d=>d.id===original.id)
   const targets=screen.elements.filter(e=>e.label&&clause.includes(e.label))
   if(!draft||!targets.length){missing.push(clause.trim());continue}
   for(const el of targets)if(!el.locked)next[el.id]=draft.id
  }
  if(missing.length){note('원본 번호와 요소 이름을 확인해 주세요: '+missing.join(', '));return}
  setChosen(next);setReused(undefined);showMixed(true);note('말로 지정한 출처를 조합 목록에 표시했어요. 체험 후 적용해 주세요.')
 }
 return <Dialog title="같은 과제로 시안 비교·재추천" close={close} width={1320}>
  <p>{p.name} · {screen.name} · {scope==='project'?'같은 요구사항으로 만든 전체 시안':'동일한 문구와 조건'} · {web?'웹':'앱'} · {source==='ai'?'AI 생성 시안 · 순위 조정은 로컬 규칙':'로컬 규칙 추천'}</p>
  {prepared.length<drafts.length&&<p role="status">유지 조건을 적용하니 같은 구조가 {drafts.length-prepared.length}개 중복되어 제외했어요. 서로 다른 구조는 {prepared.length}개예요. 더 비교하려면 유지할 배치 조건을 확인해 주세요.</p>}
  <div className="rc-keep"><b>유지할 속성</b>{(Object.keys(keepNames) as Keep[]).map(k=><label key={k}><input type="checkbox" checked={keep.includes(k)} onChange={()=>{setKeep(keep.includes(k)?keep.filter(v=>v!==k):[...keep,k]);setReused(undefined)}}/>{keepNames[k]}</label>)}</div>
  <div className="rc-tools"><select aria-label="거절 이유 분류" value={category} onChange={e=>setCategory(e.target.value as Category|'auto')}><option value="auto">문장에서 분류</option>{Object.entries(categories).map(([k,name])=><option key={k} value={k}>{name}</option>)}</select>
   <textarea ref={reason} aria-label="거절 이유" value={text} onChange={e=>edit(e.target.value)} placeholder={rejected?'선택한 안에서 바꿀 부분을 적어 주세요.':'예: 정보가 빽빽해서 여백을 넉넉하게. 색은 유지해 주세요.'}/>
   <button className="btn" onClick={send}>이유 반영·다시 추천</button><button className="btn" onClick={()=>{setFeedback([]);sortByUsage([]);reject('');setReused(undefined);note('이 화면의 피드백을 초기화했어요.')}}>피드백 초기화</button>
  </div>
  <div className="rc-feedback">{feedback.map(f=><span key={f.id}>{categories[f.category]} · {f.text}<button aria-label={f.text+' 피드백 삭제'} onClick={()=>{setFeedback(feedback.filter(x=>x.id!==f.id));setReused(undefined)}}>삭제</button></span>)}</div>
  {message&&<p role="status">{message}</p>}
  {many&&<nav className="rc-browse" aria-label="시안 둘러보기">
   <strong>전체 {ranked.length}안</strong>
   <button className="btn small" aria-label="이전 시안" disabled={!current} onClick={()=>go(current-1)}><ChevronLeft size={16}/></button>
   <select aria-label="시안으로 이동" value={ranked[current].id} onChange={e=>go(e.target.selectedIndex)}>
    {ranked.map(d=><option key={d.id} value={d.id}>{numbering.get(d.id)}안 · {d.name}</option>)}
   </select>
   <button className="btn small" aria-label="다음 시안" disabled={current===ranked.length-1} onClick={()=>go(current+1)}><ChevronRight size={16}/></button>
   <button className="btn small" aria-label="체험 횟수 반영해 다시 정렬" title="직접 조작한 횟수를 순위에 반영해요" onClick={()=>{
    sortByUsage(observations);setFocus('');if(strip.current)strip.current.scrollLeft=0
   }}><ListOrdered size={16}/><span>체험 반영 정렬</span></button>
  </nav>}
  <div ref={strip} className="rc-grid" data-count={ranked.length} data-many={many||undefined} onScroll={syncPosition}
    onFocusCapture={e=>{if(many)setFocus(e.target.closest<HTMLElement>('.rc-card')?.dataset.candidate||'')}}>
   {ranked.map((d,i)=><Trial key={many?d.id:JSON.stringify([d.id,d.project.design,d.project.screens,d.project.taste])}
    draft={{...d,name:numbering.get(d.id)+'안 · '+d.name,reason:(i+1)+'순위 · '+d.explanation}} screen={screen.id} web={web}
    observation={observationsById.get(d.id)??initialTrial(d)}
    change={o=>observe(previous=>previous.map(v=>v.id===o.id?o:v))}
    reject={()=>{reject(d.id);note(numbering.get(d.id)+'안 · '+d.name+'의 거절 이유를 입력해 주세요.');reason.current?.focus()}}
    apply={()=>finish(d.project,d.id,(scope==='project'?d.project.screens.find(s=>s.id===screen.id)?.elements??[]:slots).map(e=>({element:e.id,candidate:d.id})))}/>)}
  </div>
  {scope==='screen'&&<details className="rc-mix" onToggle={e=>showMixed(e.currentTarget.open)}><summary>여러 시안의 요소 조합 · 출처와 충돌 확인</summary>
   <label className="rc-source">공통 스타일·순서<select aria-label="조합 기준 시안" value={theme} onChange={e=>{setTheme(e.target.value);setReused(undefined)}}>{prepared.map(d=><option key={d.id} value={d.id}>{numbering.get(d.id)}안 · {d.name}</option>)}</select></label>
   {slots.map(el=><label className="rc-source" key={el.id}><span>{el.label}{el.locked?' · 잠김':''}</span><select aria-label={el.label+' 출처'} disabled={el.locked} value={chosen[el.id]??theme} onChange={e=>{setChosen({...chosen,[el.id]:e.target.value});setReused(undefined)}}>{prepared.map(d=><option key={d.id} value={d.id}>{numbering.get(d.id)}안 · {d.name}</option>)}</select></label>)}
   <p className="rc-help">간격은 기준 시안의 취향 값 또는 12px로 통일해요. 원래 문구·선택지·잠금·이동 대상은 유지해요. 기능 종류가 충돌하면 출처를 바꿔 주세요.</p>
   <div className="rc-tools"><input className="u-field" aria-label="말로 조합 지정" value={mixWords} onChange={e=>writeMix(e.target.value)} placeholder={'예: 1안 '+screen.elements[0]?.label+', 2안 '+screen.elements[1]?.label}/><button className="btn" onClick={words}>출처 지정</button></div>
   {!!conflicts.length&&<div className="rc-conflict" role="alert">{conflicts.map(c=><p key={c}>{c}</p>)}</div>}
   {mixed&&<div className="rc-grid"><Trial key={JSON.stringify([chosen,theme,reused,feedback,keep])} draft={{id:'mix',name:'내 조합',reason:'요소별 출처는 위 목록에서 확인하세요.',project:combination}} screen={screen.id} web={web} observation={observations.find(o=>o.id==='mix')??{id:'mix',name:'내 조합',events:[],occlusion:0}} change={o=>observe(prev=>prev.some(v=>v.id==='mix')?prev.map(v=>v.id==='mix'?o:v):[...prev,o])} reject={()=>note('출처를 바꿔 조합을 수정해 주세요.')} apply={()=>finish(combination,'mix',slots.map(e=>({element:e.id,candidate:chosen[e.id]??theme})))}/></div>}
   <div className="rc-foot"><button className="btn" disabled={!!conflicts.length} onClick={()=>{const value=recipe(combination,screen.id);try{localStorage.setItem('uipick.screen-combination',JSON.stringify(value));setSaved(value);note('문구·입력값·이동 대상을 제외한 조합을 저장했어요.')}catch{note('조합을 저장할 공간이 부족해요.')}}}>내 조합 저장</button>
    {saved&&<button className="btn" onClick={()=>{setReused(reuse(p,screen.id,saved));note('저장한 조합을 현재 프로젝트의 같은 기능에 연결했어요. 적용 전 체험해 주세요.')}}>저장한 조합 불러오기</button>}</div>
  </details>}
  <p className="rc-help">추천은 거절 1건당 −10, 직접 조작은 최대 +0.5, 이 화면의 이전 선택은 +1로 정렬해요. 원본은 최종 선택 때 한 번만 바뀌고 실행 취소 한 번으로 복구돼요. 체험 중 입력값은 최종 화면에 복사하지 않아요.</p>
 </Dialog>
}
