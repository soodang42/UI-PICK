// 요청과 도감 문구를 같은 기능 어휘로 읽는다. ID와 후보 순서는 사용하지 않는다.
export function normalize(text:string){
 return text.normalize('NFC').toLowerCase().replace(/[\s·,.!?/…:~-]+/gu,'')
}

// 첫 식은 사용자 표현, 둘째 식은 설명에서 확인 가능한 동작, 셋째 식은 도감의 제약.
const lexicon:Record<string,[RegExp,RegExp,RegExp?]>={
 '빠른 접근':[/곧바로|바로|즉시|한번에|한번만|원터치|자주|간단히|빠르|빨리|빠른/,/한번에|바로|찾기쉬|닿기쉬|자주|쉽게|빠르|빨리|단축|고정/,/돌아가야|숨은기능|열어야|번거로/],
 '한 손 조작':[/한손|엄지|아래쪽|화면아래|화면밑|하단/,/엄지|한손|화면아래|하단바|아래메뉴|아래에서/],
 '다른 내용 유지':[/가리지|가려지지|그대로|유지|보이게두|동시에|벗어나지|보이게하|보여야|보면서|이동하지|기억해|계속보/,/유지|끊지않|가리지않|배경을보|본문을넓게|벗어나지않|별도화면없이|이동하지않|옆에서내용/,/가릴|가려|압축|흐름이끊|본문이줄/],
 '위치 표시':[/화면이동|오가|오갈|돌아와|전환|어느화면|현재위치|바로넘어|탭바|메뉴이동|내비게이션|네비게이션/,/현재위치|선택한메뉴|선택한아이콘|메뉴를고정|오갈|목적지|메뉴를바꾸/],
 '추가':[/추가|새글|새로만들|등록버튼|작성버튼|더하기/,/새글|새로만들기|추가할|더하기|관심등록/],
 '여러 실행 방법':[/여러(?:가지|동작|행동|방법|버튼)|보내기와|대안|분할|다른방법|방식|따로|하나로묶|나눠서/,/여러행동|여러동작|여러단축|실행방식|대안|여러가지|여러개를제공|작은도구|분할/],
 '대표 행동':[/신청|제출|승인|결제|확정|전송|주요버튼|메인버튼|실행버튼|버튼실행|저장버튼|보내기버튼/,/주요행동|다음행동|기본동작|주행동|확정|대표동작|전송|제출/],
 '중복 방지':[/중복|두번누르|연타|연속클릭/,/중복/],
 '복수 선택':[/여러개|여럿|한꺼번에|모두|전체선택|빼고|제외|일괄|다중선택/,/여러옵션|여러조건|한꺼번에|한번에적용|여러개선택|조합/],
 '검색':[/검색|찾고|찾아|찾도|찾기|키워드|이름으로|필터/,/검색|조건을고르|찾을|키워드/],
 '장소':[/장소|입구|근처|위치랑|지도|주소|경로|출구|길찾기|도보|지점/,/장소|길안내|지도|지점|경로|방문위치/],
 '비교':[/비교|한눈에|나란히|구분할수|함께보|한화면|같이보|동시에/,/비교|나란히|함께읽기|함께보|한눈에|한자리|차이를빨리|동시에/],
 '금액':[/금액|가격|합계|예산|비용|판매가|요금|잔액/,/가격|금액|합계/],
 '사진':[/작품|사진|이미지|무늬|색상|그림|썸네일|갤러리|포트폴리오/,/사진|이미지|작품|썸네일|그림|구도/],
 '부가 정보':[/상세|세부|자세히|설명|정보|함께|길이|시간도|내용도|이름과|가격도/,/설명|세부|정보|자세한내용|상세|추가정보|한묶음|이야기/,/설명공간|잘리지/],
 '필요한 항목만 펼치기':[/누르|누른|하나만|목만|선택한.{0,8}만|펼치|접어|해당|열어보|눌러|클릭|탭하면/,/펼쳐|누르면|뒤집|열리고|눌러|추가설명|관심있는정보|선택하면/],
 '빠른 훑어보기':[/목록|리스트|여러개를|한눈에|둘러보|훑어|항목별/,/목록|한줄씩|나란히|두열|격자|한눈에|여러항목/,/훑기에는불편|나열할항목이많/],
 '달력':[/날짜|달력|캘린더|요일|방문일|예약일|며칠|제작일|이용일|일자/,/달력|날짜를골|요일을보|요일과날짜|날짜를고/],
 '월간':[/월간|한달|다음달|지난달|이번달|월별|공휴일/,/한달|월간|휴일|다음달/],
 '주간':[/주간|일주일|이번주|다음주|한주(?!요)|주별/,/주간|일주일|한주(?!요)/],
 '시간대':[/시간대|시간선택|빈시간|회차|오후|오전|몇시|시각(?!적)|슬롯|시간표|시간을고/,/시간대|시각(?!적)|빈시간|시간표|시간선택|일정표/],
 '직접 입력':[/직접입력|숫자로|키보드|타이핑/,/숫자로|직접입력/],
 '상태 구분':[/단계|순서대로|절차|진행상황|진행표시|구분|상태별|먼저|과정|상태변화|진행단계/,/단계|상태를알|처리중|순서대로|대기상태|날짜를고른뒤/],
 '대기 순서':[/순번|대기열|줄서기|대기번호|접수번호|앞에.{0,5}(인원|명|사람|팀)|남은인원/,/순번|앞사람|남은차례/],
 '진행량':[/진행률|진척도|퍼센트|%|남은분량|얼마나|진행량|게이지/,/분량|막대|진행량|작업수/],
 '대기 표시':[/로딩|기다리|처리중|대기중|작업중|검사중|불러오|불러와|진행중/,/작업중|처리중|기다리|대기상태|불러와|진행중/],
 '결과 전달':[/성공|끝나|끝난|여부|처리결과|마치면|완료|저장됐|접수됐|결과알림/,/결과|완료|처리가끝|저장완료/],
 '잠시 안내':[/잠깐|잠시|살짝|짧게|자동으로사라|조용히|여부만|방해하지/,/잠깐|잠시|사라지는|작은알림|끊지않/],
 '후속 행동':[/복구|되돌|실행취소|다시확인|재시도|나중에|처리이력|다음행동|취소버튼/,/되돌|복구|다음행동|실수를고|동작을붙여|선택을유지/,/사라지면|놓칠수/]
}

