import {normalize} from './features'
import {aliases,byName,names} from './multi-names'
import {skipSuggestion} from './guard'
import {suggest} from './index'
import {boundaryFeatures,linked,scoreCut} from './multi-features'
import {boundaryWeights} from './multi-model'

type Match=NonNullable<ReturnType<typeof suggest>>
export type SuggestionGroup=Match&{text:string}

const unsupported=/날씨(?:를)?알려|오늘몇시|아침메뉴|맛집추천|토스트(?:를|가|는|도)?(?:만들기|레시피|먹|굽|구워)|차이(?:가|는)?뭐|차이점|코드짜|번역|오류해결|버그수정|서버(?:구축|연결|설치|구동|코드)|데이터베이스|이메일보내|문법검사/
const reject=/(?:말고|빼고|제외하고|대신에?|없이|않고|필요없|제거하고|없애고|지우고|숨기고|빼고싶|삭제하고|끄고|꺼두고|빼|아니라|안쓸래|안할래|싫어|제외해|없애|빼주세요|안넣어|넣지마|두지마|넣지말아줘|쓰지마|안보여줘|안보이게해줘|그대로둬|유지해줘|유지하고|그대로두고|그대로두자|건드리지마|그대로둘래|(?:거|것|요청|건|는|은)취소|없어도돼|하지마)(?:요|줘|세요|주세요)?$/
const styleOnly=/(?:폰트|글자|간격|크기|배경색|글씨|색상|색깔|여백|모서리|색|테두리)(?:만|을|를|은|는)?(?:더|좀|조금)?(?:변경|바꾸|바꿔|늘리|넓히|줄이|크게|작게|굵게|빨갛|파랗|되게|조정|키우|키워|수정|통일)|(?:빨간|파란|하얀|검은|노란|초록|보라|파랑|하늘|분홍)색으로/
const nonRequest=/(?:였지|였나|였더라|했더라|하더라|몇시지|몇시야|언제지|얼마야|몇일이야|궁금해|뭐였어|뭐야|어디였지|하지않았나)(?:요|죠|까)?$|(?:될까|뭐지|어디야|어디지)$/
function omit(q:string){
 // A user may explain what was inconvenient before describing its replacement.
 if(/(?:불편하|복잡하|번거롭|번거로|어려|헷갈리|싫)(?:더라|대요|대|워요?|다|네요?|더라고요?|는데|거든요?|잖아요?|어요?)$/.test(q))return true
 // Don't let a positional noun look like a request to restyle a control.
 const target=q.replace(/(?:모서리|가장자리|테두리|글자|아이콘)(?=(?:를|을|에|에서)?(?:누르|눌러|클릭|탭|터치|건드|쓸어|밀어))/g,'')
  .replace(/(아이콘|그림)만(?=.{0,10}(?:세로|한줄|한열|일렬|정렬|나란히|세워|세우|늘어놓))/g,'$1')
  .replace(/바꿔(?=가?며?누[를르])/g,'번갈아')
  .replace(/테두리(?=.{0,12}(?:빛|돌|반짝|별))/g,'외곽')
 // Text input that narrows a result list is not a request to resize type.
 const lookup=/검색|후보|결과|선택지|항목|입력|이름을?치/.test(target)&&/찾|걸러|좁|줄|추려|남겨/.test(target)
 // Disabling repeated presses while a submission is pending is a positive
 // interaction request, not a command to remove the button.
 const guarded=/로딩|처리중|전송중|저장중|제출중|결제중|완료될때까지/.test(target)
 const cleaned=(lookup?target.replace(/글자/g,'키워드'):target)
  // "잠깐 보여 줬다가 없애" describes the lifetime of a message.
  .replace(/((?:잠깐|잠시|몇초|\d+초|짧게).{0,12}(?:다가|후에?|뒤에?))(?:자동으로)?(?:없애|지워|제거해|내려)/g,'$1사라지게')
  .replace(/((?:버튼|메뉴|아이콘|단추)(?:으)?로)빼(?=고|주|줘|서|두)/g,'$1분리하')
  .replace(/((?:높이|비율|너비)(?:를|을)?)(?:맞추|통일하|늘리|바꾸)지말고/g,'$1유지해서')
  .replace(/(?:다시|또|더|두번|중복으로)(?:는)?(?:누를수없|못누르|누르지못|클릭못)/g,w=>guarded?'연타차단중':w)
  .replace(/(팔로우|구독|단골|하트|좋아요)(?:를|을)?(?:켜고끄기|켜고끄는|켰다껐다)/g,'$1토글')
  .replace(/((?:팔로우|관심|친구|구독|찜).{0,8})켜거나끄고$/,'$1토글하고')
 const preserveOnCancel=/(?:취소하|닫으|닫아|적용전|적용하|고르다)/.test(q)&&/(?:조건|선택|필터|옵션|결과|정렬|가격대)/.test(q)
 if(/(?:쓰|사용하|넣|보이|보여주|추가하|표시하|띄우|만들|원하|선택하)지(?:는)?(?:말|않|마)|못하게해|안쓸|안넣|없었으면/.test(q))return true
 if(/(?:저녁|점심|아침|야식)메뉴추천|(?:토스트|음식).{0,10}(?:요리법|레시피|만드는법)|(?:만나지|만나더라|모이더라|계산해줘|계산해주세요)$|(?:연동|연결|표시|알림|기능)(?:을|를)?(?:끄기|끄고싶어|해제해줘|비활성화)|투명도.{0,8}(?:변경|바꿔|낮춰|높여|조정)/.test(q))return true
 if(unsupported.test(q)||styleOnly.test(cleaned)||skipSuggestion(cleaned))return true
 if(reject.test(cleaned)&&!(preserveOnCancel&&/그대로(?:두고|둬|둬줘|둬주세요)$/.test(q)))return true
 if(/(?:배경|색상|색깔|글씨|테두리)(?:만|을|은|를|는)?.{0,8}(?:색|컬러|아이보리|베이지|민트|보라|핑크)(?:으?로)(?:하|바꾸|변경|칠하|맞추|바꿔)/.test(q))return true
 if(/추천하지마|추가할.{0,4}없|할필요없/.test(q))return true
 const factual=/(?:언제|누구|몇시|얼마|몇팀|가격|비용|배송비|어디).{0,8}(?:알려줘|확인해줘|찾아줘|뭐지|이야)$/
 return (nonRequest.test(q)||factual.test(q))&&!/버튼|메뉴|목록|안내|알림|위치|대기|내앞|차례|남았|몇팀|누르|만들|고르|선택|추가|바꿔|화면|직접|설계|보이게|표시|띄워|입력|칸|시트|필터/.test(q)
}
const weak=/^(?:알림|버튼|단추|목록|리스트|검색|검색창|메뉴|필터|지도|옵션|카드|창|선택|상세|사진|이미지|선택지|완료|결과|가격|단계|화면|설명|정보|한줄|적용|처리|아이콘|홈|제목)(?:만|은|는|도|이|가|을|를|으로)?(?:좀|하나|새로)?(?:주고|두고|추가|넣어|만들어|보여|해|추천해|달아|보여주고|추가해|필요해|만들고|넣고)?(?:줘|줘요|주세요|요)?$/

