// Independently written diagnostic prompts for the Korean offline composer.
// Frozen before running either build. Not training data, labels or a quality gate.
// Each pair varies whether a motif should also behave like a working control.
// Scope is explicit functions and optional literal type/colour constraints only.
// Other reasonable controls are not errors unless the prompt forbids them.
export const prompts=[
 ['01A','나전칠기 자개 조각을 등록하고 무늬를 비교하는 앱. 얇은 달력 종이 같은 질감으로, 달력 기능은 빼고 검색을 넣어줘.','field cards search','calendar'],
 ['01B','나전칠기 자개 조각을 등록하고 무늬를 비교하는 앱. 얇은 달력 종이 느낌을 살리고 실제 달력에서 작업 날짜도 정하게 해 줘. 검색은 필요하지 않아.','field cards calendar','search'],
 ['02A','제본용 실 견본집이야. 오래된 지도처럼 접힌 자국만 표현해 줘. 지도와 채팅 없이 실 사진을 모아서 굵기별로 비교할래.','photo list cards','map chat'],
 ['02B','제본용 실 견본집은 오래된 지도 느낌으로. 실 사진을 모아서 비교하고 실을 산 곳도 지도에 찍게 해 줘. 채팅 기능은 없어야 해.','photo list cards map','chat'],
 ['03A','양철 장난감 태엽 감는 시간을 재는 앱을 옛날 만화처럼 만들어 줘. 말풍선은 그림뿐이라 채팅은 없어. 점검할 일과 누적 시간도 보여 줘.','timer checklist stats','chat'],
 ['03B','양철 장난감 태엽 감는 시간을 재는 앱이야. 옛날 만화 말풍선 안에서 실제로 채팅하고 각자 점검할 일을 공유하고 싶어. 순위는 제외.','timer checklist chat invite','stats'],
 ['04A','빙상장 얼음 결 정비표를 계기판처럼 디자인해 줘. 수량과 온도 그래프를 확인하고 정비 메모도 남길 거야. 타이머만 제외해.','counter chart field','timer'],
 ['04B','빙상장 얼음 결 정비표를 계기판처럼 만들어 줘. 작업 타이머 옆에 온도 그래프랑 정비 메모도 필요해. 수량은 필요 없어.','timer chart field','counter'],
 ['05A','자수 도안 교정 앱이야. 사진과 수정할 일 목록을 두고, 순위표 같은 레이아웃만 쓰고 실제 순위 기능은 없애 줘. 강조색은 #81456D.','photo checklist list','stats',{accent:'#81456D'}],
 ['05B','자수 도안 교정 앱이야. #81456D를 강조색으로 쓰고 사진과 수정할 일 목록을 넣어 줘. 작업 순위는 실제로 필요하고 투표는 빼 줘.','photo checklist list stats','vote',{accent:'#81456D'}],
 ['06A','무대 분장용 안료를 보관하는 앱을 광고 전단처럼. 안료 이름으로 검색하고 색상별로 분류할 수 있게 해줘. 녹화 카메라와 채팅은 필요하지 않아.','list search choice','camera chat'],
 ['06B','무대 분장용 안료를 보관하는 앱을 광고 전단처럼. 색상별 분류와 이름 검색에 팀원 채팅도 추가해 줘. 카메라는 제외.','list search choice chat','camera'],
 ['07A','터널 시추 시료를 정리할 거야. 그래프를 연상시키는 배경 선만 그려 줘. 그래프와 달력 없이 시료 번호를 검색하고 단면 사진을 찍어 메모할래.','search photo field','chart calendar'],
 ['07B','터널 시추 시료 앱은 그래프 용지처럼 해 줘. 시료를 검색해서 단면 사진과 메모를 남기고 실제 깊이 그래프도 볼래. 달력은 넣지 마.','search photo field chart','calendar'],
 ['08A','캘리그래피 붓촉 마모 관찰용이야. 고딕 글씨로 붓촉별 횟수를 적고 전후 사진을 나란히 볼래. 위치는 기록하지 않을 거야.','field counter photo cards','map',{font:'sans'}],
 ['08B','캘리그래피 붓촉 마모 관찰용이야. 명조 글씨로 붓촉별 횟수를 입력하고 전후 사진을 비교한 뒤 매장 위치도 지도에서 확인해. 채팅 없이 쓸 거야.','field counter photo cards map','chat',{font:'serif'}],
 ['09A','고장 난 풍향계 수리함. 낡은 우표처럼 각진 형태로 작업 체크리스트와 소요 시간 타이머를 넣고 부품 개수도 세고 싶어. 위치나 사진은 빼 줘.','checklist timer counter','map photo'],
 ['09B','고장 난 풍향계 수리함. 낡은 우표처럼 각진 형태로 작업 체크리스트와 소요 시간 타이머를 넣어 줘. 작업 장소 위치와 부품 사진을 남길래. 개수는 빼 줘.','checklist timer map photo','counter'],
 ['10A','탁본 연구회 자료실을 먹색 명조로 만들고 싶어. 탁본을 이름으로 검색하고 판독 의견에 투표하고 메모할래. 회원 초대는 필요 없어.','search vote field','invite',{font:'serif'}],
 ['10B','탁본 연구회 자료실은 먹색 명조가 좋아. 회원을 초대하고 탁본을 이름으로 검색하고 판독 메모를 남기되 투표는 하지 않아.','invite search field','vote',{font:'serif'}],
 ['11A','볼트 체결 훈련을 위한 앱. 비디오 플레이어 느낌의 조작부로 만들고 정작 카메라 없이 타이머와 횟수, 최고 점수 순위를 보고 싶어.','timer counter stats','camera'],
 ['11B','볼트 체결 훈련은 비디오 플레이어 느낌으로. 웹캠을 켜고 타이머와 횟수도 볼래. 순위는 표시하지 말아 줘.','camera timer counter','stats'],
 ['12A','동굴이 아니라 실내 배관의 공명음을 다루는 앱. 파형이 인쇄된 스티커 느낌에 #135379를 써 줘. 소리를 듣고 저장하고 녹음 메모도 필요해. 비교 기능은 제외.','audio list field','cards',{accent:'#135379'}],
 ['12B','실내 배관 공명음을 파형 스티커 느낌으로 정리할래. #135379가 포인트야. 소리를 재생하고 저장해서 구간별로 비교하고 싶어. 메모는 없어도 돼.','audio list cards','field',{accent:'#135379'}],
 ['13A','견사 보온재 재단용 앱. 가격표 느낌으로 재료 목록, 단가 비교, 원단 개수를 표시해 줘. 일정이나 지도는 빼 줘.','list cards counter','calendar map'],
 ['13B','견사 보온재 재단용 앱. 가격표 느낌으로 재료 목록, 단가 비교와 시공 일정을 표시해 줘. 지도와 개수는 빼 줘.','list cards calendar','map counter'],
 ['14A','재생 종이의 섬유를 현미경으로 보는 앱. 초점 모양 카메라 아이콘은 장식일 뿐, 카메라를 켜지 말고 표본 메모랑 즐겨찾기, 검색만 넣어.','field list search','camera'],
 ['14B','재생 종이 섬유를 현미경으로 보는 앱. 초점 모양 아이콘을 누르면 카메라를 켜고 표본 메모랑 검색이 가능해야 해. 즐겨찾기는 제외.','camera field search','list'],
 ['15A','목각 인형 관절 수리 일지. 렌치가 그려진 작은 공구함처럼 해 줘. 작업마다 사진을 붙이고 부품을 검색하고 싶은데 타이머도 예약도 안 쓸 거야.','field photo search','timer calendar'],
 ['15B','목각 인형 관절 수리 일지. 공구함처럼 보이게 해 줘. 작업 타이머랑 방문 예약, 부품 검색이 필요해. 사진은 제외해줘.','field timer calendar search','photo'],
 ['16A','고층 건물 창문 반사광을 조사하는 앱. #284C63으로 어둡게 해 줘. 지도에 창문 위치를 표시하고 체크리스트와 진행률도 보여줘. 사진을 찍을 필요는 없어.','map checklist progress','photo',{accent:'#284C63'}],
 ['16B','고층 건물 창문 반사광을 조사하는 앱. 어두운 바탕에 #284C63으로. 위치를 지도에 표시하고 사진을 첨부하고 체크리스트도 줘. 진행률은 안 보여줘도 돼.','map photo checklist','progress',{accent:'#284C63'}]
]
