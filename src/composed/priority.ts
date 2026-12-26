import type {Kind} from './schema'
import type {Rows} from './records'

// Decides which parts answer the brief. "main" may open the home screen,
// "asked" may stand beside it, and everything else stays on later pages.
export type Priority={main:Kind[];asked:Kind[];few:boolean}
export const collections:Kind[]=['list','cards','search']

// A cue can come from a detail the rows already show: "별점을 보고" is a number
// on each row, not a rating form. These patterns still ask for the tool itself.
export const tool:Partial<Record<Kind,RegExp>>={
 choice:/선택|분류|필터|설정|옵션|(?:평가|별점|평점)(?:를|을)?\s*(?:남기|매기|주고|주는|입력|기록)|평가하|정렬/,
 calendar:/캘린더|달력|플래너|일정|시간표|스케줄|예약(?=\s*(?:하|할|해|날짜|기능|버튼|받))/,
 checklist:/할\s*일|체크|점검|준비물|숙제|투두|미션|checklist|to-?do/i,
 counter:/세기|(?:수|개수|횟수|잔|번)(?:를|을)?\s*(?:세[고며는어]|셀)|카운터|늘리|줄이|더하고|빼고/,
 people:/참여자\s*(?:목록|초대)|함께|같이\s*(?:하|쓰)|접속\s*상태/,
 stats:/통계|순위|랭킹|합계|총액|요약|누적|정산/,
 progress:/얼마나\s*(?:채웠|달성|모았)|진행률|달성률|진척|레벨|경험치|목표까지/,
 field:/기록|일지|남기|일기|메모|노트|등록|입력|작성|적어|적고|적는|올리/,
 search:/검색|찾/,cards:/비교|추천|나란히|카드/,timer:/타이머|스톱워치|카운트다운|시간을?\s*재/
}
export function prioritize({text,rows,direct,essentials,primary,inferred,support,kinds,rich,log}:{
 text:string;rows?:Rows;direct:Kind[];essentials:Kind[];primary:Kind[];inferred:Kind[];support:Kind[];kinds:Kind[];rich:boolean;log?:boolean}):Priority{
 const has=(k:Kind)=>kinds.includes(k)
 const told=!!rows&&(rows.details.some(Boolean)||rows.states.length>0)
 const named=direct.filter(k=>has(k)&&(!told||!tool[k]||tool[k]!.test(text)))
  // "목표" or "완료" beside another tool describes that tool, not a to-do list.
  // Company and sharing describe how it is used, not what it is for.
  // A vote about dates is a vote.
  .filter((k,_,all)=>k!=='calendar'||!all.includes('vote')||tool.calendar!.test(text))
  .filter((k,_,all)=>!['people','invite'].includes(k)||tool.people!.test(text)&&!/함께|같이|친구/.test(text)||all.every(x=>['people','invite'].includes(x)))
  .filter((k,_,all)=>k!=='checklist'||all.length<2||tool.checklist!.test(text))
 // A study room or a live room already has its own balance of tools.
 if(essentials.length)return {main:kinds.slice(),asked:kinds.slice(),few:false}
 const start=primary.filter(has)
 let main:Kind[]
 if(start.length)main=[...start,...named]
 else if(told)main=[...named.filter(k=>k==='map'||k==='chart'&&log),...collections.filter(k=>has(k)&&(k==='list'&&!(log&&named.includes('chart'))||named.includes(k))),
  // People who write entries down start with the entry; checking comes first otherwise.
  ...named.filter(k=>k==='field'||k==='checklist')]
 // A cue of its own names the point of the app; the learned hint and the
 // topic only help when the brief names nothing.
 else main=named.length?named:inferred.length?inferred:support.filter(has).slice(0,1)
 main=[...new Set(main)].filter(has)
 if(!main.length)main=kinds.slice(0,1)
 const extra=rows?.filter&&has('choice')?['choice' as Kind]:[]
 // A long request describes several steps, not all of them by a word we know.
 // Its learned hints and the topic's own tools count as part of it.
 const hints=rich?kinds.filter(k=>direct.includes(k)||inferred.includes(k)||support.includes(k)):[]
 const asked=[...new Set([...main,...named,...extra,...hints])]
 return {main,asked,few:main.length<4}
}

// A home title that says what the rows answer. Without one, the screen keeps
// the name of the app rather than a stock phrase about something else.
const titles:[string,(s:string)=>string][]=[
 ['비어 있음',s=>'지금 비어 있는 '+s],['조리 중',()=>'지금 어디쯤 왔나요?'],['배송 중',()=>'지금 어디쯤 왔나요?'],
 ['입금 완료',()=>'누가 입금했나요?'],['납부',()=>'누가 냈나요?'],['출석',()=>'오늘 출석'],['복용함',()=>'오늘 먹을 약'],['챙김',()=>'빠뜨린 건 없나요?'],
 ['대여 중',()=>'아직 돌려받지 못한 것'],['부족',()=>'곧 떨어져요'],['높음',()=>'먼저 할 일'],['면접 예정',()=>'지원 현황'],['판매 중',()=>'판매 현황']]
const words:[RegExp,(s:string)=>string][]=[
 [/마감/,()=>'다가오는 마감'],[/까지|반납$/,()=>'먼저 챙길 '],[/^매월/,()=>'다음 결제일'],[/자리 남음/,()=>'남은 자리'],[/도착$/,()=>'도착 예정'],[/개 남음/,()=>'남은 수량']]
export function headline(subject:string,rows:Rows|undefined,comparing:boolean){
 if(!rows)return
 if(rows.states.length){const own=titles.find(([state])=>rows.states.includes(state));if(own)return own[1](subject)}
 if(comparing)return subject+' 비교하기'
 const found=words.find(([re])=>re.test(rows.details[0]?.split(' · ')[0]||''))?.[1](subject)
 return found?.endsWith(' ')?found+subject:found
}
