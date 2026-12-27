// The shapes of the liked homes. A shape is another way to draw a part that is
// already there, so what the part shows and where it leads stay the same.
import type {PartView} from './blend'
import type {Kind} from './schema'
type Shape={name:string;of:PartView[];
 // A home that opens on a tool shows only these kinds.
 tool?:Kind[];
 // Only for requests about these things: the picture would say something wrong elsewhere.
 only?:RegExp;
 // Comes first for these, as in the app it was made for.
 best?:RegExp;
 // Said instead of the part's own label where that would not fit the picture.
 label?:string;height:number;about?:[title:string,reason:string]}
const shape=<T extends Record<string,Shape>>(all:T)=>all
export const homeForms=shape({
 film:{best:/카메라|필름|사진전|여행지/,name:'큰 사진과 필름',of:['hero','gallery','spot','browse'],height:330,about:['필름처럼 넘겨 보기','큰 사진 아래에 필름을 두고']},
 floor:{name:'공간 배치도',of:['dates','browse'],height:326,only:/연습실|스튜디오|스터디|회의실|세미나|공간\s*(?:예약|대여)|사무실|합주|도서관|좌석|독서실|파티룸/,about:['배치도에서 고르기','공간을 그림으로 보여 주고']},
 trail:{name:'산책 지도와 숫자',of:['big','ring','streak'],height:318,only:/산책|러닝|달리기|걷기|조깅|등산|하이킹|둘레길/,about:['걸은 길부터 보기','오늘 걸은 길을 지도로 보여 주고']},
 page:{best:/도자기|도예|전시|작품/,name:'잡지 한 장',of:['notes','feature','browse'],height:330,about:['잡지처럼 읽기','사진과 제목을 잡지처럼 놓고']},
 recorder:{label:'새 녹음',name:'녹음기',of:['notes','streak','big'],height:330,only:/녹음|보이스\s*메모|음성\s*(?:메모|기록)/,about:['녹음기부터 켜기','녹음 버튼을 크게 두고']},
 pins:{name:'이름이 보이는 지도',of:['mapview'],height:318,about:['지도에서 이름으로 찾기','지도 위에 이름을 함께 보여 주고']},
 record:{best:/소리|앨범/,name:'앨범과 레코드',of:['playing'],height:300,about:['앨범 하나 크게 듣기','앨범 표지를 크게 보여 주고']},
 covers:{best:/책|도서|잡지/,name:'넘겨 보는 표지',of:['shelf','hero','feature','browse'],height:330,about:['표지를 넘기며 고르기','표지를 가운데 크게 보여 주고']},
 bento:{best:/식물|정원|꽃/,name:'크기가 다른 사진',of:['shelf','grid','gallery','browse'],height:330,about:['사진 모음으로 보기','사진을 크고 작게 나누어 보여 주고']},
 zones:{name:'온실 구역 그림',of:['notes','big','ring','browse'],height:330,only:/식물|화분|온실|스마트\s*팜|농장|텃밭|재배|가드닝/,about:['구역마다 살펴보기','온실을 구역 그림으로 보여 주고']},
 way:{name:'길 안내 지도',of:['mapview'],height:330,about:['지도에서 길 보기','가는 길을 지도에 그려 주고']},
 planet:{best:/천체|우주|행성/,name:'큰 그림과 동그란 목록',of:['hero','feature','browse'],height:330,about:['하나씩 크게 살펴보기','하나를 아주 크게 보여 주고']},
 stars:{name:'별 지도',of:['notes','streak','browse'],height:330,only:/별자리|천체|우주|행성|별\s*(?:보기|관측|사진|구경)|천문/,about:['별 지도에서 찾기','밤하늘을 펼쳐 보여 주고']},
 snap:{best:/수집|발견|채집/,name:'큰 사진 한 장',of:['notes','posts','spot','browse'],height:330,about:['사진 한 장 크게 보기','사진 한 장을 크게 보여 주고']},
 scenery:{best:/수면|잠|명상|ASMR|휴식|힐링/i,name:'풍경 가득 재생',of:['playing'],height:330,about:['풍경과 함께 듣기','밤 풍경을 가득 보여 주고']},
 outfit:{best:/옷|패션|코디|의류/,name:'오늘의 제안과 세 칸',of:['hero','choices','browse'],height:310,about:['오늘의 제안부터 보기','오늘의 제안을 크게 보여 주고']},
 turntable:{best:/음반|레코드|LP|턴테이블/i,name:'턴테이블',of:['playing'],height:330,about:['턴테이블로 듣기','레코드가 돌아가는 모습을 보여 주고']},
 sleeves:{best:/음반|레코드|앨범/,name:'표지 두 줄',of:['shelf','grid','browse'],height:376,about:['표지를 두 줄로 보기','표지를 두 줄로 놓아 비교하고']},
 wave:{name:'소리 물결 카드',of:['playing'],height:236,about:['소리 물결 보며 듣기','소리 모양을 카드로 보여 주고']},
 score:{name:'악보와 오늘의 연습',of:['playing','resume','next','browse'],height:310,only:/합창|연주|악기|피아노|기타\s*(?:연습|강의|레슨)|바이올린|음악|노래|보컬|클래식/,about:['오늘 연습부터 하기','오늘 연습할 것을 크게 보여 주고']},
 docks:{best:/자전거|킥보드|대여소|충전/,name:'지도와 고르는 칸',of:['mapview'],height:320,about:['지도와 목록 함께 보기','지도 아래에서 바로 고르고']},
 prices:{best:/주차|주유/,name:'값이 보이는 지도',of:['mapview'],height:326,about:['지도에서 바로 비교하기','비교할 내용을 지도 위에 보여 주고']},
 banner:{best:/카페|커피|음료/,name:'색 배너와 바로 담기',of:['hero'],height:330,about:['추천 보고 바로 담기','추천을 배너로 크게 보여 주고']},
 menu:{best:/카페|커피|음료|디저트/,name:'색을 번갈아 놓은 메뉴',of:['market'],height:390,about:['두 줄 메뉴에서 담기','메뉴를 두 줄로 나란히 놓고']},
 bubble:{name:'큰 그림과 세 칸',of:['choices','browse'],height:336,only:/세탁|빨래|청소|(?<!분리\s?)수거|수선|크리닝|클리닝/,about:['큰 그림에서 바로 신청하기','무엇을 해 주는지 그림으로 보여 주고']},
 tally:{best:/장보기|마트|식료품/,name:'값과 수량 목록',of:['market'],height:330,about:['목록에서 수량 정하기','값과 수량을 한 줄에 놓고']},
 arrived:{name:'도착 안내',of:['ticket','big','browse'],height:340,only:/택배|배송|배달|수령|예약|예매/,about:['지금 상태부터 보기','지금 어떻게 되었는지 크게 알려 주고']},
 lockers:{label:'고른 보관함',name:'보관함 칸',of:['dates','ticket','big','browse'],height:330,only:/사물함|보관함|택배함|락커|라커|짐\s*보관|물품\s*보관/,about:['칸에서 바로 고르기','보관함을 칸으로 보여 주고']},
 seek:{best:/분실|습득|중고|찾기/,name:'큰 질문과 검색',of:['grid','browse'],height:400,about:['검색부터 시작하기','찾는 것을 먼저 묻고']},
 board:{best:/분실|습득|나눔|중고/,name:'올리기 배너와 번호 목록',of:['grid','threads','browse'],height:376,about:['올리고 바로 찾아보기','올리는 버튼을 크게 두고']},
 course:{name:'풍경과 정보 세 개',of:['choices','spot','browse'],height:330,only:/투어|여행|체험|카약|보트|서핑|등산|코스|캠핑|낚시|레저|관광|숙소|펜션|스키|명소|둘레길/,about:['풍경 보며 고르기','풍경을 넓게 보여 주고']},
 dish:{name:'동그란 접시',of:['hero','feature','spot','browse'],height:336,only:/음식|배달|식당|도시락|밀키트|레시피|요리|메뉴|식권|급식|반찬|맛집|분식|치킨|피자/,about:['오늘의 한 접시 보기','오늘의 한 접시를 크게 보여 주고']},
 voucher:{best:/식권|급식/,name:'요일과 이용권',of:['ticket'],height:300,about:['요일별 이용권 보기','요일과 이용권을 함께 보여 주고']},
 onair:{name:'이어 듣기 카드',of:['playing','resume'],best:/팟캐스트|라디오|강의/,height:236,about:['이어서 바로 재생하기','하던 것을 이어서 보여 주고']},
 brew:{best:/커피|원두|드립|홍차|차\s*(?:우리|기록)/,name:'둥근 창과 숫자 세 개',of:['hero','feature','browse'],height:336,about:['하나씩 넘겨 보기','그림을 가운데 두고 하나씩 넘기며']},
 index:{best:/향수|원두|와인|차\s*추천/,name:'번호가 있는 그림 목록',of:['titles','shelf','places','browse'],height:340,about:['번호 순서로 살펴보기','그림과 번호를 나란히 놓고']},
 folder:{name:'서류함',of:['notes','browse'],height:300,only:/문서|서류|스캔|메모|영수증|계약|파일|노트|자료|증명|필기/,about:['서류함에서 꺼내 보기','모아 둔 것을 서류함으로 보여 주고']},
 pass:{best:/좌석|도서관|회원/,name:'바코드 카드',of:['ticket','browse'],height:290,only:/예약|예매|좌석|도서관|회원권|이용권|입장/,about:['카드부터 꺼내기','보여 줄 카드를 맨 위에 두고']},
 tints:{best:/분리\s*(?:수거|배출)|재활용/,name:'색 카드 두 줄',of:['grid','choices','shelf','browse'],height:380,about:['색 카드에서 고르기','종류마다 색을 나누어 보여 주고']},
 arch:{best:/뜨개|자수|공예|만들기/,name:'둥근 창과 세 칸',of:['hero','notes','choices','browse'],height:330,about:['둥근 창으로 보기','고른 것을 둥근 창에 크게 보여 주고']},
 tabs:{best:/공방|클래스|수업/,name:'글자 탭과 큰 사진',of:['feature','resume','choices','browse'],height:336,about:['이달의 추천부터 보기','탭으로 나누어 하나씩 보여 주고']},
 night:{best:/영화|드라마|공연/,name:'화면 가득한 사진',of:['feature','hero'],height:340,about:['화면 가득 보기','사진을 화면 가득 보여 주고']},
 lesson:{best:/클래스|수업|강좌|배우기/,name:'한 장 카드와 순서',of:['resume','feature','titles'],height:330,about:['순서대로 따라가기','다음에 볼 것을 순서대로 보여 주고']},
 cause:{best:/봉사|기부|후원|캠페인/,name:'사진 카드와 모집 표시',of:['gather','spot','browse'],height:300,about:['사진 보고 참여하기','사진과 모집 상태를 함께 보여 주고']},
 // The tool itself, large. ToolHome.tsx draws these.
 hall:{name:'줄마다 놓인 좌석',of:['tool'],tool:['seats'],best:/영화|공연|극장|콘서트|경기|기차|버스/,height:560,about:['좌석표에서 바로 고르기','빈자리를 줄마다 보여 주고']},
 desks:{name:'열람실 자리',of:['tool'],tool:['seats'],best:/도서관|독서실|열람실|스터디/,height:540,about:['구역마다 자리 고르기','빈자리 수를 먼저 보여 주고']},
 roomplan:{name:'책상 배치 그림',of:['tool'],tool:['seats'],best:/카페|사무실|식당|회의실|오피스/,height:510,about:['방 그림에서 고르기','책상이 놓인 모습을 그림으로 보여 주고']},
 ballot:{name:'색 동그라미 투표',of:['tool'],tool:['vote'],height:520,about:['한눈에 비교하고 투표하기','표가 몇 개인지 색으로 나누어 보여 주고']},
 leader:{name:'지금 1등 크게',of:['tool'],tool:['vote'],best:/음식|메뉴|점심|저녁|맛집|간식/,height:520,about:['1등부터 보고 투표하기','가장 많이 고른 것을 크게 보여 주고']},
 versus:{name:'둘을 나란히',of:['tool'],tool:['vote'],best:/여행|장소|밸런스|둘\s*중|사진/,height:520,about:['나란히 보고 고르기','두 가지를 크게 놓고 비교하고']},
 dial:{name:'눈금 시계',of:['tool'],tool:['timer'],height:520,about:['남은 시간 크게 보기','남은 시간을 눈금 시계로 보여 주고']},
 nightfall:{name:'풍경과 큰 시간',of:['tool'],tool:['timer'],best:/수면|잠|명상|휴식/,height:560,about:['풍경 보며 시간 재기','풍경 위에 남은 시간을 크게 보여 주고']},
 console:{name:'탁상시계',of:['tool'],tool:['timer'],best:/요리|운동|게임|스톱워치/,height:520,about:['돌리고 눌러서 시작하기','탁상시계처럼 시간을 맞추고']},
 finder:{name:'모서리를 맞추는 카메라',of:['tool'],tool:['camera','photo'],best:/문서|서류|스캔|영수증|명함/,height:560,about:['모서리 맞춰 찍기','찍을 것을 화면에 크게 보여 주고']},
 reel:{name:'필름 카메라',of:['tool'],tool:['camera','photo'],best:/필름|여행|풍경/,height:570,about:['필름처럼 찍기','찍은 사진을 필름에 이어 보여 주고']},
 instant:{name:'즉석 사진',of:['tool'],tool:['camera','photo'],best:/즉석|친구|일상|추억/,height:560,about:['즉석 사진으로 남기기','찍은 사진을 종이 사진처럼 보여 주고']},
 crop:{name:'테두리 맞추기',of:['tool'],tool:['photo'],best:/자르기|증명/,height:560,about:['자르기부터 시작하기','사진 테두리를 바로 맞추고']},
 compare:{name:'전과 후 비교',of:['tool'],tool:['photo'],best:/보정|편집/,height:590,about:['전과 후 비교하기','고치기 전과 후를 나란히 보여 주고']},
 darkroom:{name:'어두운 작업실',of:['tool'],tool:['photo'],best:/필터|필름/,height:580,about:['필터부터 고르기','사진을 화면 가득 보여 주고']},
} satisfies Record<string,Shape>)
export type HomeForm=keyof typeof homeForms
export const formNames=Object.keys(homeForms) as HomeForm[]
export const shapeOf=(f:HomeForm):Shape=>homeForms[f]
export const formsFor=(view:PartView,kind?:Kind)=>formNames.filter(f=>shapeOf(f).of.includes(view)&&(!kind||!shapeOf(f).tool||shapeOf(f).tool!.includes(kind)))
export const drawnAs=(part:{view:PartView;form?:HomeForm;calendar?:string}|undefined)=>part?.form&&shapeOf(part.form)?.of.includes(part.view)&&part.calendar!=='month'?part.form:undefined
