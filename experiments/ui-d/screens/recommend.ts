// Local retrieval from the published gallery. No training examples, evaluation votes or model calls.
export type Home={
 title:string, action:string, layout:string, nav:string, steps:string[], tradeoff?:string,
 theme:{bg:string,accent:string,ink:string}
}
export type CatalogApp={key:string,title:string,features:string[],prompt:string,specs:Home[]}
export type Match={app:CatalogApp,score:number,kind:'close'|'related'}

// Distinctive search terms and weaker context terms are separated. Space and particle
// variations are handled below; ordinary actions like "검색" alone cannot select an app.
const topics:Record<string,[string,string]>={
 cue:['큐시트 조명큐 음향큐 무대큐 큐기록 큐사인 큐타임 큐로그','리허설 타임코드 대본 조명 연극 무대감독 음향'],
 keycaps:['키캡 키보드꾸미기 키보드용품 커스텀키보드 keycap','키보드 텐키리스 키배열 키셋 체리프로파일 스위치'],
 rip:['음반변환 레코드변환 lp변환 lp리핑 디지털음원 lp녹음 음반녹음 곡분리 곡구분 바이닐변환','lp 엘피 레코드판 턴테이블 무손실 리핑 디지털화 mp3 wav flac'],
 film:['필름카메라 필카 카메라대여 카메라렌탈 기종비교 사진기대여 필름대여 카메라빌리 카메라빌려','카메라 필름 빌리 빌려 빌릴 재고 대여 기종 픽업'],
 stage:['리허설 연습실 공연장 합주실 대관 무대예약','연습 공연 일정조정 시간충돌 신청검토 소극장 극단'],
 walk:['강아지산책 산책 산책길 산책앱 산책기록','강아지 반려견 개산책 산책로 외출 경로'],
 clay:['도자기 가마 유약 소성 도예 시편 도자공방','고온 배합 흙 그릇 굽기'],
 campus:['캠스터디 스터디 공부방 열품타 줌공부 화상공부 모각공 뽀모도로','화상 공부 공시 화상방 줌 친구 집중 카메라 초대 캠켜 캠키 캠을 캠을켜 마이크 열공 독학'],
 audio:['녹음기 현장소리 소리수집 소리채집 현장녹음 녹음 사운드스케이프 효과음 소리를모 소리를담','오디오 소리 트랙 채집 수집'],
 book:['책교환 중고책 독서 책나눔 도서교환 책바꾸 책교환소 독립서점','책을 이웃 교환 도서 책장'],
 garden:['온실 텃밭 작물 스마트팜 비닐하우스 식물관리 식물키우 화분','재배 온도 습도 원예 수분 재배실 온습도 하우스안'],
 route:['무장애 휠체어 배리어프리 교통약자 유모차 계단없는 계단없이','경사 엘리베이터 길찾기 우회 계단'],
 dye:['천연염색 염색 염료 쪽물 매염 원단견본 천의색 천색상','원단 색상환 견본 실색'],
 press:['포스터 활판 인쇄소 판화 별색 리소그래프','구도 배색 활자 공방 인쇄'],
 orbit:['천체 별자리 별관측 별똥별 유성우 천문 별지도 밤하늘 망원경 별보는','관측 행성 우주 별을 은하수'],
 basket:['장보기 장보는 장볼 장바구니 대형마트 슈퍼마켓 쇼핑목록 생필품 식료품 사야할것','가족 가계부 구매 식재료 마트 쇼핑'],
 sail:['항해 요트 항로 뱃놀이 항구 기항지 뱃길 해도항해 나침반','바다 배타 배를타 목적지 섬여행 섬으 출항 입항 정박'],
 tide:['바다유리 씨글라스 시글라스 비치코밍 해변유리 스테인드글라스 유리조각','해변 바닷가 모래사장 바다 해안 조각 유리 수집'],
 night:['백색소음 수면음 숙면음 asmr 자장가 빗소리 수면소리 소리를섞','수면 잠들 잠잘 잠이오 잠을 숙면 소리 풍경 자연음 밤에 잘때 자기전 잠잘 자는'],
 closet:['옷장 옷조합 패션 코디 오늘입 옷고르 데일리룩 입을옷 ootd 스타일링','상의 하의 옷을'],
 boulder:['클라이밍 볼더링 암벽 등반','루트 홀드 완등 바위'],
 rail:['기차 열차 철도 승차권 고속철 ktx srt','좌석 출발역 도착역 노선 시간표 예매'],
 split:['여행정산 더치페이 비용정산 경비정산 비용나누 여행경비 여행비 나눠내 엔빵 지출정산','친구 여행 정산 영수증 결제 비용 지출 경비 금액 나누 쓴돈 계산 식비 밥값 회비'],
 post:['미래편지 편지 엽서 타임캡슐 느린우체통','발송 봉투 미래 예약발송 쓴글'],
 ramen:['라멘 라면집 웨이팅 대기표 줄서기 식당대기 맛집대기 대기번호','식당 맛집 대기 대기시간 인원 줄서 번호표 기다리 줄을서'],
 vinyl:['바이닐 레코드 음반 엘피 lp판 턴테이블 음악감상','음악 감상 듣기 장르'],
 mission:['성장형 할일 퀘스트 플래너 투두 todo 갓생 할일관리 습관','미션 성장 게임처럼 달성 목표 완료 레벨 경험치 보상'],
 bouquet:['꽃다발 꽃구독 꽃배달 꽃배송 꽃정기 플라워 꽃집','정기 꽃을 계절꽃 꽃과 꽃이 배송 꽃선물 생화'],
 car:['자동차정비 정비소 정비 차량관리 주행거리 엔진오일 자동차관리','자동차 차량 내차 소모품 부품 수리 교체'],
 cardcase:['여행짐 짐싸 짐꾸 가방꾸 캐리어 여행준비 여행준비물 수하물','여행 준비물 무게 짐을 짐싸 출장 가져갈 챙길'],
 choir:['합창 성악 성부 악보 파트연습 성가대 소프라노 테너 바리톤 합주연습','파트 노래 음악 연습'],
 cinema:['영화예매 독립영화 상영작 상영관 극장','영화 관람 좌석 상영 예매 티켓 관객 극장 회차 인원'],
 circle:['카카오톡 카톡 채팅 단체방 메신저 단톡 친구와대화 쪽지 채팅방','친구 대화 프로필 메시지'],
 court:['테니스 코트예약 운동장예약','코트 실내 바닥 잔디 구장'],
 crew:['교대근무 근무표 근무교대 근무관리 교대 알바 아르바이트 출퇴근 대타 시프트','매장 직원 출근 퇴근 근무 근무일 교대시간'],
 ferry:['자전거 따릉이 공공자전거 자전거길','대여소 페달 공유'],
 garage:['주차 주차장 입차 출차 주차요금','차량 구역 요금 정산 차세워 차를세울 차를댈'],
 kiosk:['카페주문 카페픽업 음료주문 커피주문 사이렌오더 키오스크','카페 음료 커피 주문 픽업 라떼 테이크아웃 아메리카노 시켜 포장'],
 laundry:['세탁 세탁물 세탁소 빨래수거','빨래 수거 옷을 비대면'],
 lens:['들새 조류관찰 조류도감 새관찰 새도감 탐조 새소리 새울음 새이름 깃털','울음 서식지 조류 새가 새를 새의 무슨종 종류 부리 지저귀'],
 locker:['택배함 택배보관 무인택배 보관함수령 무인보관함 사물함 물품보관','택배 물품 보관함 수령 문열기 보관소'],
 loop:['메트로놈 비피엠 bpm 리듬연습','템포 연주 악기 비트 박자 피아노 기타칠 드럼 리듬 똑딱'],
 lost:['분실물 습득물 유실물 잃어버 잃어버린물건 주운물건','습득 분실 물건 신고 두고내 놓고내 주웠'],
 paddle:['카약 카누 래프팅 패들보드 패들보트','투어 풍속 물길 강습 노젓 노저을'],
 perks:['식권 구내식당 학식 급식 사내식당 학생식당','식당 점심 메뉴 식단'],
 petcam:['홈캠 펫캠 펫카메라 cctv 홈카메라 강아지카메라 고양이카메라 반려견카메라','강아지 고양이 반려견 반려동물 카메라 지켜보 실시간 영상 관찰'],
 podcast:['팟캐스트 라디오 오디오방송 팟케스트','에피소드 방송 채널 청취'],
 pour:['핸드드립 원두 커피추출 브루잉 드립커피 추출법 커피내리','커피 타이머 향미 무게 내리 추출 브루잉 드립'],
 rally:['러닝 런닝 조깅 달리기 러너 달릴 마라톤 러닝크루','크루 운동 모임 거리 뛸사람 달리는 달리면서 km'],
 resale:['중고카메라 입찰 경매 카메라경매','수집품 중고 카메라 최고가 낙찰 희귀 판매 경매'],
 scanner:['스캔 스캐너 종이문서 문서촬영 문서인식 pdf','문서 파일 촬영 병합 합쳐 종이 과제 여러장 pdf'],
 shelf:['가구 중고가구 가구나눔 가구나누','나눔 이웃 책상 의자 소파 무료 이사 식탁'],
 shelter:['도서관 열람실 좌석예약 독서실 스터디카페 스카자리 좌석배정','좌석 자리 예약 창가'],
 sign:['사진구도 구도퀴즈 사진퀴즈 구도연습 사진연습 사진공부','사진 구도 촬영 퀴즈 연습'],
 sky:['빨래널 빨래예보 빨래말리 건조예보 빨래건조 빨래하기좋','빨래 옷감 건조 예보 습도 날씨 널기 이불 널시간 바람'],
 sortit:['분리배출 분리수거 재활용 쓰레기 버리는법 폐기물 폐기방법','배출 재질 수거 버리 버려 페트병 플라스틱 재활용품 종량제 유리병'],
 stadium:['야구 직관 구장시야 직관일기','관중석 경기 이닝 시야'],
 stay:['숙소 숙박 호텔 펜션 에어비앤비 객실 체크인 게스트하우스','여행 숙박 예약 지역 잘곳 머물 잠잘곳 여행지'],
 stitch:['코바늘 대바늘 뜨개 손뜨개 니팅 뜨개질 단수기','실뭉치 도안 단수 완성단 몇단 몇코'],
 studio:['공예수업 공예 공방수업 취미수업 공예구독 원데이클래스','공방 강좌 강의 구독 취미 수업 클래스 공작 핸드메이드'],
 tailor:['수선 옷수선 재봉 옷기장 기장줄','옷을 의류 길이 피팅 바지 밑단 어깨 소매 줄이 허리'],
 volunteer:['봉사활동 자원봉사 봉사시간 봉사','동네 모집 출석 인증서'],
 ward:['돌봄 펫시터 반려동물관리 강아지밥 반려견돌 반려동물돌 펫케어 반려견관리 고양이밥 급식담당','가족 고양이 강아지 반려동물 반려견 복약 급식 밥주 돌보 급여 돌봐 인수인계']
}

