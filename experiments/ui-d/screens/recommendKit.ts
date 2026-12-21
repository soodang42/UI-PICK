import {catalogList} from './catalogList'
import {getBlock,inferBlocks,sampleInfo,unpack,type Block} from './assembly'
import {semanticMany} from './ranker/semantic'
import type {SuggestionGroup} from './ranker/multi'

export type Plan=SuggestionGroup&{native?:Block}
const directive=/^(?:[은는이가도만을를]|기능|화면|바로가기|창|설정|관리|편집)*(?:$|추가|넣|붙|보여|열어|사용|지원|만들|작성|수정|연결|쓸수|원해|있으면|필요|있게|같이|부탁|해줘|만들어)/
const delimiters=/[,，.。\n;+·]|(?:[-—–]+|그리고|또한|추가로|하고|[놓넣주하두이리키르들되시]고|고서|하며|면서|이?랑|[와과])\s+/
function assemble(text:string){
 const source=text.normalize('NFKC')
 const explicit=catalogList(source)
 if(explicit){
  const native=explicit.filter(g=>g.native)
  return {list:native.map(g=>g.native!),plans:explicit,native,hasSamples:native.length<explicit.length}
 }
 const clauses=source.replace(/(?:기획|아이디어|작업|앱|요청|회의)\s*(?:메모|노트|체크리스트)(?=\s*[:：]?\s*\n)/g,'').split(delimiters)
 const list=inferBlocks(source)
 const groups:Plan[]=semanticMany(source).filter(g=>!(
  g.items[0].id==='pro-profile'&&list.includes('editMe')&&/프로필\s*(?:설정|수정|바꾸|편집|관리)/.test(g.text)))
 const native:Plan[]=[]
 const menuLabels=groups.filter(g=>g.action==='화면 이동').map(g=>g.text)
 for(const id of list){
  const [,name,detail,pattern]=getBlock(id)!
  // A map in a list, menu labels and a calendar in a date picker are context,
  // not necessarily extra app features. Keep explicit independent requests.
  const unit=clauses.find(c=>{
   const hit=c.match(id==='note'?/메모장?/:id==='rooms'?/채팅방?|단톡방?|대화방|메신저|실시간\s*대화/:pattern!)
   if(!hit&&!c.includes(name))return false
   const after=c.slice(hit?(hit.index||0)+hit[0].length:c.indexOf(name)+name.length).replace(/\s/g,'')
   if(!directive.test(after))return false
   if(groups.some(g=>g.action==='버튼 실행'&&g.text.includes(hit?.[0]||name))&&/버튼|단추/.test(hit?.[0]||''))return false
   if(id==='check'&&/다음\s*할\s*일|남은\s*할\s*일/.test(c)&&!c.includes(name)&&groups.some(g=>g.action==='결과 알림'))return false
   if(!after&&menuLabels.some(s=>s.includes(hit?.[0]||name)&&/(홈|마이|설정|탭|프로필).{0,16}(메뉴|고정|오가|이동|탭)/.test(s)))return false
   return true
  })
  if(!unit){
   // Camera study is expressed as a verb, so its normalized native ID
   // often has no matching literal noun in the original sentence.
   if(id!=='callLobby'||!/(?:캠|카메라|화상)/.test(source))continue
  }
  const clause=unit?.trim()||name
  if(groups.some(g=>g.items[0].name.includes(name)&&clause.includes(g.items[0].name)||
    (id==='agenda'||id==='date')&&g.action==='날짜 선택'&&/(?:달력|예약일|날짜|캘린더)/.test(clause)||
    id==='gallery'&&g.action==='목록 탐색'&&/갤러리/.test(clause)))continue
  native.push({native:id,text:clause,action:name,items:[{id,name,reason:detail}]})
 }
 const plans=[...groups,...native].sort((a,b)=>source.indexOf(a.text)-source.indexOf(b.text))
 return {list,plans,native,hasSamples:groups.length>0}
}
export function planKit(text:string):Plan[]{
 const {plans,hasSamples}=assemble(text)
 // A single native command is already handled by the app editor.
 return hasSamples||plans.length>1?plans:[]
}
export const blockFor=(g:Plan,id:string):Block=>g.native??('ui:'+id as Block)
export function addPlans(selected:Block[],extra:Block[]){
 return unpack([...selected,...extra].join()).join()
}
export function replaceable(selected:Block[],action:string){
 const peers=selected.filter(k=>sampleInfo(k)?.actions[0]===action)
 return peers.length===1?peers[0]:undefined
}
export function initialKit(text:string){
 const {list,native,hasSamples}=assemble(text)
 if(!hasSamples)return list
 return list.filter(k=>native.some(g=>g.native===k)||!['agenda','editMe','gallery','mapSearch','date','checkout','note'].includes(k))
}