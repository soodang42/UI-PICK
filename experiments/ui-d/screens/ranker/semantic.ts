import {suggestEnhanced,type SuggestionGroup} from './multi'
import {normalize} from './features'
import {entries} from './model'
import {suggest} from './index'
import {similar} from './terms'
import {lexicon} from './expanded-model'
import {readIntent,independentPair,predicateBreak} from './context'

// Behavior constraints supplement the boundary and language models. A location or
// a topic alone is not evidence that the user wants a component. Require a
// combination of independent cues. More specific behavior precedes generic cues.
const below=/아래|밑|하단|바닥|시트|창이올라|올라오|끌어올/
const menu=/메뉴|탭(?!해|하|했)|바로가기|내비|네비|이동|오가|오갈/
const photo=/이미지|사진|그림|작품|앨범|포스터|썸네일|장씩|장마다|표지|갤러리/
const pane=/창|패널|메뉴|하단|밑|아래|시트|목록|선택지/
const timing=/회차|시간|몇시|시각|타임|교시|오전|오후/
const day=/시작일|종료일|출발일|기념일|희망일|날은|날짜|일자|연월일|년월일|달력|달전체|캘린더|요일|생일|예약일|방문일|하는날|되는날|한날|갈날|희망일|도착일|날을|날부터|날[찍정고선]|날이랑/
const week=/한주|이번주|다음주|그전주|일주일|주간|요일별|7일[치씩간]|일곱날/
const float=/떠있|둥둥|떠다|구석|모서리|플로팅|고정|따라다|항상|늘보이|스크롤해도/
const expand=/부채|퍼지|퍼져|퍼졌|펼쳐|여러(?:개|작업|가지|도구|기능)|주변으로|벌어지|확장/
const brief=/잠깐|잠시|자동으로사라|금방|몇초|[0-9]초|사라지|사라졌|짧[은게]|조용히|슬쩍/
const report=/말[은을이]|문구|알림|안내|안내문|알려|띄워|한줄|메시지|알리|표시|말이|문자|메세지|글[은이만]|뜨게|떴다/
const success=/다됐|끝났|끝낼|완료|끝나|끝내|끝난|성공|신청됐|접수됐|됐[다으어]|되었다|마치|마친|보낸후|저장한후|접수된/
const price=/요금|비용|값[을도과이]|가격|원씩|금액|상품|제품|하트|찜|장바구니|구매/
const grid=/(?:한줄|행에|열에|옆에|가로|나란히).{0,6}(?:두|세|네|\d)(?:장|개|칸|열|명|줄|벌|권|씩)|[두세네2-9](?:(?:장|칸|열|개|벌|줄|곳)씩?|권씩)|격자|바둑판|타일|그리드/
const complete=/한꺼번|한번에|모두|여러|여럿|다선택|골라서|다체크|체크한|일괄|복수|중복선택/
const field=/적던곳|쓰던곳|쓴자리|칸|적는곳|쓴곳|필드|입력란|고칠곳|입력창|적던곳/
const top=/위쪽|상단|맨위|꼭대기|최상단/
const work=/복사|지우기|복제|사진찍|편집|자르기|다운로드|수정|삭제|지우|이동|신고|바꾸기|이름변경|붙여넣기/
const choices=/골라|고르|선택|뭘할|정하|할수있게|하고싶은|중에|작업들/
const reveal=/열었|닫고|펴지|펼|열[리어]|내리면|접히|접[게어었]|폈다|펼쳤|열고닫|접고|펼치|닫히/
const timeline=/단계|과정|절차|처리|진행|접수|검토|출발|신청|심사|주문|배송|승인|발급/
const status=/어디쯤|어디까지|몇번째|어디인지|어디왔|어느|하나씩|순서대로|거쳐|차례대로|진행중인|상태별/
const saving=/파일|동영상|올라가|내려오|백업|동기화|공유|다운로드|전송|업로드|올리|저장|받는중|받은|처리|설치|준비|변환|불러|작업|완료|얼마나/
const bar=/가로선|비율|줄이|가로줄|가로로|띠|막대|바로|게이지|%|퍼센트|몇프로|진행률|프로그레스/
const make=/추가|작성|글쓰기|만들기|새글|올리기|연필|등록|실행|플러스|더하기|\+|원형|둥근|동그|원[을이]/
// Interaction evidence takes precedence over the subject of an app.
// In particular, occupying a row, spinning and unfolding are distinct from
// the subject (product, person, address) that occupies the row.
const options: [string,...RegExp[]][]=[
 ['loading-button',/버튼|단추/,/안에|안쪽|자체|누른곳|그자리|누른자리/,/빙글|도는|처리중|회전|로딩|원이나|돌아가/],
 ['card',/한데|하나에|한장에|한칸에/,/묶|모아|같이/,/하기|시작|보기|버튼|내용|시간|이름/],
 ['pro-filter-sheet',below,/적용|확정|반영/,/원래|기존|그대로|닫으|유지|되돌|눌러야/],
 ['top-banner',top,/속보|긴급|알림|새소식|경고|공지/,/전문|글|펼|읽|자세/],
 ['pro-wizard',day,/시간|시각|몇시/,/최종|요약|확인단계/],
 ['pro-direct',/연월일|일시|년월일|날짜/,/숫자|직접/,/오류|입력|써|적고/],
 ['pro-steps',timeline,/하나씩|어디쯤|지나온|각단계|단계마다/,/순서|절차|단계|과정|출발/],
 ['floating-action-button',/버튼|단추/,/원형|동그란|둥근/,/띄워|떠있|공중에/],
 ['pro-flip',photo,/뒤집|뒷면|반대면|앞뒤/,/앞에|앞면|앞쪽|사진을|그림을|이미지를/],
 ['pro-go',/단추|버튼|알약|캡슐/,/화살표/,/확인|체크|완료/],
 ['pro-dock',menu,/선택|누른|현재|켜진|고른/,/늘어나|늘어났|길어|넓어/],
 ['pro-gallery',/세로|가로|비율|긴것|원본/,/높이|길이|사이즈|비율/,/섞|다르|다른|엇갈|유지|그대로/],
 ['success-state',success,/안내|알려|표시|문구|말과|메시지/,/다음|이동|같이|함께|이어서|갈수/],
 ['card',/카드/,/담아|묶어|하나로|한장에|한곳|같이보|한데|그안에/,/이름|시각|정보|길이|거리|시간|상태|버튼|하기|제목|장소|소개|한줄/],
 ['pro-studio',/쨍|진한|강렬|원색|선명|눈에띄/,/광고|이벤트|홍보|배너/,/색|가로|그림|사진/],
 ['action-sheet',/꾹누|오래누|길게누|롱프레스/,below,/처리|전달|보관|편집|복사|삭제|지우|손질|설정|숨김/],
 ['expanding-sheet',below,/끌|드래그|잡아|당기|손잡이|쓸어/,/만큼|더보|높이|넓어|더많|크게|절반/],
 ['pro-gallery',photo,/긴것|비율|길이|원본|높이|잘리|자르|잘라/,/쌓|여러줄|벽돌|엇갈|빈틈|모아/],
 ['pro-studio',photo,/배너|쨍|선명한색|강렬|원색|컬러풀|진한색|가로형/,/큰|크게|큼직|눈에띄/],
 ['pro-split',/옆|붙은|붙어|한쪽|오른|작은칸/,/방법|방식|수단|다른선택|다른옵션/,/바꾸|바꿀|고르|선택|다른|바꿔|변경/],
 ['pro-candy',/키캡|키보드|계산기|입체|누른듯|키처럼/,/눌리|들어|움푹|튀어|꾹|깊이/],
 ['pro-filter-sheet',below,/적용|확정|필터/,/반영|정하|초기화|원래대로|결과|조건/],
 ['progress-toast',/떠서|작게|알림|문구|조그맣게|토스트/,/작업|보내|전송|다운|업로드|변환|올리|백업|설치/,/멈출|중단|취소|중지|멈춰/],
 ['inline-notice',/불가|누락|빠뜨|잘못|오류|틀리|빼먹|실패|문제|경고|부족|필수/,/근처|옆|밑|해당|바로아래|그자리/,/펴|펼|열|사유|수정|고치|방법|안내/],
 ['spinner',/로딩|조회중|받는동안|하는동안|기다리|중에는|중일때/,/바퀴|동그라미|빙글|작은원|회전|동글/,/돌|회전|도는|빙글/],
 ['skeleton',/오기전|불러|로딩|읽어|기다리|아직|올때|동안/,/흐린|회색|희미|연하게|윤곽|자리만|뼈대/,/자리|부분|줄|모양|틀|칸|네모|빈|형태/],
 ['accordion',/항목|질문|답변|상세|내역|제목|목차|단계별|내용|설명|메뉴별|구간별|여러개/,/접혔|접어놓|접혀|접었다|접었다가|펼쳤다/],
 ['drawer',/가장자리|모서리|화면끝|한쪽끝|왼쪽끝|오른쪽끝/,/밀|당기|끌|쓸|스와이프/,/안쪽|갈수|옮기|열리|열어|메뉴|꺼내|탐색/],
 ['bottom-navigation',below,/항상|고정|늘있|늘보|계속|상시/,/오가|골라서|옮겨|이동|바로가기|갈수|넘어가|갈래/],
 ['floating-action-button',float,/동그|둥글|원형|동글/,/스크롤|움직|따라다|내려도|내리더라도|올려도/],
 ['success-state',success,/다음|이후|뭘|준비물|방법|하는법|는법|할일/,/안내|알려|끝났|문구|표시|나오|나왔|명시|알림/],
 ['list',/(?:한(?:건|명|장|사람|개|항목|권|곳|곡|개소|마리)(?:에|마다|당|씩|한줄)|하나씩)/,/한줄|한행|세로|줄마다|아래로/],
 ['progress-toast',/알림|공지|메시지|한줄|문구|토스트/,saving,/몇개|몇건|취소|멈추|멈춰|중지|중단|진행중/],
 ['loading-button',/누른|눌렀|버튼|단추|누르|클릭|제출|전송|결제/,/로딩|대기중|처리중|돌고|도는중|빙글/,/제자리|누른자리|눌렀던곳|같은자리|결제중|제출중|안에서|연타|다시못/],
 ['secondary-button',/단추|버튼|건너뛰|나중에/,/덜|연하게|연한|살짝|옅게|테두리만|흐리게|약하게|은은|서브|주요하지/],
 ['primary-button',/단추|버튼|결제|확인|저장|보내기|구매|접수|등록|제출|신청/,/가장|제일|우선|주요|첫눈에/,/뚜렷|잘보|중요|눈에|띄|크게|진하게/],
 ['progress-bar',/전송률|소진율|사용량|진행률|채운비율|달성률|얼마나|완료율|진척/,bar],
 ['waiting-queue',/대기|차례|기다리|순서|앞에|내앞/,/순번|인원|팀수|줄어들|남았|앞사람|사람수|숫자/],
 ['skeleton',/로딩|오기전|나오기전|기다|도착전|준비중|뜰때|읽는중/,/자리를|빈칸|빈틀|윤곽|모양만|틀만|네모|회색|비워|뼈대/],
 ['top-banner',top,/공지|점검|소식|주의|긴급|경고/,/누르|눌러|펼|자세히|알리|열어|알림|공지/],
 ['pro-profile',/작가|작성자|판매자|유저|아바타|프로필|얼굴/,/팔로|단골|구독|친구추가|관심등록/],
 ['inline-notice',/이유|잘못|경고|실패|오류|주의|문제|품절|에러/,/옆|해당|그자리|같은곳/,/펼|안내|해결|수정|열어|읽|고치/],
 ['share-sheet',/공유|보내|보낼|전송|전달/,/상대|친구|대상|연락처|받을|수신/,/미리|확인|내용|고르|목록|후보/],
 ['flip-card',/뒤집|뒷면|반대면|뒤쪽/,/안내|유의|주의|규칙|정보|추가|보여|확인|메모|설명|조건/],
 ['action-sheet',/점(?:세개|셋|3개)|더보기|길게누|꾹누|오래누|우클릭|긴터치|길게터치/,work,/명령|작업|메뉴|옵션|선택|여러|편집|이름변경|아래|밑에|시트/],
 ['loading-button',/버튼|단추/,/로딩|빙글|돌아가|회전|처리표시|대기중|처리중/,/버튼(?:에|안|자체)|안에서|그안|제자리|글자대신|버튼내|거기서|단추에|잠시막|한번만|또누|못누/],
 ['pro-cover',/표지|커버|포스터|첫장|썸네일/,/큰|큼직|크게|전면|표지처럼|꽉|앞장/,/이름|제목|문구|텍스트|배경|글씨|제호|타이틀/],
 ['inline-notice',/오류|실패|잘못|틀린|문제/,/그자리|해당|옆|바로아래|인라인/,/해결|안내|고치|수정|사유/],
 ['pro-week',/주중|평일|주말|요일|주간|월화수|일주일|한주|이번주|다음주/,timing,/칸|행|열|가로|세로|표|빈|교차|겹|가능|예약|잡/],
 ['pro-direct',day,/숫자|키보드|직접입력|타이핑|직접[써쓰적]|타자|일일이/],
 ['pro-wizard',day,timing,/먼저|날짜다음|그다음|다음에|다음단계|부터|나중에|후에|고른뒤|정한뒤|정하면|찍고|마지막|차례로|순서대로|완료전에|최종/],
 ['pro-month',/1일부터|초하루|말일|한달|월간|월별|달전체|달치|이번달|다음달|월단위|월전체/,/날|달력|캘린더|고르|골라|휴일|예약|선택|찍|일자|비는|공휴일/],
 ['pro-dates',week,/넘기|넘겨|하루|고르|골라|선택|달력|날짜|찍|좌우|주씩|7일|이동|며칠/],
 ['pro-line',menu,/밑줄|표시선|가느다란선|얇은선|아래선|따라.{0,3}선|선이따라|라인[이을]/],
 ['pro-bridge',menu,/가운데|중간|중앙|센터/,make],
 ['pro-dock',menu,/옆으로늘|넓어|길어|캡슐|독처럼|활성.{0,7}글자|선택.{0,7}이름|현재.{0,7}글씨|눌렀을때만.{0,5}글/],
 ['pro-rail',/한쪽|좌측|왼|오른|세로/,/아이콘|그림만|글자없이/,/세로|목록|메뉴|나열|좁게|한줄|탭/],
 ['drawer',/왼|옆|오른|가장자리|측면|모서리|좌측|우측/,/숨|접어둔|평소엔안|사라/,/당겨|끌어|쓸어|밀어|열면/],
 ['drawer',menu,/밀어|밀면|스와이프|서랍|숨겨|숨었|쓸어|세줄|햄버거|스르륵|꺼내|꺼낼/],
 ['sidebar',menu,/왼편|옆쪽|왼쪽|한쪽|좌측|오른쪽/,/항상|늘|고정|바뀌|바꾸|계속|남겨|펼쳐두|보이게/],
 ['action-sheet',/꾹|오래누|길게누|길게눌|롱프레스|작업메뉴/,pane,work,/명령|지우|이동|복제|이름변경|삭제|담을/],
 ['bottom-navigation',below,/홈|마이페이지|내정보|마이탭/,/고정|붙여|오가|탭|메뉴/],
 ['bottom-navigation',below,menu,/고정|오가|옮기|탭|붙이|붙여|상시|항상|홈|이동|다른화면/],
 ['pro-split',/삼각형|꺾쇠|화살표/,/붙|옆|우측|오른편/,/바꾸|다른|방식|종류|수단/],
 ['pro-split',/왼쪽|왼편|한쪽|기본|즉시|바로|한번/,/오른쪽|오른편|옆에|옆의|나눠|나뉘/,/다른|방식|메뉴|나중에|선택|변경|화살표|꺾쇠/],
 ['pro-aurora',/테두리|가장자리|외곽|윤곽/,/빛|반짝|별|발광|오로라/,/단추|버튼|누르|눌러/],
 ['primary-button',/단추|버튼/,/주인공|제일|가장|강조|유독/,/크[고게]|강[한하]|선명|도드라|눈에|튀[게어]/],
 ['pro-fab',expand,float,make],
 ['pro-fab',expand,/플러스|더하기|\+|부채꼴/,/주변|여러|도구|동작|바로가기|행동|작업|아이콘|버튼/],
 ['loading-button',/저장|신청|누르|보내|결제|제출|버튼|단추/,/연타|중복|두번|한번만|여러번|처리중.{0,5}잠/],
 ['floating-action-button',/추가|새글|작성|글쓰기|등록|촬영|더하기|플러스/,/동그|둥글|원형|동글/,/띄우|띄워|떠있|떠다|구석|모서리|플로팅/],
 ['floating-action-button',float,make,/둥|원형|동그|글쓰기|작성|버튼|단추|연필/],
 ['pro-profile',/얼굴|프로필|아바타|소개|프로필사진/,/구독|팔로|단골|관심|즐겨찾|하트|친구추가|친구맺/],
 ['pro-map-list',/(?<!공|까|편)지도(?!록)|약도/,/지도.{0,12}(?:찍히|강조|도드라|선택|핀|불이|색이|표시)|목록|리스트|지도도|지도에서그/,/선택|목록|눌|누르|터치|탭하|탭해|고르|찍으면|연동|건드|클릭|짚으/],
 ['pro-map',/(?<!공|까|편|하|는|일|한|인|할|볼|될|오|울)지도(?!록)|약도/,/위치|핀|마커|약도|장소|상세|찍어|표식|표시|점찍/],
 ['pro-ticket',/티켓|표한장|입장권|승차권|예약증|탑승권/,/시간|장소|좌석|한장|일정|예약|모양|날짜|표시/],
 ['summary-sheet',below,/총액|소계|합계|요약|금액|다합|총얼마|총비용|총가격|총합|최종가격/,/펼|누르|내역|항목|상세|접|열|눌|금액|화살표/],
 ['accordion',/이름|질문|답변|제목|항목|내용|상세|약관|아코디언|답을|설명|목차/,reveal,/답|제목|궁금|접|닫|다시|약관|항목별|질문/],
 ['pro-flip',/뒷면|뒷장|뒤집|반대쪽|앞뒤/,/카드|답|해설|단어|누르|터치|뜻|앞면/],
 ['card',/상자|테두리|네모|박스|한칸|사각형|틀안|한장|하나의카드|한덩어리/,/묶|모아|같이|한눈|함께|요약|모으|모여|하나에|안에들어/],
 ['pro-gallery',photo,/비율|세로|가로|길쭉|세워|납작|높이/,/그대로|손대지|유지|건드리|자르지|안자르|빈틈|쌓/],
 ['pro-gallery',/벽돌|높이|길이가다른|원본비율|가로세로|안자르|자르지/,/쌓|그대로|폭|이미지|사진|격자|전시|비율/],
 ['pro-products',grid,price],
 ['pro-thumbnails',/옆으로|좌우|가로스크롤|가로한줄|가로로넘|양옆/,/밀어|밀며|넘|훑|스크롤|늘어|나란히|쓸어|넘겨/,/사진|작게|이미지|미리보기|썸네일|작품|표지|앨범/],
 ['pro-magazine',photo,/큰|큼직|시원|크게|대표|한장씩|잡지|넓게|가득/,/설명|문장|이야기|읽|글|소개|본문|기사|에세이/],
 ['grid',grid,/여러줄|모아|똑같|크기|같은|칸씩|사진|그림|아이템|이미지|커버|정사각|권씩/],
 ['list',/행하나|행을하나|줄하나|한행으로|한행에/,/마다|당|각각|항목|씩|내역|목록/],
 ['list',/한건|한개|한명|각각|항목|목록|내역|건별|한줄씩|한행씩|기록|리스트/,/한줄씩|행씩|한칸씩|아래로|한줄에하나|세로로|건별로한줄|한건에한줄/],

 ['share-sheet',/공유|보내|전달|전송|받을사람/,/친구|미리|대상|상대|누구|받을|받는|연락처/,pane],
 ['pro-filter-sheet',/조건|필터|정렬|가격대|최저|최대|옵션|범위/,/적용|걸러|걸고|취소|원래|다시|되돌|초기화|추려|맞는것만|좁혀/,/밑|아래|창|시트|조건|필터/],
 ['multi-select-sheet',below,complete,/체크|고르|골라|넣고|선택|선택지|추려|담기|저장|모아서/],
 ['expanding-sheet',below,/손잡이|끌어|끌면|끌고|끌수록|드래그|당겨|당길|쓸어올|올릴수록/,/높이|크게|더많|커지|뒤에|뒤의|내리면|가려|넓어|더보|길어/],
 ['searchable-sheet',/검색창|검색바|검색필드|검색입력칸|검색박스/],
 ['searchable-sheet',below,/검색|쳐서|입력|타이핑|글자|이름을치|이름치|적으면|써넣/,/찾|검색|추려|골라|고르|남|결과|선택|나오|후보|좁히|걸러/],
 ['action-sheet',pane,work,choices,/(?:복사|촬영|수정|삭제|저장|지우|사진찍|변경|복제|이동|바꾸|편집|공유|신고|잘라내).{0,18}(?:복사|수정|삭제|저장|촬영|지우|복제|이동|편집|공유|신고|자르)/],
 ['bottom-sheet',below,/선택|고르|옵션|종류|선택지|방법|사이즈|크기|크기별/,/고르|고를|골라|올라|선택|정하|바꿀/],
 ['bottom-sheet',below,/올라오|올라온|창에서|열리|옵션|선택창|올려/,choices],
 ['snackbar',/지웠|지운|지워|취소|삭제|실수|실패|안내|알림|문구|메시지|옆에|바로|복구|다시/,/복원|되살|되돌|돌려놓|복구|재시도|다시시도|실행취소|취소할|취소기회/],
 ['inline-notice',field,/옆|밑|아래|바로/,/오류|실수|이유|틀린|수정|문제|고치/],
 ['inline-notice',field,/틀|오류|이상|잘못|문제|빠져|필수|수정|고치|경고|에러|오타/,/옆|아래|밑|바로|입력|이유|그자리|고치/],
 ['top-banner',top,/공지|경고|긴급|긴글|점검|소식|연결|알림|배너/,/펼|띠|안내|알림|배너|붙이|고정|표시|닫|읽|띄워/],
 ['success-state',success,/화면|페이지|크게|전용/,/다음|조회|바로|확인|내역|다른|이동|돌아|보러|하러|이어/],
 ['toast',brief,report],
 ['waiting-queue',/대기|차례|순번|앞에|내앞|기다리|웨이팅|줄서/,/몇명|몇팀|몇번째|몇사람|순번|남은|남았|앞에|앞사람|번호/],
 ['pro-steps',timeline,status],
 ['skeleton',/뜰때|로드|불러|받는|뜨기|읽어|오기|로딩|올릴|먼저|미리|나오기/,/자리|윤곽|형태|빈칸|뼈대|회색|틀만|블록|빈상자|실루엣|네모|틀부터/],
 ['spinner',/로딩|도는|뱅글|빙글|회전|돌고|돌아가/,/가운데|중앙|원|동그라미|로딩|기다|동안/],
 ['progress-bar',saving,bar,/차오|차는|찬만큼|채워|채우|얼마나|만큼|진행|퍼센트|몇프로|올라가/],
]
const byId=new Map(entries.map(e=>[e.id,e]))
function boost(text:string,base:SuggestionGroup|null){
 const q=normalize(text)
 if(q.length<3||q.length>260)return base
 if(photo.test(q)&&/자르지|잘리지|비율을?유지/.test(q)&&/쌓|그대로|나란히|정렬|빈틈|높이|전시|격자/.test(q))return byChoice('pro-gallery',text,base)
 if(/(?:사라지지|없어지지|꺼지지)/.test(q)&&brief.test(q)&&base?.items[0]?.id==='toast')return null
 if(/(?:좋아요|찜|하트)(?:버튼|단추)/.test(q)&&!float.test(q)&&!price.test(q.replace(/좋아요|찜|하트/g,'')))return null
 if(q.includes('체크리스트')&&!/지도|리스트로|목록으로|세로|격자|상품/.test(q)&&base?.action==='목록 탐색')return null
 if(/버튼|단추/.test(q)&&/글자|문구|글씨|크기|가로폭/.test(q)&&/만변경|만조절|만키워|만줄여/.test(q))return null
 if(/필터(?:만|도|를|는)?(?:추가|붙|넣|달|보여|배치|필요|만들|부탁|원해)/.test(q)&&!/버튼|상단탭|필터링/.test(q))return byChoice('pro-filter-sheet',text,base)
 const strong=options.find(([, ...tests])=>tests.every(t=>t.test(q)))
 const parsed=strong?byChoice(strong[0],text,base):base
 return withLearnedOptions(text,q,parsed,!!strong)
}
// The additional corpus describes interactions from the user's perspective.
// A weak similarity to an object in the app should not create a new suggestion.
const observed=/시트|필터|버튼|단추|화면|탭|메뉴|패널|목록|달력|누르|눌|아래|차례|복구|그자리|돌리|밀어|펼|칸|선택|고르|골라|넘기|넘겨|표시|잠깐|사라|손가락|끌어|알려|기다|입력|한눈|모서리|띄|남았|보이|나란|붙여|줄어|옆에|바닥|떠요|보기|저절로|정렬|떠있|추려|채워|묶어|그대로|빼곡|가로|세로|회전|돌게|구석|한줄|눈에|강조|접어|펼쳐|테두리|올때까지|들어갈자리|일렬|바꿀|밀면|모양|화살표|단계|진행|끝났|대기|옆에서|손잡이|아이콘|제자리|가장자리|입체|화면밖|붙어|취소|움직|늘리|쌓|조절|모아|크게|고정/
function withLearnedOptions(text:string,q:string,base:SuggestionGroup|null,constrained:boolean){
 if(q.length<4)return base
 // A sentence introducing the audience or situation carries no interaction by itself.
 if(!observed.test(q)&&/(?:하는데|하려고하는데|앱인데|위한앱이야)$/.test(q)&&!base?.items.some(e=>q.includes(normalize(e.name))))return null
 if(!base&&!observed.test(q)&&/(?:동호회|모임|동아리|회사|우리반|학교|가게|서비스|앱|에서쓸거야|에서쓸거예요|에서쓸거에요|용이야|용이에요|하는중이야|모으고있어|만들려고해|만들고싶어)$/.test(q))return null
 const model=readIntent(q)
 if(!base&&!observed.test(q)&&!report.test(q)&&model.entry.id==='toast')return null
 const name=base?.items[0].name
 const named=name&&q.includes(normalize(name))
 // Compare the suggested control itself, not just the strongest action.
 // Two plausible members of one action should still be available to the user.
 const leader=model.entry.id
 const candidate=base?.items[0].id
 const rival=candidate?entries.findIndex(e=>e.id===candidate):-1
 const margin=rival<0?model.gap:model.score-model.values[rival]
 const evidence=model.hits>=(q.length<8?7:4)&&(observed.test(q)||model.score>1)
 if(!named&&evidence&&model.gap>.2){
  const swap=constrained?model.score>=1.05&&margin>.76&&model.gap>.45
    :base?model.score>=.78&&margin>.44:model.score>=.75&&model.gap>.29
  if(swap)base=byChoice(leader,text,base)
 }
 if(q.length<6||!observed.test(q))return base
 const {values,hits}=similar(q,lexicon,entries.length)
 const scores=entries.map((entry,i)=>({entry,v:hits[i]>=3?values[i]:0})).sort((a,b)=>b.v-a.v)
 const top=scores[0]
 const action=base?.action??top.entry.actions[0]
 if(!base){
  const runner=scores.find(s=>s.entry.actions[0]!==action)!
  if(top.v<.32||top.v-runner.v<.045)return null
 }
 // Keep exact commands and high-confidence behavior constraints first.
 // Add close alternatives from the same family for the user to compare.
 const items=base?.items.slice(0,1)??[]
 const choices=scores.filter(({entry,v})=>entry.actions[0]===action&&v>=Math.max(.21,top.v*.6))
 const contextual=model.order.filter(i=>entries[i].actions[0]===action&&model.values[i]>.26).slice(0,3)
 for(const i of contextual.reverse())choices.unshift({entry:entries[i],v:model.values[i]})
 for(const {entry} of choices){
  if(items.length===3)break
  if(!items.some(item=>item.id===entry.id))items.push({id:entry.id,name:entry.name,reason:entry.description})
 }
 for(const alt of base?.items??[]){
  if(items.length===3)break
  if(!items.some(i=>i.id===alt.id))items.push(alt)
 }
 return items.length?{text,action,items}:base
}
function byChoice(id:string,text:string,base:SuggestionGroup|null){
 const q=normalize(text)
 const candidate=byId.get(id)
 if(!candidate)return base
 const action=candidate.actions[0]
 // Preserve exact controls and keep related options when evidence is ambiguous.
 const same=base?.action===action
 const first=base?.items[0]
 if(first&&(first.id===candidate.id&&same||first.id!==candidate.id&&q.includes(normalize(first.name))&&!/^(?:날짜 선택|바텀시트|격자 목록)$/.test(first.name)))return base
 const item={id:candidate.id,name:candidate.name,reason:candidate.description}
 const alternatives=same?base:suggest(item.name)
 const choices=alternatives?.action===action?alternatives.items.filter(i=>i.id!==item.id):[]
 return {text,action,items:[item,...choices].slice(0,3)}
}
export const semanticMany=(text:string)=>suggestEnhanced(text,boost,independentPair,predicateBreak)