function resolve(text:string,context=''):Match|null{
 const q=normalize(text+context)
 if(weak.test(q)||omit(q))return null
 const named=names.find(n=>q.includes(n.key))
 const base=suggest(text+context)
 const alias=aliases.find(([pattern])=>pattern.test(q))?.[1]
 // A named control should not disappear when the legacy intent tie-breaker
 // abstains. Keep the legacy behavior match when a generic name is qualified.
 const staged=/(날짜|달력|예약일|방문일|날을).{0,12}(고른뒤|고른다음|정한후|고르고|선택한후|선택한뒤|선택하고).{0,8}(시간|몇시|시각)/.test(q)
 const filters=/(?:여러|다중|몇가지|여러가지)조건.{0,12}(?:적용|고르|선택)/.test(q)
 const specific=staged?'단계별 선택':filters?'여러 조건 필터':undefined
 const item=(specific&&byName.get(specific))||named?.entry||(alias&&byName.get(alias))
 if(!item)return base
 if(!named&&!specific&&base){
  const top=base.items[0].name
  if(top===item.name)return base
  if(!/^(?:플로팅 버튼|검색형 시트|하단 내비게이션|로딩 버튼|주요 버튼|보조 버튼|진행 막대|회전 표시|토스트|정보 카드|대기 순번|단계 진행 표시|인라인 안내|스낵바|여러 조건 필터|한 주 달력|월간 달력|두 열 상품 격자|격자 목록)$/.test(item.name))return base
  if(/중복|연타|두번|회전|화살표|분할|별이|키캡|로딩버튼|떠있|동그|부채|한번만|테두리|플러스|입체|다른방법|다른방식|제일중요/.test(q)&&item.name==='주요 버튼')return base
  if(item.name==='하단 내비게이션'&&/가운데|세줄|왼쪽|중앙|길어지|둥근|필터|선택|화살표|손잡이/.test(q))return base
  if(item.name==='플로팅 버튼'&&/중앙|펼|부채|여러|열려/.test(q))return base
  if(item.name==='정보 카드'&&/펼|카드|지도|제목|접|한장|뒤집|티켓/.test(q))return base
  if(item.name==='격자 목록'&&/비율|벽돌|길이|두열|가격|세로|가로|키큰|잡지|좌우/.test(q))return base
 }
 if(named&&!specific&&base&&/^(?:바텀시트|날짜 선택|격자 목록)$/.test(item.name)&&item.actions.includes(base.action)&&/검색|단계|한꺼번|여러|주간|월간|이번달|이번주|한달|일주일|시간표|키보드|숫자|합계|공유|손잡이|필터|높이|비율/.test(q))return base
 const action=item.actions[0]
 const other=(base?.action===action?base:suggest(item.name))?.items??[]
 return {action,items:[{id:item.id,name:item.name,reason:item.description},...other.filter(i=>i.id!==item.id)].slice(0,3)}
}