const compact=(s:string)=>s.normalize('NFKC').toLowerCase().replace(/[^가-힣a-z0-9]/g,'')
// Normalize spoken nouns and spelling variants before looking for a nearby operation.
// Keep the original request for display, text overlap and product title matches.
function spoken(s:string){
 return compact(s)
  .replace(/멍멍이|댕댕이|강쥐/g,'강아지').replace(/냥이|반려묘/g,'고양이')
  .replace(/유아차/g,'유모차').replace(/엘베/g,'엘리베이터')
  .replace(/공유바이크/g,'공유자전거').replace(/에어팟|버즈이어폰/g,'이어폰')
  .replace(/(?:해야하는일|할것들)/g,'할일').replace(/자습(?=하|방|중|$)/g,'공부')
  .replace(/바꿀|바꾸려|바꿔서/g,'바꾸').replace(/나눠서|나눠낼/g,'나누')
  .replace(/엘피판|lp판/g,'엘피')
}
const words=(s:string)=>s.normalize('NFKC').toLowerCase().match(/[가-힣a-z0-9]+/g)??[]
// Two-syllable overlaps carry supporting evidence only, never a reason to force a result.
function bits(s:string) {
 const result=new Set<string>()
 for(const word of words(s))for(let i=0;i<word.length-1;i++)result.add(word.slice(i,i+2))
 return result
}
function overlap(a:Set<string>,b:Set<string>){
 let score=0
 for(const part of b)if(a.has(part))score++
 return score
}
function evidence(terms:string,query:string){
 const hit=terms.split(' ').filter(x=>x&&query.includes(x)).sort((a,b)=>b.length-a.length)
 return hit.filter((term,i)=>!hit.slice(0,i).some(other=>other.includes(term)))
}

