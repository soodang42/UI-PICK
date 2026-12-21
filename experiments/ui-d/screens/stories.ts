import {Bot,NotebookPen,Network,PackageOpen,Utensils,Wallet,PanelTop,Video,Shield,Settings2,ChartNoAxesCombined,CalendarCheck,MapPinned,Headphones,ScanLine,CreditCard,Heart,MessageCircle,KeyRound,Crown,Package,CalendarDays,Camera,LifeBuoy,Bell,WifiOff,UsersRound,Search,UserRound,Compass,type LucideIcon} from 'lucide-react'
type Group={name:string,Icon:LucideIcon,match:string,items:Record<string,string>}
export const groups:Record<string,Group>={
 plan:{name:'구독과 이용권',Icon:Crown,match:'요금제 유료 무료체험 멤버십 정기결제 취소 탈퇴 회원권',items:{
  plans:'이용권 선택',benefits:'혜택 비교',paywall:'이용권이 필요한 콘텐츠',member:'구독 관리',pausePlan:'구독 일시정지',endPlan:'해지 사유',cancelPlan:'해지 확인',ended:'해지 예약 완료',renewFail:'정기 결제 실패'}},
 bill:{name:'결제와 영수증',Icon:CreditCard,match:'가격 주문 구매 계좌 카드 카카오페이 간편결제 쿠폰 환불 재시도',items:{
  checkout:'주문 확인',coupon:'쿠폰 선택',method:'결제 수단',payConsent:'결제 동의',payFail:'결제 실패',paid:'결제 완료',receipt:'영수증',refund:'환불 요청',refunded:'환불 내역'}},
 people:{name:'친구와 프로필',Icon:UsersRound,match:'메신저 닉네임 이름 프로필 사진 목록 카카오톡 단체방 차단 해제',items:{
  contacts:'친구 목록',friend:'친구 프로필',editMe:'대화 프로필 편집',changeAvatar:'프로필 이미지',addFriend:'친구 추가',invite:'대화 상대 선택',block:'차단 확인',blocked:'차단한 친구'}},
 chat:{name:'채팅과 메시지',Icon:MessageCircle,match:'오픈채팅 메신저 카톡 단톡방 그룹채팅 대화 텍스트 전송 실패 재시도 신고 첨부',items:{
  rooms:'대화 목록',talk:'채팅방',reply:'메시지 답장',attach:'사진 첨부',unsent:'전송 실패',findChat:'채팅 검색',roomOptions:'채팅방 설정',report:'메시지 신고',leave:'채팅방 나가기',noRooms:'대화 없는 상태'}},
 access:{name:'가입과 계정 복구',Icon:KeyRound,match:'비밀번호 휴대폰 회원가입 로그인 인증번호 닉네임 동의 탈퇴 오류',items:{
  terms:'가입 동의',termsDetail:'약관 상세',verifyPhone:'휴대폰 확인',verifyCode:'인증번호 입력',expired:'인증번호 만료',wrongCode:'인증번호 오류',userName:'닉네임 설정',nameTaken:'중복 닉네임',ready:'가입 완료',findAccount:'계정 찾기',accountHelp:'복구 안내',deleteMe:'탈퇴 확인'}},
 order:{name:'배송과 주문',Icon:Package,match:'쇼핑 장바구니 주소 구매 수량 상품 배송지 반품 택배 품절',items:{
  product:'상품 상세',stock:'옵션과 수량',out:'품절 안내',cart:'장바구니',emptyCart:'빈 장바구니',address:'배송지 선택',addressNote:'배송 요청 사항',tracking:'배송 조회',returnItem:'반품 사유',pickup:'수거 접수'}},
 booking:{name:'예약과 방문',Icon:CalendarDays,match:'티켓 시간 달력 예약 취소 변경 매진 잔여 인원',items:{
  date:'날짜 선택',slot:'시간과 인원',sold:'예약 마감',confirmBooking:'예약 확인',pass:'모바일 이용권',bookings:'예약 내역',changeBooking:'일정 변경',cancelBooking:'예약 취소',waitlist:'빈자리 알림'}},
 discover:{name:'탐색과 검색',Icon:Search,match:'필터 검색 카테고리 결과 없음 정렬 상세 찜 보관함 추천',items:{
  search:'최근 검색',suggest:'자동완성',results:'검색 결과',filter:'상세 필터',emptySearch:'검색 결과 없음',detail:'콘텐츠 상세',bookmarks:'저장 목록',removeSave:'저장 취소',share:'공유하기'}},
 social:{name:'게시물과 후기',Icon:Heart,match:'좋아요 댓글 피드 게시글 커뮤니티 후기 작성 리뷰 임시 저장 신고 별점',items:{
  feed:'소식 피드',postDetail:'게시물 상세',comments:'댓글',compose:'글쓰기',draft:'작성 중 나가기',reviews:'사용 후기',review:'별점과 후기 작성',reviewDone:'후기 등록 완료'}},
 media:{name:'촬영과 파일',Icon:Camera,match:'카메라 사진 앨범 업로드 삭제 파일 첨부 권한 초과 용량',items:{
  camera:'촬영 미리보기',gallery:'사진 선택',crop:'사진 편집',upload:'업로드 확인',uploadFail:'전송 중단',tooLarge:'용량 초과',files:'내 파일',trash:'파일 삭제',recover:'휴지통'}},
 notice:{name:'알림과 기기 권한',Icon:Bell,match:'푸시 권한 거절 위치 알림 동의 차단',items:{
  inbox:'알림 센터',noAlert:'새 알림 없음',noticeDetail:'알림 상세',prefs:'수신 설정',quiet:'방해 금지 시간',permission:'권한 요청',denied:'권한 거절',permissions:'권한 관리'}},
 help:{name:'고객 지원',Icon:LifeBuoy,match:'오류 문의 환불 상담 자주 묻는 질문 챗봇 FAQ 고객센터',items:{
  help:'고객센터',faq:'자주 묻는 질문',support:'문의 작성',sent:'문의 접수',tickets:'문의 내역',answer:'답변 확인'}},
 assistant:{name:'AI 도움말과 대화',Icon:Bot,match:'챗봇 생성 검색 대화 채팅 도우미 답변 텍스트 질문 정리 요약 실패 자료',items:{
  assist:'새 대화',promptText:'요청 작성',includeFile:'자료 첨부',clarify:'추가 조건 선택',thinking:'응답 준비',stopReply:'답변 중단',suggestion:'초안 확인',revision:'다시 작성',replyStyle:'답변 형식',assistantError:'응답 오류',historyList:'지난 대화',discardChat:'대화 삭제'}},
 forms:{name:'신청서와 입력 검증',Icon:NotebookPen,match:'접수 양식 회원 정보 설문 신청서 필수 누락 이메일 유효성 오류 임시 저장 삭제 제출',items:{
  formStart:'신청 안내',formFields:'신청 정보',formInvalid:'입력값 오류',formPick:'항목 다중 선택',formComment:'추가 요청',formClose:'작성 중 닫기',formDraft:'작성 재개',formReview:'제출 전 확인',formSent:'접수 완료',formCancel:'신청 철회',formClosed:'신청 마감',formWait:'대기 등록'}},
 team:{name:'공유와 협업',Icon:Network,match:'멤버 초대 권한 접근 거절 링크 공동 작업 승인 공유 범위 편집자',items:{
  teamSpace:'공유 공간',teamInvite:'멤버 초대',teamRole:'역할 선택',teamLink:'초대 링크 관리',teamExpire:'초대 만료',teamRequest:'접근 요청',teamApprove:'요청 승인과 거절',teamList:'멤버 관리',teamLeave:'공유 공간 나가기',teamOwner:'소유권 이전'}},
 wallet:{name:'지갑과 포인트',Icon:Wallet,match:'잔액 가상 포인트 결제 충전 선물 적립금 만료 부족',items:{
  wallet:'내 지갑',topup:'충전 금액 선택',funding:'충전 수단',topupDone:'충전 완료',sendPoints:'포인트 선물',pickRecipient:'받는 친구 선택',sendConfirm:'선물 확인',notEnough:'잔액 부족',transferDone:'선물 완료',walletHistory:'이용 내역',walletDetail:'거래 상세',expiredPoints:'소멸 예정'}},
 setup:{name:'첫 설정과 적응',Icon:PackageOpen,match:'온보딩 맞춤 설정 가입 튜토리얼 시작하기 취향 조사 처음 사용자',items:{
  firstUse:'처음 설정',why:'이용 목적',interests:'관심 분야',follow:'추천 계정',level:'사용 경험',suggested:'맞춤 추천',tour:'사용법 둘러보기',coach:'강조 안내',restore:'이전 기기 복원',restoreFail:'복원 실패',welcomeBack:'복귀 안내',newRelease:'새 기능 소개'}},
 delivery:{name:'음식 주문과 배달',Icon:Utensils,match:'배달 포장 음식점 식당 메뉴 옵션 주문 조리 누락 매장 배달원',items:{
  eat:'음식점 목록',restaurant:'가게 메뉴',menu:'옵션 및 추가 메뉴',basketFood:'장바구니',foodOrder:'배달과 포장 선택',ticketFood:'주문 접수',preparing:'준비 중',rider:'배달 중',delivered:'도착 완료',missing:'누락 문의',pastFood:'지난 주문',orderAgain:'재주문'}},
 moments:{name:'선택과 작은 동작',Icon:PanelTop,match:'바텀시트 토스트 팝업 다이얼로그 모달 탭 뒤로가기 선택 취소 되돌리기 보관 정렬 목록 이름 바꾸기',items:{
  collections:'폴더 모음',collection:'폴더 내부',quickMenu:'더보기 메뉴',folderNew:'새 폴더 만들기',sameTitle:'이름 중복',renameFolder:'이름 변경',folderOptions:'정렬 방식',viewFormat:'목록과 격자',selectMany:'여러 항목 선택',moveTo:'다른 폴더로 이동',moved:'이동 후 되돌리기',removeMany:'선택 항목 삭제',undoRemove:'삭제 후 복구',clearFolder:'전체 비우기',noItems:'폴더가 비어 있을 때'}},
 calls:{name:'통화와 온라인 모임',Icon:Video,match:'캠 채팅 스터디 화상 전화 보이스 페이스톡 무음 마이크 음소거 스피커 나가기 통신',items:{
  callLobby:'입장 전 미리보기',voice:'음성 통화',ring:'걸려오는 전화',declined:'부재중 전화',videoMeet:'영상 통화',callPeople:'참여자 목록',callInvite:'통화에 초대',audioRoute:'소리 출력',signal:'연결 불안정',rejoin:'연결 다시 시도',callLeave:'통화 나가기',callDone:'통화 기록'}},
 security:{name:'보안과 공개 범위',Icon:Shield,match:'기기 로그아웃 잠금 비밀번호 보안 유출 로그인 핀 PIN 공개 내보내기',items:{
  devices:'로그인 기기',deviceDetail:'접속 상세',signOutDevice:'원격 로그아웃',lockApp:'앱 잠금',pinCreate:'가상 PIN 등록',pinConfirm:'PIN 확인',pinBad:'불일치',pinLocked:'횟수 초과',pinReset:'재설정',privacyScope:'공개 범위',exportInfo:'내 데이터 요청'}},
 personal:{name:'접근성과 환경 설정',Icon:Settings2,match:'다크 모드 글씨 확대 폰트 다국어 접근성 설정 백업 정리 캐시',items:{
  themeMode:'화면 테마',textSize:'글자 크기',contrast:'고대비',reduceMotion:'동작 줄이기',lang:'언어',sync:'동기화',cache:'저장 공간',clearCache:'캐시 정리',clearDone:'정리 완료'}},
 places:{name:'지도와 길찾기',Icon:MapPinned,match:'주소 내비게이션 주변 권한 GPS 경로 소요시간 길찾기',items:{
  locate:'내 위치 찾기',locateError:'위치 오류',mapSearch:'지도 검색',pinPlace:'위치 지정',near:'근처 목록',placeInfo:'장소 상세',routeType:'이동 수단',directions:'경로 비교',navigate:'경로 안내',arrive:'도착',savePlace:'장소 저장',savedPlaces:'저장한 장소'}},
 reader:{name:'재생과 읽기',Icon:Headphones,match:'미디어 음원 플레이어 오디오 팟캐스트 자막 절전 자동 종료 저장 독서',items:{
  library:'콘텐츠 서재',listen:'재생 화면',nowQueue:'재생 대기열',rate:'배속',sleepTimer:'취침 타이머',download:'오프라인 저장',downloaded:'저장 완료',transcript:'시간별 자막',readPage:'본문 읽기',highlight:'밑줄과 메모',chapters:'목차',continueRead:'이어보기'}},
 records:{name:'기록과 통계',Icon:ChartNoAxesCombined,match:'대시보드 차트 달성 습관 목표 성과 그래프 기간 추이 데이터 기록',items:{
  insights:'활동 요약',breakdown:'날짜별 통계',rangeSelect:'기간 선택',activityList:'기록 목록',activityDetail:'활동 상세',activityNew:'수동 기록',editRecord:'기록 수정',eraseRecord:'기록 삭제',goal:'목표 설정',milestone:'목표 달성',emptyRecords:'첫 기록 전'}},
 tasks:{name:'일정과 할 일',Icon:CalendarCheck,match:'캘린더 할일 달력 플래너 일정 반복 수정 리마인더 체크리스트',items:{
  agenda:'월간 달력',dayList:'오늘 일정',taskNew:'새 일정',taskTime:'시작과 종료',repeat:'반복 주기',taskAlarm:'일정 미리 알림',taskDetail:'일정 상세',taskEdit:'일정 변경',overlap:'겹치는 일정',repeatScope:'반복 일정 변경 범위',taskRemove:'일정 삭제',dayComplete:'모두 완료'}},
 feedback:{name:'이용권과 입장 확인',Icon:ScanLine,match:'바코드 검표 QR 코드 티켓 유효기간 사용 완료 쿠폰 스탬프 적립',items:{
  passes:'보유 이용권',ticketCode:'입장 코드',scanTicket:'입장 확인',scanError:'코드 인식 실패',alreadyUsed:'사용한 이용권',invalidTicket:'유효기간 만료',ticketDone:'입장 완료',stamps:'스탬프 적립',reward:'리워드 교환',rewardDone:'교환 완료'}},
 state:{name:'대기와 예외 상황',Icon:WifiOff,match:'에러 오프라인 연결 로딩 빈 화면 업데이트 실패 점검 세션 만료 저장 충돌 재시도',items:{
  loading:'불러오는 중',offline:'네트워크 끊김',timeout:'응답 지연',maintenance:'서비스 점검',session:'로그인 만료',conflict:'저장 충돌',update:'업데이트 안내',retryOK:'복구 완료'}}
}
export const stages=Object.fromEntries(Object.entries(groups).flatMap(([section,g])=>Object.entries(g.items).map(([key,label])=>[key,{section,label}])))
export const builtin={home:'홈',splash:'스플래시',intro:'첫 안내',login:'로그인',my:'마이페이지',signup:'프로필 만들기',edit:'내 정보 수정',logout:'로그아웃 확인',clear:'내 정보 초기화',settings:'앱 설정',privacy:'개인정보 관리'}
export const nativeGroup={name:'앱 시작과 MY',Icon:UserRound,match:'로그인 회원가입 소셜 마이 설정',items:builtin}
export const indexOfScenes={base:nativeGroup,...groups} as Record<string,Group>
export const scenes={...Object.fromEntries(Object.entries(builtin).map(([key,label])=>[key,{section:'base',label}])),...stages}
export const recommended:Record<string,string[]>={
 film:['booking','bill','order'],rail:['booking','bill','notice'],sail:['booking','bill','notice'],campus:['calls','chat','people'],circle:['people','chat','calls'],walk:['people','notice','chat'],shelf:['order','chat','people'],rally:['people','chat','booking'],post:['people','chat','notice'],ramen:['delivery','booking','wallet'],basket:['order','bill','people'],split:['wallet','bill','chat'],book:['reader','chat','booking'],vinyl:['plan','bill','discover'],night:['setup','plan','state'],closet:['moments','media','order'],press:['order','media','bill'],studio:['plan','bill','social'],cinema:['feedback','booking','bill'],bouquet:['plan','order','bill'],court:['booking','bill','notice'],paddle:['booking','people','bill'],boulder:['booking','social','plan'],route:['places','discover','state'],stage:['booking','people','chat'],mission:['records','tasks','plan'],sortit:['media','notice','discover'],petcam:['media','notice','team'],shelter:['booking','feedback','notice'],perks:['delivery','wallet','feedback'],lens:['media','places','discover'],sky:['notice','places','personal'],stitch:['tasks','records','moments'],loop:['reader','records','notice'],kiosk:['delivery','bill','wallet'],tailor:['forms','booking','order'],cardcase:['tasks','team','moments'],resale:['wallet','bill','notice'],scanner:['media','moments','assistant'],stadium:['feedback','booking','records'],crew:['team','tasks','chat'],locker:['feedback','order','notice'],volunteer:['forms','tasks','feedback'],stay:['booking','places','bill'],car:['records','help','booking'],sign:['media','records','reader'],choir:['reader','tasks','chat'],ferry:['places','records','bill'],garage:['places','bill','notice'],laundry:['order','bill','help'],lost:['places','people','chat'],podcast:['reader','plan','notice'],ward:['tasks','records','chat'],garden:['records','tasks','notice'],audio:['reader','media','records'],orbit:['places','media','discover'],pour:['records','media','social'],dye:['media','discover','records'],clay:['records','media','social']
}
export const suggestions=(key:string)=>recommended[key]||['media','discover','social']
export const activeGroupIcon=Compass
