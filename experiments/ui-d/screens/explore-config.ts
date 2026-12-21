// Every entry is art-directed. A menu connects to destinations, never just decorative icons.
// h home, s saved, t tool, q search, r recent, m account, a/b/c topic shortcuts.
// Notation per variant is dock.style-independent search field.destinations.
export type Tool='pair'|'board'|'trip'|'queue'|'tray'|'swatch'|'tick'|'calendar'|'index'|'sum'|'people'|'stack'
type Definition=[string,Tool,string,string,string,string,string]
const plans:Record<string,Definition>={
cue:['큐 종류, 대사, 시간 검색','queue','무대/대본/콘솔','큐 기록','대본','dark.code hqts|folio.rule hts|console.divide hqts','조명 · LX/음향 · SFX/무대 · STG/2막 3장/대본 · 24쪽/리허설 · 3회차'],
keycaps:['키캡 이름, 색상, 배열','pair','스토어/미리보기/추천','찜','비교','round.pill hqtsm|console.code hqtsm|folio.rule hqtsm','귤빛 오후 · 49,000원/블루 소다 · 32,000원/말차 라떼 · 42,000원'],
rip:['음반, 곡 이름, 면','queue','턴테이블/스튜디오/음반','보관함','곡 구간','thin.pill hqtsm|console.code hqtsm|folio.rule hqtsm','A면/B면/녹음/곡 구분/변환/저장'],
film:['모델명 또는 필름 규격','pair','카메라/대여/컬렉션','찜','기종 비교','folio.rule htsm|rail.pill hqts|dual.lens hbst','35mm · 8,000원/중형 · 13,000원/즉석 · 9,000원/35mm · 12,000원/중형 · 16,000원/즉석 · 7,000원'],
stage:['연습실 이름, 장비, 인원','calendar','시간표/공간/빈 방','관심 공간','일정','thin.divide hqtsm|ticket.stub hcts|islands.dock htsq','금 19시 · 4인/일 11시 · 녹음/토 14시 · 32석/화 18시 · 드럼/목 16시 · 보컬/금 21시 · 60석'],
walk:['공원 이름, 산책길, 거리','trip','산책/우리 동네/산책길','찜한 길','내 코스','round.pill hats|bubble.dock htsq|trail.tag hqtsm','잔디밭 · 800m/그늘길 · 2km/노을 · 1.2km/반려견 놀이터 · 650m/완만한 숲 · 1.5km/수변 산책 · 3km'],
clay:['유약 이름, 색, 소성 온도','pair','소성 노트/실험실/유약장','표본함','배합 비교','ledger.index hats|console.code hqts|fold.rule htcs','청록 · 1260°C/환원 · 1250°C/백색 · 1230°C/남색 · 1240°C/초벌 · 850°C/적갈색 · 1280°C'],
campus:['스터디 이름이나 공부할 과목','board','스터디/집중실/우리 반','내 방','공부 계획','raised.pill hqtsm|dial.code hbts|pocket.lens htqs','영어 · 3명 공부 중/자격증 · 50분 집중/과제 · 10분 휴식/경제학 · 2명 모집/한국사 · 5명 집중/영어 · 다음 14:00'],
audio:['장소, 소리 이름, 시간대','queue','녹음함/소리 지도/소리책','아카이브','재생목록','console.code hts|trail.dock hqrts|sleeve.rule htbs','연남 · 02:18/협재 · 04:30/성수 · 01:12/시청 · 05:06/설악 · 03:42/서가 · 00:57'],
book:['책 제목, 작가, 갈래','stack','책장/동네 책/서재','관심 책','독서목록','folio.index hqts|chapter.rule hatsm|card.pill htsr','김가을 · 장편소설/정겨울 · 산문/최이안 · 사진집/한새봄 · 소설/김가을 · 여행 에세이/조여름 · 미술'],
garden:['식물 이름 또는 관리 방법','tick','온실/환경/식물장','내 화분','물 주기','garden.lens htsm|console.divide hqts|ribbon.dock htsq','반양지 · 겉흙 확인/양지 · 물 주기/햇볕 · 건조/반그늘 · 잎 닦기/양지 · 가지치기/건조 · 분갈이'],
route:['출발지, 도착지, 편의시설','trip','길 찾기/경사도/승강기','저장한 길','경유지','trail.dock htsq|stack.divide hqtsm|signal.code hbts','경사 3% · 정문/무단차 · 지하철/벤치 · 전망대/경사 4% · 공원/엘리베이터 · 서관/그늘 · 쉼터'],
dye:['염료나 원하는 색으로 찾기','swatch','색실/염료실/작업실','샘플북','색 조합','thread.rule hats|dark.code hqts|folio.index htcs','쪽 · 짙은 남색/점토 · 황갈색/겹염 · 녹색/꼭두서니 · 분홍/먹 · 회색/치자 · 주황'],
press:['인쇄물 이름이나 인쇄 방식','swatch','인쇄대/작업실/포스터','인쇄함','잉크','paper.index htsq|signal.code hats|block.rule hqtsm','리소 · 귤색/시집 · 감청/엽서 · 자주/활판 · 흑색/제본 · 청록/실크스크린 · 파랑'],
orbit:['행성, 별자리, 달의 이름','index','밤하늘/별 지도/월령','관측함','천체 목록','stars.code hqts|orbit.dock htsq|chapter.rule hcts','토성 · 고리/겨울 · 오리온/월령 7일/목성 · 대적점/북쪽 · 국자/월령 15일'],
basket:['재료, 품목, 금액','sum','장보기/마트/살림','찜','장바구니','receipt.stub hts|raised.pill hqtsm|pocket.divide htsq','3200/2300/1900/2800/5900/8500'],
sail:['등대, 섬 또는 정박할 항구','trip','나침반/해도/항해일지','목적지','항로','bearing.code hats|ledger.index hctsr|ribbon.dock htsq','009° · 6.2해리/046° · 8.4해리/098° · 9.6해리/방파제 · 2km/남쪽 · 6km/항구 · 800m'],
tide:['유리 색, 해변, 작품 이름','swatch','수집/도감/공방','보관함','팔레트','coast.pill hbtsm|block.index hqst|gem.dock htcs','파랑 · 금능 06.18/협재 · 제주 서쪽/주황 · 완성 작품/초록 · 협재 06.18/함덕 · 제주 동쪽/남색 · 작업 중'],
night:['파도, 빗소리, 악기 이름','queue','밤/다이얼/소리 여행','좋아요','재생 순서','stars.dock htsq|console.code hcts|bubble.lens hqts','수면 · 30분/휴식 · 15분/피아노 · 25분/수면 · 20분/집중 · 45분/현악 · 40분'],
closet:['종류, 계절, 색으로 찾기','tray','옷장/오늘의 룩/코디','찜','코디판','chapter.rule htsm|block.code hqst|garden.pill hats','봄 · 하늘색/여름 · 인디고/사계절 · 베이지/가을 · 크림/여름 · 연회색/가죽 · 갈색'],
boulder:['난이도, 벽, 홀드 색','tick','암장/등반/루트','도전함','완등','dark.code hqts|raised.lens hatsm|ticket.stub htsq','노랑 · V1/초록 · V3/파랑 · V4/보라 · V3/초록 · V2/주황 · V5'],
rail:['역 이름, 열차, 여행지','trip','기차/시간표/노선도','관심 노선','여행 경로','ribbon.dock hqts|ticket.stub hatsm|trail.divide htsq','서울 → 부산 · 07:08/대전 · 08:10/강릉 · 11:30/용산 → 목포 · 09:50/익산 · 14:00/여수 · 17:45'],
split:['지출 이름 또는 금액','sum','여행/정산/영수증','보관','총액','card.pill hqtsm|dual.divide htbs|receipt.stub hts','53200/38000/140000/10700/8000/97000'],
post:['편지 제목이나 받는 날','stack','우체통/미래 편지/편지함','별표','모아 읽기','fold.rule habs|stars.dock htsq|paper.index hqscm','예약 · 1월 1일/발송 · 7월 3일/받음 · 2월 7일/예약 · 4월 16일/발송 · 9월 2일/받음 · 8월 8일'],
ramen:['가게, 메뉴 또는 동네','trip','골목/맛집 지도/줄서기','찜','맛집 코스','stamp.tag hqts|trail.dock htsq|ticket.stub hatsm','연남 · 돈코츠/합정 · 붓카케/망원 · 참치/신촌 · 미소/성수 · 냉우동/잠실 · 연어'],
vinyl:['앨범명, 장르, 발매 연도','queue','레코드/컬렉션/디깅','소장함','재생 순서','sleeve.rule htsq|block.index hats|dial.code hqtsm','재즈 · 1994/인디 · 2018/클래식 · 2001/재즈 · 1969/인디 · 2025/클래식 · 1987'],
mission:['미션 이름이나 분야','board','모험/오늘/나의 별','즐겨찾기','도전 목록','raised.pill hqtsm|signal.code hts|orbit.dock htsq','영어 · 20 XP/정리 · 10 XP/달리기 · 30 XP/복습 · 15 XP/생활 · 5 XP/건강 · 10 XP'],
bouquet:['꽃 이름, 계절, 색상','tray','꽃집/이달의 꽃/꽃길','관심 꽃','꽃 모아보기','garden.lens hts|folio.rule hqts|thread.tag hbtsm','봄 · 살구/초여름 · 노랑/여름 · 보라/봄 · 분홍/가을 · 하양/봄 · 연보라'],
car:['주행 거리, 부품 또는 점검','tick','내 차/정비/주행','저장','점검표','dial.code hcts|thin.divide hqts|rail.dock htsm','차량 · 1호/23,600 km/엔진 · 오일/연간 점검/1,400 km/실내 공기 필터'],
choir:['곡명, 성부 또는 합주 일정','queue','악보/연습실/합창단','내 악보','연습 순서','chapter.rule hbts|sleeve.lens hqts|ledger.index hctsm','합창 · 03:12/알토 · 01:20/합주 · 2부/피아노 · 02:40/소프라노 · 01:54/합창 · 04:08'],
cinema:['영화 제목이나 장르','calendar','상영작/극장/영화제','찜','관람 계획','dark.code hqtsm|ticket.stub htqs|paper.rule hats','금 19:20 · 1관/토 14:00 · 3관/일 12:30 · 2관/월 17:10 · 1관/화 13:45 · 2관/금 20:05 · 3관'],
circle:['친구, 채팅방, 메시지','people','대화/친구/모임','핀 보관함','연락처','round.pill hatsm|stack.divide hbqts|islands.dock hcsq','독서 모임/산책 단체방/오늘 · 유나/학교 친구/취미 모임/어제 · 지수'],
court:['코트 이름, 지역, 바닥 재질','calendar','예약/코트/클럽','관심 코트','경기 일정','trail.pill hqts|thin.divide hbtsm|stamp.tag htsq','월 08시 · 숲길/화 10시 · 실내/수 17시 · 클레이/목 12시 · 하드/금 20시 · 실내/토 17시 · 복식'],
crew:['근무자, 요일, 시간대','calendar','근무표/교대/동료','중요','일정','ledger.index hcts|raised.divide hqtsm|fold.dock htsq','목 08시 · 나/화 21시 · 나/수 17시 · 하린/금 08시 · 유나/토 22시 · 하린/일 11시 · 지수'],
ferry:['대여소, 자전거, 자전거길','trip','대여소/자전거/라이딩','내 장소','코스','trail.dock hats|signal.pill hqtsm|bearing.code hcts','공원 입구 · 200m/한빛역 · 700m/강변 · 2km/광장 · 800m/공원 앞 · 300m/봄길 · 1km'],
garage:['주차장, 동네 또는 주차권','pair','주차/주차장/주차권','즐겨찾기','요금 비교','signal.divide hqts|islands.dock htsq|ticket.stub hcts','시간당 1,200원/시간당 1,500원/1시간 1,200원/시간당 1,800원/시간당 1,000원/2시간 3,000원'],
laundry:['세탁물이나 수거 방식','tick','세탁/수거/옷 관리','저장','수거 준비','round.pill hbts|pocket.tag hcts|thin.divide hqtsm','침구 · 대형/상의 · 다림질/비대면 수거/신발 · 한 켤레/드라이 · 정장/보관 · 위탁'],
locker:['택배사, 보관함, 송장 번호','index','보관함/택배/수령','핀','분류표','signal.code hqts|ledger.index hbcs|receipt.stub hts','송장 2840/B구역 12번/수령 14:20/송장 9154/A구역 06번/수령 18:00'],
lost:['색상, 물건, 잃어버린 곳','index','발견/지도/보관소','관심 물건','물품 분류','round.lens hqtsm|trail.dock htsq|block.tag hbts','파란색 · 중앙역/금색 · 시장역/빨간색 · 구청/회색 · 시청역/파랑 · 공원/노란색 · 어린이집'],
paddle:['섬, 동굴 또는 포구 이름','trip','투어/해안/출발지','관심 투어','일정 짜기','bearing.code hqts|coast.pill hbts|ribbon.dock htsq','동쪽 · 카약/동굴 · 패들/서쪽 · 일몰/아침 · 카약/바위 · 패들/항구 · 일몰'],
podcast:['방송 제목, 주제, 재생 시간','queue','듣기/스테이션/채널','라이브러리','대기열','thin.pill htsr|dial.code hqts|bubble.dock htmsq','여행 · 32분/재즈 · 48분/인터뷰 · 22분/기차 · 18분/음악 · 57분/토크 · 41분'],
pour:['원산지, 향, 추출 온도','pair','커피/레시피/테이스팅','내 레시피','비교','folio.rule hats|console.code hqts|garden.tag htsr','꽃 향 · 91°C/고소함 · 93°C/산뜻함 · 92°C/오렌지 · 89°C/카카오 · 94°C/딸기 · 92°C'],
rally:['모임 이름, 거리, 시간대','calendar','러닝/모집/팀','관심 모임','러닝 일정','dark.code hqts|trail.pill hbtsm|signal.divide htsq','토 19시 · 5km/일 08시 · 3km/월 20시 · 10km/화 18시 · 5km/금 20시 · 3km/수 07시 · 10km'],
resale:['카메라 이름, 기종, 입찰가','pair','경매/기종/에디션','관심 경매','비교','thin.index hqtsm|rail.pill hats|stamp.code hcts','현재 88,000원/현재 42,000원/현재 93,000원/현재 65,000원/현재 77,000원/현재 95,000원'],
scanner:['문서 제목, 용도, 확장자','index','문서/보관/프로젝트','중요','색인','stack.divide hatsm|fold.rule hqts|ledger.code hcts','인쇄 · PDF/거래 · PDF/전시 · JPG/비용 · PNG/신청 · PDF/안내 · JPG'],
shelf:['가구 이름, 재질, 폭','pair','가구/쇼룸/수납','찜','나란히','folio.lens hqts|gem.dock htsq|chapter.rule hcts','월넛 · 57cm/유리 · 24cm/오크 · 35cm/패브릭 · 47cm/철제 · 28cm/원목 · 80cm'],
sign:['촬영 주제 또는 구도','board','촬영/풍경/퀴즈','북마크','연습장','rail.lens hats|coast.dock htsq|signal.tag hqtsm','풍경 · 3분할/도시 · 원근/기초 · 1단계/자연 · 수평/인물 · 여백/응용 · 2단계'],
stadium:['경기장, 구역, 시간','calendar','야구장/직관/좌석','관심 경기','경기 일정','ticket.stub hqtsm|dark.tag hbts|signal.divide hcts','토 14시 · 주간/금 19시 · 야간/화 18시 · 내야/일 15시 · 낮 경기/목 19시 · 야간/수 17시 · 외야'],
stay:['지역, 숙소 이름, 객실 유형','pair','숙소/일정/여행','위시리스트','숙소 비교','fold.lens hqts|paper.index htsm|islands.dock htsq','제주 · 바다 전망/통영 · 골목 독채/평창 · 숲 전망/제주 · 스튜디오/통영 · 복층/평창 · 테라스'],
studio:['수업명, 재료, 요일','calendar','클래스/공방/시간표','찜','내 일정','garden.pill hqts|coast.rule hbts|ledger.index htsm','토 12시 · 흙/금 17시 · 유리/월 11시 · 종이/일 09시 · 흙/화 19시 · 유리/목 14시 · 리소'],
volunteer:['활동, 모집일, 인증 내역','calendar','활동/모집/봉사증','관심','봉사 일정','garden.pill htsm|thin.divide hbts|stamp.stub hqsc','토 10시 · 마을/일 14시 · 동물/월 12시 · 인증/목 11시 · 해변/화 17시 · 독서/수 13시 · 인증'],
ward:['급식, 산책, 돌봄 일정','tick','돌봄/일지/알림','중요','체크','round.pill htsm|paper.rule hbts|pocket.tag hqcs','아침 · 07:30/저녁 · 18:00/오후 · 13:00/저녁 · 19:00/저녁 · 20:30/저녁 · 17:00'],
sortit:['품목, 재질 또는 동네','index','배출/재질/동네','보관','분류표','raised.lens hqtsm|stack.tag hbts|paper.index hcsq','투명 · 페트/알루미늄 · 종이/초록동 · 수요일/투명 · 플라스틱/유리 · 음료/별빛동 · 금요일'],
petcam:['반려동물, 활동, 시간','stack','카메라/마당/우리 집','클립','모아보기','dark.code htsr|trail.pill hbts|orbit.dock htsq','두부 · 12:40/두부 · 10:00/두부 · 15:30/두부 · 14:00/두부 · 08:20/두부 · 16:10'],
shelter:['열람실, 좌석 번호, 편의시설','pair','열람실/자리/공간','선호 좌석','자리 비교','ledger.index hats|signal.divide hqtsm|rail.dock htsq','빛마루실 · 창가/고요실 · 창가/노트북실 · 전원/빛마루실 · 조명/고요실 · 넓음/노트북실 · 통로'],
perks:['오늘 메뉴, 재료, 가격','sum','학식/식단/메뉴','단골','한 끼','stamp.tag hts|receipt.stub hqts|round.pill hbtsm','5500/6500/4500/5500/7000/4800'],
sky:['시간대, 날씨 또는 옷감','index','빨래/예보/옷감','저장','조건별','bubble.dock htsq|thin.divide hbts|thread.rule hcs','오전 · 2시간/맑음 · 햇볕/면 · 얇은 옷/오후 · 4시간/습함 · 바람/면 · 두꺼운 옷'],
stitch:['도안, 실 색상, 사용 길이','tray','뜨개/도안/작업대','찜','작품판','thread.tag hats|paper.index hqts|garden.pill hcts','연보라 · 85m/초록 · 310m/회색 · 170m/흰색 · 65m/남색 · 360m/갈색 · 200m'],
lens:['새 이름, 장소 또는 특징','index','탐조/새소리/산책길','관찰함','새 도감','garden.rule hats|bearing.code hbts|trail.dock htsq','솔숲 · 노란 깃털/물가 · 봄/개울 · 파란 꼬리/숲 · 날개/솔숲 · 지저귐/참나무 · 둥지'],
loop:['박자, 곡명 또는 BPM','queue','박자/프리셋/리듬','즐겨찾기','연습 순서','dial.code hts|console.divide hqts|block.tag hbtsm','72 BPM/96 BPM/148 BPM/116 BPM/122 BPM/86 BPM'],
kiosk:['음료 이름, 온도, 가격','sum','주문/음료/카페','단골 메뉴','장바구니','raised.lens hqtsm|receipt.stub hts|pocket.dock hbst','5300/4800/3700/5100/3200/5500'],
tailor:['의류, 수선할 부분, 길이','tick','수선/맡긴 옷/옷장','찜','의뢰 목록','thread.rule hats|ledger.index hbts|fold.pill hqtsm','어깨 · 2cm/기장 · 4cm/품 · 5cm/안감 · 교체/밑단 · 6cm/소매 · 3cm'],
cardcase:['준비물, 옷, 서류 이름','tick','짐 싸기/서류/체크','즐겨찾기','준비 목록','pocket.tag hqts|ticket.stub hbts|raised.pill hctsm','의류 · 370g/서류 · 10g/전자 · 80g/의류 · 350g/서류 · 15g/생활 · 120g']
}
const keys:Record<string,string>={h:'home',s:'saved',q:'search',r:'recent',m:'mine',t:'tool',a:'cat0',b:'cat1',c:'cat2'}
export function explorePlan(app:string,v:number) {
 const [hint,tool,heads,store,action,variants,tags]=plans[app]
 const [style,seq]=variants.split('|')[v].trim().split(/ +/)
 const [dock,field]=style.split('.')
 const order=Array.from(seq,k=>keys[k])
 const facts=tags.split('/').map(t=>tool==='sum'?Number(t).toLocaleString('ko-KR')+'원':t)
 return {dock,field,order,hint,tool,home:heads.split('/')[v],store,action,facts,bottom:['dock','stub'].includes(field),hasSearch:order.includes('search')}
}
export type ExplorePlan=ReturnType<typeof explorePlan>
