import {useEffect,useState,useRef} from 'react'
import {ArrowUp,ArrowRight,Check,Lock,PenLine,Sparkles} from 'lucide-react'
import type {Project,Screen,El,Commit,WebSection} from '../types'
import {originalText,combine,type BriefFile} from '../intake/model'
import {useAttachments} from '../intake/Attachments'
import {Screenshot,type ImageSelection} from '../recommendation/Screenshot'
import {CropChip,ImageMatches,type MatchRequest} from './ImageMatches'
import type {Suggestion} from '../Suggestions'
import {guardProject} from '../edits/locks'
import {hasServer,teamServer} from '../ai/connection'
import {Reply} from './Reply'
import {Phone} from '../Phone'
import {Dialog} from '../Home'
import {polishScreen} from './polish'
import {button,changesFor} from './changes'
import {planEdits,applyPlan} from '../studio-commands'
import {measureLayer} from '../studio-metrics'
import {chatEdit,isFollowUp} from './chatEdits'
import {feedbackQuestion,removalRequest} from './feedback'

type Line={ask:string;answer:string|MatchRequest}
type Props={compact:boolean;openChat:()=>void;add:(el:El)=>void;p:Project;screen:Screen;el?:El;remove?:(el:El)=>void;webPart?:WebSection;planning:()=>void;commit:Commit;after:()=>void;tools?:(id:string,text:string)=>void}
type Pending={ask:string;text:string;files:BriefFile[];changes:Suggestion[];version:number;owner:string;target?:string;visual?:boolean}
const chats=new Map<string,Line[]>()
const drafts=new Map<string,string>()
// Keep ordinary edits in the checklist. Open the existing comparison only on request.
function wantsVariants(text:string){
 const q=text.replace(/\s+/g,'')
 if(/말고|필요없|하지마|만들지|보여주지|보지않|안볼|취소해/.test(q))return false
 return /(?:다른|새로운|새|다양한|여러)(?:화면)?(?:시안|디자인|배치|레이아웃)|(?:시안|디자인)(?:을|도|으로|이|을더)?(?:다시|더보여|추천|비교|만들|보여|세가지|세개|3가지|3개)|(?:세가지|세개|3가지|3개)(?:의)?(?:시안|디자인)|^시안$/.test(q)
}
const editable=(change:Suggestion)=>!change.locked&&!change.same
function ReviewRow({row,checked,toggle}:{row:Suggestion;checked:boolean;toggle:()=>void}){
 const fixed=!editable(row)
 return <label className="dr-change" data-status={row.locked?'locked':row.same?'same':checked?'checked':'omit'}>
  {fixed?(row.locked?<Lock size={15}/>:<Check size={15}/>):<input type="checkbox" aria-label={row.title} checked={checked} onChange={toggle}/>}
  <span><b>{row.title}</b>
   <span className="dr-diff">
    {row.colors&&<i style={{background:row.colors[0]}}/>}{row.before}
    {fixed?<em>{row.locked?'잠금 유지':'이미 적용됨'}</em>:<>
     <ArrowRight size={13}/>{row.colors&&<i style={{background:row.colors[1]}}/>}{row.after}
    </>}
   </span>
  </span>
 </label>
}
export function DesignThread(props:Props){
 const {p,el,screen,planning,tools,commit,after,compact,openChat}=props
 const web=p.activeSurface==='web'
 const key=p.id+(web?'.web':'.app')
 const [lines,put]=useState<Line[]>(()=>chats.get(key)||[])
 const [text,set]=useState(()=>drafts.get(key)||'')
 const [files,attach]=useState<BriefFile[]>([])
 const [image,openImage]=useState<File>()
 const [crop,setCrop]=useState<ImageSelection>()
 const intake=useAttachments(files,attach,openImage)
 const [pending,suggest]=useState<Pending>()
 const [excluded,exclude]=useState<number[]>([])
 const [full,expand]=useState(false),[preview,showPreview]=useState(false)
 const ref=useRef<HTMLTextAreaElement>(null),feed=useRef<HTMLDivElement>(null)
 const lastEdit=useRef<{screenId:string;id:string;selection?:string}|undefined>(undefined)
 const scroll=()=>{
  const node=feed.current
  if(!node||node.hidden)return
  const review=node.querySelector<HTMLElement>('.dr-review')
  if(!review){node.scrollTop=node.scrollHeight;return}
  const ask=review.previousElementSibling
  const top=ask&&ask.clientHeight<node.clientHeight/3?ask:review
  node.scrollTop+=top.getBoundingClientRect().top-node.getBoundingClientRect().top-14
 }
 const owner=web?p.web?.selectedPage||'':screen.id
 const target=web?props.webPart?.id:el?.id
 const changed=!!pending&&(pending.version!==(p.revision||0)||pending.owner!==owner||target!==pending.target)
 useEffect(scroll,[lines,pending,changed,compact])
 useEffect(()=>{
  const last=lastEdit.current
  if(last&&(last.screenId!==screen.id||last.selection!==el?.id))lastEdit.current=undefined
 },[screen.id,el?.id])
 const write=(value:string)=>{drafts.set(key,value);set(value)}
 const log=(ask:string,answer:Line['answer'])=>{
  const next=[...lines,{ask,answer}].slice(-30)
  chats.set(key,next);put(next);suggest(undefined);showPreview(false)
 }
 const ask=(v:string)=>{
  const q=combine(v,files).trim()
  if(intake.busy||image||(!q&&!crop))return
  openChat()
  showPreview(false)
  const text=v.trim()
  const finding=/(?:찾아|검색해)\s*(?:줘|주세요)[.!? ]*$/.test(text)
  if(crop||(!files.length&&finding&&!wantsVariants(text))){
   const reference=crop&&{query:crop.query,features:crop.features}
   const request=crop?['이미지 · '+crop.query,text].filter(Boolean).join('\n'):text
   log(request,{text,reference})
   setCrop(undefined);write('')
   return
  }
  const label=[v.trim(),...files.map(f=>'첨부 · '+f.name)].filter(Boolean).join('\n')
  if(!web&&tools&&wantsVariants(v)){
   lastEdit.current=undefined
   log(label,'시안 3개를 준비했어요. 선택한 시안을 적용하면 해당 화면의 배치와 앱 공통 스타일이 바뀔 수 있어요.')
   tools('brief',q)
   write('');attach([])
   return
  }
  if(teamServer&&!web&&!files.length){
   const removal=props.remove&&removalRequest(screen,el,q)
   if(removal){
    if(removal.el?.locked||Object.values(removal.el?.locks??{}).some(Boolean)){
     log(label,'잠긴 요소예요. 삭제하려면 먼저 잠금을 풀어 주세요.')
    }else if(removal.el){
     log(label,'‘'+removal.el.label+'’ 영역을 빼기 전에 확인해 주세요.')
     props.remove?.(removal.el)
    }else log(label,'어느 영역을 뺄까요? 화면에 보이는 요소 이름을 알려 주세요.')
    write('')
    return
   }
   const polish=polishScreen(p,screen,el,q)
   if(polish){
    if(polish.changes.length){
     exclude([])
     suggest({ask:label,text:v,files,changes:polish.changes,version:p.revision||0,owner,target,visual:true})
     showPreview(polish.changes.some(editable))
    }else log(label,polish.message)
    write('')
    return
   }
   const last=lastEdit.current
   const previous=isFollowUp(text)&&last?.screenId===screen.id&&last.selection===el?.id?screen.elements.find(item=>item.id===last.id):undefined
   const edit=chatEdit(p,screen,previous??el,q)
   if(edit){
    if(edit.next){
     lastEdit.current=edit.targetId?{screenId:screen.id,id:edit.targetId,selection:el?.id}:undefined
     commit(edit.next,'대화 · 디자인 수정')
     after()
    }
    log(label,edit.next?edit.message.replace(/\.?$/,'.')+' 실행 취소로 되돌릴 수 있어요.':edit.message)
    write('')
    return
   }
   const question=feedbackQuestion(screen,el,q)
   if(question){log(label,question);write('');return}
  }
  let changes=changesFor(q,props)
  // Fall back to main's edit commands, which also read relative requests
  // such as "선택한 글자를 조금 크게" against the rendered size.
  if(!changes.length&&!web){
   const plan=planEdits(p,screen,el?[el.id]:[],q,measureLayer)
   changes=plan.rows.map(row=>({title:row.title,before:row.before,after:row.after,colors:row.colors,
    apply:(current:Project)=>applyPlan(current,[row])}))
  }
  if(!changes.length){
   if(hasServer&&!teamServer&&tools&&!files.length&&!/버튼/.test(q)){
    log(label,'기기에서 처리하기 어려운 요청이에요. AI 부분 수정에서 범위와 전송 내용을 확인해 주세요.')
    tools('ai-edit',q)
    return
   }
   log(label,/버튼/.test(q)&&!web&&!p.screens.some(s=>s.elements.some(button))?
     '바꿀 버튼이 아직 없어요. 요소 추가 탭에서 버튼을 넣은 뒤 다시 요청해 주세요.':
     '바꿀 항목을 찾지 못했어요. 색상이나 모서리처럼 한 가지씩 요청해 보세요.')
   if(!files.length)write('')
   return
  }
  exclude([])
  suggest({ask:label,text:v,files,changes,version:p.revision||0,owner,target})
  write('');attach([])
 }
 const rows=pending?.changes||[]
 const options=rows.map((row,i)=>editable(row)?i:-1).filter(i=>i>=0)
 const selected=options.filter(i=>!excluded.includes(i))
 const locks=rows.filter(row=>row.locked).length
 const cancel=(revise=false)=>{
  if(revise&&pending){write(pending.text);attach(pending.files)}
  suggest(undefined);showPreview(false)
  requestAnimationFrame(()=>ref.current?.focus())
 }
 const checkedChanges=()=>guardProject(p,selected.reduce((project,i)=>rows[i].apply(project),p))
 const previewProject=preview&&pending?.visual&&!changed&&selected.length?checkedChanges().project:undefined
 const previewScreen=previewProject?.screens.find(s=>s.id===screen.id)
 const accept=()=>{
  if(!pending||changed||!selected.length)return
  const checked=checkedChanges()
  if(checked.blocked.length){
   log(pending.ask,'잠금과 충돌해 적용하지 않았어요. '+checked.blocked.join(' · '))
   return
  }
  const title=selected.length===1?rows[selected[0]].title:'선택한 항목 '+selected.length+'개'
  lastEdit.current=undefined
  commit(checked.project,'대화 · '+title+' 적용')
  log(pending.ask,(selected.length===1?rows[selected[0]].title+' 변경 완료. ':selected.length+'개 항목을 변경했어요. ')+(rows.length>selected.length?'나머지는 그대로 뒀어요. ':'')+'실행 취소로 되돌릴 수 있어요.')
  after()
 }
 const question=originalText(p).trim()
 const hasButtons=web?p.web?.pages.some(page=>page.sections.some(s=>s.button||s.pattern&&button(s.pattern))):p.screens.some(s=>s.elements.some(button))
 const hints=web?['포인트를 민트색으로','미니멀 스타일',p.design.dark?'라이트 모드':'다크 모드']:
  el?['모서리 16px','선택한 요소를 보라색으로','글자 18px']:
  [hasButtons?'모든 버튼을 보라색으로':'포인트를 보라색으로','모서리를 둥글게',p.design.dark?'라이트 모드':'다크 모드']
 const variant=p.composed?.design.variants[p.composed.index]
 const tool=(mode:string)=>tools?.(mode,combine(text,files).trim())
 return <div className="dr-thread" data-compact={compact} data-review={!!pending}>
  {previewProject&&previewScreen&&<Dialog title="이 화면 다듬기" width={720} close={()=>showPreview(false)}>
   <div className="dr-polish-phones">
    <section aria-label="변경 전"><b>변경 전</b><div inert><Phone p={p} screen={screen}/></div></section>
    <section aria-label="변경 후"><b>변경 후</b><div inert><Phone p={previewProject} screen={previewScreen}/></div></section>
   </div>
   <div className="dr-polish-actions"><button className="btn" onClick={()=>showPreview(false)}>변경 항목 보기</button>
    <button className="btn primary" onClick={accept}>이 화면에 적용</button></div>
  </Dialog>}
  {image&&<Screenshot file={image} close={()=>{openImage(undefined);requestAnimationFrame(()=>ref.current?.focus())}} attach={setCrop}/>}
  <div className="dr-log" hidden={compact} ref={feed} aria-live="polite">
   <div className="dr-caption">처음 요청<button onClick={planning}><PenLine size={13}/>기획 수정</button></div>
   <div className="dr-ask">{question?(full?question:question.slice(0,175)):p.attachments?.length?'첨부한 문서로 시작':'빈 화면에서 시작'}{!full&&question.length>175&&'…'}
    {question.length>175&&<button onClick={()=>expand(!full)}>{full?'접기':'전체 보기'}</button>}
   </div>
   <Reply>{variant?<><b>{variant.title}</b> 시안을 골랐어요. </>:null}{teamServer&&!web?'바꾸고 싶은 요소와 내용을 적어 주세요. 대상과 변경이 명확하면 바로 반영되고, 실행 취소로 되돌릴 수 있어요.':'바꾸고 싶은 부분을 적어 주세요. 변경 전후를 보고 적용할 항목을 고를 수 있어요.'}</Reply>
   {lines.map((l,i)=><div key={i}><div className="dr-ask">{l.ask}</div>
    {typeof l.answer==='string'?<Reply>{l.answer}</Reply>:<ImageMatches p={p} screen={screen} request={l.answer} add={props.add}/>}
   </div>)}
   {pending&&<>
    <div className="dr-ask">{pending.ask}</div>
    {changed?<Reply>화면이나 편집 대상이 바뀌어서 이전 제안을 적용할 수 없어요. 다시 요청해 주세요.</Reply>:
     <div className="dr-review" role="group" aria-label="변경 미리보기">
      <div className="dr-review-title"><b>변경 미리보기</b>{locks>0&&<span><Lock size={12}/>잠금 {locks}개</span>}</div>
      <p>{options.length?'바꾸지 않을 항목만 체크를 해제해 주세요.':locks?'변경할 수 있는 항목이 없어요. 잠금은 유지돼요.':'이미 모두 적용된 설정이에요.'}</p>
      {pending.visual&&!!selected.length&&<button className="btn small" onClick={()=>showPreview(true)}>변경 전후 보기</button>}
      <div className="dr-changes">
       {rows.map((row,i)=><ReviewRow key={i} row={row} checked={!excluded.includes(i)}
        toggle={()=>exclude(ids=>ids.includes(i)?ids.filter(id=>id!==i):[...ids,i])}/>)}
      </div>
     </div>}
   </>}
  </div>
  {pending&&!compact&&<div className="dr-resolution">
   {!changed&&options.length>0&&<div><b role="status">{options.length}개 중 {selected.length}개 선택</b>
    <button onClick={()=>exclude(selected.length===options.length?options:[])}>{selected.length===options.length?'전체 해제':'전체 선택'}</button></div>}
   <div className="dr-actions"><button disabled={!!(text||files.length||crop||intake.busy)} onClick={()=>cancel(true)}>다시 쓰기</button>
    <button onClick={()=>cancel()}>취소</button>
    {!changed&&options.length>0&&<button className="btn primary small" disabled={!selected.length} onClick={accept}>{selected.length}개 적용</button>}
   </div>
  </div>}
  <div className="dr-compose" {...intake.drop}>
   {compact&&pending&&<button type="button" className="dr-pending-link" onClick={openChat}>변경 제안 확인하기<ArrowRight size={14}/></button>}
   {!compact&&!pending&&!crop&&tools&&hasServer&&<div className="dr-tools">
    <button onClick={()=>tool('ai-edit')}><Sparkles/>AI 부분 수정</button>
   </div>}
   {!compact&&!pending&&!crop&&!files.length&&<div className="dr-chips">{hints.map(q=><button key={q} disabled={intake.busy} onClick={()=>ask(q)}>{q}</button>)}</div>}
   <div className="dr-field">
    {intake.list}
    {crop&&<CropChip crop={crop} remove={()=>setCrop(undefined)}/>}
    {crop&&!!files.length&&<small className="dr-doc-note">요소를 찾는 동안 문서는 다음 메시지에 남겨 둬요.</small>}
    <textarea ref={ref} aria-label="디자인 변경 대화" value={text} rows={2} onChange={e=>write(e.target.value)} placeholder={crop?'비슷한 요소를 찾을게요. 설명은 선택이에요.':pending?'새 요청을 보내면 이전 제안을 대체해요.':'요청을 적거나 이미지를 첨부해 보세요.'} onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.nativeEvent.isComposing&&e.keyCode!==229){e.preventDefault();ask(text)}}}/>
    <div>{intake.button}<span title="기기 안에서 규칙에 맞는 변경을 제안해요">{web?'웹':el?el.label:screen.name}</span>
     <button className="dr-submit" disabled={(!text.trim()&&!files.length&&!crop)||intake.busy} onClick={()=>ask(text)} aria-label={crop?'비슷한 요소 찾기':teamServer&&!web?'변경 요청 보내기':'변경 제안 보기'}><ArrowUp/></button></div>
   </div>
  </div>
 </div>
}