// Korean endings also occur inside a single predicate. Keep dependent
// complements and named menu options attached to the containing clause.
function continuation(kind:string,a:string,b:string,ll:string,rr:string){
 if(kind==='break')return false
 if(/적용|확정|필터/.test(ll)&&/^(?:그냥|도중에)?닫으/.test(b))return true
 if(/앞엔|앞면|앞쪽에/.test(ll)&&/^(?:뒷면|뒤집)/.test(b))return true
 if(/(?:주고|주시고|보여주고|하고|면서|되|다가|는데|뒤|다음|두고|놓고)$/.test(ll)&&
  /^(?:verb|list|end|and)$/.test(kind)&&/^(?:마지막에|별도로|독립적|다른화면|반면|그와별개로)/.test(b))return false
 if(/(?:메뉴|아이콘|탭)/.test(ll)&&/^(?:누르면|고르면|선택하면).{0,3}(?:옆|반대|오른)/.test(rr)&&/바뀌|열리|바꿔/.test(rr))return true
 if(/잡지|표지|사진/.test(ll)&&/^(?:글|짧은|긴|기사|이야기|본문)/.test(b)&&/기사|본문|꼭지|한편|잡지/.test(rr))return true
 if(/주간|한주|일주일|이번주|월간|한달|이번달|달력|캘린더/.test(ll)&&/^(?:다른|앞뒤|다음|이전|지난)(?:달|주|월)(?:로|도|를|에|씩)?(?:넘|넘어|옮|보|이동|바꿔)/.test(b))return true
 if(kind==='list'&&/(?:고요|해요|줘요|주세요|싶어요|게요|돼요)$/.test(ll))return false
 if(kind==='join'&&/^함께/.test(b)&&/카드|안내|묶어|갈수|한곳|모아|이어서/.test(rr))return true
 if(kind==='except'&&/(?:높이|비율|너비)(?:를|을)?(?:맞추|통일하|늘리|바꾸)지말고$/.test(ll))return true
 if(/^(?:and|verb|list|join)$/.test(kind)){
  if(/사진|제목|글자|글씨|이미지/.test(a)&&/뜨기전|로딩|나오기전|불러오/.test(ll)&&/자리|윤곽|회색|빈틀|뼈대/.test(rr))return true
  if(/연월일|생년월일|날짜|년월일/.test(ll)&&/숫자|입력|써넣|직접/.test(ll)&&/^(?:말이안|없는날|틀리|틀렸|잘못|오타|유효)/.test(b))return true
  if(/왼|옆|한쪽/.test(ll)&&/늘|펼쳐두|고정|남겨두/.test(a)&&/옆|반대쪽|오른/.test(b)&&/바꾸면|바뀌|갈아|열리/.test(b))return true
  if(kind==='list'&&!/고$/.test(a)&&/^.{0,10}(?:테두리|한곳|한데|한장|박스|한칸|묶어)/.test(b)&&/하나로|묶|한데|같이/.test(b))return true
 }
 if((kind==='list'||kind==='join')&&names.some(n=>a===n.key||b===n.key))return false
 if(/^(?:and|verb|list|join|weak|end)$/.test(kind)){
  // A reaction of the same control has no separate subject. Check its action
  // too, so a separate result message, button or picker still starts a group.
  if(/(?:메뉴|탭|내비|사이드바|아이콘)/.test(ll)&&
   /^(?:고른|선택한|활성|현재|누른|선택된|옆에서|옆의|오른쪽에)/.test(b)&&
   /길어|늘어|넓어|밑줄|선이|바뀌|내용.{0,4}바꿔/.test(rr)&&!/버튼|알림|토스트|팝업/.test(b))return true
  if(/^(?:그걸|그곳|거기|이걸|직접)?(?:터치|누르|눌러|눌렀|탭하|클릭)/.test(b)){
   if(/공지|배너|주의사항/.test(ll)&&/내용|자세|전체글|전문/.test(rr)&&/펼|열|읽/.test(rr)&&!/창|알림|버튼|시트/.test(b))return true
   if(/버튼|단추|더하기|플러스|동그라미/.test(ll)&&/부채|퍼지|퍼져|체크로|별이돌|움푹/.test(rr)&&!/알림|메시지|토스트/.test(b))return true
  }
  if(/선택|고르|표시|체크|골라|담은/.test(ll)&&/^(?:일괄|동시에|한번에|모두|한꺼번에)(?:확정|담기|적용|반영|저장)/.test(b))return true
  if(/한줄에|한행에|나란히|두열|격자|그리드/.test(ll)&&/^(?:각각|각칸에|제품|상품|사진|이미지|가격|할인)/.test(b)&&/가격|찜|구매|금액/.test(rr)&&!/목록|필터|메뉴|달력/.test(b))return true
 }
 if(/사진|썸네일|삽화|이미지/.test(ll)&&/가로|좌우|한줄/.test(ll)&&/^(?:손가락|좌우로|옆으로|가로로)/.test(b)&&/넘|밀|스와이프|드래그/.test(rr))return true
 // Negative constraints about the contents should stay with the component.
 if(kind==='except'&&/(?:자르지|잘리지|늘이지|찌그러뜨리지|왜곡하지)말고$/.test(a))return true
 // Shared subjects, opposite faces of a card, and a control with an
 // adjacent secondary action are single interactions, even across a comma.
 if(/^(?:list|join|and|verb)$/.test(kind)){
  if(/앞면|앞쪽|앞에/.test(ll)&&/^(?:뒤집|뒷면|뒤쪽|반대로|돌리면)/.test(b))return true
  if(/^(?:바로|그)?옆.{0,6}(?:작은|좁은|화살표|조그만)/.test(b)&&/방법|다른|방식|메뉴/.test(rr))return true
  if(kind==='join'&&/얼굴|아바타|프로필|닉네임|이름$/.test(a)&&/^(?:소개|한줄소개|닉네임|이름|상태메시지|사진|직함|약력)/.test(b))return true
  if(kind==='join'&&/더하기|플러스|추가버튼|둥둥|원형버튼/.test(ll)&&/펼쳐|부채|퍼지|나타나/.test(b))return true
  if(kind==='join'&&/끝난|완료|성공|마치|끝났/.test(ll)&&/방법|다음|법이|할일|이어서/.test(b))return true
  if(kind==='list'&&!/(?:고|며|줘|요|필요|싶어)$/.test(a)&&/^(?:.{0,12})(?:순서|단계|과정|절차)/.test(rr)&&/확인|서류|단계|순서|절차|신청|진행/.test(ll))return true
 }
 if(linked(a,b))return true
 if(/^(?:그안에|그곳에서|그옆에서|그자리에서|그안에서|그밑에서)/.test(b)&&kind!=='also')return true
 if(/합계|총액|요약|금액/.test(ll)&&/^(?:펴면|펼치면|펼쳐|열면|누르면|아래로당기면)/.test(b)&&/항목|상세|내역|세부/.test(rr))return true
 if(/그림|사진|썸네일|표지|이미지/.test(ll)&&/^(?:누르|눌러|탭해|터치해)/.test(b)&&/확대|크게|자세히|원본/.test(rr))return true
 if(/완료|성공|마치|접수됐/.test(ll)&&/내역|다음단계|돌아가기|뒤로가기/.test(b)&&/보기|이동|바로|함께|버튼|열어/.test(rr)&&kind==='join')return true
 if(/받는|받을|보내|보낼|공유|친구|상대|대상/.test(ll)&&/미리보|미리볼|보낼내용|전송될|갈내용/.test(b)&&!/목록|넘기/.test(b))return true
 if(/^(?:join|list)$/.test(kind)&&/(?:가격|금액|상품명|별점|할인율|리뷰|후기|찜|하트)$/.test(a)&&/^(?:가격|금액|상품명|별점|할인율|리뷰|후기|찜|하트)(?!버튼|하기|목록|보관함)/.test(b))return true
 if(kind==='if')return !/버튼|단추|메뉴|선택/.test(a)
 if(kind==='also')return /^(?:넣어|보여|띄워|추가해|배치해|추천해|해줘|해주)(?:줘|주세요|요)?$/.test(b)
 if(kind==='list'||kind==='join'){
  if(kind==='list'&&a.length<=6&&/적용|확정/.test(rr)&&/밑|아래|조건|필터/.test(rr+ll)&&!/(?:버튼|알림|메뉴|탭|시트|달력|목록|뒤집기)$/.test(a))return true
  // One menu with several destinations, a single profile with several
  // attributes, and an image paired with text each describe a single UI.
  if(a.length<=8&&b.length<=4&&/메뉴|탭|오가|고정/.test(rr)&&/위|아래|밑|상단|하단/.test(a))return true
  if(/한데|한묶음|한덩어리|한곳에|한장에|하나에/.test(ll)&&/^(?:사진|소개|이름|닉네임|주소|번호|얼굴|아바타|연락처)$/.test(b))return true
  if(/(?:표지|사진|이미지)$/.test(a)&&/^.{0,6}(?:글|기사|수필|설명|본문|이야기|문장)/.test(b)&&/읽|넘기|한편|옆|묶/.test(rr))return true
 }
 if(kind==='list'){
  if(/부터/.test(a)&&/까지/.test(b)&&!/(?:부터|까지).{1,8}(?:넣고|보고|하고)$/.test(a))return true
  if(/가로/.test(a)&&/세로/.test(b)&&/(?:요일|월화수|시간|시각|빈칸)/.test(ll+rr))return true
  if(!/(?:고|며|줘|요|필요|싶어)$/.test(a)&&!/(?:버튼|단추|달력|시트|알림|목록|대기|진행|표시|격자|메뉴|공지|배너|카드|토스트|스낵바)/.test(a)){
   if(/^(?:.{0,8})(?:같은|등을|같이|중에서)/.test(b))return true
   if(a.length<=5&&/(?:메뉴|탭으로|고정|묶어|한데|한장에)/.test(b)&&ll.length>a.length)return true
  }
 }
 if(kind==='join'||kind==='and'){
  if(/(?:날|날은|날을|날짜|달력|요일)(?:하고)?$/.test(a)&&/^(?:시각|시간(?!표)|교시)/.test(b))return true
 }
 if(!/^(?:verb|and|weak|end)$/.test(kind))return false
 if(/^(?:요|죠|하고|해주고|주고|또)$/.test(b)||/^(?:다시접|적용|반영|닫고|거기서|그대로|각각|다같이|그걸)/.test(b))return true
 if(/(?:다고|라고|려면|면서|아서|해서|어서)$/.test(a)&&!/(?:버튼|달력|토스트|알림|메뉴|하단|목록|시트|진행|대기)/.test(b))return true
 if(/(?:입력|치고|적고|숫자)/.test(a)&&/^(?:틀리|틀린|잘못|오류)/.test(b))return true
 if(/^(?:바로|조금|또|한번|한쪽|거기서|화살표)?(?:수정하|고치|복구하|되돌리|해제하|구독을취소|다시누르|내려서|올려서|퍼지|접히|나오|골라서)/.test(b))return true
 if(/^(?:좌우|양옆|옆|오른쪽|오른편|화살표)/.test(b)&&/(?:주로|넘기|화살표|방법|방식|해당|바뀌|실행)/.test(rr))return true
 return false
}

