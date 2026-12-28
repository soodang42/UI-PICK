import {autoFit} from './autoFit'
import {Showcase,WaitNotice,type EditSnapshot} from './Showcase'
import {planTurn} from './quickEdits'
import {Columns2,Undo2} from 'lucide-react'
import {describeScreen,executeDesign} from './designOperations'
import {songCount} from './songCount'
import {useEffect,useState,useRef} from 'react'
import {ArrowUp,ArrowRight,Check,Lock,PenLine,Sparkles} from 'lucide-react'
import type {Project,Screen,El,Commit,WebSection} from '../types'
import {originalText,combine,type BriefFile} from '../intake/model'
import {useAttachments} from '../intake/Attachments'
import {Screenshot,type ImageSelection} from '../recommendation/Screenshot'
import {CropChip,ImageMatches,type MatchRequest} from './ImageMatches'
import type {Suggestion} from '../Suggestions'
import {guardProject} from '../edits/locks'
import {hasServer,teamServer,editorPreview} from '../ai/connection'
import {Reply} from './Reply'
import {Phone} from '../Phone'
import {Dialog} from '../Home'
import {polishScreen} from './polish'
import {button,changesFor} from './changes'
import {planEdits,applyPlan} from '../studio-commands'
import {measureLayer} from '../studio-metrics'
import {tooBig,useConversation,candidates,localPlan,review,subjective,turn,refine} from './ConversationEngine'
import {chatEdit,isFollowUp} from './chatEdits'
import {feedbackQuestion,removalRequest} from './feedback'

