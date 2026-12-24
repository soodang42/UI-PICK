// Reads what a brief wants to look at (washing machines, not laundry) and what
// it wants to know about each one (free or in use, minutes left), then writes
// sample rows as "name|details|state". Without this a list only shows names.
// One thing every row shows. A badge is a status such as paid or in use.
export type Detail={name:string;values:string[];badge:boolean}
// "exact" rows come from an approved plan and are never adjusted.
export type Rows={columns?:Detail[];exact?:boolean;subject?:string;titles?:string[];details:string[];states:string[];filter?:[string,string[]];people?:boolean}
type Three=[string,string,string]
type Entity={cue:RegExp;subject:string;titles:Three;people?:boolean;unit?:boolean;broad?:boolean;place?:boolean;bill?:boolean}

const numbered=(name:string):Three=>['3번 '+name,'1번 '+name,'5번 '+name]
const lettered=(name:string):Three=>[name+' A',name+' B',name+' C']
const people:Three=['김다은','이우진','박지윤']

// Things people check one by one. A unit (machine, room, seat) needs a question
// about its availability; "세탁기 청소 일지" is about a journal.
const entities:Entity[]=[
 {cue:/세탁기/,subject:'세탁기',titles:numbered('세탁기'),unit:true},
 {cue:/건조기/,subject:'건조기',titles:numbered('건조기'),unit:true},
 {cue:/회의실/,subject:'회의실',titles:lettered('회의실'),unit:true},
 {cue:/스터디\s*룸/,subject:'스터디룸',titles:lettered('스터디룸'),unit:true},
 {cue:/연습실|합주실/,subject:'연습실',titles:lettered('연습실'),unit:true},
 {cue:/충전기|충전소/,subject:'충전기',titles:numbered('충전기'),unit:true},
 {cue:/러닝\s*머신|운동\s*기구/,subject:'운동 기구',titles:['러닝머신 2번','실내 자전거 1번','스쿼트 랙 1번'],unit:true},
 {cue:/화장실/,subject:'화장실',titles:['1층 동쪽','2층 중앙','3층 서쪽'],unit:true},
 {cue:/캠핑장|야영장/,subject:'캠핑장',titles:['호숫가 캠핑장','소나무 숲 야영장','계곡 옆 캠핑장'],unit:true},
 {cue:/노래방|방탈출|만화\s*카페|피시방|PC방/i,subject:'방',titles:['3번 방','1번 방','7번 방'],unit:true},
 {cue:/객실|빈\s*방/,subject:'객실',titles:['201호 트윈룸','305호 더블룸','402호 온돌방'],unit:true},
 {cue:/좌석|빈자리(?!.*주차)|(?<!주차\s?)자리가?\s*(?:있|비)/,subject:'좌석',titles:['창가 12번','콘센트석 5번','안쪽 8번'],unit:true},
 {cue:/주차/,subject:'주차장',titles:['시청 공영 주차장','역 앞 지하 주차장','중앙시장 주차타워'],unit:true},
 {cue:/수강생|원생|학생(?!\s*(?:식당|증|회))/,subject:'학생',titles:people,people:true},
 {cue:/회원(?!\s*가입|제|권)/,subject:'회원',titles:people,people:true},
 {cue:/손님|고객|환자/,subject:'손님',titles:people,people:true},
 {cue:/직원(?!\s*식당)|알바생/,subject:'직원',titles:people,people:true},
 {cue:/부원|단원/,subject:'부원',titles:people,people:true},
 {cue:/회비/,subject:'회비',titles:people,people:true},
 {cue:/참여자|참가자|참석자|신청자/,subject:'참여자',titles:people,people:true},
 {cue:/카페(?!\s*(?:메뉴|원두|음료|주문))/,subject:'카페',titles:['골목 끝 카페','역 앞 로스터리','공원 옆 찻집'],place:true},
 {cue:/헬스장|피트니스|필라테스\s*(?:센터|학원)|체육관/,subject:'헬스장',titles:['역 앞 피트니스','한강 짐','동네 체육관'],place:true},
 {cue:/월세(?!로|를?\s*비교)|관리비|공과금|고정\s*(?:비|지출)/,subject:'고정비',titles:['월세','관리비','인터넷 요금'],bill:true},
 {cue:/통장|계좌/,subject:'통장',titles:['생활비 통장','비상금 통장','여행 적금']},
 {cue:/빌려\s*(?:준|간)\s*(?:물건|것|거)|빌린\s*(?:물건|것|거)/,subject:'빌려준 물건',titles:['접이식 우산','보조 배터리','여행용 캐리어']},
 {cue:/화장품|스킨케어|향수/,subject:'화장품',titles:['수분 크림','선크림','클렌징 오일']},
 {cue:/(?:학교|유치원|어린이집|수업)\s*준비물/,subject:'준비물',titles:['색연필과 스케치북','체육복','리코더']},
 {cue:/거래처|업체/,subject:'거래처',titles:['한빛 상사','누리 유통','다온 디자인'],broad:true},
 {cue:/주문(?!하|해|할|한|제작)/,subject:'주문',titles:['주문 1024','주문 1023','주문 1022']},
 {cue:/택배/,subject:'택배',titles:['운동화','겨울 이불','전자책 단말기']},
 {cue:/접수(?!\s*기간)/,subject:'접수',titles:['접수 1024','접수 1023','접수 1022']},
 {cue:/공모전/,subject:'공모전',titles:['청년 아이디어 공모전','지역 사진 공모전','짧은 글 공모전']},
 {cue:/생일|기념일/,subject:'기념일',titles:['엄마 생일','결혼기념일','친구 생일']},
 {cue:/중고차|자동차\s*(?:매물|구매)/,subject:'중고차',titles:['소형 해치백','준중형 세단','중형 SUV']},
 {cue:/사료|간식(?=.{0,8}남)/,subject:'사료',titles:['연어 사료','닭고기 사료','덴탈 간식']},
 {cue:/업무|(?<![가-힣])할\s*일|투두|to-?do/i,subject:'할 일',titles:['기획안 검토하기','회의 자료 준비하기','견적서 보내기']},
 {cue:/프로젝트/,subject:'프로젝트',titles:['홈페이지 개편','신제품 소개서','고객 설문 정리']},
 {cue:/구독|정기\s*결제/,subject:'구독',titles:['영상 스트리밍','음악 감상','클라우드 저장 공간']},
 {cue:/예방\s*접종|백신/,subject:'접종',titles:['종합 백신','광견병 백신','심장사상충 예방']},
 {cue:/진료|병원\s*예약|검진/,subject:'진료',titles:['내과 정기 검진','치과 스케일링','안과 시력 검사']},
 {cue:/중고\s*(?:물건|거래|물품|장터)|내놓은\s*물건|물건을?\s*(?:올리|팔|사고)/,subject:'중고 물건',titles:['원목 의자','무선 키보드','캠핑 랜턴']},
 {cue:/쇼핑몰|상품|제품/,subject:'상품',titles:['베이지 니트','데님 셔츠','캔버스 가방'],broad:true},
 {cue:/키즈\s*카페|놀이터|체험관/,subject:'놀이 공간',titles:['별빛 놀이터','숲속 키즈카페','모래놀이 체험관']},
 {cue:/냉동/,subject:'냉동 식품',titles:['손만두','볶음밥','국거리 소고기']},
 {cue:/강의|수업|클래스|강좌|레슨/,subject:'수업',titles:['기초반','중급반','주말 특강']},
 {cue:/면접|채용|입사\s*지원|취업/,subject:'지원',titles:['한빛 전자','누리 소프트','다온 디자인']},
 {cue:/근무\s*(?:시간|일지|기록)|일한\s*시간/,subject:'근무',titles:['월요일 근무','수요일 근무','토요일 근무']},
 {cue:/책(?!상|임|방|갈피)|독서|도서(?!관)/,subject:'책',titles:['달을 건너는 밤','작은 서점의 하루','숲의 문장들'],broad:true},
 {cue:/경기|시합/,subject:'경기',titles:['우리 팀 대 한강 팀','우리 팀 대 남산 팀','우리 팀 대 바다 팀']},
 {cue:/모임|동호회/,subject:'모임',titles:['주말 등산 모임','퇴근 후 독서 모임','동네 사진 모임'],broad:true},
 {cue:/장비|비품|대여/,subject:'대여품',titles:['빔 프로젝터','무선 마이크','접이식 테이블'],broad:true},
]