function split(raw:string,independent?:(a:string,b:string)=>boolean){
 const parts:{text:string,kind:string}[]=[]
 let from=0
 function push(to:number,kind:string){
  const text=raw.slice(from,to).trim()
  if(text)parts.push({text,kind})
 }
 for(const {start,end,x,kind,a,b,ll,rr} of boundaryFeatures(raw)){
  const dash=kind==='list'&&/^[-—–]+$/.test(raw.slice(start,end))&&/\s/.test(raw[start-1]??'')&&/\s/.test(raw[end]??'')
  const separateFeedback=kind==='verb'&&/(?:뜨|나오|열리|보이|펼쳐지|보여주)고$/.test(a)&&/알림|메시지|문구|토스트|스낵바/.test(b)&&/되돌|복구|취소|사라|잠깐|잠시/.test(rr)
  if(!dash&&!separateFeedback&&continuation(kind,a,b,ll,rr))continue
  const separateSearch=/^(?:검색창|검색바|검색필드)/.test(b)&&/버튼|달력|알림|메뉴|탭|진행|토스트/.test(a)||
   /(?:검색창|검색바|검색필드)$/.test(a)&&/^(?:하단|토스트|달력|진행|저장|알림|[가-힣]{1,5}버튼)/.test(b)
  const controlResult=kind==='if'&&/버튼|단추/.test(a)&&/성공|알림|메시지|결과|토스트|처리단계/.test(b)
  const contrast=kind==='except'&&/(?:말고|대신에?|빼고|제외하고)$/.test(a)
  const separateTarget=kind==='verb'&&/(?:도록|게|수있게)하고$/.test(a)&&/(?:버튼|달력|메뉴|토스트|시트|알림|목록)/.test(b)
  const separateNegative=(kind==='and'||kind==='verb')&&/(?:보이게|뜨게|없어지게|붙여|띄워|보여|보여주|두게|넣어|추가|해)(?:하고|고)$/.test(a)&&/^.{1,10}(?:은|는|만|을|를)(?:빼|제외|없애|넣지마)/.test(b)
  const afterNavigation=(kind==='and'||kind==='verb')&&/(고정|붙이|붙여|붙여두|옮기|이동|배치|오가)(?:하고|고)$/.test(a)&&/홈|탭|메뉴|설정|마이페이지|찜/.test(ll)&&/^(진행|대기|저장|완료|달력|날짜|토스트)/.test(b)
  const score=scoreCut(x,boundaryWeights)
  // On borderline cuts, avoid carrying the previous picker into a later
  // request about loading, progress, or submission feedback.
  const transition=score>=-.7&&/^(?:verb|and|list)$/.test(kind)&&
   /달력|시각|예약|시간|신청|제출|접수|결제|날짜|칸|단계|선택|찍고|누르고/.test(ll)&&
   /로딩|완료화면|성공화면|처리중|퍼센트|진행률|진행막대|대기번호|대기순번|완료알림/.test(b)
  // A comma or conjunction between two clear UI predicates is better
  // evidence than the same punctuation between fields of a single card.
  const pairCue=score>=-1.25&&/^(?:join|verb|and|list)$/.test(kind)&&
   /메뉴|달력|검색|고르|특정|골라|목록|선택|사진|옵션|적용|날짜|넘기|단추|버튼|카드|대기|차례|화면|알림|픽커|보여|항목|탭/.test(ll)&&
   /로딩|막대|잠깐|잠시|도는원|빈틀|뼈대|빙글|순번|공지|상단배너|여러메뉴|하단메뉴|동그란버튼|가운데탭|검색창|한줄씩|처리중|달력|퍼센트|단계별|메뉴고정|내비게이션|손잡이|공유|보낼친구/.test(b+(/누르면$/.test(b)?rr:''))&&
   !/여러개|합계|여러조건/.test(a)&&!/^(?:다시|그걸|제자리|적용|한꺼번에)/.test(b)
  const spans=kind==='verb'&&/묶고$/.test(a)&&/한장|칸|하나로|한데|박스|카드|테두리/.test(ll)&&/눌|버튼|옆에|단추/.test(rr)
  const fullPair=independent&&kind==='verb'&&/고요?$/.test(a)&&
   /확인|골라|누르|찍고|뜨고|나오고|보이|띄우|선택|정하고|저장|보여|놓고|체크|눌러|고르/.test(ll)&&
   /지도|버튼|세로|아이콘|알림|달력|시트|메뉴|저장|프로필|대기|단계|선택창/.test(rr)&&
   independent(ll,rr)
  const pause=kind==='list'&&/(?:고요|해요|줘요|주세요|싶어요|게요|돼요)$/.test(ll)
  const newSubject=kind==='verb'&&/(?:주시고|해주고|해주시고|보여주고|두고|하면서|되|고싶은데)$/.test(a)&&/^[가-힣]{1,10}(?:은|는|에는|에서는)/.test(b)&&score>=-1.5
  const distinct=pause||newSubject||spans||fullPair||independent&&score>=-1.9&&score<0&&/^(?:list|and|join|verb)$/.test(kind)&&independent(a,b)
  if(!separateFeedback&&!distinct&&!pairCue&&!transition&&!dash&&!separateSearch&&!separateNegative&&!afterNavigation&&kind!=='break'&&!controlResult&&!contrast&&!separateTarget&&score<0)continue
  push(start,dash?'break':kind)
  from=end
 }
 push(raw.length,'')
 return parts
}