type Line={ask:string;answer:string|MatchRequest}
type Props={canUndo?:boolean;canRedo?:boolean;revert?:(forward?:boolean)=>void;compact:boolean;openChat:()=>void;add:(el:El)=>void;p:Project;screen:Screen;el?:El;remove?:(el:El)=>void;webPart?:WebSection;planning:()=>void;commit:Commit;after:()=>void;tools?:(id:string,text:string)=>void}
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
   {row.reason&&<span className="dr-diff">{row.reason}</span>}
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
 const {p,el,screen,planning,tools,after,compact,openChat}=props
 const web=p.activeSurface==='web'
 const key=p.id+(web?'.web':'.app')
 const [history,remember]=useState<EditSnapshot[]>([])
 const [selectedEdit,chooseEdit]=useState(0)
 const comparisons=history.filter(item=>item.owner===screen.id)
 const recent=comparisons[selectedEdit]??comparisons[0]
 const [show,display]=useState(false)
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
 const conversation=useConversation(JSON.stringify([key,owner,target,p.revision,p.device,p.layoutScope]))
 const waiting=useRef('')
 const numericEdit=useRef<{id:string;field:import('./designOperations').Operation['field'];value:number}|undefined>(undefined)
 const expected=useRef<number|undefined>(undefined)
 const snapshot=(after:Project,request:string,summary:string,ai=false)=>{
  if(!web&&after.screens.some(s=>s.id===owner)){
   chooseEdit(0)
   remember(prev=>[{before:p,after,owner,request,summary,ai},...prev].slice(0,5))
  }
 }
 const commit:Commit=(next,reason)=>{
  numericEdit.current=undefined
  expected.current=(p.revision||1)+1
  props.commit(next,reason)
 }
 useEffect(()=>{
  if(expected.current!==p.revision){numericEdit.current=undefined;lastEdit.current=undefined;conversation.reset();waiting.current='';chooseEdit(0);display(false)}
  expected.current=undefined
 },[p.revision])
 useEffect(()=>{numericEdit.current=undefined;conversation.reset();waiting.current=''},[p.device,p.layoutScope])
 useEffect(()=>{numericEdit.current=undefined},[owner,target])
 useEffect(()=>{chooseEdit(0);conversation.last.current=[];waiting.current='';conversation.toggle(false)},[key,owner])
 const changed=!!pending&&(pending.version!==(p.revision||0)||pending.owner!==owner||target!==pending.target)
 useEffect(scroll,[lines,pending,changed,compact,conversation.busy])
 useEffect(()=>{
  const last=lastEdit.current
  if(last&&(last.screenId!==screen.id||last.selection!==el?.id))lastEdit.current=undefined
 },[screen.id,el?.id])
 const write=(value:string)=>{drafts.set(key,value);set(value)}
 const log=(ask:string,answer:Line['answer'])=>{
  const next=[...lines,{ask,answer}].slice(-30)
  chats.set(key,next);put(next);suggest(undefined);showPreview(false)
 }
 const ask=(v:string,shortcut=false)=>{
  const clearSent=()=>{if(!shortcut)write('')}
  const q=combine(v,files).trim()
  if(conversation.busy||intake.busy||image||(!q&&!crop))return
  openChat()
  showPreview(false)
  const text=v.trim()
  const command=text.replace(/[\s.!?]+/g,'').toLowerCase()
  const redo=/^(?:다시실행|다시적용|되살려|redo)(?:해|해줘|줘|해주세요)?$/.test(command)
  if(conversation.pending&&(files.length||crop)){log(text,'첨부 파일을 사용하려면 새 요청을 선택해 주세요.');return}
  if(conversation.pending&&/^(?:취소|취소해|취소해줘|취소해주세요)$/.test(command)){conversation.reset();log(text,'대기 중인 요청만 취소했어요.');clearSent();return}
  if(props.revert&&!files.length&&!crop&&(redo||/^(?:방금(?:한)?(?:거|꺼|수정|변경)?|원래대로|이전으로)?(?:실행취소|취소|되돌려|돌려|undo)(?:해|해줘|줘|주세요|해주세요)?$/.test(command))){
   if(redo?props.canRedo:props.canUndo){
    conversation.reset();waiting.current=''
    props.revert(redo)
    log(text,redo?'취소한 변경을 다시 적용했어요.':'마지막 변경을 되돌렸어요.')
   }else log(text,redo?'다시 적용할 변경이 없어요.':'되돌릴 변경이 없어요.')
   clearSent();return
  }
  const replying=conversation.enabled&&conversation.pending
  if(replying&&/^(?:새 요청|그만|됐어|요청 취소|그만해)[.! ]*$/.test(text)){
   conversation.reset();log(text,'대기 중인 요청을 취소했어요.');clearSent();return
  }
  const finding=!replying&&/(?:찾아|검색해)\s*(?:줘|주세요)[.!? ]*$/.test(text)
  if(!web&&!files.length&&!crop&&q.length&&!finding){
   const removal=!replying&&props.remove&&removalRequest(screen,el,q)
   if(removal){
    if(removal.el?.locked||Object.values(removal.el?.locks??{}).some(Boolean)){
     log(text,'잠긴 요소예요. 삭제하려면 먼저 잠금을 풀어 주세요.')
    }else if(removal.el){
     log(text,'‘'+removal.el.label+'’ 영역을 빼기 전에 확인해 주세요.')
     props.remove?.(removal.el)
    }else log(text,'어느 영역을 뺄까요? 화면에 보이는 요소 이름을 알려 주세요.')
    clearSent()
    return
   }
   if(q.length>2000){log(text,'요청을 2,000자 이내로 줄여 주세요.');return}
   if(!replying&&conversation.enabled&&/^(?:이|지금|현재)?\s*화면\s*(?:전체)?(?:를|을)?\s*(?:좀|더)?\s*(?:깔끔하게|정돈해|다듬어|심플하게)(?:\s*(?:정돈해|다듬어|해))?(?:\s*(?:줘|주세요))?[.! ]*$/.test(text)&&previewPolish())return
   const layers=describeScreen(p,screen,target)
   const prev=numericEdit.current
   const correction=!replying&&command.match(/^(?:아니|아니다|정정|그럼|방금거|그거)(\d{1,3})(px|픽셀|%)?(?:으로|로)(?:해줘|바꿔줘|해주세요)?$/)
   const delta=!replying&&command.match(/^(?:그럼|거기서|아까보다|방금거)?(\d{1,3})(px|픽셀|%)(?:만|만큼)?(?:더)?(늘려|키워|줄여|낮춰)(?:줘|주세요)?$/)
   const adjustment=correction||delta
   const index=layers.findIndex(l=>l.id===prev?.id)
   if(adjustment&&(!prev||index<0||adjustment[2]&&(adjustment[2]==='%')!==['scale','width'].includes(prev.field))){
    log(text,'어느 부분을 조절할까요? 요소 이름과 원하는 수치를 함께 적어 주세요.');return
   }
   const corrected=adjustment&&prev?[{index,field:prev.field,value:String(delta?prev.value+Number(delta[1])*(/줄여|낮춰/.test(delta[3])?-1:1):Number(adjustment[1]))}]:undefined
   const fit=!replying&&!corrected&&!/[,;\n]|그리고|해주고|바꾸고/.test(text)?autoFit(layers,text,conversation.previous.current):undefined
   const local=fit?{fixed:fit.changes,remaining:'',question:undefined}:corrected?{fixed:corrected,remaining:'',question:undefined}:planTurn(layers,q,conversation.previous.current)
   if(local.question&&!conversation.enabled){log(text,local.question);clearSent();return}
   if(!conversation.enabled&&local.fixed.length&&local.remaining){
    log(text,'일부 요청만 이해해서 변경하지 않았어요. “'+local.remaining.slice(0,80)+'” 부분을 더 구체적으로 적어 주세요.'+((hasServer||editorPreview)?' AI 대화를 켜고 다시 보내도 돼요.':''))
    return
   }
   if(conversation.enabled||local.fixed.length&&!local.remaining){
    if(target&&!layers.some(l=>l.selected)&&/여기|이거|선택한|선택된/.test(text)){log(text,'선택한 요소는 수정할 수 없어요. 잠금 상태를 확인해 주세요.');return}
    if(!layers.length){log(text,'수정 가능한 요소가 없어요. 잠금 상태를 확인해 주세요.');return}
    suggest(undefined)
    const finish=(ops:import('./designOperations').Operation[],question:string)=>{
     if(question){log(text,question);clearSent();return question}
     const result=executeDesign(p,screen,layers,ops)
     conversation.last.current=[]
     waiting.current=''
     if(!result.answer){
      const same='이미 요청한 상태라 그대로 뒀어요.'
      log(text,same);clearSent();return same
     }
     conversation.previous.current=ops.every(o=>o.index===ops[0].index)?layers[ops[0].index].id:undefined
     snapshot(result.project,replying?replying.request+'\n↳ '+text:text,result.answer,!!replying||!!local.remaining&&conversation.enabled)
     commit(result.project,(local.remaining?'AI':'대화')+' · 디자인 수정')
     if(ops.length===1&&['radius','size','pad','width','scale','boxH'].includes(ops[0].field)){
      numericEdit.current={id:layers[ops[0].index].id,field:ops[0].field,value:Number(ops[0].value)}
     }
     after()
     log(text,fit?fit.reason+' '+result.answer:'이렇게 바꿨어요. '+result.answer)
     clearSent()
     return result.answer
    }
    if(conversation.enabled&&!corrected&&!fit)conversation.send(layers,q,p.id,originalText(p).slice(0,400),screen.name,finish,message=>log(text,message))
    else try{finish(local.fixed,'')}catch{log(text,'변경을 적용할 수 없어요. 같은 이름의 화면이 있거나 값이 범위를 벗어났는지 확인해 주세요.')}
    return
   }
  }
  if(crop||(!files.length&&finding&&!wantsVariants(text))){
   const reference=crop&&{query:crop.query,features:crop.features}
   const request=crop?['이미지 · '+crop.query,text].filter(Boolean).join('\n'):text
   log(request,{text,reference})
   setCrop(undefined);clearSent()
   return
  }
  const label=[v.trim(),...files.map(f=>'첨부 · '+f.name)].filter(Boolean).join('\n')
  if(!web&&tools&&wantsVariants(v)){
   lastEdit.current=undefined
   log(label,'시안 3개를 준비했어요. 선택한 시안을 적용하면 해당 화면의 배치와 앱 공통 스타일이 바뀔 수 있어요.')
   tools('brief',q)
   clearSent();attach([])
   return
  }
  function previewPolish(){
   const general=/화면|전체|전반|레이아웃|가독성|정돈|깔끔|버튼/.test(q)
   const polish=general||!subjective.test(q)?polishScreen(p,screen,el,q):undefined
   if(polish){
    if(polish.changes.length){
     exclude([])
     suggest({ask:text,text:v,files,changes:polish.changes,version:p.revision||0,owner,target,visual:true})
     showPreview(polish.changes.some(editable))
    }else log(text,polish.message)
    clearSent()
    return true
   }
   return false
  }
  if(!web&&!files.length&&previewPolish())return
  const direct=!web&&!files.length
  function respond(message:string){
   log(label,message);clearSent()
  }
  function apply(result:ReturnType<typeof turn>){
   const {scope,rows,history,answer}=result
   if(!rows.length){respond('지금 상태에서는 더 조절하기 어려워요. 어떤 부분을 바꿀까요?');return}
   const edits=review(scope,screen,rows)
   const checked=guardProject(p,edits.reduce((current,r)=>r.apply(current),p))
   if(checked.blocked.length){respond('잠긴 요소가 있어서 그대로 뒀어요.');return}
   conversation.last.current=history
   snapshot(checked.project,text,answer)
   commit(checked.project,'비교 · 대화로 디자인 수정')
   after()
   respond(answer)
  }
  function interpret(){
   if(!direct||q.length>2000)return false
   const request=waiting.current&&!tooBig.test(q)?q+' '+waiting.current:q
   const scope=candidates(screen,target,request,p)
   if(!scope.length){respond('수정할 수 있는 요소가 없어요. 잠금 상태를 확인해 주세요.');return true}
   if(/^(?:아니|그럼|좀|조금|조금만|한 번|살짝|더|만|\s)*(?:덜|더|과해|과했|너무 많이)(?:만|해줘|해 줘|해|해봐|[.!? ]|살짝|강하게|약하게)*$/.test(q)||/조금만 덜/.test(q)){
    if(!conversation.last.current.length){respond('어떤 부분을 조절할까요? 화면에서 하나 골라 주세요.');return true}
    apply(refine(scope,conversation.last.current,q))
    return true
   }
   if(tooBig.test(request)){
    const smaller=localPlan(scope,request).filter(r=>r.preset==='shrink')
    if(smaller.length){waiting.current='';apply(turn(scope,smaller));return true}
    if(scope.some(t=>t.hit||t.layer.selected)){
     respond('크기를 줄일 수 없어서 그대로 뒀어요. 크기 잠금이나 최소 배율을 확인해 주세요.');return true
    }
    waiting.current=request.slice(0,250)
    respond('어느 부분이 너무 큰가요? 이름을 알려 주거나 화면에서 선택하고 “여기”라고 해 주세요.')
    return true
   }
   if(!subjective.test(request))return false
   const rows=localPlan(scope,request)
   if(!rows.length){
    waiting.current=request.slice(0,250)
    respond('어디를 다듬을까요? 화면에서 요소를 누르고 “여기”라고 하거나 이름을 알려 주세요.')
   }else{
    waiting.current=''
    apply(turn(scope,rows))
   }
   return true
  }
  if(direct&&/줄이지|작게 하지|하지\s*마|바꾸지|건드리지|그대로\s*둬|수정하지/.test(q)){
   waiting.current='';respond('지금 모습 그대로 둘게요.');return
  }
  const songs=direct&&songCount(p,screen,q)
  if(songs){
   waiting.current=''
   if(songs.next){
    conversation.last.current=[]
    snapshot(songs.next,text,songs.message)
    commit(songs.next,'대화 · 노래 목록 조절')
    after()
   }
   respond(songs.message)
   return
  }
  if(direct&&(tooBig.test(q)||subjective.test(q)||waiting.current||/^(?:조금|살짝|좀|더|덜|과해|아니 조금)/.test(q))&&interpret())return
  if(direct){
   const last=lastEdit.current
   const previous=isFollowUp(text)&&last?.screenId===screen.id&&last.selection===el?.id?screen.elements.find(item=>item.id===last.id):undefined
   const edit=chatEdit(p,screen,previous??el,q)
   if(edit&&(edit.next||edit.unchanged||!conversation.enabled)){
    if(edit.next){
     conversation.last.current=[]
     snapshot(edit.next,text,edit.message)
     lastEdit.current=edit.targetId?{screenId:screen.id,id:edit.targetId,selection:el?.id}:undefined
     commit(edit.next,'대화 · 디자인 수정')
     after()
    }
    log(label,edit.next?edit.message.replace(/\.?$/,'.')+' 실행 취소로 되돌릴 수 있어요.':edit.message)
    clearSent()
    return
   }
   const question=feedbackQuestion(screen,el,q)
   if(question){log(label,question);clearSent();return}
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
   if(interpret())return
   if(hasServer&&!teamServer&&tools&&!files.length&&!/버튼/.test(q)){
    log(label,'기기에서 처리하기 어려운 요청이에요. AI 부분 수정에서 범위와 전송 내용을 확인해 주세요.')
    tools('ai-edit',q)
    return
   }
   log(label,/버튼/.test(q)&&!web&&!p.screens.some(s=>s.elements.some(button))?
     '바꿀 버튼이 아직 없어요. 요소 추가 탭에서 버튼을 넣은 뒤 다시 요청해 주세요.':
     '바꿀 항목을 찾지 못했어요. 색상이나 모서리처럼 한 가지씩 요청해 보세요.')
   if(!files.length)clearSent()
   return
  }
  if(direct&&changes.every(editable)&&!/(삭제|제거|연결|동작)/.test(q)){
   const checked=guardProject(p,changes.reduce((current,r)=>r.apply(current),p))
   if(!checked.blocked.length){
    snapshot(checked.project,text,changes.map(r=>r.title+' → '+r.after).join(' / '))
    commit(checked.project,'대화 · 디자인 수정')
    conversation.last.current=[]
    after();respond(changes.map(r=>r.title+' → '+r.after).join(', ')+'. 반영했어요.');return
   }
  }
  exclude([])
  suggest({ask:label,text:v,files,changes,version:p.revision||0,owner,target})
  clearSent();attach([])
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
  snapshot(checked.project,pending.ask,selected.map(i=>rows[i].title+' → '+rows[i].after).join(' / '))
  commit(checked.project,(rows.some(r=>r.reason)?'비교 · ':'대화 · ')+title+' 적용')
  log(pending.ask,(selected.length===1?rows[selected[0]].title+' 변경 완료. ':selected.length+'개 항목을 변경했어요. ')+(rows.length>selected.length?'나머지는 그대로 뒀어요. ':'')+'실행 취소로 되돌릴 수 있어요.')
  after()
 }
 const question=originalText(p).trim()
 const hasButtons=web?p.web?.pages.some(page=>page.sections.some(s=>s.button||s.pattern&&button(s.pattern))):p.screens.some(s=>s.elements.some(button))
 const hints=web?['포인트를 민트색으로','미니멀 스타일',p.design.dark?'라이트 모드':'다크 모드']:
  el?['모서리 16px','선택한 요소를 보라색으로','글자 18px']:
  [hasButtons?'모든 버튼을 보라색으로':'포인트를 보라색으로','모서리를 둥글게',p.design.dark?'라이트 모드':'다크 모드']
 const music=screen.elements.some(e=>e.block?.part?.view==='titles'&&!e.block.part.fields&&/노래|음악/.test(e.label))
 const sample=music?'연습 기록 화면을 만들어줘. 곡 이름 입력칸과 반복 횟수 카운터, 준비와 연주와 복습 체크리스트를 넣어줘':'오늘의 목표 화면을 만들어줘. 목표 입력칸과 달성 횟수 카운터, 계획과 실천과 회고 체크리스트를 넣어줘'
 const canBuild=!web&&!screen.elements.some(e=>e.block?.plane)&&screen.elements.some(e=>!e.locked&&!e.navigationOnly&&!e.group&&!e.zone&&!Object.values(e.locks||{}).some(Boolean))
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
  {show&&recent&&<Showcase snapshot={recent} close={()=>display(false)}/>}
  {image&&<Screenshot file={image} close={()=>{openImage(undefined);requestAnimationFrame(()=>ref.current?.focus())}} attach={setCrop}/>}
  <div className="dr-log" hidden={compact} ref={feed} aria-live="polite">
   <div className="dr-caption">처음 요청<button onClick={planning}><PenLine size={13}/>기획 수정</button></div>
   <div className="dr-ask">{question?(full?question:question.slice(0,175)):p.attachments?.length?'첨부한 문서로 시작':'빈 화면에서 시작'}{!full&&question.length>175&&'…'}
    {question.length>175&&<button onClick={()=>expand(!full)}>{full?'접기':'전체 보기'}</button>}
   </div>
   <Reply>{variant?<><b>{variant.title}</b> 시안을 골랐어요. </>:null}{!web?'불편한 점을 편하게 말해 주세요. 바로 고쳐 볼게요. 마음에 안 들면 실행 취소로 되돌릴 수 있어요.':'바꾸고 싶은 부분을 적어 주세요.'}</Reply>
   {lines.map((l,i)=><div key={i}><div className="dr-ask">{l.ask}</div>
    {typeof l.answer==='string'?<Reply>{l.answer}</Reply>:<ImageMatches p={p} screen={screen} request={l.answer} add={props.add}/>}
   </div>)}
   {recent&&recent.owner===screen.id&&<div className="pick-replay">
    {comparisons.length>1&&<label className="pick-history">수정 기록
     <select aria-label="비교할 수정 기록" value={comparisons.indexOf(recent)} onChange={e=>chooseEdit(Number(e.target.value))}>
      {comparisons.map((item,i)=><option key={i} value={i}>{i===0?'최근':i+'단계 전'} · {item.request.slice(0,50)}</option>)}
     </select>
    </label>}
    <button onClick={()=>display(true)}><Columns2 size={15}/>수정 전후 비교</button>
    {history[0]===recent&&props.canUndo&&props.revert&&p.revision===(recent.before.revision||1)+1&&!conversation.busy&&!files.length&&!crop&&<button onClick={()=>ask('실행 취소',true)}><Undo2 size={14}/>되돌리기</button>}
   </div>}
   {conversation.busy&&<><div className="dr-ask">{text}</div><Reply><WaitNotice cancel={conversation.cancel}/></Reply></>}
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
   {!compact&&!pending&&!crop&&!web&&(hasServer||editorPreview)&&<div className="dr-feedback">
    <label><input type="checkbox" checked={conversation.enabled} onChange={e=>conversation.toggle(e.target.checked)}/> AI 대화 · {editorPreview?'개인 미리보기':'이 화면에서 바로 수정'}</label>
    <small>명확한 수정은 바로 적용해요. AI가 필요하면 요청과 최근 세 번의 대화, 기획 일부, 화면 이름·요소·속성·목록 내용을 {editorPreview?'이 작업 공간의 Qwen 모델이 처리해요.':'팀 AI 서버로 보내요. 비용이 발생할 수 있어요.'}</small>
   </div>}
   {!compact&&!pending&&!crop&&tools&&hasServer&&<div className="dr-tools">
    <button onClick={()=>tool('ai-edit')}><Sparkles/>AI 부분 수정</button>
   </div>}
   {conversation.pending&&<div className="pick-clarify"><span>이전 요청에 이어서 답하는 중{conversation.pending.plan.fixed.length?' · '+conversation.pending.plan.fixed.length+'개 변경 대기':''}</span><button onClick={()=>{conversation.cancel();conversation.reset();ref.current?.focus()}}>새 요청</button></div>}
   {!conversation.pending&&!compact&&!pending&&!crop&&!files.length&&<div className="dr-chips">{canBuild&&!el&&<>
     {music&&<button disabled={conversation.busy||intake.busy} onClick={()=>ask('한 화면에 5개 보여줘',true)}>5곡씩 보기</button>}
     {!p.screens.some(s=>s.name===(music?'연습 기록':'오늘의 목표'))&&<button disabled={conversation.busy||intake.busy} title={sample} onClick={()=>ask(sample,true)}>+ {music?'연습 기록':'목표'} 화면</button>}
    </>}{hints.map(q=><button key={q} disabled={intake.busy} onClick={()=>ask(q,true)}>{q}</button>)}</div>}
   <div className="dr-field">
    {intake.list}
    {crop&&<CropChip crop={crop} remove={()=>setCrop(undefined)}/>}
    {crop&&!!files.length&&<small className="dr-doc-note">요소를 찾는 동안 문서는 다음 메시지에 남겨 둬요.</small>}
    <textarea readOnly={conversation.busy} ref={ref} aria-label="디자인 변경 대화" value={text} rows={2} onChange={e=>write(e.target.value)} placeholder={conversation.pending?'답변을 입력하거나 새 요청을 선택하세요.':crop?'비슷한 요소를 찾을게요. 설명은 선택이에요.':pending?'새 요청을 보내면 이전 제안을 대체해요.':'불편한 점을 말하거나 이미지를 첨부해 보세요.'} onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.nativeEvent.isComposing&&e.keyCode!==229){e.preventDefault();ask(text)}}}/>
    <div>{intake.button}<span title="AI에 보낼 내용은 전송 전에 확인할 수 있어요">{web?'웹':el?el.label:screen.name}</span>
     <button className="dr-submit" disabled={conversation.busy||(!text.trim()&&!files.length&&!crop)||intake.busy} onClick={()=>ask(text)} aria-label={crop?'비슷한 요소 찾기':!web?'변경 요청 보내기':'변경 제안 보기'}><ArrowUp/></button></div>
   </div>
  </div>
 </div>
}
