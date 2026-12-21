import {blocks,getBlock,sampleInfo,type Block} from './assembly'
import {entries} from './ranker/model'
import {suggestMany} from './ranker/multi'
import {normalize} from './ranker/features'
import type {Plan} from './recommendKit'

// Longest label first: names such as "지도와 목록" already contain a conjunction.
// Only treat a request as an explicit list when the entire input is consumed.
const terms:[string,Block][]=[
 ...entries.map(e=>[e.name,'ui:'+e.id] as [string,Block]),
 ...blocks.map(([id,label])=>[label,id] as [string,Block]),
 ['메모장','note'],['채팅방','rooms'],['단톡방','rooms'],['프로필 설정','editMe'],
 ['멤버 초대','teamSpace'],['영상통화','callLobby'],['멤버 관리','teamSpace'],['팀원 초대','teamSpace'],
 ['사진 첨부','gallery'],['사진 추가','gallery'],['구독','plans'],['그래프','chart'],['할 일','check'],
 ['홈 탭','ui:bottom-navigation'],['하단 메뉴','ui:bottom-navigation'],['하단 탭','ui:bottom-navigation'],['탭바','ui:bottom-navigation'],
 ['검색창','ui:searchable-sheet'],['검색바','ui:searchable-sheet'],['달력','ui:date-picker'],
 ['진행률','ui:progress-bar'],['진행바','ui:progress-bar'],['결제 버튼','ui:primary-button'],
 ['저장 버튼','ui:primary-button'],['확인 버튼','ui:primary-button'],['취소 버튼','ui:secondary-button'],
 ['가격 필터','ui:pro-filter-sheet'],['필터','ui:pro-filter-sheet']
]
const dictionary=terms.map(([name,id])=>({name,key:normalize(name),id})).sort((a,b)=>b.key.length-a.key.length)
const end=/^(?:도|을|를|만)?(?:다|같이|함께|전부|한꺼번에)?(?:넣어|넣고싶|추가해?|배치해?|만들어|달아|보여|추천해?|연결해?|필요해?|붙여|해)?(?:줘|줘요|주세요|줄래|줄래요|어|어요|요)?[.!?~]*$/
const join=/^(?:[,、;·/+&.→\-\n]|그리고|또한|또|이?랑|와|과|하고|및|추가하고|넣고|도)+(?:그리고)?/
export function catalogList(text:string):Plan[]|undefined{
 let rest=text.normalize('NFKC').toLowerCase().replace(/[ \t\r]/g,'').replace(/^(?:홈화면에|홈에|여기에|화면에)/,'')
 const found=new Map<Block,string>()
 while(rest){
  const term=dictionary.find(t=>rest.startsWith(t.key))
  if(!term)return
  found.set(term.id,term.name)
  rest=rest.slice(term.key.length)
  if(end.test(rest))break
  const separator=rest.match(join)?.[0]
  if(!separator)return
  rest=rest.slice(separator.length)
 }
 if(found.size<2)return
 const used=new Set<Block>(found.keys())
 return Array.from(found,([id,text]):Plan=>{
  const sample=sampleInfo(id)
  if(!sample){
   const [,name,reason]=getBlock(id)!
   return {text,native:id,action:name,items:[{id,name,reason}]}
  }
  const best={name:sample.name,id:sample.id,reason:sample.description}
  const recommended=suggestMany(sample.name)[0]
  const rest=recommended?.items.filter(i=>{
   const ref:Block=`ui:${i.id}`
   if(used.has(ref)||recommended.action!==sample.actions[0])return false
   used.add(ref)
   return true
  })||[]
  return {text,action:sample.actions[0],items:[best,...rest].slice(0,3)}
 })
}