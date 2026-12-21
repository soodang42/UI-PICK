# 앱 안에서 검색하고 이동하기

[기존 공개 갤러리](https://uipick-studio-gallery.sacred-boot-1908.chatgpt.site/) · [오프라인으로 열기](./preview.html)

오프라인 팀 파일에 있는 63개 앱의 홈에서 하단 메뉴를 누르면 같은 시안의 본문으로 이어집니다. 각 앱에 필요한 목적지 3~5개를 배치했습니다. 62개 앱에서 키워드를 입력할 수 있고, 빨래 예보는 시간과 날씨를 좁히기 좋은 조건 선택 방식을 씁니다. 일부 앱은 보관함이나 메뉴처럼 검색을 쓰는 위치에 입력창이 있습니다.

## 앱에서 직접 확인하는 방법

| 앱 | 해 볼 동작 | 확인할 결과 |
|---|---|---|
| [무대 리허설 큐 기록](./preview.html#cue) | 대본에서 조명 큐를 두 번 찍은 뒤 마지막 기록을 되돌립니다. | 대사를 옮기지 않고 최근 기록 두 개가 이전 상태로 돌아갑니다. |
| [키보드 키캡 쇼핑](./preview.html#keycaps) | 75% 배열을 고르고 낮은 가격순으로 정렬합니다. | 호환되는 네 가지 세트가 32,000원부터 표시됩니다. |
| [LP 음원 변환](./preview.html#rip) | 곡 구간을 열고 시작을 1초 늦춘 뒤 이름을 바꿉니다. | 변경한 구간과 곡명이 변환 전 목록에 남습니다. |
| [열차 승차권](https://uipick-studio-gallery.sacred-boot-1908.chatgpt.site/#rail) | 검색에서 대전역을 고르고 다음 날을 선택한 후 승차권에 다녀옵니다. | 선택한 역과 날짜가 시간표에 남습니다. 열차를 누르면 좌석을 고를 수 있습니다. |
| [캠 스터디](https://uipick-studio-gallery.sacred-boot-1908.chatgpt.site/#campus) | 검색에 소희, 토익 듣기 또는 ㅌㅇ을 입력합니다. | 토익 900 도전을 선택하면 참여 전 캠을 설정할 수 있습니다. |
| [장보기](https://uipick-studio-gallery.sacred-boot-1908.chatgpt.site/#basket) | 상품 검색에서 당근을 찾고 수량을 늘려 유진에게 배정합니다. | 가족 기록을 보고 바구니로 돌아와 물건을 누르면 담당자가 유지됩니다. |
| [미션](https://uipick-studio-gallery.sacred-boot-1908.chatgpt.site/#mission) | 미션 추가에서 독서 미션을 만들고 검색에 독서를 입력합니다. | 새 항목을 찾고 해당 미션으로 돌아갑니다. |
| [도자기](https://uipick-studio-gallery.sacred-boot-1908.chatgpt.site/#clay) | 검색에서 시편 이름이나 색을 찾습니다. | 기존 시편 이미지와 온도를 보고 기록을 엽니다. |
| [빨래 예보](https://uipick-studio-gallery.sacred-boot-1908.chatgpt.site/#sky) | 시간 찾기에서 내일과 옷감을 고릅니다. | 날짜와 옷감에 맞는 건조 시간을 확인합니다. |

## 제품별로 따로 만든 경험

- [숙소 예약](https://uipick-studio-gallery.sacred-boot-1908.chatgpt.site/#stay)에서 지역과 일정, 인원 조건으로 숙소를 좁힌 뒤 다른 탭을 보고 돌아옵니다. 조건과 결과의 관계는 [Airbnb의 숙소 검색 안내](https://www.airbnb.com/help/article/479)를 참고했습니다.
- [팟캐스트](https://uipick-studio-gallery.sacred-boot-1908.chatgpt.site/#podcast)에서 검색과 듣던 콘텐츠가 이어지도록 미니 플레이어를 유지합니다. [Spotify 검색 안내](https://support.spotify.com/us/article/search/)의 콘텐츠별 구분을 참고했습니다.
- [분실물](https://uipick-studio-gallery.sacred-boot-1908.chatgpt.site/#lost)은 신고 작성 중에도 검색과 탭 이동이 가능합니다. [바다 유리](https://uipick-studio-gallery.sacred-boot-1908.chatgpt.site/#tide) 본문 보관함은 색, 해변, 이름, 메모, 날짜, 한글 초성으로 찾습니다. [Google 지도 사용 안내](https://support.google.com/maps/answer/144349?hl=ko)에서 탐색과 보관 기능을 구분하는 방식을 참고했습니다.
- [카페](https://uipick-studio-gallery.sacred-boot-1908.chatgpt.site/#perks)는 메뉴명과 표시 재료, [뜨개질](https://uipick-studio-gallery.sacred-boot-1908.chatgpt.site/#stitch)은 보유한 실과 길이, [메트로놈](https://uipick-studio-gallery.sacred-boot-1908.chatgpt.site/#loop)은 저장한 연습 설정이 검색 대상입니다.

## 참고한 설계 원칙

[Apple 검색 필드](https://developer.apple.com/design/human-interface-guidelines/search-fields)와 [탭 바](https://developer.apple.com/design/human-interface-guidelines/tab-bars)를 참고해 검색 위치와 주요 목적지를 구분했습니다. [Android 검색창](https://developer.android.com/develop/ui/compose/components/search-bar)과 [내비게이션 바](https://developer.android.com/develop/ui/compose/components/navigation-bar)를 참고해 입력 중에 결과를 바꾸고 각 목적지의 선택 상태를 표시했습니다. [탭별 이동 기록 유지](https://developer.android.com/guide/navigation/backstack/multi-back-stacks)를 참고해 검색을 열 때 앱 본문을 유지하고 목적지에 맞게 탭을 전환합니다. 모두 브라우저에서 동작하는 독자적인 시연입니다.

## 학습 자료를 사용할 때

기존 학습 자료 navigation.jsonl에는 추가한 홈 9개를 제외한 앱 홈 180개의 하단 탭과 검색 진입 경로가 있습니다. 각 경로에서 직접 조작한 단계만 기록해 길이가 다릅니다. screens.jsonl과 transitions.jsonl의 화면 ID로 전후 상태를 대조할 수 있습니다. 공통 화면은 shared 표시를 확인하고 앱 단위로 학습과 평가를 분리하세요. 사용자 선호도는 수집하지 않았습니다.

[검색과 탭 검사 기록](./nav-report.json)