// Short everyday expressions require two independent cues close together.
// A pair still needs independent vocabulary from the topic to select an app.
// All patterns below are fixed, without flags. Never compile a user expression.
function near(noun:RegExp,action:RegExp){
 const n='(?:'+noun.source+')',v='(?:'+action.source+')'
 return new RegExp(n+'.{0,24}'+v+'|'+v+'.{0,24}'+n)
}
const speech:Partial<Record<string,RegExp>>={
 cue:/(?:무대|공연|연극|리허설|대본|조명|음향).{0,24}(?:큐(?!레이터)|타임코드|신호기록|타이밍기록)|(?:큐시트|큐기록|타임코드).{0,24}(?:무대|공연|연극|리허설|대본|조명|음향)|(?:무대|공연|연극|리허설).{0,28}(?:대본|대사|조명|음향|효과음).{0,22}(?:시점|순간|신호시각|시간.{0,5}(?:찍|남기|표시)|경과시간)/,
 keycaps:near(/키캡|기계식키보드|커스텀키보드|키보드키/,/배열|가격|정렬|텐키리스|쇼핑|구매|싼거|사러|호환|색조합|끼울/),
 rip:near(/lp|엘피|음반|레코드|바이닐|턴테이블/,/변환|추출|디지털|리핑|녹음|구분|파일로|분리|mp3|wav|flac/),
 film:near(/필름|필카|카메라|사진기/,/빌[려리릴]|대여|렌[털탈]|기종비교/),
 stage:near(/무대|강당|공연장|공연팀|연습실|합주실|공연홀|극단|소극장/,/대관|빈시간|리허설|겹[치칠쳐]|시간표|배정|연습시간|중복|스케줄|일정조정/),
 walk:near(/강아지|강쥐|댕댕이|반려견|멍멍이|개를|데리고/,/한바퀴|산책|공원|몇바퀴|걷[는고기]|걸[을었어]|외출기록/),
 clay:near(/도예|도자|가마|유약|점토|그릇/,/몇도|굽[는기고]|구웠|소성|배합|시유|섞[어고는]|갈라졌/),
 campus:near(/공부|자습|스터디|도서관|열공/,/얼굴|화면공유|캠[을켜키]|카메라|화상|마이크/),
 audio:near(/소리|음성|소음|녹음|오디오/,/채집|모아|모으|잘라|자르|담아|구간|저장|편집|다시듣|따[서놓두뒀]|녹음(?!해서)/),
 book:near(/소설|에세이|읽은책|책을|문고본|서적|만화책|도서(?!관)/,/교환|맞바|바꾸|바꿀|바꿔|나눔|주고받/),
 garden:near(/온실|텃밭|비닐하우스|화분|재배실|작물|하우스안/,/온도|습도|고온|수분|더워|더운|뜨거워|습해|습한|건조|센서|물주/),
 route:near(/길을?찾|경로|갈수있|지나갈|돌아가|가는길/,/경사|계단|유모차|휠체어|문턱|승강기|엘리베이터/),
 dye:near(/원단|면직물|손수건|직물|천조각|스카프|비단|쪽물|염료|광목/,/물들[여이일인었]|염색|발색|매염|색입히|색을입|색감비교/),
 press:near(/종이|엽서|판화|잉크|리소|인쇄|활자/,/조판|활자|잉크|문구|용지|인쇄|글자|활판|찍어내/),
 orbit:near(/망원경|밤하늘|별자리|은하수|달이|행성|천체/,/관찰|관측|어디|위치|방향|언제|몇시|찾기|뜰까|뜨는|뜬다/),
 basket:near(/마트|생필품|장바구니|식료품|식재료|시장볼|장을보/,/살것|사야|사올|사러|구매|같이사|뭘살|담[은고아]|분담|목록/),
 sail:near(/요트|배를|선박|바닷길|돛단배|보트/,/항구|항로|출항|입항|항해|방위|정박|뱃길/),
 tide:near(/유리|시글라스|비치코밍/,/해변|파도|백사장|바닷가|해안|모래사장|바다에서|색별/),
 night:near(/잠들|숙면|잠자|자기전|잘때|잠이/,/음량|소리|빗소리|바람소리|파도|타이머|자동종료|꺼지/),
 closet:near(/옷을|상의|하의|스커트|티셔츠|바지|옷장|아우터/,/뭐입|어울리|걸칠|코디|매치|조합|입을|어떻게입|룩을/),
 boulder:near(/암장|암벽|홀드|인공벽|클라이밍|볼더링/,/잡고|오르|올라|시도|완등|성공|루트|난이도|도전/),
 rail:near(/열차|기차|ktx|srt|무궁화호|새마을호|고속철/,/예매|표를|승차권|좌석|출발|창가|자리|시간표|시간대|막차|첫차/),
 split:near(/회비|경비|지출|식비|숙박비|밥값|돈을|금액|냈고|결제한|비용|얼마씩/,/나[누눌눠]|각자|분담|정산|더치|엔빵|보내야|누구한테|누가냈/),
 post:near(/편지|엽서|메시지|쓴글|쓴말|타임캡슐/,/내년|년후|년뒤|미래|생일|기념일|나중에|예약발송|봉[해인]|열어볼/),
 ramen:near(/식당|맛집|식사|음식점|라멘/,/줄을?[서선설]|차례|기다리|대기|몇팀|순번|번호표|웨이팅/),
 vinyl:near(/레코드|바이닐|lp|엘피|음반|턴테이블/,/수록|곡을|감상|트랙|몇번째|컬렉션|모으|듣[고는기]|들으며|들으면서|틀어놓|재생|청취/),
 mission:near(/할일|해야할일|체크리스트|도전과제|투두|퀘스트|하루목표/,/완료|깨면|달성|보상|경험치|레벨|키우|포인트|체크/),
 bouquet:near(/꽃다발|생화(?!학)|꽃을|꽃이|화병|꽃바구니/,/배달|배송|받[고아]|정기|구독|매주|매달|한달마다|달에한번/),
 car:near(/내차|자동차|승용차|차량|타이어|와이퍼|엔진오일|브레이크/,/수리|갈[아았]|교[환체]|정비|점검|주행거리|고장|견적/),
 cardcase:near(/여행가방|캐리어|배낭|비행기|출장|해외여행|기내반입/,/준비물|짐을|챙[기길겨]|빠뜨린|무게|몇키로|싸야|넣을것/),
 choir:near(/합창|성가대|알토|소프라노|테너|베이스파트|성부/,/연습|합주|음정|악보|파트|화음|목소리|부르|따로듣/),
 cinema:near(/영화|상영관|극장|시네마/,/티켓|관람|표를|상영시간|자리|좌석|예매|남은표/),
 circle:near(/친구|단체|그룹|멤버|대화방|단톡/,/수다|메시지|메세지|프사|답장|읽음|채팅|쪽지/),
 court:near(/테니스|라켓|경기장|코트/,/예약|대관|빌[리려릴]|비[어는었]|빈시간|자리잡/),
 crew:near(/알바|아르바이트|사장님|직원|파트타임|근무/,/대타|대신나|교대|(?:일정|시간|를)바[꿔꾸]|교환|스케줄|근무표|주말근무|근무시간/),
 ferry:near(/따릉이|자전거|자전차|공유바이크/,/대여|거치대|빌[리려릴]|자물쇠|잠금|반납|갖다놓/),
 garage:near(/주차|차를?세[우울워]|차를?댈|차를?대[고는]|자동차/,/시간당|얼마|남은자리|자리|빈곳|주차비|요금|나갈때|차량번호/),
 kiosk:near(/카페|아메리카노|아아|샷추가|라떼|아이스티|음료|커피/,/주문|포장|픽업|원격주문|시[켜킬키]|테이크아웃|받아[오갈]|샷추가/),
 laundry:near(/세탁|드라이클리닝|빨래|빨아|이불|옷가지/,/수거|맡기|맡겨|비대면|찾아오|찾으러|현관|문앞|가져가[서면]|배달/),
 lens:near(/새의|새가|새를|조류|철새|참새|새소리|깃털|날개/,/무슨새|부리|울음|지저귀|관찰|어떤종|서식지|도감|종류/),
 locker:near(/택배|물품|무인함|보관함|사물함|우편함/,/비밀번호|인증번호|칸번호|인증코드|열[어고]|찾아가|반품|반송|수령|찾을때/),
 loop:near(/피아노|기타연습|드럼|악기|연주|템포|리듬/,/첫박|박자|박을|강세|박씩|쿵짝|똑딱|bpm|템포|비트/),
 lost:near(/가방|지갑|우산|이어폰|휴대폰|핸드폰|분실|물건|열쇠/,/놓고[내왔갔]|두고[내왔갔]|주워|주웠|주운|잃어|잃었|찾아주|잃은|습득|주인찾/),
 paddle:near(/노젓|노저을|카약|카누|패들|래프팅/,/파도|바람|코스|난이도|바다|예약|투어|신청|탑승/),
 perks:near(/회사|사내|구내|사옥|학생식당|학교|학식|사원증|직원식당/,/밥|오늘메뉴|점심메뉴|급식|식권|식단|끼니|식사권|배식/),
 petcam:near(/고양이|강아지|댕댕이|반려동물|반려견|반려묘|냥이/,/실시간|홈캠|지켜[보볼]|움직임알림|모니터링|카메라|cctv/),
 podcast:near(/라디오|팟캐스트|에피소드|방송|오디오채널/,/이어[서듣]|배속|되감|구독|재생|듣[고는기던]|자동종료/),
 pour:near(/원두|커피|드립|필터/,/뜸[을들]|물[을붓]|추출|몇그램|내려|내리|부[어을]|붓[고기]/),
 rally:near(/달리|달릴|뛸|뛰[고는러기어]|조깅|런닝|러닝/,/크루|키로|킬로|km|사람[을들모]|모임|멤버|함께|같이|페이스/),
 resale:near(/카메라|중고품|중고렌즈|필카/,/경매|입찰|최고가|상한가|가격제시|낙찰|써내/),
 scanner:near(/유인물|인쇄물|문서|서류|여러장|프린트물|종이|영수증/,/모서리|흑백|원근|병합|합[치칠쳐]|파일[로에]|한파일|반듯하게|스캔|pdf/),
 shelf:near(/책장|책상|가구|침대|장롱|식탁|쇼파|소파|의자|수납장/,/공짜|무료|나눔|운반|이사|드려요|가져갈|가져가실/),
 shelter:near(/도서관|열람실|독서실|스터디카페/,/비[어었는]|콘센트|창가|자리|좌석|반납|연장/),
 sign:near(/사진|프레임|피사체|촬영/,/구도|삼분할|수평선|안내선|구성법/),
 sky:near(/빨래|이불|옷감|널어|빨아서|세탁물/,/마를|마르|널면|널어|말릴|잘마|건조|습도|일조량|날씨/),
 sortit:near(/종이|비닐|쓰레기|우유팩|일회용|포장재|유리병|종이팩|캔을|페트병|고철|스티로폼|음식물|플라스틱/,/버[려리릴렸]|재활용|분리|배출|수거일|폐기/),
 stadium:near(/야구|직관|구장|경기장/,/좌석|시야|앉았|응원|몇대몇|이겼|경기결과|홈런|점수|이닝|승패|관람기록/),
 stay:near(/객실|숙소|호텔|모텔|방을|빈방|묵[고을는]|게스트하우스|펜션/,/숙박|자고|연박|이틀|하룻밤|빈방|묵[을고는]|[0-9일이삼사]박|체크인|남은방|박[에당]/),
 stitch:near(/뜨개|실타래|뜨[는다던고기]|코바늘|대바늘|니팅/,/단수|몇단|몇코|도안|떴[는던]|뜨던|이어뜨|남은실|실을|코수/),
 studio:near(/가죽|공예|목공|도자기|비즈|라탄|수예|공방|취미|핸드메이드/,/수업|영상강의|강좌|구독|수강|레슨|클래스|배[우울워]/),
 tailor:near(/옷을|의류|바지|셔츠|치마|소매|밑단|기장/,/고치|수선|줄[이여일]|늘[리려릴]|치수|품을|핏을|피팅/),
 volunteer:near(/봉사|일손|재능기부|배식|자원활동/,/모집|돕[고기]|참가|신청|활동시간|증명|확인서|인증/),
 ward:near(/반려견|반려동물|댕댕이|반려묘|강아지|고양이|냥이/,/병원약|투약|복약|밥[을주줬이랑]|사료|약먹|밥먹|물주|약을|돌보/)
}

