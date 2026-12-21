const negative=/(?:달력|캘린더|날짜|메뉴|버튼|알림|토스트|목록|상세|선택|이동|전환|실행|확인|탐색|추천|표시|추가|안내|입력|제공).{0,9}(?:필요없|없이|없애|하지마|하지말|하지않|고르지않|바꾸지않|보이지않|빼고|말고|제외|꺼줘|꺼주|끄고|끄기|끄는|끈상태|지워|지우|삭제해|삭제하|제거해|제거하|싫어|생략|금지|원하지않)/
const styleOnly=/(?:아이콘|글자|색깔|크기|폰트|색상|사이즈).{0,6}(?:만바꿔|키워|줄여|크게|작게|변경|조절|작아|축소|확대)/
// A strong match to a word such as “가격” or “위치” alone isn't a UI request.
const designEdit=/(?:색(?:상|깔)?|배경|서체|글꼴|테두리|크기|폰트|여백|간격|정렬|모서리|아이콘|문구|글씨|글자)(?:만|을|를|은|는|이|가)?(?:좀|더|조금|만|[가-힣]{0,5}색으로|[0-9]+(?:px|픽셀)로)?(?:바꿔|변경|줄여|키워|수정|넓혀|좁혀|둥글게|짧게|굵게|작게|크게|맞춰|조정|해줘)/
const drop=/(?:안보이게|없애|꺼줘|꺼주|지워|빼줘|빼주|삭제해|제거해|제거하|필요없|안쓰고|넣지마|넣지말|하지말아|원하지않)(?:주세요|줘|줘요|줘봐|줄래|요|고싶어|고싶어요)?$/
const removeOnly=/(?:삭제|제거|해제|숨김|숨겨|끄기|지우기|제외|비활성화|차단|막기|막을래|막아|빼기)(?:줘|해줘|해주세요|로해줘)?$/
const concealContent=/(?:답|정답|내용|메뉴)(?:은|을|를|는)?(?:뒷면에|옆에|안에|평소에)숨겨/

// Style commands belong to the existing editor. Requiring a value or change
// verb keeps requests for a *new* control with a particular look eligible.
const appearance=/글꼴|폰트|서체|배경색|글자색|색상|글씨|크기|굵기|모서리|테두리|그림자|외곽선|간격|여백|줄사이|자간|행간|투명도|가로폭|볼드|너비|색깔|높이만|칸사이|문구만|글자만|색만|아이콘만|글자|숫자만|선으로|그라데이션|글씨체|명도|채도|행높이|그림만/
const adjustment=/늘려|키워|줄[여이]|넓[혀게]|좁[혀게]|두껍|얇게|굵게|진하게|작게|크게|바꾸|바꿔|맞춰|통일|고쳐|수정|수치|픽셀|둥글[게려]|더띄워|조금띄워|빨갛|파랗|[가-힣]{1,6}색으로|[가-힣]색이었|밝게|어둡게|연하게|은은하|은은했|눈에덜|옅게/
const fixedValue=/#[a-f0-9]{3,8}|[0-9]+(?:픽셀|px|pt|rem|sp|dp)|(?:컬러|색감|색|배경)(?:을|은|만|이)?(?:좀|진한|연한|짙은|더)?(?:빨강|빨간|파랑|파란|초록|주황|남색|검정|검은|흰색|하얀|하늘색|노랑|노란|분홍|핑크|회색|회색빛|보라|민트|베이지|흰|블루|그린|블랙)(?:색)?[으로만]/
const off=/(?:취소해|해제해|지우고싶|빼고싶|빼주세요|삭제하고싶|삭제해|제거해|버려줘|지워주|숨겨주|없애주|빼버려|치워|꺼주|끄고싶|그만보여|보이지않게|안(?:뜨게|보이게|쓸래|쓸거|나오게|넣을|넣어)|지말아|보여주지마|필요없|빼줘|빼주|없애줘|원치않|쓰지마|하지마$|만삭제|사용하지않)/
const nonDesign=/오류.{0,18}(?:이유|원인|고쳐줘|해결해)|(?:오류|버그)가?나는데|(?:앱|프로그램|화면)이?안(?:열|켜|보여)|(?:데이터베이스|백엔드|서버설정|서버코드|api키|디비연결)|소스코드|코드(?:를)?(?:짜|작성|만들)|번역해|영어로바꿔|마크다운으로|엑셀로내보|pdf로|메일로보내/

export function skipSuggestion(request:string){
 if(!request||negative.test(request)||off.test(request)||drop.test(request))return true
 // Look for negated controls rather than rejecting negative side effects
 // such as not cropping photographs or avoiding duplicate submissions.
 if(/(?:못누르|못고르|누르지못|못쓰게|못선택|비활성화해|동작.{0,4}막을|기능.{0,4}막아|선택못|선택할수없|클릭못|누를수없|더이상안|안나왔|안보였|안뜨면|안떴으|꺼두|꺼놓|끄자|지우자|없애자|빼자|빼둘|삭제할래|지울래|잠시꺼|제거할래)/.test(request))return true
 if(/(?:펼쳐지|열리|뜨|나오|작동하|보이|표시하|움직이|실행되|보여주|추가하|보여지|알리|울리)지(?:는)?(?:않|말|마)/.test(request))return true
 if(/(?:색으로|톤으로|색만|색을|색상만|컬러만).{0,6}(?:칠해|바꿔|바꾸|해줘|해주세요|통일|교체)|(?:가늘|굵|얇|가는)선으로/.test(request))return true
 if(removeOnly.test(request)&&!concealContent.test(request))return true
 if(/잠금|잠가|잠궈|잠그|(?:현재|기존|지금).{0,12}(?:유지해|그대로둬|바꾸지마)/.test(request))return true
 if(styleOnly.test(request)||designEdit.test(request)||fixedValue.test(request))return true
 const target=appearance.exec(request)
 if(target&&adjustment.test(request.slice(target.index+target[0].length,target.index+target[0].length+14)))return true
 return nonDesign.test(request)
}
