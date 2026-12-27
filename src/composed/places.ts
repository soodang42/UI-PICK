import type {Kind} from './schema'
import type {Log} from './logs'
import type {Rows} from './records'
import {about} from './social'
// Getting somewhere: places nearby, the way there, a taxi, the next bus. They
// open on where things are, not on a form for notes.
export const placeModes=['spots','route','ride','bus'] as const
export type PlaceMode=typeof placeModes[number]
export const isPlace=(mode?:string):mode is PlaceMode=>placeModes.includes(mode as PlaceMode)
type Three=[string,string,string]
const make=(mode:PlaceMode,noun:string,types:number[],kinds:Kind[],examples:Three,columns:[string,Three][],more:Pick<Log,'topics'|'lines'>):Log=>({mode,noun,types,scene:'desk',kinds,examples:[...examples],...more,
 measured:{label:'이번 주 이용',items:['월|2번','화|1번','수|3번','목|2번','금|4번','토|3번'],summary:['이번 주|15번','이번 달|42번','지난달|38번']},
 rows:{exact:true,columns:columns.map(([name,values])=>({name,values,badge:false})),details:[0,1,2].map(i=>columns.map(([,v])=>v[i]).join(' · ')),states:[]} as Rows})
const other=/예약|예매|배달|주문|쇼핑|중고|거래|판매|채팅|투표|기록|일기|일지|산책|등산|코스|자전거|달력|일정|커뮤니티|보물|별자리|마을\s*지도\s*그리|통계|그래프|체크|사진|관광|여행|전시|게임|승차권|티켓|(?<!전)기차/
const goals=['집','회사','시립 도서관','한빛 공원','중앙 시장']
const nearby:[cue:string,noun:string,names:Three,what:string,values:Three,hours:Three][]=[
 ['카페|커피숍','카페',['창가가 넓은 카페','골목 안 로스터리','공원 앞 카페'],'분위기',['조용해요','커피가 진해요','야외 자리 있어요'],['밤 10시까지','저녁 8시까지','밤 9시까지']],
 ['약국','약국',['시청 앞 약국','한빛 약국','중앙 시장 약국'],'영업',['영업 중','영업 중','오늘 휴무'],['밤 10시까지','저녁 8시까지','내일 오전 9시부터']],
 ['병원|의원|치과','병원',['한빛 내과','시청 앞 치과','중앙 이비인후과'],'진료',['진료 중','진료 중','점심시간'],['저녁 7시까지','저녁 6시까지','저녁 8시까지']],
 ['화장실','화장실',['시청 1층 화장실','한빛 공원 화장실','중앙 시장 화장실'],'시설',['휠체어 이용 가능','기저귀 교환대 있음','남녀 분리'],['밤 10시까지','하루 종일','저녁 8시까지']],
 ['충전소','충전소',['시청 주차장 충전소','한빛 공원 충전소','중앙 시장 충전소'],'빈자리',['2자리 남음','4자리 남음','1자리 남음'],['하루 종일','하루 종일','밤 10시까지']],
 ['주유소','주유소',['시청 앞 주유소','한빛 주유소','강변 셀프 주유소'],'휘발유',['1,650원','1,630원','1,610원'],['하루 종일','밤 11시까지','하루 종일']],
 ['빵집|베이커리','빵집',['소금빵 맛있는 집','골목 식빵 가게','시장 앞 케이크 가게'],'대표 메뉴',['소금빵','우유 식빵','딸기 케이크'],['저녁 8시까지','저녁 7시까지','밤 9시까지']],
 ['편의점','편의점',['시청역 편의점','한빛 공원 편의점','중앙 시장 편의점'],'있는 것',['택배 접수','야외 자리','현금 인출기'],['하루 종일','밤 12시까지','하루 종일']]]
export function placeFor(text:string):Log|undefined{
 if(other.test(text))return
 if(about('택시',text))return make('ride','택시',[10,14],['field','map','list'],['일반 택시','큰 택시','모범 택시'],[['도착',['4분 뒤 도착','6분 뒤 도착','8분 뒤 도착']],['예상 요금',['8,400원','12,600원','14,200원']],['탈 수 있는 사람',['4명까지','6명까지','4명까지']]],{lines:goals})
 if(about('길\\s*찾기|길\\s*안내|내비(?:게이션)?|경로\\s*(?:찾기|안내)',text))return make('route','가는 길',[10,9],['search','map','list'],['지하철로 가기','버스로 가기','걸어서 가기'],[['걸리는 시간',['24분','31분','48분']],['요금',['1,500원','1,500원','0원']],['걷는 시간',['걷기 7분','걷기 5분','걷기 48분']]],{lines:goals})
 if(about('버스|지하철|대중교통',text)){const rail=/지하철/.test(text)&&!/버스/.test(text)
  return make('bus',rail?'지하철':'버스',[10,9],['list','search','map'],rail?['2호선','5호선','신분당선']:['272번','641번','마을버스 6번'],[['도착',['3분 뒤 도착','8분 뒤 도착','12분 뒤 도착']],['혼잡도',['여유','보통','붐빔']],['가는 곳',['시청 방향','공원 방향','시장 방향']]],{lines:rail?['시청역','시장역','도서관역','공원역','종합운동장역']:['시청 앞','중앙 시장','시립 도서관','한빛 공원','종합 운동장']})}
 const kinds:Kind[]=['map','list','search','choice']
 if(about('주차장',text)&&!/빈자리와|비교/.test(text))return make('spots','주차장',[14,10],['map','list','search'],['시청 서문 공영주차장','중앙 시장 주차장','한빛 공원 주차장'],[['남은 자리',['12자리 남음','3자리 남음','25자리 남음']],['거리',['350m','600m','1.2km']],['요금',['10분 500원','10분 400원','10분 300원']]],{})
 if(about('맛집|식당\\s*찾기|음식점\\s*찾기',text))return make('spots','맛집',[6,5],kinds,['골목 국숫집','모퉁이 분식집','언덕 위 한식당'],[['종류',['국수','분식','한식']],['거리',['350m','600m','1.2km']],['별점',['4.7점','4.5점','4.8점']]],{topics:['전체','국수','분식','한식']})
 if(about('부동산|자취방|원룸|전월세|매물',text))return make('spots','집',[15,9],kinds,['햇살 드는 원룸','공원 앞 투룸','역 앞 오피스텔'],[['종류',['월세','전세','월세']],['거리',['350m','600m','1.2km']],['가격',['500 / 45만원','1억 8천만원','1,000 / 60만원']]],{topics:['전체','월세','전세']})
 const found=nearby.find(([cue])=>new RegExp(`(?:${cue})[가-힣]{0,2}\\s*(?:지도|위치|(?:을\\s*|를\\s*)?찾)`).test(text))
 if(found&&text.length<30)return make('spots',found[1],[9,6],['map','list','search'],found[2],[[found[3],found[4]],['거리',['350m','600m','1.2km']],['여는 시간',found[5]]],{})
 if(about('지도|주변\\s*(?:장소|시설)|근처\\s*(?:장소|시설)',text))return make('spots','장소',[9,6],kinds,['시립 도서관','한빛 공원','중앙 시장'],[['종류',['도서관','공원','시장']],['거리',['350m','600m','1.2km']],['여는 시간',['밤 10시까지','하루 종일','저녁 8시까지']]],{topics:['전체','도서관','공원','시장']})
}