// A word can describe when, where or how another task happens.
// Downweight such mentions only in the absence of a supporting task.
const background:Partial<Record<string,RegExp>>={
 crew:/(?:출퇴근|출근|퇴근)(?:길|전|후|하면|하고|하면서|할때|하는길|하자마자|중)/,
 walk:/산책(?:길에|하며|하면서|중|하다|할때|나가서)/,
 circle:/(?:단톡|카톡|채팅)(?:방)?(?:에서|에있는|대신|안[보열뒤]|없이)/,
 audio:/녹음(?:해서|한뒤|한음성으로|한목소리로|해서보내)/,
 stadium:/(?:야구장|경기장|구장)(?:근처|앞|주변|가는길|옆)/,
 sign:/(?:사진|이미지|카메라)(?:으로|로|보[고면]|[을를]?찍|[을를]?올|[을를]?보내|[을를]?첨부)/,
 petcam:/(?:강의|수업|소개|체험|만드는법|뮤직|요리)영상|영상(?:강의|강좌|으로배)/,
 studio:/강의(?:자료|유인물|노트|필기|록)/,
 stay:/숙박비|숙박료/,
 shelter:/(?:기차|열차|ktx|srt|버스|영화|극장|항공|비행기).{0,18}(?:자리|좌석|창가)/
}

