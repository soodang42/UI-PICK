import {normalize,requirements,score,vector} from './features'
import {entries,weights} from './model'
import {interpretInteraction} from './interaction'
import {skipSuggestion} from './guard'
import {similar} from './terms'
import {lexicon} from './language-model'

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
 const scored=signals.map(([action,direct,topic,verb])=>({
  action,points:Number(direct.test(t))*4+Number(topic.test(t))*2+Number(verb.test(t))*2
 })).sort((a,b)=>b.points-a.points)
 const [first,second]=scored
 if(first.points<4||first.points===second.points)return null
 return first.action
}

// Keep these UI-only rules separate from the fitted coefficients and feature extraction.
const interactionTerms=[
 /버튼|단추|메뉴|탭바|툴바|아이콘|누르|누른|눌|터치|클릭|스와이프|끌어|밀어|스크롤|가로|세로|상단|하단|양쪽|옆에|옆으로|맨위|맨밑|아래|밑에|왼쪽|오른쪽/,
 /중앙|가운데|손잡이|뜨게|떠서|떠있|떠야|띄우|띄워|팝업|패널|선택지|선택창|입력창|알림|나열|목록|리스트|나란히|배치|한줄|한칸|격자|두열|한눈에|달력|시간표|시간대/,
 /일주일|한달|날짜|요일|년월일|시간을고|일자|다음주|숫자로|키보드로|순번|차례|몇팀|몇명|퍼센트|몇프로|진척|게이지|채워|빙글|회전|읽어오|불러|로딩|준비중|기다리|받는동안|뜨기전/,
 /회색|단계|접히|펼|뒤집|앞면|뒷면|표지|열리|부채|반짝|한장|해제|팔로|잠깐|잠시|사라|되돌리기|복구|재시도|완료|성공|에러|오류|잘못|오타|저장됐|상세/,
 /한꺼번|여러개|한손|엄지|연타|중복|확정|강조|두번째|제일중요|가장중요|진하게|덜튀|눈에띄|눈에덜|접어|숨겨|가장자리|세줄|시트|드래그|일렬|화살표|가로줄|위쪽|밑줄|두칸|여러칸/,
 /피드|한덩어리|묶어|한묶음|바둑판|타일|뒷장|돌면서|도는|뱅글|돌게|진행|완료량|기다|빈틀|소식|공지|경고|배너|칸에|올라온|올라오|미리보|검색|세부|항목|고르면|합계/,
 /영수증|필터|동그|원형|플러스|프로필|가입|예매|신청이|끝난|예약일|시간과|길안내|약도|지도|위치핀|상품을|앨범|가격표|날을|옆칸|누를|구석|그리드|입체|카드|방문일|앞뒤/,
 /마친|뒤로돌|넘겨|겹쳐|원본비율|차오르|길찾기|길설명|경로|목차/,
]
// A sequence of independent commands is not a single design preference.
// Compare the two scopes separately so dragging a sheet *over* a map,
// selecting a date and time together, etc. can remain one operation.
function separateActions(text:string){
 const parts=text.split(/그리고|그다음에?|동시에(?=[가-힣]{1,8}도)|추가로|더불어|(?<=해주|넣|만들|만들어주|해놓|해두|고정하|보여주|띄워주|좋겠|필요하|둘러보|게하|싶|쓸수있|설치하|표시하|추가하|직접적|바꾸|되어있)고|[.!?。！？\n]+/)
 if(parts.length<2)return false
 const actions=new Set<string>()
 for(const part of new Set(parts)){
  if(!part||!mentionsUI(part))continue
  const clue=interpretInteraction(part)
  const direct=clue?.action??intent(part)
  if(direct)actions.add(direct)
  else if(/고르|고를|선택|누르|두고|버튼|슬라이드|차오르|숫자로|가격|위치|바로가기|표시해|메뉴|눌러|동그|홈에/.test(part)){
   const evidence=languageEvidence(part)
   if(evidence.strong&&evidence.action)actions.add(evidence.action)
  }
  if(actions.size>1)return true
 }
 return false
}
const mentionsUI=(text:string)=>interactionTerms.some(re=>re.test(text))
const typedDate=/(?:날짜|예약일|일자)(?:와시간|와시각)?[을를은는]?(?:직접입력|키보드로|숫자로)|(?:키보드로|숫자로|직접입력하는)(?:정확한)?(?:날짜|예약일|일자)/
const aliases:[RegExp,string][]=[
 [/변환(?:의|이)?상태|처리단계|몇단계|어느단계/, '진행상황'],
 [/앞에.{0,6}몇팀|대기.{0,5}남은인원/, '대기순번'],
 [/몇퍼센트|몇%/, '진행률'],
 [/주문버튼|결제버튼/, '주요버튼'],
 [typedDate, '날짜직접입력']
]
// Use the learned language profile to complement the explicit constraints.
// Require agreement or a gap to the nearest *other action*, not the runner-up
// within the same family (several components intentionally overlap).
function languageEvidence(text:string){
 const {values,hits}=similar(text,lexicon,entries.length)
 const scores=entries.map((entry,i)=>({entry,value:hits[i]>=3?values[i]:0}))
   .sort((a,b)=>b.value-a.value)
 const top=scores[0]
 const action=top.entry.actions[0]
 const other=scores.find(s=>!s.entry.actions.includes(action))!
 const confident=top.value>=.23&&top.value-other.value>=.025&&mentionsUI(text)
 return {values,hits,strong:top.value>=.32,action:confident?action:null}
}

