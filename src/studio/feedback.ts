import type {El,Screen} from '../types'
import {generated} from '../composed/schema'

const compact=(text:string)=>text.normalize('NFKC').replace(/\s+/g,'')

export function feedbackTargets(screen:Screen,text:string){
 const query=compact(text)
 const names=screen.elements.filter(el=>compact(el.label).length>1&&query.includes(compact(el.label)))
 const people=/함께(?:하는사람|공부하는사람|공부중|있는사람)|참여자|공부친구/.test(query)
 const time=/공부(?:한)?시간|집중시간/.test(query)
 return screen.elements.filter(el=>{
  const block=generated(el)
  return names.includes(el)||people&&block?.part?.view==='faces'||
   time&&/공부(?:한)?시간|집중시간/.test(compact(el.label))
 })
}

export function feedbackQuestion(screen:Screen,selected:El|undefined,text:string){
 if(!/별로|구려|구리|예쁘지않|안예뻐|안이뻐|안이쁘|안예쁘|마음에안들|어색|촌스럽|거슬|너무복잡|산만|왜.{0,20}(?:있|나오).{0,15}(?:모르|몰라)|불필요/.test(compact(text)))return
 const named=feedbackTargets(screen,text)
 const targets=named.length?named:selected?[selected]:[]
 if(!targets.length)return '어느 부분을 빼거나 바꿀까요? 화면에 보이는 요소 이름이나 바꾸고 싶은 점을 알려 주세요.'
 const visible=targets.slice(0,3).map(el=>'‘'+el.label+'’').join(', ')
 const subject=targets.length>1?visible+' 중 어떤 부분을 빼거나 바꿀까요?':visible+' 영역을 뺄까요, 아니면 문구나 배치를 바꿀까요?'
 return subject+' 예를 들어 “'+targets[0].label+' 영역을 빼 줘”처럼 알려 주세요.'
}

export function removalRequest(screen:Screen,selected:El|undefined,text:string){
 const match=/^(.+?)\s*(?:빼|빼줘|없애|제거해|삭제해)\s*(?:줘|주세요)?[.!?]*$/.exec(text)
 if(!match||/말고|제외하고|하지않|않게/.test(compact(text)))return
 const subject=compact(match[1]).replace(/["“”‘’']/g,'')
 const generic=/^(?:이|선택한)(?:영역|요소|레이어|부분)(?:을|를)?$/.test(subject)
 const matches=feedbackTargets(screen,match[1]).filter(el=>{
  const label=compact(el.label)
  return !!label&&subject.startsWith(label)&&/^(?:영역|요소|레이어|부분)?(?:을|를|은|는|도)?$/.test(subject.slice(label.length))
 })
 if(!matches.length&&!generic&&!/(?:영역|요소|레이어|부분)(?:을|를)?$/.test(subject))return
 const el=matches.length===1?matches[0]:matches.find(item=>item.id===selected?.id)??(generic?selected:undefined)
 return {el}
}