// A subject and an operation must occur together when neither identifies the app alone.
// For instance, friends on a trip do not imply splitting an expense.
const contextPairs:Record<string,[RegExp,RegExp]>={
 rail:[/기차|열차|철도|ktx|srt|무궁화호|새마을호|고속철/,/시간표|좌석|예매|도착|출발|승차권/],
 film:[/카메라|필름|사진기|필카/,/빌리|빌려|빌릴|대여|기종비교|재고|렌탈|렌털/],
 walk:[/반려견|강아지|개산책/,/외출|경로|산책/],
 campus:[/공부|스터디|공시|독학|열공/,/함께|같이|화상|줌|친구|집중|캠|카메라|타이머|시간|마이크|초대/],
 audio:[/소리|오디오/,/녹음|트랙|채집|수집|저장/],
 book:[/책을|읽은책|도서|책장|책이/,/교환|나눔|바꾸|이웃/],
 garden:[/식물|온실|화분|하우스|재배|농장|작물/,/습도|온도|관리|수분|측정/],
 sail:[/바다|섬|도착지|목적지/,/항로|항해|배타|배를타|항구/],
 tide:[/유리/,/바다|바닷가|해변|해안|모래사장|주운|조각/],
 night:[/수면|잠들|잠잘|잠이|잠을|잘때|숙면|자기전|자는/,/소리|자연음|풍경|음악|음향|믹스|주파수|타이머|다이얼/],
 split:[/정산|영수증|비용|지출|금액|돈|결제/,/여행|친구|나누|각자|나눠|분담|같이|공동|동기/],
 basket:[/마트|슈퍼|식재료|쇼핑/,/장보기|구매|쇼핑|생필품|식재료/],
 ramen:[/식당|맛집|매장|라면/,/줄서|줄을서|대기|번호|기다리|인원/],
 vinyl:[/음악|소리|lp/,/앨범|장르|감상|음반|플레이어/],
 mission:[/미션|할일|습관|목표|레벨/,/성장|달성|게임|완료|레벨|경험치|보상|기록|도전/],
 bouquet:[/꽃/,/정기|배송|구독|계절|배달/],
 car:[/내차|자동차|차량/,/소모품|부품|수리|교체/],
 cardcase:[/여행|출장|캠핑|출국|가방/,/짐|가져갈|준비물|수하물|챙길|무게/],
 choir:[/악보|합창|파트|성부|성가/,/노래|음악|연습/],
 cinema:[/영화|극장/,/상영|관람|티켓|예매|좌석|관객|매표|예약|회차|인원/],
 circle:[/친구|그룹|단체|모임/,/대화|프로필|메시지|채팅/],
 crew:[/직원|근무|매장|대타|직장/,/교대|출퇴근|근무일|근무시간|출근표|출근시간|퇴근시간/],
 ferry:[/대여소|공공/,/자전거|페달|두바퀴/],
 kiosk:[/카페|커피|음료|라떼|아메리카노/,/주문|포장|픽업|테이크아웃|시켜/],
 lens:[/새가|새를|새의|조류|깃털/,/울음|종류|무슨종|서식지|도감|부리|지저귀/],
 loop:[/템포|박자|리듬|비트/,/연주|악기|메트로놈|기타칠|피아노|드럼|똑딱|조절|강세|두드/],
 petcam:[/강아지|고양이|반려동물|반려견|반려묘|펫/,/카메라|지켜보|영상|캠|관찰|모니터링/],
 pour:[/커피|원두|드립/,/내리|내릴|타이머|향미|추출|브루잉/],
 rally:[/달리|러닝|뛰|뛸|런닝/,/크루|운동|모임|거리|킬로|km/],
 resale:[/카메라|기종|필카/,/중고|경매|희귀|판매|낙찰|입찰|최고가/],
 scanner:[/문서|파일|종이|여러장/,/촬영|병합|합쳐|종이|과제|스캔/],
 shelf:[/가구|책상|의자|소파|식탁/,/무료|이사|이웃|나눔/],
 sign:[/사진|촬영/,/구도|삼분할|수평선/],
 shelter:[/열람실|도서관|독서실|스터디카페|자료실/,/좌석|자리|예약|반납|창가|연장/],
 sky:[/빨래|옷감|이불|건조/,/건조|기온|날씨|널기|널시간|습도|예보/],
 sortit:[/배출|재질|페트병|유리병|재활용품|플라스틱|종량제/,/버리|버려|분리|수거|배출|처리/],
 stay:[/여행|휴가|잘곳|머물|여행지/,/잘곳|잠잘곳|머물|숙박/],
 studio:[/공방|취미|공작|핸드메이드/,/강좌|강의|구독|수업|클래스/],
 tailor:[/의류|옷을|바지|밑단|치마|소매/,/줄이|길이|허리|맞춤|피팅|밑단/],
 volunteer:[/봉사|자선|일손/,/모집|출석|인증서|신청/],
 ward:[/강아지|고양이|반려동물|반려견|반려묘|펫/,/돌보|복약|급식|밥|급여|담당|돌봐/]
}
// Do not treat a word shared by unrelated domains as support for the gallery task.
const unrelated:Partial<Record<string,RegExp>>={
 night:/코골|수면무호흡|수면단계|수면분석|수면장애|호흡수|의학적/,
 audio:/오디오북|회의록|받아쓰기|녹음테스트|말을글로|음성인식/,
 film:/(?:스마트폰|휴대폰|노트북|태블릿|자동차).{0,8}기종비교/,
 resale:/(?:자동차|아파트|중고차|주택|부동산|토지|스마트폰|휴대폰).{0,14}(?:경매|시세|입찰)/,
 vinyl:/데이터베이스|엑셀|sql|테이블레코드/,
 rip:/데이터베이스|엑셀|sql|테이블레코드/,
 dye:/미용실|헤어컬러|머리카락|새치|탈색|머리염색/,
 circle:/채팅형|채팅봇|인공지능|챗봇|ai상담/,
 book:/독서실|독서대|독서량|성적관리/,
 shelter:/비행기|항공권|버스표|공연티켓|도서대출|대출도서|(?:책|도서)을?반납/,
 kiosk:/스터디카페|인터넷카페/,
 stage:/관람권|관객석|공연티켓|공연예매/,
 walk:/산책하다가|산책하는중에|산책하면서|산책을?한(?:다음|뒤)|국립공원/,
 ward:/사료.{0,12}(?:구매|주문|배송|발송|구독|결제)/,
 route:/택시|콜밴/,
 rail:/모형|장난감|게임|항공권|비행기/,
 court:/코치|구인|채용/,
 pour:/쇼핑몰|원두구매|원두를?주문/,
 rally:/(?:달리기|조깅|러닝)할때(?:음악|노래)/,
 sortit:/수거대행/
}
const negation=/(?:말고|대신에|아니고|아니라|아닌|제외하고|빼고|필요없|하지마|하지않|넣지마|빼줘|금지|안쓰|안넣|안할|지(?:는|도)?않|싫어|안해도돼|생각없)/
function negated(query:string){
 const subject=query.replace(/가리지않고|계단을?오르지않|(?:계단|문턱|장벽|장애물|중단|방해|중복|광고)없[이는]/g,'')
 return negation.test(subject)||/기보다|보다는|없[이는]/.test(subject)
}
function keywords(a:CatalogApp){
 return [a.title,...a.features,a.prompt,...a.specs.flatMap(x=>[x.action,x.layout,x.steps[0]])].join(' ')
}
const catalogBits=new WeakMap<CatalogApp,Set<string>>()
function topicBits(a:CatalogApp) {
 let result=catalogBits.get(a)
 if(!result){result=bits(keywords(a));catalogBits.set(a,result)}
 return result
}
export function needsTopic(matches:Match[]){
 const [best,next]=matches
 return best?.kind!=='close'||(next?.kind==='close'&&best.score-next.score<2)
}