export function suggest(text:string):Suggestion|null{
 const clauses=text.normalize('NFKC').split(/[.!?。！？\n]+/).map(normalize).filter(Boolean)
 const request=clauses.join('').replace(/(?:켜고끄|켜고꺼|켜거나끄|켰다껐다|껐다켰다|끄고켜|켜고끌)/g,'토글').replace(/(?:새|다른)?화면(?:으로|을)?(?:이동|전환)(?:은|을|이)?(?:없이|하지않고|하지말고)/g,'')
 if(skipSuggestion(request)||separateActions(clauses.join(".")))return null
 const t=request+aliases.filter(([pattern])=>pattern.test(request)).map(([,term])=>term).join('')
 if(signals.filter(([,direct])=>direct.test(t)).length>1)return null
 const clue=interpretInteraction(request)
 if(clue?.conflict)return null
 // Ignore introductory sentences only in the similarity pass. Negations,
 // conflicting actions and explicit constraints were checked across the full request.
 const focused=clauses.filter(mentionsUI)
 const language=languageEvidence(focused.length?focused.join(' '):request)
 const action=clue?.action??intent(t)??language.action
 if(!action)return null
 const directDate=action==='날짜 선택'&&(typedDate.test(request)||/(?:연월일|생년월일|생일).{0,6}(?:키보드|직접|숫자)/.test(request))
 const needs=requirements(t).filter(key=>key!=='직접 입력'||directDate)
 // Confirm the action and hard constraints before scoring. Explicit behavior
 // ranks ahead of similarity. The team model still scores overlapping needs.
 const candidates=entries.flatMap((item,i)=>{
  if(!item.actions.includes(action)||(directDate&&!item.core.includes('직접 입력')))return []
  const matched=clue?.matches?.(item)??0
  const learned=score(vector(needs,item),weights)
  const affinity=language.hits[i]>=2?language.values[i]:0
  if(!matched&&learned<=0&&affinity<.15)return []
  const coverage=needs.filter(key=>item.core.includes(key)||item.support.includes(key)).length
  return [{item,matched,affinity,value:affinity+learned*.45,coverage}]
 }).sort((a,b)=>b.matched-a.matched||b.value-a.value||b.coverage-a.coverage)
 const items=candidates.slice(0,3).map(({item,matched:behaviorMatch,affinity})=>{
  const matched=needs.filter(n=>item.core.includes(n))
  return {id:item.id,name:item.name,reason:behaviorMatch||matched.length||affinity>=.15?item.description:item.pro}
 })
 return items.length?{action,items}:null
}
