import type {Project,El,Screen} from '../types'
import {featureGaps} from './rules'
import {isButton} from '../triggers'

export type PathIssue={s:Screen;e?:El;title:string;reason:string;kind:'empty'|'confirm'|'connect'}
export function pathIssues(p:Project){
 const issues:PathIssue[]=[]
 const ids=p.journey||p.screens.map(s=>s.id)
 for(const id of ids){
  const s=p.screens.find(s=>s.id===id)
  if(!s)continue
  if(!s.elements.length)issues.push({s,kind:'empty',title:'비어 있는 화면',reason:'화면에 표시할 내용이 없어요. 제목과 다음 행동을 넣거나 흐름에서 빼세요.'})
  for(const e of s.elements){
   if((e.action==='navigate'&&(!e.target||!p.screens.some(t=>t.id===e.target)))||(isButton(e)&&e.action==='none'&&!e.overlay)){
    issues.push({s,e,kind:'connect',title:'연결할 동작 확인',reason:e.action==='navigate'?'버튼이 가리키는 화면을 찾지 못했어요. 도착 화면을 골라 연결하세요.':'버튼을 눌러도 다음 동작이 없어요. 안내, 화면 이동 등 목적에 맞는 동작을 정하세요.'})
   }else if(e.overlay&&['toast','snackbar','top-banner'].includes(e.overlay.type)&&(['cancel','request','approve','reject'].includes(e.action)||/탈퇴|삭제|결제하기|신청하기|주문하기|제안 보내기/.test(e.label))){
    issues.push({s,e,kind:'confirm',title:'실행 전 확인이 필요할 수 있어요',reason:'현재는 누르자마자 동작한 뒤 결과만 알려요. 실수를 되돌리기 어려운 동작이면 먼저 물어보는 방식을 고려하세요.'})
   }
  }
 }
 return issues
}

export function gapNotes(p:Project){
 return [...pathIssues(p).map(x=>x.s.name+' · '+(x.e?.label||'화면')+' — '+x.reason),
  ...featureGaps(p).map(g=>(g.priority==='핵심'?'핵심 흐름 확인':'선택 제안')+' · '+g.title+' — '+g.reason)]
}
