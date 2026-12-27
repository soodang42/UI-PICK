import type {El,Project,Screen} from '../types'
import {generated,pattern} from '../composed/schema'
import {uid} from '../data'
import {guardProject,propertyLocked} from '../edits/locks'
import {applyPlan,planEdits} from '../studio-commands'
import {measureLayer,roomBelowContent} from '../studio-metrics'
import {calendarEdit} from './calendarEdit'
import {button,changesFor} from './changes'
import {renameText} from './InlineText'

type Result={next?:Project;message:string;unchanged?:boolean}
const compact=(text:string)=>text.normalize('NFKC').toLowerCase().replace(/\s/g,'')
const all=/모든|전체|모두|전부|다같이/
const title=(el:El)=>el.type==='title'||generated(el)?.kind==='text'
const name=(el:El)=>el.label.trim()||'요소'

function namedElement(screen:Screen,text:string){
 const query=compact(text)
 const matches=screen.elements.filter(el=>compact(el.label).length>1&&query.includes(compact(el.label)))
 const longest=Math.max(0,...matches.map(el=>compact(el.label).length))
 return matches.filter(el=>compact(el.label).length===longest)
}

function findElement(screen:Screen,selected:El|undefined,text:string){
 const named=namedElement(screen,text)
 if(named.length)return named.length===1?named[0]:named.find(el=>el.id===selected?.id)
 if(/제목|타이틀/.test(text))return screen.elements.find(title)
 if(/버튼/.test(text)){
  const buttons=screen.elements.filter(button)
  return buttons.find(el=>el.id===selected?.id)??(buttons.length===1?buttons[0]:undefined)
 }
 return selected
}

function withElements(p:Project,screen:Screen,elements:El[]){
 return {...p,screens:p.screens.map(s=>s.id===screen.id?{...s,elements}:s)}
}

function wording(p:Project,screen:Screen,selected:El|undefined,text:string):Result|undefined{
 const input=text.replace(/[.!?]+$/,'')
 const quoted=/^(.*?)\s*["“‘']([^"”’']+)["”’']\s*(?:으?로)?\s*(?:바꿔|변경해|수정해|써|해)\s*(?:줘|주세요)?$/.exec(input)
 const plain=/^(.*?(?:문구|제목|라벨|버튼\s*이름))\s*(?:을|를|은|는)\s+(.+?)\s*(?:으로|로)\s*(?:바꿔|변경해|수정해|해)\s*(?:줘|주세요)?$/.exec(input)
 const match=quoted??plain
 if(!match)return
 const [,subject,raw]=match
 if(/글자\s*(?:크기|색|굵기)|폰트|글꼴|모서리|여백|배경/.test(subject))return
 const label=raw.trim()
 const el=findElement(screen,selected,subject)
 if(!el)return {message:'어느 문구를 바꿀지 요소 이름을 적거나 화면에서 선택해 주세요.'}
 if(el.locked||Object.values(el.locks??{}).some(Boolean))return {message:name(el)+' 요소가 잠겨 있어요.'}
 if(!label||label.length>(el.block?64:80))return {message:'새 문구를 더 짧게 적어 주세요.'}
 if(el.label===label)return {message:'이미 같은 문구예요.',unchanged:true}
 return {next:withElements(p,screen,screen.elements.map(row=>row.id===el.id?renameText(row,undefined,label):row)),message:name(el)+' → '+label}
}

