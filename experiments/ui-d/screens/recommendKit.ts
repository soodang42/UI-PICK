import {catalogList} from './catalogList'
import {getBlock,inferBlocks,sampleInfo,unpack,type Block} from './assembly'
import {semanticMany} from './ranker/semantic'
import type {SuggestionGroup} from './ranker/multi'

export type Plan=SuggestionGroup&{native?:Block}
const directive=/^(?:[은는이가도만을를]|기능|화면|바로가기|창|설정|관리|편집)*(?:$|보고싶|하는거|하는것|되게|기록해|볼수|보이게|추가|넣|붙|보여|열어|사용|지원|만들|작성|수정|연결|쓸수|원해|있으면|필요|있게|같이|부탁|해줘|만들어)/
const delimiters=/[,，.。\n;+·]|(?:[-—–]+|그리고|또한|추가로|하고|(?<=[놓넣주하두이리키르들되시])고|고서|하며|면서|이?랑|(?<!결|사|효|학)[와과])\s+/
const partSeparator=new RegExp('('+delimiters.source+')')
function assemble(text:string){
 const source=text.normalize('NFKC')
 const explicit=catalogList(source)
 if(explicit){
  const native=explicit.filter(g=>g.native)
  return {list:native.map(g=>g.native!),plans:explicit,native,hasSamples:native.length<explicit.length}
 }
 const clauses=source.replace(/(?:기획|아이디어|작업|앱|요청|회의)\s*(?:메모|노트|체크리스트)(?=\s*[:：]?\s*\n)/g,'').split(delimiters)
 const list=inferBlocks(source)
 let groups:Plan[]=semanticMany(source).filter(g=>!(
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
   if(id==='agenda'&&/티켓|승차권|입장권|초대장/.test(c)&&/모양|형태|처럼|한장|디자인/.test(c))return false
   if(id==='mapSearch'&&/핀|약도|지도/.test(c)&&/길\s*(?:찾|안내|설명)|찾아오는\s*길|찾아가는\s*길|오는\s*길/.test(c))return false
   if(id==='mapSearch'&&/(?:공|편|까|하|일|물|할|을|볼|는|한|된|인지|될|가)지도/.test(c)&&!/(?<![가-힣])지도/.test(c))return false
   // Names of actions in a menu are the menu's content. A nominal list of
   // actions must not create a second set of independent shortcut screens.
   if(groups.some(g=>/^(?:pro-fab|speed-dial|action-sheet)$/.test(g.items[0].id)
    &&g.text.includes(c.trim())&&/부채|펼쳐|퍼지|여러|더보기|길게누|꾹누/.test(g.text.replace(/\s/g,''))))return false
   if(!/추가|넣어|별개|따로/.test(c)&&groups.some(g=>{
    if(!g.text.includes(c.trim()))return false
    const kind=g.items[0].id
    if(kind==='pro-map-list')return /지도\s*(?:와|랑|이랑)|연동|찍|핀|연결|목록.{0,9}지도/.test(g.text)
    if(kind==='pro-fab'||kind==='speed-dial')return /버튼|더하기|플러스|부채꼴|펼치|퍼지/.test(g.text)
    if(kind==='action-sheet')return /메뉴|작업|길게|꾹|누르면/.test(g.text)
    return g.action==='화면 이동'&&/탭|이동|고정|메뉴|오가/.test(g.text)
   }))return false
   const after=c.slice(hit?(hit.index||0)+hit[0].length:c.indexOf(name)+name.length).replace(/\s/g,'')
   if(!directive.test(after))return false
   if(groups.some(g=>g.action==='버튼 실행'&&g.text.includes(hit?.[0]||name))&&/버튼|단추/.test(hit?.[0]||''))return false
   if(id==='check'&&/(?:다음|남은)(?:에)?\s*할\s*일/.test(c)&&!c.includes(name)&&groups.some(g=>g.action==='결과 알림'))return false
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
 // If compact lists combine native pages and catalogue controls, resolve
 // only the remaining spans. For instance '나의 프로필' and '메모' should
 // not also become a profile card and a writing button.
 const isNative=new Set(native.map(g=>g.text))
 const independent=clauses.filter(t=>isNative.has(t.trim()))
 if(independent.length && clauses.length>1 && !/(?:빼|삭제|제외|지워|없이|말고|않|하지마|필요없)/.test(source.replace(/\s/g,''))){
  const fragments:string[]=[]
  let acc=''
  for(const c of source.split(partSeparator)){
   if(isNative.has(c.trim())){
    if(acc.trim())fragments.push(acc)
    acc=''
   }else if(acc||!delimiters.test(c))acc+=c
  }
  if(acc.trim())fragments.push(acc)
  groups=semanticMany(fragments.map(q=>q.replace(/(?:와|과|이?랑|하고|그리고|[,，.。;+·])\s*$/,'')).join('\n'))
 }
 const position=(g:Plan)=>{
  if(g.native==='callLobby'&&!source.includes(g.text))return source.search(/캠|카메라|화상/)
  const index=source.indexOf(g.text)
  return index>=0?index:source.indexOf(g.text.split(/[,，.。\n]/)[0])
 }
 const plans=[...groups,...native].sort((a,b)=>position(a)-position(b))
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
 return list.filter(k=>native.some(g=>g.native===k))
}