export type CatalogEntry={name:string,easyName:string,description:string,pro:string,use:string,con:string}
type Profile={core:string[],support:string[],limits:string[]}
export function describe(item:CatalogEntry):Profile{
 const core=normalize(item.name+' '+item.description+' '+item.easyName)
 const support=normalize(item.use+' '+item.pro)
 const limits=normalize(item.con)
 const tags=Object.keys(lexicon)
 return {
  core:tags.filter(key=>lexicon[key][1].test(core)),
  support:tags.filter(key=>lexicon[key][1].test(support)),
  limits:tags.filter(key=>lexicon[key][2]?.test(limits))
 }
}
export function requirements(text:string){
 const t=normalize(text)
 return Object.keys(lexicon).filter(key=>lexicon[key][0].test(t))
}

// Shared coefficients across all eight actions. No candidate or action-specific intercepts.
export const features=['직접 동작 일치','사용 맥락 일치','두 설명에서 모두 확인','명시한 조건과 충돌','요청 밖의 부가 동작']
export function vector(needs:string[],profile:Profile){
 const {core,support,limits}=profile
 const count=Math.max(1,needs.length)
 return [
  needs.filter(n=>core.includes(n)).length/count,
  needs.filter(n=>support.includes(n)).length/count,
  needs.filter(n=>core.includes(n)&&support.includes(n)).length/count,
  needs.filter(n=>limits.includes(n)).length/count,
  Math.min(3,core.filter(n=>!needs.includes(n)).length)/3
 ]
}
export function score(x:number[],weights:number[]){
 return x.reduce((sum,v,i)=>sum+v*weights[i],0)
}
