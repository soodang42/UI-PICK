import type {Kind} from './schema'
import type {Log} from './logs'
import type {Rows} from './records'
import {about} from './social'
// Things to listen to, watch, read or cook. They open on the works themselves,
// and each leads to a page where it is played, read or made.
export const showModes=['listen','watch','read','cook'] as const
export type ShowMode=typeof showModes[number]
export const isShow=(mode?:string):mode is ShowMode=>showModes.includes(mode as ShowMode)
type Three=[string,string,string]
const make=(mode:ShowMode,noun:string,types:number[],kinds:Kind[],examples:Three,columns:[string,Three][]):Log=>({mode,noun,types,scene:'desk',kinds,examples:[...examples],topics:['전체',...columns[0][1]],
 measured:{label:'이번 주에 본 시간',items:['월|20분','화|35분','수|15분','목|40분','금|30분','토|55분'],summary:['오늘|55분','이번 주|3시간 15분','저장한 것|12개']},
 rows:{exact:true,columns:columns.map(([name,values])=>({name,values,badge:false})),details:[0,1,2].map(i=>columns.map(([,v])=>v[i]).join(' · ')),states:[]} as Rows})
const other=/예약|예매|쇼핑|구매|판매|주문|배달|중고|교환|대여|반납|커뮤니티|채팅|투표|모임|동호회|기록|일기|일지|통계|그래프|리뷰|후기|감상문|별점\s*(?:매기|주)|녹음|작곡|연주|연습|편집|제작|만드는\s*법을\s*(?:적|올)|달력|일정|목표|체크|타이머|퀴즈|게임|촬영|화상|캠|게시판|강의|재고|매장/
export function showFor(text:string):Log|undefined{
 if(other.test(text))return
 if(about('팟캐스트|라디오|오디오북',text))return make('listen','방송',[11,26],['audio','list','search','choice'],['동네 산책자의 하루','잠들기 전 우주 이야기','작은 가게의 비밀'],[['분야',['일상','과학','경제']],['진행',['지윤 진행','도윤 진행','서아 진행']],['길이',['32분','24분','41분']]])
 if(about('음악|노래|뮤직|플레이리스트|음원',text))return make('listen','노래',[11,26],['audio','list','search','choice'],['밤바다를 걷는 마음','느린 왈츠','골목 끝 불빛'],[['장르',['인디','재즈','발라드']],['가수',['하늘정원','오후네시','유월']],['길이',['3:42','4:05','3:18']]])
 if(about('유튜브|동영상|영상|브이로그|숏폼|쇼츠',text)&&!/영화|드라마/.test(text))return /운동|홈트|스트레칭|요가/.test(text)?make('watch','영상',[11,29],['cards','choice','search'],['아침을 여는 스트레칭','집에서 하는 전신 운동','자기 전 편안한 요가'],[['종류',['스트레칭','근력','요가']],['난이도',['쉬움','보통','쉬움']],['길이',['10분','25분','15분']]]):make('watch','영상',[11,29],['cards','choice','search'],['바다 마을에서 보낸 하루','작은 집 정리하는 날','골목 빵집의 새벽'],[['주제',['여행','살림','음식']],['채널',['느린여행','오늘의집안일','동네기록']],['길이',['12분','8분','15분']]])
 if(about('영화|드라마|OTT|넷플릭스|애니메이션|다큐|영상',text))return make('watch',text.match(/드라마|애니메이션|다큐/)?.[0].replace(/^다큐$/,'다큐멘터리')||(/영화/.test(text)?'영화':'작품'),[11,29],['cards','choice','search'],['마지막 정류장','바다가 기억하는 여름','달빛 아래 우리'],[['장르',['드라마','로맨스','판타지']],['별점',['4.8점','4.6점','4.7점']],['길이',['1시간 52분','2시간 4분','1시간 38분']]])
 if(about('뉴스|신문|기사',text)&&!/수리\s*기사|기사\s*님/.test(text))return make('read','뉴스',[26,29],['list','choice','search'],['도심 공원, 밤 10시까지 열린다','동네 책방이 다시 늘고 있다','주말 내내 전국에 비 소식'],[['분야',['생활','문화','날씨']],['시간',['10분 전','1시간 전','2시간 전']],['읽는 시간',['2분 읽기','3분 읽기','1분 읽기']]])
 if(about('웹툰|만화',text))return make('read','웹툰',[26,29],['cards','choice','search'],['고양이 탐정 나비','우리 반 우주인','달빛 분식집'],[['장르',['추리','학교','일상']],['회차',['24화','51화','12화']],['연재',['월요일 연재','수요일 연재','금요일 연재']]])
 if(about('전자책|이북|e-?book|웹소설|책\\s*추천|소설',text))return make('read','책',[26,29],['cards','choice','search'],['여름 숲의 편지','느린 산책','밤의 도서관'],[['분야',['소설','에세이','인문']],['지은이',['한여름 지음','윤서 지음','정다온 지음']],['쪽수',['248쪽','176쪽','312쪽']]])
 if(about('레시피|요리(?!\\s*(?:수업|교실|학원|주점))|집밥|반찬',text))return make('cook','요리',[5,6],['cards','choice','search'],['얼큰한 김치찌개','한입 참치김밥','간장 떡볶이'],[['종류',['국물','밥','간식']],['걸리는 시간',['25분','20분','15분']],['난이도',['쉬움','보통','쉬움']]])
}