function addElement(p:Project,screen:Screen,text:string):Result|undefined{
 const match=/(?:["“‘']([^"”’']+)["”’']\s*(?:이라는|라고 적힌)?\s*)?(버튼|안내 문구|제목|입력칸|검색창)\s*(?:을|를)?\s*(?:하나\s*)?(?:추가해|넣어|만들어)\s*(?:줘|주세요)?[.!?]*$/.exec(text)
 if(!match)return
 if(match.index>0&&!/^(?:이\s*화면에|현재\s*화면에|아래에|맨\s*아래에)\s*$/.test(text.slice(0,match.index)))return
 const [,labelHint,type]=match
 const kinds={버튼:'button','안내 문구':'text',제목:'text',입력칸:'field',검색창:'search'} as const
 const kind=kinds[type as keyof typeof kinds]
 const label=labelHint?.trim()||type
 if(label.length>64)return {message:'요소에 표시할 문구를 더 짧게 적어 주세요.'}
 if(screen.elements.some(el=>generated(el)?.plane))return {message:'이 화면의 자유 배치에서는 요소 추가 탭에서 위치를 골라 주세요.'}
 const element:El={id:uid(),type:pattern[kind],label,action:'none',block:{kind,label,items:[],span:'full'}}
 return {next:withElements(p,screen,[...screen.elements,element]),message:label+' 요소를 화면 아래에 추가했어요.'}
}

function order(p:Project,screen:Screen,selected:El|undefined,text:string):Result|undefined{
 const match=/^(.+?)\s*(?:을|를|은|는)\s+(.+?)\s*(?:바로\s*)?(위|아래)(?:로|에)\s*(?:옮겨|이동해|배치해|놓아|둬)\s*(?:줘|주세요)?[.!?]*$/.exec(text)
 if(!match)return
 const from=findElement(screen,selected,match[1])
 const to=findElement(screen,undefined,match[2])
 if(!from||!to||from.id===to.id)return {message:'옮길 요소와 기준이 될 다른 요소의 이름을 적어 주세요.'}
 const start=screen.elements.indexOf(from),end=screen.elements.indexOf(to)
 const affected=screen.elements.slice(Math.min(start,end),Math.max(start,end)+1)
 if(affected.some(el=>propertyLocked(el,'y')||!!el.group))return {message:'이동 범위에 잠겼거나 그룹에 묶인 요소가 있어요.'}
 if(affected.some(el=>generated(el)?.plane||(el.zone??'body')!==(from.zone??'body')))return {message:'이 배치에서는 요소 순서를 바꾸려면 화면에서 직접 옮겨 주세요.'}
 const elements=screen.elements.filter(el=>el.id!==from.id)
 elements.splice(elements.indexOf(to)+(match[3]==='아래'?1:0),0,from)
 if(elements.every((el,i)=>el===screen.elements[i]))return {message:'이미 그렇게 배치되어 있어요.',unchanged:true}
 return {next:withElements(p,screen,elements),message:name(from)+' 요소를 '+name(to)+' '+match[3]+'로 옮겼어요.'}
}

