import type {El,Project,Screen} from '../types'
import {generated,pattern} from '../composed/schema'
import {uid} from '../data'
import {guardProject,propertyLocked} from '../edits/locks'
import {canVisit} from '../planning/access'
import {applyPlan,planEdits,planLayerMove} from '../studio-commands'
import {measureLayer,measureLayers,roomBelowContent} from '../studio-metrics'
import {calendarEdit} from './calendarEdit'
import {button,changesFor} from './changes'
import {renameText} from './InlineText'

type Result={next?:Project;message:string;unchanged?:boolean;targetId?:string}
const compact=(text:string)=>text.normalize('NFKC').toLowerCase().replace(/\s/g,'')
const all=/모든|전체|모두|전부|다같이/
const title=(el:El)=>el.type==='title'||generated(el)?.kind==='text'
const name=(el:El)=>el.label.trim()||'요소'

export function isFollowUp(text:string){
 const query=compact(text)
 return !/^(?:앱전체|앱배경|화면전체|화면배경|모든|전부|전체|포인트색)/.test(query)&&
  /조금더|좀더|조금만|한번더|한단계더|그(?:거|것|버튼|요소|제목)|방금|아까|이어서|^(?:위로|아래로|왼쪽(?:으로|위|아래)|오른쪽(?:으로|위|아래)|[좌우][상하](?:단|향)|[←→↑↓↖↗↙↘])/.test(query)
}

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

