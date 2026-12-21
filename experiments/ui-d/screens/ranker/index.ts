import {normalize,requirements,score,vector} from './features'
import {entries,weights} from './model'
import {interpretInteraction} from './interaction'

type Suggestion={action:string,items:{id:string,name:string,reason:string}[]}

// Select a task with explicit, inspectable language rules. This is separate from the learned reranking.
const signals:[string,RegExp,RegExp,RegExp][]=[
 ['날짜 선택',/날짜선택|달력|캘린더|날짜.{0,7}(선택|골|고르|정하|입력|바꾸)|날짜피커|예약일선택/,/날짜|예약일|요일|시간표|일자/,/고르|골라|선택|직접입력|예약|시간대/],
 ['진행 표시',/진행표시|진행률|진행상황|진행단계|대기순번|대기번호|대기열|접수번호|로딩표시|로딩화면|프로그레스바/,/대기|로딩|처리중|작업중|단계별|진행중|퍼센트/,/구분|상태|단계|진행|보여|표시|알려/],
 ['결과 알림',/결과알림|완료알림|처리결과|토스트|스낵바|(?:성공|완료)메시지|접수여부/,/성공|끝나|마치면|완료|저장됐|여부|삭제한|결과/,/알림|알려|안내|메시지|띄워|표시/],
 ['버튼 실행',/버튼실행|실행버튼|주요버튼|메인버튼|저장버튼|신청버튼|제출버튼|전송버튼|분할버튼|플로팅버튼|중복클릭/,/버튼|단추|한번에|원터치|임시저장/,/보내|제출|확정|실행|중복|분할|신청|전송|추가|등록|저장|동작|행동|결제/],
 ['화면 이동',/화면이동|화면전환|하단메뉴|탭바|내비게이션|네비게이션|화면.{0,9}오가/,/메뉴|화면|탭을|탭으로/,/넘어|이동|오가|오갈|전환|고정|바로가기/],
 ['하단 선택',/하단선택|바텀시트|아래에서.{0,10}(고르|골라|선택)|아래쪽선택/,/화면아래|화면밑|아래쪽|하단|한손으로/,/선택|골라|고르|고른|옵션|필터|검색/],
 ['목록 탐색',/목록탐색|격자목록|목록.{0,5}(만들|구성|비교)|목록으로보|리스트로보|상품격자|갤러리목록/,/목록|리스트|격자|갤러리|썸네일|상품들/,/찾|탐색|한눈에|비교|나란히|구성|훑어|정렬|가격/],
 ['상세 보기',/상세보기|상세정보|자세히보|아코디언|상세.{0,5}펼치|하나를누르면/,/클릭|누르|누른|눌러|선택한|항목별|상세|카드/,/펼치|펼쳐|정보|자세히|설명|열리|상세|만보여|만나오/]
]
function intent(t:string){
 if(signals.filter(([,direct])=>direct.test(t)).length>1)return null
 const scored=signals.map(([action,direct,topic,verb])=>({
  action,points:Number(direct.test(t))*4+Number(topic.test(t))*2+Number(verb.test(t))*2
 })).sort((a,b)=>b.points-a.points)
 const [first,second]=scored
 if(first.points<4||first.points===second.points)return null
 return first.action
}

// Keep these UI-only rules separate from the fitted coefficients and feature extraction.
const negative=/(?:달력|캘린더|날짜|메뉴|버튼|알림|토스트|목록|상세|선택|이동|전환|실행|확인|탐색|추천|표시|추가|안내|입력|제공).{0,9}(?:필요없|없이|없애|하지마|하지말|하지않|고르지않|바꾸지않|보이지않|빼고|말고|제외|꺼줘|꺼주|끄고|끄기|끄는|끈상태|지워|지우|삭제해|삭제하|제거해|제거하|싫어|생략|금지|원하지않)/
const styleOnly=/(?:아이콘|글자|색깔|크기|폰트|색상|사이즈).{0,6}(?:만바꿔|키워|줄여|크게|작게|변경|조절|작아|축소|확대)/
const typedDate=/(?:날짜|예약일|일자)(?:와시간|와시각)?[을를은는]?(?:직접입력|키보드로|숫자로)|(?:키보드로|숫자로|직접입력하는)(?:정확한)?(?:날짜|예약일|일자)/
const aliases:[RegExp,string][]=[
 [/변환(?:의|이)?상태|처리단계|몇단계|어느단계/, '진행상황'],
 [/앞에.{0,6}몇팀|대기.{0,5}남은인원/, '대기순번'],
 [/몇퍼센트|몇%/, '진행률'],
 [/주문버튼|결제버튼/, '주요버튼'],
 [typedDate, '날짜직접입력']
]
export function suggest(text:string):Suggestion|null{
 const request=normalize(text).replace(/(?:새|다른)?화면(?:으로|을)?(?:이동|전환)(?:은|을|이)?(?:없이|하지않고|하지말고)/g,'')
 if(!request||negative.test(request)||styleOnly.test(request)||/(?:지말아|보여주지마|필요없|빼줘|빼주|지말아줘|없애줘|원치않|쓰지마)/.test(request))return null
 const t=request+aliases.filter(([pattern])=>pattern.test(request)).map(([,term])=>term).join('')
 if(signals.filter(([,direct])=>direct.test(request)).length>1)return null
 const clue=interpretInteraction(request)
 if(clue?.conflict)return null
 const action=clue?.action??intent(t)
 if(!action)return null
 const directDate=action==='날짜 선택'&&(typedDate.test(request)||/(?:연월일|생년월일|생일).{0,6}(?:키보드|직접|숫자)/.test(request))
 const needs=requirements(t).filter(key=>key!=='직접 입력'||directDate)
 // The live catalogue has no pre-ranked list. Break equal scores by covered needs, then catalogue order.
 const candidates=entries.filter(c=>c.actions.includes(action)&&(!directDate||c.core.includes('직접 입력'))).map(item=>({
  item,matched:clue?.matches?.(item)??0,value:score(vector(needs,item),weights),
  coverage:needs.filter(key=>item.core.includes(key)||item.support.includes(key)).length
 })).filter(c=>c.matched>0||c.value>0).sort((a,b)=>b.matched-a.matched||b.value-a.value||b.coverage-a.coverage)
 const items=candidates.slice(0,3).map(({item})=>{
  const matched=needs.filter(n=>item.core.includes(n))
  return {id:item.id,name:item.name,reason:matched.length?item.description:item.pro}
 })
 return items.length?{action,items}:null
}