export function searchApps(apps:CatalogApp[],request:string):Match[]{
 const whole=spoken(request)
 // An explicit correction can replace the topic. Keep asking if only a fragment
 // remains, e.g. a colour, or if the positive clause is itself uncertain.
 const tail=whole.split(/말고|아니라|아니고|빼고|제외하고|대신에?/).at(-1)!
 const correction=tail!==whole&&tail.length>=3&&!negated(tail)&&apps.some(a=>{
  const [primary]=topics[a.key]??['']
  return speech[a.key]?.test(tail)&&evidence(primary,tail).length>0
 })
 const query=correction?tail:whole
 if(query.length<2)return []
 const qbits=bits(correction?tail:request)
 const uncertain=negated(query)
 const multiple=/둘다|두가지(?:다|모두|를모두)|동시에|모두(?:지원|관리|필요|$)|다함께지원|한꺼번에|(?:와|과|랑).{1,15}한번에/.test(query)
 let subjects=0
 const pairedTopics=new Set<string>()
 const comparison=query.split(/처럼|같은|비슷[한하]/)
 // Ignore product boilerplate, then check whether the request contains any other
 // useful vocabulary from the app. A single name in a long, unrelated sentence is weak.
 const content=words(request).filter(x=>x.length>=2&&!/^(앱|서비스|어플|만들|싶|하는|해주|해줘|시켜|같은|같이|보고|필요|있|어떤|쓰는|되는|한다|하면|안에|저는|우리|내가|나도|좋겠|사용|기능|홈에|홈화면|처음|먼저|주로|위한|사람)/.test(x)).map(bits)
 const matches=apps.map(app=>{
   const [meaning,context]=topics[app.key]??['','']
   // Cue logging and audio conversion reuse nouns from booking and listening.
   // Keep the broader subject available, but do not let it outrank the concrete task.
   const broad=unrelated[app.key]?.test(query)||
    (app.key==='film'&&speech.resale!.test(query)&&!/대여|빌[리려릴]|렌[탈털]/.test(query))||
    (app.key==='audio'&&speech.cue!.test(query)&&!/녹음|채집|녹취/.test(query))||
    (app.key==='stage'&&speech.cue!.test(query)&&!/대관|예약|연습실/.test(query))||
    (app.key==='ramen'&&/대기표|대기번호|번호표|웨이팅|줄서기/.test(query)&&!/라멘|라면|맛집|식당|음식점|식사|가게|카페|식권/.test(query))||
    ((app.key==='vinyl'||app.key==='audio')&&speech.rip!.test(query)&&!/감상|컬렉션|모으고|모으는|채집/.test(query))
   const anchors=evidence(meaning,query)
   const clues=evidence(context,query).filter(x=>!anchors.some(y=>y.includes(x)))
   const exact=query.includes(compact(app.title))
   const support=topicBits(app)
   const explained=overlap(qbits,support)
   const pair=contextPairs[app.key]
   const [domain,task]=pair?.map(re=>query.match(re)?.[0])??[]
   const paired=!broad&&speech[app.key]?.test(query)===true
   const distinctivePair=['cue','keycaps','rip'].includes(app.key)
   const operation=distinctivePair?paired:
     paired&&(clues.length>0||anchors.length>0)||(pair?!!(domain&&task&&domain!==task):clues.length>=2)
   if(paired)pairedTopics.add(app.key)
   if(!exact&&!paired&&background[app.key]?.test(query))
     return {app,score:0,kind:'related' as const}
   if(multiple&&!broad&&(exact||anchors.length||operation||paired))subjects++
   const referenceOnly=comparison.length>1&&comparison.at(-1)!.length>3&&
     anchors.every(term=>!comparison.at(-1)!.includes(term))&&!clues.some(term=>comparison.at(-1)!.includes(term))
   const sparse=!operation&&!paired&&anchors.length===1&&!clues.length&&content.length>=5&&
     content.filter(parts=>overlap(parts,support)>0).length<2&&matchHomes(app,request).ask
   const strong=!broad&&!uncertain&&!referenceOnly&&(exact||!sparse&&(anchors.length>0||operation))
   const score=(exact?22:0)+anchors.reduce((sum,x)=>sum+4+Math.min(6,x.length),0)+clues.length*2+
     (operation?4:0)+(paired?6:0)+Math.min(10,explained)*.55
   const kind:Match['kind']=strong?'close':'related'
   return {app,score:strong||anchors.length||clues.length||operation||paired?score:0,kind}
 }).filter(x=>x.score>0)
 // Different apps may each cover part of a compound request. Let the user choose.
 const competing=matches.some(m=>m.kind==='close'&&!pairedTopics.has(m.app.key))
 if(subjects>1||pairedTopics.size>0&&competing&&!matches.some(m=>query.includes(compact(m.app.title)))){
   // Ask when the apparent topic and the requested task point in different directions.
   for(const m of matches)m.kind='related'
 }
 return matches.sort((a,b)=>a.kind===b.kind?b.score-a.score:a.kind==='close'?-1:1)
}

