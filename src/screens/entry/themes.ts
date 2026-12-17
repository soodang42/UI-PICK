import {Activity,CalendarDays,Compass,GalleryVerticalEnd,Headphones,MapPin,MessagesSquare,NotebookPen,Play,ShoppingBag} from 'lucide-react'
import type {Project} from '../../types'

const themes={
  travel:{
    art:'map',icon:MapPin,name:'HERE & THERE',brand:'어디로',line:'가까운 곳도 여행이 되는 날',greet:'어디로 떠날까요?',
    hero:'지도 위에서 찾는\n나만의 여행지',sub:'주변에 가 보고 싶은 곳을 찾아보세요.',
    next:'거리와 위치를\n한눈에 살펴봐요',second:'지도에서 핀을 눌러 가게를 비교해요.',
    last:'가고 싶은 곳은\n저장해 두세요',third:'마음에 든 장소를 다시 찾기 쉬워져요.',
    pill:'오늘의 산책',title:'연남동 골목 여행',detail:'모닝포레 · 도보 4분',price:'지도 보기',search:'장소나 동네 이름 검색',
    list:'첫 번째 목적지',info:'연남로 18길 · 230m',tip:'장소를 누르면 영업시간을 볼 수 있어요.'
  },
  sport:{
    art:'sport',icon:Activity,name:'PACE',brand:'페이스',line:'한 걸음씩, 내 속도로',greet:'가볍게 시작해요',
    hero:'오늘의 움직임을\n꾸준한 습관으로',sub:'산책부터 시작해 운동 습관을 만들어요.',
    next:'운동을 마친 날에\n체크를 남겨요',second:'달력에서 오늘이나 지난 날짜를 골라요.',
    last:'이번 주 리듬을\n그래프로 확인해요',third:'꾸준히 실천한 날을 한눈에 살펴봐요.',
    pill:'오늘의 루틴',title:'가벼운 산책',detail:'걷고 나서 물 한 잔',price:'기록하기',search:'운동이나 습관 검색',
    list:'주간 통계',info:'일주일간의 실천 기록',tip:'달력에서 실천한 항목을 체크하면 통계가 바뀌어요.'
  },
  diary:{
    art:'diary',icon:NotebookPen,name:'DAY BY DAY',brand:'하루수첩',line:'오늘을 기억하는 작은 습관',greet:'오늘은 어땠나요?',
    hero:'나의 하루를\n한 칸씩 채워요',sub:'달력에서 기록하고 싶은 날짜를 골라요.',
    next:'매일 한 번씩\n작은 습관을 체크해요',second:'오늘 마친 할 일을 가볍게 표시해요.',
    last:'쌓인 기록을\n한눈에 돌아봐요',third:'그래프로 한 주 동안의 변화를 살펴봐요.',
    pill:'나의 달력',title:'오늘의 할 일',detail:'일기 쓰기 · 책 10쪽 읽기',price:'달력 열기',search:'일정과 기록 검색',
    list:'기록하는 방법',info:'날짜를 눌러 할 일 확인',tip:'하루를 마칠 때 완료한 항목을 체크해 보세요.'
  },
  social:{
    art:'chat',icon:MessagesSquare,name:'HELLO CLUB',brand:'사잇말',line:'작은 이야기가 이어지는 곳',greet:'이야기를 나눠요',
    hero:'우리의 일상이\n이야기가 되는 곳',sub:'사람들이 올린 새 글을 만나보세요.',
    next:'마음에 든 글에는\n댓글로 인사해요',second:'짧은 한마디로 공감을 전해요.',
    last:'오늘의 한 장면을\n글로 남겨 봐요',third:'표지와 제목을 골라 이야기를 완성해요.',
    pill:'소담의 이야기',title:'한강에서 보낸 느린 오후',detail:'일상 · 댓글 1개',price:'새 글 보기',search:'글 제목이나 키워드 검색',
    list:'첫 글 남기기',info:'나의 일상을 공유해요',tip:'글쓰기에서 제목과 내용을 적고 표지를 골라요.'
  },
  food:{
    art:'food',icon:ShoppingBag,name:'FRESH PICK',brand:'한입',line:'갓 구운 빵을 식탁까지',greet:'맛있는 하루예요',
    hero:'내 주변에서 찾는\n따끈한 한 끼',sub:'가까운 가게에서 메뉴를 골라보세요.',
    next:'먹고 싶은 만큼\n장바구니에 담아요',second:'주문 전에 수량과 합계를 확인해요.',
    last:'주문한 메뉴가\n어디쯤 왔을까요?',third:'접수부터 준비와 수령까지 따라가요.',
    pill:'오늘의 베이커리',title:'버터 소금빵',detail:'모닝포레 · 3,800원',price:'가게 찾기',search:'가게나 메뉴 검색',
    list:'수령 방법',info:'배달 또는 매장 포장',tip:'장바구니에서 포장을 고르면 배달비가 빠져요.'
  },
  music:{
    art:'media',icon:Headphones,name:'ON AIR',brand:'온에어',line:'오늘의 기분에 맞는 소리',greet:'지금 무얼 들을까요?',
    hero:'하루의 장면마다\n어울리는 선율',sub:'마음에 드는 음악을 찾아 재생해 보세요.',
    next:'듣고 싶은 구간을\n가볍게 찾아가요',second:'재생 막대를 움직여 원하는 곳으로 가요.',
    last:'플레이리스트를\n천천히 둘러봐요',third:'다음 곡을 눌러 새로운 분위기를 만나요.',
    pill:'오늘의 선곡',title:'오후를 채우는 음악',detail:'짧은 연주 · 36초',price:'음악 찾기',search:'곡이나 아티스트 검색',
    list:'플레이어 사용법',info:'원하는 부분부터 듣기',tip:'재생 막대 위를 눌러 듣고 싶은 구간으로 이동해요.'
  },
  generic:{
    art:'collection',icon:Compass,name:'PICKS',brand:'모아보기',line:'취향을 담은 발견',greet:'다시 만나 반가워요',
    hero:'나에게 맞는 것을\n찾아보세요',sub:'궁금한 내용을 직접 눌러 살펴보세요.',
    next:'관심 있는 내용을\n더 자세히 봐요',second:'목록에서 마음에 드는 항목을 눌러요.',
    last:'다음에 볼 항목은\n저장해 두세요',third:'한곳에 모아 두면 쉽게 찾을 수 있어요.',
    pill:'오늘의 발견',title:'오늘의 추천',detail:'나를 위한 새로운 발견',price:'둘러보기',search:'궁금한 내용을 검색해 보세요',
    list:'이용 팁',info:'목록에서 자세히 보기',tip:'원하는 항목을 누르면 자세히 살펴볼 수 있어요.'
  }
} as const