type Field={key:string;cue:RegExp;values:Three|((m:RegExpExecArray,text:string)=>Three);state?:boolean;filter?:[string,string[]];
 // Only makes sense when the brief is also about this.
 when?:RegExp}
const training=/운동|헬스|근력|웨이트|스쿼트|벤치/
const count=(m:RegExpExecArray)=>/팩|개|장|병|권|봉|박스|켤레|벌/.exec(m[0])?.[0]||'개'
// Ordered by how much each one answers the request. The rows show two
// or three details and one state.
const fields:Field[]=[
 // States
 {key:'free',state:true,cue:/비었|비어\s*있|비는|빈\s*(?:자리|좌석|방|곳|시간)|사용\s*(?:가능|중)|이용\s*가능\s*(?:여부|한지)|예약\s*가능/,
  values:['비어 있음','사용 중','사용 중'],filter:['사용 여부',['전체','비어 있음','사용 중']]},
 {key:'open',state:true,cue:/열었|열려\s*있|문을?\s*(?:열|연)|영업\s*(?:중|여부|하는지|시간)/,values:['영업 중','영업 중','영업 종료'],filter:['영업 여부',['전체','영업 중','영업 종료']]},
 {key:'deposit',state:true,cue:/입금/,values:['입금 완료','입금 전','입금 완료'],filter:['입금 여부',['전체','입금 완료','입금 전']]},
 {key:'paid',state:true,cue:/회비.{0,12}(?:냈|낸|납부|미납)|납부\s*(?:여부|했|확인|상태)|미납/,
  values:['납부','미납','납부'],filter:['납부 여부',['전체','납부','미납']]},
 {key:'attend',state:true,cue:/출석|결석|지각/,when:/학생|수강생|원생|회원|부원|단원|팀원|직원|학원|수업|스터디|동아리/,values:['출석','결석','출석'],filter:['출석 상태',['전체','출석','결석']]},
 {key:'cooking',state:true,cue:/조리\s*중|배달\s*(?:중|상태|현황)|배달.{0,14}출발/,values:['조리 중','배달 중','배달 완료'],filter:['주문 상태',['전체','조리 중','배달 중']]},
 {key:'ship',state:true,cue:/배송(?!지)|택배.{0,8}(?:어디|왔|도착)/,values:['배송 중','상품 준비 중','배송 완료'],filter:['배송 상태',['전체','배송 중','배송 완료']]},
 {key:'taken',state:true,cue:/먹었는지|드셨는지|복용\s*(?:여부|했)/,values:['복용함','복용 전','복용 전'],filter:['복용 여부',['전체','복용함','복용 전']]},
 {key:'packed',state:true,cue:/챙겼|챙긴\s*(?:것|거)|준비했는지/,values:['챙김','아직','아직'],filter:['준비 여부',['전체','챙김','아직']]},
 {key:'lent',state:true,cue:/반납(?!\s*(?:일|날|기한))|돌려\s*받|대출\s*(?:중|여부)|빌려\s*(?:준|간)/,values:['대여 중','반납 완료','대여 중'],filter:['반납 여부',['전체','대여 중','반납 완료']]},
 {key:'short',state:true,cue:/부족|품절|떨어지면|떨어졌/,values:['부족','충분','충분'],filter:['재고 상태',['전체','부족','충분']]},
 {key:'sold',state:true,cue:/팔렸|판매\s*(?:여부|상태|완료)|거래\s*(?:상태|완료)/,values:['판매 중','예약 중','판매 완료'],filter:['판매 상태',['전체','판매 중','판매 완료']]},
 {key:'pass',state:true,cue:/합격|서류\s*전형|전형\s*(?:단계|결과)/,values:['면접 예정','서류 검토 중','합격'],filter:['전형 단계',['전체','진행 중','합격']]},
 {key:'done',state:true,cue:/([가-힣]{2})\s*완료|완료\s*(?:됐|했|여부|상태|표시|로)|(?:진행|처리|작업)\s*(?:상태|상황|단계)|끝났는지|했는지/,
  values:m=>{const name=m[1]&&!/(?:으로|에서|하고|까지|모두|전부)/.test(m[1])?m[1]+' ':'';return [name?name.trim()+' 중':'진행 중','대기',name+'완료']},
  filter:['진행 상태',['전체','진행 중','완료']]},
 {key:'rank',state:true,cue:/중요도|우선\s*순위|중요한\s*(?:일|순)/,values:['높음','보통','낮음'],filter:['중요도',['전체','높음','보통','낮음']]},
 // Details
 {key:'remain',cue:/몇\s*분\s*(?:뒤|후|남|있)|남은\s*시간|끝나는\s*(?:시간|시각)|언제\s*끝나는지(?!.*(?:이용권|회원권|구독))|대기\s*시간|얼마나\s*(?:기다|걸리는지\s*대기)|기다려야/,values:['12분 남음','35분 남음','48분 남음']},
 {key:'seats',cue:/남은\s*(?:자리|좌석)|빈자리|(?<![가-힣])자리가?\s*(?:있는지|남았는지|있나)|잔여석|정원|모집\s*인원/,values:['3자리 남음','8자리 남음','1자리 남음']},
 {key:'pass-end',cue:/(?:이용권|회원권|멤버십|계약|보험).{0,14}(?:언제|끝나|만료|기간)|만료일/,values:['1월 15일까지','3월 2일까지','12월 28일까지']},
 {key:'arrive',cue:/(?:언제|도착)\s*(?:도착|오는지|예정|올지)/,values:['오늘 도착','내일 도착','12월 26일 도착']},
 {key:'return',cue:/반납\s*(?:일|날|기한)/,values:['12월 26일 반납','12월 30일 반납','1월 4일 반납']},
 {key:'period',cue:/(?:전시|행사|축제|이벤트|모집|공연|할인).{0,8}기간/,values:['1월 15일까지','3월 2일까지','12월 28일까지']},
 {key:'expiry',cue:/유통\s*기한|소비\s*기한|유효\s*기간/,values:['12월 26일까지','12월 30일까지','1월 4일까지']},
 {key:'party',cue:/인원\s*(?:수|과|을|이랑)|몇\s*명/,when:/예약|손님|식당|모임|방/,values:['2명','4명','3명']},
 {key:'due',cue:/마감|기한|제출일|언제까지(?!\s*(?:여|열))/,values:['내일 마감','3일 뒤 마감','다음 주 마감']},
 {key:'pay-day',cue:/빠져나가|결제일|납부일|이체일|(?:내는|빠져나가는|나가는)\s*날/,values:['매월 5일','매월 12일','매월 25일']},
 {key:'left',cue:/(?:몇|남은)\s*(?:팩|개|장|병|권|봉|박스|켤레|벌)(?:이|가|나)?\s*(?:남|있)|남은\s*[가-힣]{1,6}(?:이|가)?\s*몇\s*(?:개|장|권)|남은\s*[가-힣]{1,5}\s*수(?=\s|를|가|도|와|랑)|남은\s*(?:팩|개수|수량|양|재고)|재고(?=\s*(?:개수|수량|관리|현황|목록|확인|상태|파악|부족|이?랑|[를가는와도]|$|[.,]))|수량(?:과|이|을|도)\s*(?:함께|같이|관리|확인|유통|가격)/,values:m=>[2,6,4].map(n=>n+count(m)+' 남음') as Three},
 {key:'enough',cue:/얼마나\s*남|얼마\s*(?:안\s*)?남았는지/,when:/사료|세제|화장품|비품|재료|식재료|휴지|기저귀|분유|물티슈|원두/,values:['절반 남음','거의 없음','넉넉함']},
 {key:'days',cue:/며칠\s*(?:남|뒤|후)|디데이|d-?day/i,values:['3일 남음','12일 남음','25일 남음']},
 {key:'turn',cue:/몇\s*번째|대기\s*(?:순서|번호|인원)/,values:['2번째','5번째','8번째']},
 {key:'owner',cue:/담당자|누가\s*(?:맡|하는|담당)|담당/,values:['담당 지윤','담당 우진','담당 다은']},
 {key:'rate',cue:/별점|평점|리뷰\s*점수/,values:['★ 4.8','★ 4.5','★ 4.1']},
 {key:'rent',cue:/월세|보증금/,when:/매물|비교|자취방|부동산|원룸/,values:['월 45만 원','월 60만 원','월 38만 원']},
 {key:'price',cue:/입장료|가격|요금|금액|단가|비용|얼마(?!나)|최저가|견적|시세|잔액|상금|예산|수업료/,values:(m,text)=>/주차/.test(text)?['10분 500원','10분 300원','10분 800원']:/구독|정기/.test(text)?['13,500원','8,900원','2,400원']  :/통장|계좌/.test(text)?['820,000원','1,500,000원','640,000원']:/월세|관리비|고정비/.test(text)?['450,000원','120,000원','33,000원']:/헬스장|피트니스|체육관/.test(text)?['월 55,000원','월 70,000원','월 40,000원']  :/상금/.test(m[0])?['300만 원','100만 원','50만 원']:/중고차/.test(text)?['980만 원','1,450만 원','2,100만 원']:/여행/.test(text)?['180,000원','240,000원','320,000원']:/회비/.test(text)?['20,000원','20,000원','20,000원']:/입장료/.test(m[0])?['5,000원','무료','8,000원']:/숙소|호텔|펜션|숙박|객실/.test(text)?['95,000원','120,000원','78,000원']:/카페|커피|음료|분식|메뉴|빵/.test(text)?['4,500원','5,000원','6,500원']:/세탁|수선|빨래/.test(text)?['4,000원','7,000원','12,000원']:['25,000원','18,000원','32,000원']},
 {key:'hourly',cue:/시급/,values:['시급 11,000원','시급 11,000원','시급 12,000원']},
 {key:'worked',cue:/근무\s*시간|일한\s*시간/,values:['5시간','4시간','6시간']},
 {key:'author',cue:/저자|작가|지은이/,values:['한서윤','정도현','오하늘']},
 {key:'singer',cue:/가수|아티스트/,values:['여름밤','도시 산책','파란 창문']},
 {key:'votes',cue:/득표|몇\s*표|표\s*받/,values:['5표','3표','2표']},
 {key:'far',cue:/(?<!(?:주행|이동|달린|걸은)\s*)거리(?!는|\s*(?:기록|변화|그래프))|가까운|몇\s*(?:미터|km)/,values:['350m','800m','1.2km']},
 {key:'mileage',cue:/주행\s*거리/,when:/중고차|차량\s*비교|매물/,values:['3.2만 km','5.8만 km','4.1만 km']},
 {key:'year',cue:/연식/,values:['2022년식','2020년식','2023년식']},
 {key:'cook',cue:/(?:조리|소요|걸리는|요리|가는|이동)\s*시간/,values:(_,text)=>/등산|산행|코스|여행/.test(text)?['2시간','1시간 30분','3시간']:['20분','15분','35분']},
 {key:'level',cue:/난이도/,values:['쉬움','보통','어려움']},
 {key:'weight',cue:/무게|중량/,when:training,values:['40kg','25kg','60kg']},
 {key:'sets',cue:/(?<!카)세트/,when:training,values:['3세트','4세트','5세트']},
 {key:'kcal',cue:/칼로리|kcal/i,values:['520kcal','340kcal','410kcal']},
 {key:'age',cue:/나이|연령|몇\s*살/,values:['3~7세','5세 이상','전 연령']},
 {key:'day',cue:/(?<!여행\s*)날짜|언제|(?:한|간|산|본|쓴|준|먹은|얼린|읽은|방문한|구매한|다녀온)\s*날|관측일|구매일|방문일|접종일/,values:['12월 21일','12월 14일','11월 30일']},
 {key:'time',cue:/시간(?:별|표|대)|(?:수업|예약|진료|먹는|복용|시작|출발|도착|경기|상영)\s*시간|(?:수업|강의|강습|손님|예약|진료).{0,14}시간(?:을|과|이랑)|날짜(?:와|랑|하고)\s*시간|몇\s*시(?!간)|시각/,values:['오전 9:00','오후 1:30','저녁 7:00']},
 {key:'place',when:/모임|약속|경기|수업|공연|행사|병원|강연|회식/,cue:/병원(?:을|를|과|와|이랑|\s*이름)|(?:장소|주소)(?:를|와|랑|도)/,values:(_,text)=>/병원/.test(text)?['튼튼 동물병원','한마음 병원','우리 의원']:['시민 회관','중앙 공원','역 앞 광장']},
]