const synonyms=[
 '비교 사양 스펙 비교표 나란히 둘씩 차이', '일정 스케줄 캘린더 달력 날짜', '남은 잔여 재고 빈자리 빈방 가능여부 빈연습실 비어있는',
 '이미지 사진 화보 썸네일 표지', '검색 찾아 조회', '지도 위치 경로 동선 맵', '초대 초대장 초청',
 '타이머 집중할 집중시간 시간설정 몇분 목표시간 집중타이머 다이얼', '기록 일지 일기 수첩 저장',
 '통계 그래프 차트 추이 곡선 수치', '조정 겹친 겹치 중복 충돌', '목록 리스트 한눈에',
 '참여 입장 공부방 참가 들어가 입실', '색상 배색 색별 색을 컬러', '실시간 지금 현재',
 '순서 대기 신청 접수', '어두운 다크모드 검은배경 어둡게', '밝은 라이트모드 흰배경 밝게',
 '비어 빈자리 남는 빈방 빈연습실 공석', '대신 대체 교대 대타', '싸게 싼곳 저렴 최저가 저가 싼세트 싼거 싼순 가격낮은 낮은가격 가격순 가성비',
 '기상 예보 바람 풍속 날씨', '지난번 저번 지난 직전 이어서 이어듣 불러오 마지막단 듣다만 듣던 이어재생',
 '재생위치 이어재생 듣다만 다시듣기',
 '녹음파형 시간축 타임라인 파형', '예상시간 남은시간 잔여시간 남은분', '대본 대사 문장별',
 '경기장시야 시야 전망 좌석뷰 뷰확인', '출발시간 출발시각 몇시 시간대', '도착역 목적지역 내릴역',
 '적합 호환 맞는지 맞는배열', '누적거리 주행거리 킬로수 주행계', '담당자 누가할 맡을사람 담당정하기',
 '인원 명수 몇명 사람수','가격 비용 금액 요금 견적 수선료','계기판 현황 상태판 대시보드'
].map(group=>group.split(' '))
function conceptScore(query:string,candidate:string){
 let total=0
 for(const group of synonyms)if(group.some(t=>query.includes(t))&&group.some(t=>candidate.includes(t)))total+=3
 return total
}
function isDark(hex:string){
 const raw=hex.slice(1)
 const rgb=raw.length===3?raw.replace(/./g,c=>c+c):raw
 return [0,2,4].reduce((sum,i)=>sum+[.213,.715,.072][i/2]*parseInt(rgb.slice(i,i+2),16),0)<130
}
export type Suggestion={v:number,spec:Home,score:number}
const firstCue=/(?:먼저|우선|처음|첫화면|첫페이지|홈에|홈화면|보이게|중심|바로|부터|위주|위한홈|제일|메인화면|켜자마자|열자마자|들어가자마자)/
const common=/하고|싶어요|싶어|싶은|부터|먼저|홈화면|첫화면|앱에서|바로|가장|제일|우선|화면|처음|보게|보고|싶다|있는|메인|위주|위한|주는|해줘|보여|하는|정하|골라|선택|위해|고르|확인|시작|가능|좋겠|으로|에서|하면|할래|기능|목적|수있|만들|했던|앱은|앱을|바꾸|시킬|해주|열어/g
function cues(s:string){return bits(s.replace(common,' '))}