export type Enhance=(clauseText:string,base:SuggestionGroup|null)=>SuggestionGroup|null

export function suggestEnhanced(text:string,enhance:Enhance,independent?:(a:string,b:string)=>boolean,recheck?:(s:string)=>number):SuggestionGroup[]{
 return suggestMany(text,enhance,independent,recheck)
}

export function suggestMany(text:string,enhance?:Enhance,independent?:(a:string,b:string)=>boolean,recheck?:(s:string)=>number):SuggestionGroup[]{
 function rank(text:string,context=''){
  const match=resolve(text,context)
  const group=match?{text,...match}:null
  return enhance?enhance(text,group):group
 }
 const raw=text.normalize('NFKC').trim()
  .replace(/\+(?=가\s|를\s|모양|표시|기호|아이콘|마크)/g,'플러스')
  // In casual lists, '에' can connect a named control to a separate noun
  // phrase. Don't split '달력에 일정을 표시' or '카드에 제목을 넣어'.
  .replace(/((?:날|날짜|일자|요일)(?:을|를)?\s*(?:찍으|고르|정하|선택하)면)\s+(?=[^,.!?]{0,23}(?:한\s*줄|세로|바둑판|한\s*행|격자|카드\s*목록|리스트))/g,'$1. ')
  .replace(/((?:고|하고)\s*(?:나면|난\s*후|나서))\s+(?=[^,.!?]{0,28}(?:제일|가장|강조|주요|보조|진행률|처리중|진행\s*막대))/g,'$1. ')
  .replace(/(고정|배치|메뉴|달력|시트|검색창)에\s+(?=[가-힣 ]{0,12}(?:단추|버튼|메뉴|필터|달력|토스트|검색창)(?:은|는|도|을|를|이랑|랑|하나))/g,'$1, ')
  .replace(/(달력|시간표|토스트|스낵바|내비게이션|드로어|시트|버튼|탭바)에\s+(?=[가-힣 ]{0,12}(?:목록|리스트|검색창|알림창|진행바|플로팅|토스트|스낵바|하단\s*메뉴)(?:은|는|도|을|를|이랑|랑|하나))/g,'$1, ')
 if(!raw||/(차이(?:가|는)?\s*뭐|차이점|어떻게\s*달라)/.test(raw))return []
 function reconsider(part:{text:string,kind:string},depth=0):{text:string,kind:string}[]{
  if(!recheck||depth>=3||omit(normalize(part.text)))return [part]
  const cut=recheck(part.text)
  if(!cut)return [part]
  const a=part.text.slice(0,cut).replace(/[,\s]+$/,'')
  const b=part.text.slice(cut).trim()
  if(omit(normalize(a))||omit(normalize(b)))return [part]
  return [...reconsider({text:a,kind:'also'},depth+1),...reconsider({text:b,kind:part.kind},depth+1)]
 }
 const initial=split(raw,independent).flatMap(p=>reconsider(p))
 const parts:typeof initial=[]
 let offset=0
 for(const part of initial){
  // Local windows for enumerations may start in the middle of a list.
  // Look back at the whole preceding span before inventing a new control.
  const at=raw.indexOf(part.text,offset)
  const prior=parts.at(-1)
  if(prior&&enhance&&prior.text.length+part.text.length<=180&&at>=offset){
   const a=normalize(prior.text),b=normalize(part.text)
   if(!omit(a)&&!omit(b)&&!(
     names.some(n=>a===n.key||b===n.key)||/^(?:also|except)$/.test(prior.kind)
   )){
    const menu=/길게누|꾹누|오래누|더보기|점세개|롱프레스/.test(a)&&
     /하기|삭제|작업|편집|복제|보관|전달/.test(a)&&/^.{0,9}(?:처리|수정|이동|저장|삭제|신고|공유|복사)/.test(b)&&
     /아래|밑|올라|메뉴|열리|펼치/.test(b)&&!/(?:뜨|열리|펼쳐지|보이)고$/.test(a)
    const date=/이번달|한달|주간|달력|이번주|일주일/.test(a)&&/^(?:원하는|필요한|예약할|원하시는|선택할)?날(?:을|짜)/.test(b)&&!/숫자|직접|키보드|시각|시간|알림|메뉴|버튼|한달|주간|월간|일주일|달력|캘린더|한주/.test(b)
    const grid=/요일|시간표/.test(a)&&/시간|시각/.test(a)&&/^(?:만나는|교차하는|그|겹치는|원하는|맞는|해당|두개가겹치는)?칸/.test(b)
    if((menu||date||grid)&&prior.kind!=='break'){
     prior.text+=raw.slice(offset,at)+part.text
     prior.kind=part.kind
     offset=at+part.text.length
     continue
    }
   }
  }
  parts.push(part)
  offset=at+part.text.length
 }
 const groups:SuggestionGroup[]=[]
 const handled=new Set<string>()
 const taken=new Set<string>()
 const keys=parts.map(p=>normalize(p.text))
 const excluded=keys.map(omit)
 // A shared postposition can scope a single removal or style change over an
 // entire list. Stop at the previous independent predicate or sentence.
 for(let i=parts.length-2;i>=0;i--){
  if(excluded[i+1]&&/^(?:join|list|and|space)$/.test(parts[i].kind)&&
    !/(고|게|줘|주세요|싶어|요|넣어|추가|표시해|만들어|보여|필요|붙여|바꿔)$/.test(keys[i]))excluded[i]=true
 }
 for(let i=0;i<parts.length;i++){
  if(!excluded[i])continue
  const key=keys[i]
  const name=names.find(n=>key.includes(n.key))?.entry.name??aliases.find(([pattern])=>pattern.test(key))?.[1]
  if(name){
   const item=byName.get(name)
   if(item)taken.add(item.id)
  }
 }
 for(let i=0;i<parts.length;i++){
  const {text}=parts[i]
  const key=keys[i]
  if(excluded[i]||handled.has(key))continue
  handled.add(key)
  const next=keys[i+1]??''
  const context=/^(?:저장|확인|신청|취소|결제|등록|전송|제출)$/.test(key)&&/버튼|단추/.test(next)?' 버튼':''
  const result=rank(text,context)
  if(!result?.items.length||taken.has(result.items[0].id))continue
  taken.add(result.items[0].id)
  groups.push({...result,items:[...result.items]})
 }
 // If a list of details was divided without producing independent controls,
 // recover the whole query and its original ranking (e.g. menu labels).
 if(groups.length<=1&&!excluded.includes(true)&&parts.length>1&&raw.length<=512&&!parts.some(p=>p.kind==='break')){
  const whole=omit(normalize(raw))?null:rank(raw)
  if(whole)return [whole]
 }
 // Reserve all first choices before presenting alternatives for any group.
 for(const g of groups){
  g.items=g.items.filter(({id},i)=>{
   if(i===0)return true
   if(taken.has(id))return false
   taken.add(id)
   return true
  })
 }
 return groups
}