export type Motif=typeof themes[keyof typeof themes]['art']

export function isCardProject(p:Project){
  return p.kind==='other'&&/포토\s*카드|포카|photocard/i.test(p.idea)
}

export function themeFor(p:Project){
  const t=p.idea+' '+(p.notes||'')
  if(isCardProject(p))return {...themes.generic,icon:GalleryVerticalEnd,name:p.name&&p.name!=='픽메이트'?p.name:'PICKMATE',brand:p.name||'픽메이트',
    line:'한 장씩, 서로의 최애를 찾아요',greet:'내 앨범을 열어볼까요?',
    hero:'갖고 싶은 포카,\n한 장씩 찾아봐요',sub:'옆으로 넘겨 보고 마음에 들면 찜하세요.',
    next:'내 카드와 나란히\n비교해 보세요',second:'받을 카드와 보낼 카드를 함께 확인해요.',
    last:'교환 방법을 골라\n제안을 보내세요',third:'교환 현황에서 대화를 이어갈 수 있어요.',
    pill:'이달의 포토카드',title:'Blue Hour',detail:'민서 · 이준 · 소라 외 3명',price:'카드 둘러보기',
    search:'찾고 있는 멤버는 누구인가요?',list:'포카 교환 가이드',info:'교환을 제안하는 방법',tip:'상세 화면에서 교환 제안하기를 누르고 보낼 카드를 골라요.'}
  if(/배달|음식\s*주문|주문|포장|장바구니|푸드|쇼핑|커머스|메뉴/.test(t))return themes.food
  if(/여행|맛집|지도|카페|관광|커피|산책|장소|길찾기|숙소|여정|여행지/.test(t))return themes.travel
  if(/운동|러닝|헬스|피트니스|건강|조깅|달리기|홈트|루틴|통계|요가|근력|만보/.test(t)&&!/가계부|재정|일기|다이어리|플래너/.test(t))return themes.sport
  if(/일지|습관|달력|다이어리|기록|일기|가계부|재정|할\s*일|일정|체크리스트|플래너|캘린더/.test(t))return themes.diary
  if(/강의|강좌|영상|비디오|동영상/.test(t))return {...themes.music,icon:Play,name:'PLAY',brand:'플레이',line:'새로운 장면을 만나는 시간',greet:'무엇을 볼까요?',
    hero:'끌리는 콘텐츠를\n바로 재생해요',sub:'궁금한 주제부터 하나씩 찾아봐요.',next:'원하는 구간까지\n한 번에 움직여요',last:'다시 볼 콘텐츠는\n모아 두세요',third:'저장한 목록에서 다시 꺼내 볼 수 있어요.',
    title:'플레이어 체험',detail:'미리 듣기 · 36초',price:'콘텐츠 찾기',search:'제목이나 주제 검색',pill:'오늘의 추천'}
  if(/음악|스트리밍|오디오|재생|팟캐스트|플레이리스트|음원/.test(t))return themes.music
  if(/커뮤니티|게시판|소셜|SNS|글쓰기|블로그|피드|뉴스|댓글|동네/i.test(t))return themes.social
  if(/채팅|대화|메신저|DM|친구|소개팅|메시지|쪽지/i.test(t))return {...themes.social,name:'TALK',brand:'말풍선',line:'가까워지는 한마디',greet:'안부를 전해요',
    hero:'소중한 사람과\n이어지는 대화',sub:'최근 메시지부터 차례로 확인하세요.',next:'함께 이야기할\n상대를 찾아요',second:'이름으로 대화방을 검색해 보세요.',last:'반가운 마음을\n한마디로 전해요',third:'메시지를 입력해 대화를 시작해 보세요.',
    title:'새로운 메시지',detail:'최근 대화부터 확인해요',price:'대화 열기',search:'대화 상대 검색',pill:'받은 편지함',list:'대화방 찾기',info:'이름으로 빠르게 검색',tip:'채팅 목록에서 돋보기를 누르고 이름을 입력하세요.'}
  if(/예약|방문|신청/.test(t))return {...themes.diary,icon:CalendarDays,name:'TIME SLOT',brand:'약속',line:'내게 맞는 시간으로',greet:'언제 만날까요?',
    hero:'원하는 시간에\n간편하게 예약해요',sub:'이용할 서비스를 찾아보세요.',next:'일정에 맞춰\n날짜와 시간을 골라요',second:'선택 가능한 시간을 확인하세요.',last:'신청할 내용을\n한 번 더 확인해요',third:'일정을 확인한 뒤 신청을 마무리해요.',
    title:'방문 일정 고르기',detail:'날짜와 시간 선택',price:'검색하기',search:'서비스 이름 검색',pill:'일정 예약',list:'방문 안내',info:'예약 내역에서 확인',tip:'방문 전에 신청한 날짜와 시간을 살펴보세요.'}
  return themes.generic
}