export function matchHomes(app:CatalogApp,request:string,selected?:number) {
 const query=compact(request)
 // A topic shared by the whole gallery entry does not determine the first action.
 const aliases=(topics[app.key]?.[0]||'').split(' ').filter(x=>x&&compact(app.title).includes(x))
 const priority=firstCue.test(query)?query.split(/할때|해도|하지만|그래도|인데|앱에서|서비스에서|목적이야|만들고싶어/).find(x=>firstCue.test(x)&&x.length>3):undefined
 const focus=priority||query
 const placement=focus.split(/첫화면|홈화면|메인화면|홈에서|홈에|켜자마자|열자마자|들어가자마자/).at(-1)!
 const after=placement.replace(/^(에서는|에서|으로|은|에|로)/,'')
 const action=after.replace(common,'').length>1&&!/^(이었|이면|이기)/.test(after)?after:focus
 const intent=aliases.reduce((q,word)=>q.replaceAll(word,' '),action.replaceAll(compact(app.title),' '))
 const qbits=cues(intent)
 // Emphasise the words adjacent to the priority marker, not all nouns in the brief.
 const emphasis=intent.match(/(.{1,7}?)(?:부터|먼저|위주|중심)/)?.[1]??''
 const ranked:Suggestion[]=app.specs.map((spec,v)=>{
   const first=spec.action
   const desc=[spec.layout,spec.steps[0]].join(' ')
   const entry=compact(first+' '+desc)
   const score=overlap(qbits,cues(first))*3+overlap(qbits,cues(desc))*1.4+
    conceptScore(emphasis,entry)+Math.min(2,overlap(cues(emphasis),cues(first+' '+desc)))+
    conceptScore(intent,compact(first+' '+desc+' '+(isDark(spec.theme.bg)?'다크모드':'라이트모드')))+
    (query.includes(compact(spec.title))?12:0)
   return {spec,v,score}
 }).sort((a,b)=>b.score-a.score)
 const lead=ranked[0]
 const skipped=selected===-1
 const confident=!skipped&&firstCue.test(query)&&!negated(query)&&lead.score>=2.8&&lead.score-ranked[1].score>=1.2
 const manual=selected!=null&&ranked.some(x=>x.v===selected)
 if(skipped)ranked.sort((a,b)=>a.v-b.v)
 if(manual)ranked.sort((a,b)=>Number(b.v===selected)-Number(a.v===selected))
 return {ranked,ask:!skipped&&!confident&&!manual,preferred:manual?selected!:confident?lead.v:null}
}