function one(p:Project,screen:Screen,selected:El|undefined,text:string):Result|undefined{
 const query=compact(text)
 if(/하지마|하지않|바꾸지|제외하고|그대로둬|취소해/.test(query))return
 const structural=calendarEdit(p,screen,selected,text)??wording(p,screen,selected,text)??order(p,screen,selected,text)??addElement(p,screen,text)
 if(structural)return structural
 const below=/(?:아래|아랫부분|하단|밑)(?:의|쪽)?(?:여백|빈공간)/.test(query)
 let instruction=text
 let ids=selected?[selected.id]:[]
 if(below&&!/말고|제외/.test(query)&&/줄여|줄이|좁혀|너무많/.test(query)){
  const space=roomBelowContent(screen)
  if(!space||namedElement(screen,text).some(el=>el.id!==space.el.id))return {message:'현재 화면에서 줄일 수 있는 하단 빈 공간을 찾지 못했어요.'}
  ids=[space.el.id]
  instruction='선택한 요소를 아래로 '+space.amount+'px 옮겨 줘'
 }else if(below||/(?:위쪽|상단|왼쪽|오른쪽)(?:의|쪽)?(?:여백|패딩|빈공간)/.test(query)){
  return {message:'안쪽 여백 전체를 조절하려면 요소 이름과 함께 여백을 줄이거나 늘려 달라고 적어 주세요.'}
 }else if(!all.test(query)&&namedElement(screen,text).length>1&&!findElement(screen,selected,text)){
  return {message:'이름이 같은 요소가 여러 개 있어요. 바꿀 요소를 화면에서 선택해 주세요.'}
 }else if(!all.test(query)){
  const el=findElement(screen,selected,text)
  if(el){
   ids=[el.id]
   const fontSize=/제목|타이틀/.test(query)&&/키워|크게|줄여|작게/.test(query)&&!/(?:글자|폰트|굵기|배경|여백|버튼|레이어|모서리|너비|높이|위치|그림|아이콘|폭|비율|덜)/.test(query)
   if(fontSize)instruction='글자를 '+(/줄여|작게/.test(query)?'작게':'크게')+' 해 줘'
   // Use the resolved name rather than inheriting a previous selection in the editor.
   instruction='선택한 요소 '+instruction
  }
 }
 const plan=planEdits(p,screen,ids,instruction,measureLayer)
 if(plan.skipped)return {message:plan.rows.length?'요청 범위에 잠긴 요소가 있어 변경을 보류했어요.':plan.message}
 if(!plan.rows.length&&plan.unchanged)return {message:plan.message,unchanged:true}
 if(plan.rows.length===1||plan.rows.length>1&&all.test(query)){
  const row=plan.rows[0]
  const message=below?'맨 아래 요소를 내려 화면 하단 빈 공간을 줄였어요.':plan.rows.length===1?row.title+' · '+row.before+' → '+row.after:plan.rows.length+'개 요소에 적용했어요.'
  return {next:applyPlan(p,plan.rows),message}
 }
 if(ids.length===0&&/^(?:앱|전부|전체|화면|배경|포인트|다크|라이트|어두운|밝은)/.test(query)){
  const rows=changesFor(text,{p,screen})
  if(rows.length===1&&rows[0].title.startsWith('전체')&&!rows[0].locked){
   const row=rows[0]
   return row.same?{message:'이미 같은 설정이에요.',unchanged:true}:{next:row.apply(p),message:row.title+' · '+row.before+' → '+row.after}
  }
 }
}

function steps(text:string){
 const sections=text.match(/"[^"]*"|“[^”]*”|'[^']*'|‘[^’]*’|[^"'“‘]+|./g)??[text]
 return sections.map(part=>/^["“'‘]/.test(part)?part:part
  .replace(/(바꾸|키우|줄이|늘리|옮기|하|바꿔|키워|줄여|늘려|옮겨|해)(?:\s*주)?고\s+/g,(_,verb:string)=>{
   const forms:Record<string,string>={바꾸:'바꿔',키우:'키워',줄이:'줄여',늘리:'늘려',옮기:'옮겨',하:'해'}
   return (forms[verb]??verb)+' 줘\n'
  })
  .replace(/\s*(?:그리고|또한)\s+/g,'\n')
  .replace(/,\s+(?=[가-힣])/g,'\n')).join('').split('\n').map(part=>part.trim()).filter(Boolean)
}

export function chatEdit(p:Project,screen:Screen,selected:El|undefined,text:string):Result|undefined{
 const instructions=steps(text)
 let current=p
 let focus=selected?.id
 const summary:string[]=[]
 for(const request of instructions){
  const active=current.screens.find(s=>s.id===screen.id)??screen
  const selection=active.elements.find(el=>el.id===focus)
  const result=one(current,active,selection,request)
  if(!result?.next&&!result?.unchanged){
   if(instructions.length===1)return result
   return {message:'한 번에 적용하지 못했어요. “'+request+'” · '+(result?.message??'대상과 바꿀 내용을 조금 더 구체적으로 적어 주세요.')}
  }
  if(result.next)current=result.next
  if(!all.test(compact(request)))focus=findElement(active,selection,request)?.id??focus
  summary.push(result.message)
 }
 if(current===p)return summary.length?{message:summary.join(' / ')}:undefined
 const checked=guardProject(p,current)
 if(checked.blocked.length)return {message:'잠금과 충돌해 변경을 적용하지 않았어요. '+checked.blocked.join(' · ')}
 return {next:checked.project,message:summary.join(' / ')}
}