const names:Record<string,string>={remain:'남은 시간',seats:'남은 자리','pass-end':'만료일',arrive:'도착 예정',return:'반납일',period:'기간',
 expiry:'유통기한',party:'인원',due:'마감일','pay-day':'결제일',left:'남은 수량',enough:'남은 양',days:'남은 날',turn:'대기 순서',owner:'담당자',
 rate:'별점',rent:'월세',price:'가격',hourly:'시급',worked:'근무 시간',author:'작가',singer:'가수',votes:'득표수',far:'거리',mileage:'주행 거리',
 year:'연식',cook:'소요 시간',level:'난이도',weight:'무게',sets:'세트',kcal:'칼로리',age:'연령',day:'날짜',time:'시간',place:'장소'}
const nameOf=(f:Field)=>f.filter?.[0]||names[f.key]
// Ready-made details for the plan screen.
export const presets:Detail[]=['price','rate','far','weight','left','due','day','time','owner','place','cook','level','free','paid','attend','done','ship','rank'].map(key=>{
 const f=fields.find(f=>f.key===key)!
 return {name:nameOf(f),values:[...(typeof f.values==='function'?f.values([''] as unknown as RegExpExecArray,''):f.values)],badge:!!f.state}
})

export function readRows(text:string,currentSubject:string,familiar:'none'|'sample'|'topic'='none'):Rows|undefined{
 const hits=fields.flatMap(field=>{const m=field.cue.exec(text);return m&&(!field.when||field.when.test(text))?[{field,m}]:[]})
 const has=(key:string)=>hits.some(h=>h.field.key===key)
 const unit=has('free')||has('remain')||has('seats')
 let found:{at:number;entity:Entity}|undefined
 for(const entity of entities){
  const at=text.search(entity.cue)
  if(at<0||entity.unit&&!unit)continue
  // A gym is a place to compare or the setting of a member list; a bill needs
  // a day or an amount.
  if(entity.place&&!(entity.subject==='카페'?['open','seats','far','rate']:['price','rate','far']).some(has)||entity.bill&&(!has('pay-day')&&!has('price')||/매물|비교|자취방/.test(text)))continue
  // Keep examples already written for this very topic; replace them only with
  // the units, people or sessions the brief actually asks to check.
  const session=/^(?:수업|근무|진료|접종|지원|공모전|기념일|중고차|사료|카페|헬스장|고정비|화장품|준비물|빌려준 물건)$/.test(entity.subject)
  if(!entity.unit&&!entity.people&&!session&&(familiar==='topic'||familiar==='sample'&&entity.broad)&&!(entity.subject==='책'&&/^(?:독서|책)$/.test(currentSubject)))continue
  // A setting ("쇼핑몰 주문") gives way to the thing inside it.
  const rank=entity.broad?at+1e6:at
  if(!found||rank<found.at)found={at:rank,entity}
 }
 if(!hits.length)return
 const entity=found?.entity
 // One room is free or taken; a lot, a class or a trip has places left.
 const single=!!entity?.unit&&entity.subject!=='주차장'
 const state=hits.find(h=>h.field.state&&!(h.field.key==='free'&&has('seats')&&!single))
 const value=(h:typeof hits[number])=>typeof h.field.values==='function'?h.field.values(h.m,text):h.field.values
 const details=hits.filter(h=>!h.field.state)
  // An end date already says when; a unit's free seat needs no second count.
  .filter(h=>!(h.field.key==='day'&&(has('pass-end')||has('expiry')||has('due')||has('pay-day')||has('remain')||has('arrive')||has('return')||has('period'))))
  // A calendar already carries the dates; repeat them only for dated entries.
  .filter(h=>!(h.field.key==='day'&&/달력|캘린더/.test(text)&&!/^(?:진료|접종|주문|경기|구독|접수)$/.test(entity?.subject||'')))
  .filter(h=>!(h.field.key==='remain'&&has('pass-end'))&&!(h.field.key==='seats'&&single))
  .filter(h=>!(h.field.key==='due'&&has('expiry')))
 // Two details, or three when they are short enough for one line.
 const all=details.map(value)
 const chosen=all.slice(0,all.length>2&&all.slice(0,3).every(v=>v.every(x=>x.length<=9))?3:2)
 const states=state?value(state):[]
 // A second state ("출석" beside "회비 납부") reads as a labelled detail.
 const second=hits.find(h=>h.field.state&&state&&h!==state&&/^(?:paid|deposit|attend)$/.test(h.field.key)&&/^(?:paid|deposit|attend)$/.test(state.field.key))
 if(second&&chosen.length<2)chosen.push(value(second))
 const rows=[0,1,2].map(i=>chosen.map(v=>v[i]).join(' · '))
 // A machine that is free has no minutes left.
 if(state?.field.key==='free'&&chosen.length&&details.slice(0,chosen.length).some(h=>h.field.key==='remain')){
  const minutes=value(hits.find(h=>h.field.key==='remain')!)
  rows[0]=[chosen.map((v,k)=>details[k].field.key==='remain'?'지금 사용 가능':v[0])].flat().join(' · ')
  rows[1]=rows[1].replace(minutes[1],minutes[0]);rows[2]=rows[2].replace(minutes[2],minutes[1])
 }
 // A closed place has no seats to offer.
 if(state?.field.key==='open'&&has('seats'))rows[2]=rows[2].replace('1자리 남음','내일 9시 오픈')
 const lifts=!entity&&(has('weight')||has('sets'))&&/운동|헬스|근력|웨이트/.test(text)
 // An unknown thing with a price or a status is an object to compare, not a
 // diary entry: "세차장 A · 25,000원".
 const labels=[...details.slice(0,chosen.length),...(second?[second]:[])].slice(0,chosen.length).map(h=>nameOf(h.field))
 const columns:Detail[]=[...labels.map((name,k)=>({name,values:rows.map(r=>r.split(' · ')[k]),badge:false})),
  ...(state?[{name:nameOf(state.field),values:[...states],badge:true}]:[])]
 const thing=familiar==='none'&&!entity&&currentSubject!=='오늘'&&hits.some(h=>!/^(?:day|time|place|owner|worked|turn)$/.test(h.field.key))
 if(thing)return {subject:currentSubject,titles:lettered(currentSubject),details:rows,states,columns,filter:state?.field.filter}
 return {subject:lifts?'운동':entity?.subject,titles:lifts?['벤치 프레스','데드리프트','스쿼트']:entity&&titlesFor(entity,currentSubject,text),details:rows,states,columns,
  filter:state?.field.filter,people:entity?.people}
}
// "요가 수업" lists yoga classes, "밴드 연습실" keeps its rooms.
function titlesFor(entity:Entity,current:string,text:string):string[]{
 if(entity.subject==='수업'&&current!=='오늘'&&current.length<=5&&!/수업|강의|학원|공방/.test(current)&&text.includes(current))
  return ['아침 '+current,'점심 '+current,'저녁 '+current]
 return [...entity.titles]
}

export const strip=(item:string)=>item.split('|')[0]
// Attach details to the existing examples. An amount written into a sample
// ("점심 식사 8,500원") becomes its detail so the numbers line up.
export function detailRows(titles:string[],rows?:Rows):string[]{
 return titles.map((title,i)=>{
  if(title.includes('|'))return title
  if(rows?.exact)return [title,...(rows.states[i]?[rows.details[i],rows.states[i]]:rows.details[i]?[rows.details[i]]:[])].join('|')
  const amount=/^(.+?)\s+([\d,]+원)$/.exec(title)
  // The amount left replaces the one written into the sample ("두부 한 모").
  const name=(amount?amount[1]:title).replace(rows?.details[i]?.includes(' 남음')?/\s+(?:한|두|세|네|다섯|여섯|\d+)\s*(?:모|알|단|개|팩|장|봉)$/:/$^/,'')
  const detail=[amount?.[2],...(rows?.details[i]||'').split(' · ').filter(x=>!amount||!/원$/.test(x))].filter(Boolean).join(' · ')
  const state=rows?.states[i]||''
  return state?name+'|'+detail+'|'+state:detail?name+'|'+detail:name
 })
}