function connectScreen(p:Project,screen:Screen,selected:El|undefined,text:string):Result|undefined{
 const click=/^(.*?)\s*(?:을|를)?\s*(?:누르면|클릭하면|눌렀을\s*때|클릭했을\s*때)\s+(.+?)\s*(?:으?로)\s*(?:이동하게|이동하도록|넘어가게|가게|열리게|보내|연결해|이동해)\s*(?:해\s*)?(?:줘|주세요)?[.!?]*$/.exec(text)
 const link=/^(.+?버튼)\s*(?:을|를|은|는)?\s+(.+?)\s*(?:으?로|에)\s*(?:연결해|연결)\s*(?:줘|주세요)?[.!?]*$/.exec(text)
 const match=click??link
 if(!match)return
 const [,source,destination]=match
 const choices=namedElement(screen,source).filter(button)
 const generic=/^(?:이\s*|선택한\s*)?버튼$/.test(source.trim())||!source.trim()
 const from=choices.length===1?choices[0]:choices.find(el=>el.id===selected?.id)??(generic?findElement(screen,selected,'버튼'):undefined)
 if(!from||!button(from))return {message:'연결할 버튼의 문구를 적거나 버튼을 화면에서 선택해 주세요.'}
 if(propertyLocked(from,'action'))return {message:name(from)+' 버튼의 동작이 잠겨 있어요.'}
 if(from.overlay||p.routeSettings?.external.includes(from.id)||!['none','demo','navigate'].includes(from.action)){
  return {message:name(from)+' 버튼에는 다른 동작이 연결돼 있어요. 화면 이동만 하는 버튼을 따로 추가해 주세요.'}
 }
 const normalizeScreen=(value:string)=>compact(value).replace(/["“”'‘’]/g,'')
 const wanted=normalizeScreen(destination)
 const exact=p.screens.filter(page=>normalizeScreen(page.name)===wanted)
 const matches=exact.length?exact:p.screens.filter(page=>normalizeScreen(page.name).replace(/화면$/,'')===wanted.replace(/화면$/,''))
 const [to]=matches
 if(!to||matches.length!==1)return {message:matches.length?'이름이 같은 화면이 여러 개 있어요. 대상 화면에 서로 다른 이름을 붙여 주세요.':'“'+destination+'” 화면을 찾지 못했어요. 화면 목록에 있는 이름을 적어 주세요.'}
 if(to.id===screen.id)return {message:'현재 화면과 다른 화면을 골라 주세요.'}
 if(!screen.roles.length||!screen.roles.every(role=>canVisit(p,to,role))){
  return {message:'현재 화면을 사용하는 역할 중 일부가 '+to.name+' 화면에 접근할 수 없어요.'}
 }
 if(from.action==='navigate'&&from.target===to.id)return {message:'이미 '+to.name+' 화면으로 연결돼 있어요.',unchanged:true}
 return {next:withElements(p,screen,screen.elements.map(el=>el.id===from.id?{...el,action:'navigate',target:to.id,navigationOnly:true}:el)),message:name(from)+' 버튼을 '+to.name+' 화면으로 연결했어요.'}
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
 return {next:withElements(p,screen,elements),targetId:from.id,message:name(from)+' 요소를 '+name(to)+' '+match[3]+'로 옮겼어요.'}
}

function pairElement(screen:Screen,text:string){
 const named=namedElement(screen,text)
 if(named.length)return named.length===1?named[0]:undefined
 const candidates=/날짜\s*(?:선택|고르기)|달력|캘린더/.test(text)?screen.elements.filter(el=>generated(el)?.kind==='calendar'):
  /예약\s*버튼/.test(text)?screen.elements.filter(el=>button(el)&&/예약/.test(el.label)):undefined
 return candidates?candidates.length===1?candidates[0]:undefined:findElement(screen,undefined,text)
}

function pairLayout(p:Project,screen:Screen,text:string,measurable:boolean):Result|undefined{
 const spacing=/(?:사이|두 요소|이랑|하고|[과와랑]\s+).*(?:간격|거리|여백)/.test(text)&&/줄여|줄이|좁혀|좁게|늘려|늘리|넓혀|넓게|맞춰/.test(text)
 const edge=/(왼쪽|오른쪽|위쪽|아래쪽)\s*(?:끝|선|가장자리)|(가로|세로)\s*(?:가운데|중앙)/.exec(text)
 const align=!!edge&&/(?:이랑|하고|[과와랑])\s+/.test(text)&&/맞춰|정렬/.test(text)
 if(!spacing&&!align)return
 if(!measurable)return {message:'현재 배치를 기준으로 계산해야 해요. 앞의 변경을 먼저 적용한 뒤 간격이나 정렬을 요청해 주세요.'}
 const pair=/^(.+?)\s*(?:이랑|랑|하고|[과와])\s+(.+?)\s*(?:사이|(?:의\s*)?(?:(?:가로|세로|좌우|상하)?\s*(?:간격|거리)|(?:왼쪽|오른쪽|위쪽|아래쪽)\s*(?:끝|선|가장자리)|(?:가로|세로)\s*(?:가운데|중앙)))/.exec(text)
 if(!pair)return {message:'간격이나 정렬을 바꿀 두 요소의 이름을 적어 주세요.'}
 const first=pairElement(screen,pair[1]),second=pairElement(screen,pair[2])
 if(!first||!second||first.id===second.id)return {message:'이 화면에서 서로 다른 두 요소를 찾지 못했어요. 화면에 보이는 이름을 적어 주세요.'}
 const boxes=measureLayers(first,second)
 if(!boxes)return {message:'두 요소를 화면에서 함께 표시한 뒤 다시 요청해 주세요.'}
 const [a,b]=boxes
 const gap=(axis:'x'|'y')=>Math.max(b[axis].start-a[axis].end,a[axis].start-b[axis].end)
 const tail=text.slice(pair[0].length)
 const wording=text.slice(pair[0].indexOf(pair[2])+pair[2].length)
 const preferred=/가로|좌우/.test(wording)?'x':/세로|상하/.test(wording)?'y':undefined
 const gapAxes:('x'|'y')[]=preferred?[preferred]:['x','y']
 const axes:('x'|'y')[]=align?[edge![3]==='가로'||edge![1]==='왼쪽'||edge![1]==='오른쪽'?'x':'y']:
  gapAxes.filter(axis=>gap(axis)>=0)
 if(!axes.length)return {message:'두 요소가 선택한 방향으로 겹쳐 있어요. 먼저 한 요소를 옮긴 뒤 간격을 조절해 주세요.'}
 if(align&&gap(axes[0]==='x'?'y':'x')<0)return {message:'끝을 맞추면 두 요소가 겹쳐요. 먼저 한 요소의 위치를 옮겨 주세요.'}
 const anchor=axes.includes('y')&&a.y.start>b.y.start?1:0
 const fixed=boxes[anchor],moving=boxes[1-anchor],target=anchor===0?second:first
 if(target.group)return {message:'그룹으로 묶인 요소예요. 그룹에서 분리한 뒤 위치를 조절해 주세요.'}
 const delta={x:0,y:0}
 const pixels=tail.match(/(\d+)\s*(?:px|픽셀)/i)
 const amount=pixels?Number(pixels[1]):undefined
 const narrower=/줄여|줄이|좁혀|좁게/.test(tail)
 if(spacing&&!align&&amount===undefined&&!narrower&&!/늘려|늘리|넓혀|넓게/.test(tail))return {message:'두 요소 사이를 더 좁힐까요, 더 넓힐까요?'}
 for(const axis of axes){
  if(align){
   const end=edge![1]==='오른쪽'||edge![1]==='아래쪽'
   const position=(range:{start:number;end:number})=>edge![3]?(range.start+range.end)/2:end?range.end:range.start
   delta[axis]=position(fixed[axis])-position(moving[axis])
   continue
  }
  const distance=Math.max(0,gap(axis))
  const amountToMove=amount??(narrower?Math.max(4,Math.round(distance/3)):8)
  const targetGap=amount!==undefined&&/(?:px|픽셀)\s*(?:으?로|에)/i.test(tail)?amount:
   narrower?Math.max(0,distance-amountToMove):distance+amountToMove
  const sign=moving[axis].start>=fixed[axis].end?1:-1
  delta[axis]=(targetGap-distance)*sign
 }
 const movement=planLayerMove(p,screen,target,delta)
 if(movement.blocked)return {message:name(target)+' 요소의 위치가 잠겨 있어요.'}
 if(!movement.row)return {message:'두 요소가 이미 그 위치에 있거나 배치 한계에 도달했어요.',unchanged:true}
 return {next:applyPlan(p,[movement.row]),targetId:target.id,message:align?'‘'+name(first)+'’와 ‘'+name(second)+'’의 정렬을 맞췄어요.':'‘'+name(first)+'’와 ‘'+name(second)+'’ 사이 간격을 조절했어요.'}
}

function one(p:Project,screen:Screen,selected:El|undefined,text:string,measurable:boolean):Result|undefined{
 const query=compact(text)
 if(/하지마|하지않|바꾸지|제외하고|그대로둬|취소해/.test(query))return
 const structural=pairLayout(p,screen,text,measurable)??connectScreen(p,screen,selected,text)??calendarEdit(p,screen,selected,text)??wording(p,screen,selected,text)??order(p,screen,selected,text)??addElement(p,screen,text)
 if(structural)return structural
 const below=/(?:아래|아랫부분|하단|밑)(?:의|쪽)?(?:여백|빈공간)/.test(query)
 let instruction=text
 let ids=selected?[selected.id]:[]
 if(below&&!/말고|제외/.test(query)&&/줄여|줄이|좁혀|너무많/.test(query)){
  if(!measurable)return {message:'앞의 변경을 먼저 적용한 뒤 화면 아래 여백을 줄여 달라고 요청해 주세요.'}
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
  .replace(/(바꾸|키우|줄이|늘리|옮기|하|바꿔|키워|줄여|늘려|옮겨|해)(?:\s*주)?고(?:\s*,\s*|\s+)/g,(_,verb:string)=>{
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
 const touched=new Set<string>()
 let hasUnscopedChange=false
 const summary:string[]=[]
 for(const request of instructions){
  const active=current.screens.find(s=>s.id===screen.id)??screen
  const selection=active.elements.find(el=>el.id===focus)
  const result=one(current,active,selection,request,current===p)
  if(!result?.next&&!result?.unchanged){
   if(instructions.length===1)return result
   return {message:'한 번에 적용하지 못했어요. “'+request+'” · '+(result?.message??'대상과 바꿀 내용을 조금 더 구체적으로 적어 주세요.')}
  }
  if(result.next){
   const updated=result.next.screens.find(s=>s.id===screen.id)
   const previous=new Map(active.elements.map(el=>[el.id,el]))
   const affected=result.targetId?[result.targetId]:(updated?.elements??[]).filter(el=>previous.get(el.id)!==el).map(el=>el.id)
   affected.forEach(id=>touched.add(id))
   if(affected.length!==1)hasUnscopedChange=true
   focus=affected.length===1?affected[0]:undefined
   current=result.next
  }
  summary.push(result.message)
 }
 if(current===p)return summary.length?{message:summary.join(' / ')}:undefined
 const checked=guardProject(p,current)
 if(checked.blocked.length)return {message:'잠금과 충돌해 변경을 적용하지 않았어요. '+checked.blocked.join(' · ')}
 return {next:checked.project,message:summary.join(' / '),targetId:!hasUnscopedChange&&touched.size===1?touched.values().next().value:undefined}
}
