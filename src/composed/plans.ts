import type {Kind} from './schema'
import type {Detail,Rows} from './records'
import type {Part} from './blend'
// What is still ahead: things to do, dates and times. Each topic brings
// entries with a time or a day, and tasks that are really something to do.
type Triple=[string,string,string]
export type Agenda={noun:string;types:number[];scene:NonNullable<Part['scene']>;pack?:string;kinds:Kind[];examples:string[];tasks:string[];rows:Rows}
type Entry=[cue:RegExp,noun:string,types:number[],scene:Agenda['scene'],examples:Triple,details:[string,Triple][],tasks:Triple,kinds:Kind[],pack?:string]
const dated:Kind[]=['calendar','list','checklist','field'],tasks:Kind[]=['checklist','calendar','list','field']
const list:Entry[]=[
 [/여행.{0,12}(?:준비물|챙길|체크\s*리스트|짐)|짐\s*(?:꾸리|싸기|챙기)/,'준비물',[9,22],'suitcase',['여권과 항공권','휴대폰 충전기','접이식 우산'],[['넣을 곳',['손가방','작은 파우치','배낭 옆 주머니']]],['여권과 항공권 챙기기','휴대폰 충전기 넣기','접이식 우산 넣기'],tasks,'떠나기 전에 챙겨요'],
 [/(?<![가-힣])이사(?!회|람|장|님)/,'이사',[20,22],'boxes',['이삿짐센터 예약하기','주소 변경 신청하기','주방 물건 포장하기'],[['남은 날',['7일 남음','10일 남음','13일 남음']]],['이삿짐센터 예약하기','주소 변경 신청하기','주방 물건 포장하기'],tasks,'하나씩 옮길 준비해요'],
 [/장보기\s*(?:목록|리스트|메모)|장볼\s*(?:것|목록)|살\s*것\s*(?:목록|리스트)/,'장보기',[1,22],'basket',['완숙 토마토','무가당 두유','두부'],[['수량',['4개','한 팩','한 모']],['코너',['채소','음료','반찬']]],['완숙 토마토 4개','무가당 두유 한 팩','두부 한 모'],['checklist','list','field','calendar'],'오늘 장볼 것'],
 [/집안일|살림|(?:청소|당번)\s*(?:계획|일정|관리|체크|당번)/,'집안일',[20,22],'broom',['거실 청소기 돌리기','빨래 개기','욕실 물기 닦기'],[['언제',['매일','이틀마다','토요일마다']],['담당',['나','엄마','동생']]],['거실 청소기 돌리기','빨래 개기','욕실 물기 닦기'],tasks,'오늘 우리 집 할 일'],
 [/버킷\s*리스트/,'버킷리스트',[22,26],'suitcase',['한라산 오르기','바다에서 일출 보기','피아노로 한 곡 치기'],[['언제',['올봄','새해 첫날','올해 안에']],['누구와',['친구와','가족과','혼자서']]],['한라산 오르기','바다에서 일출 보기','피아노로 한 곡 치기'],tasks,'하나씩 이뤄 가요'],
 [/시험.{0,8}(?:디데이|d-?day|며칠|남은|일정|계획)|(?:디데이|d-?day).{0,8}시험|수능/i,'시험',[27,22],'book',['중간고사 수학','영어 듣기 평가','한국사 시험'],[['남은 날',['3일 남음','12일 남음','25일 남음']],['범위',['1~4단원','모의 문제 2회','고려 시대까지']]],['수학 오답 다시 풀기','영어 단어 30개 외우기','한국사 연표 정리하기'],['list','checklist','calendar','field']],
 [/디데이|d-?day|기념일|생일(?!\s*(?:카드|파티|초대|케이크|선물))/i,'기념일',[22,32],'gift',['엄마 생일','결혼기념일','친구 생일'],[['남은 날',['3일 남음','12일 남음','25일 남음']],['준비',['꽃다발','저녁 식사','손 편지']]],['꽃다발 고르기','저녁 자리 잡기','손 편지 쓰기'],['list','checklist','calendar','field']],
 [/과제|숙제/,'과제',[27,22],'book',['디자인 보고서','영어 발표 준비','통계 문제 풀이'],[['마감일',['2일 남음','5일 남음','9일 남음']],['과목',['디자인 기초','교양 영어','통계학']]],['참고 자료 찾기','발표 대본 쓰기','연습 문제 10개 풀기'],['list','checklist','calendar','field']],
 [/프로젝트|팀플/,'프로젝트',[18,22],'desk',['자료 조사 마치기','초안 작성하기','최종본 제출하기'],[['마감일',['2일 남음','6일 남음','10일 남음']],['담당',['민지','준호','모두 함께']]],['자료 조사 마치기','초안 작성하기','최종본 제출하기'],['list','checklist','calendar','field']],
 [/시간표|수업\s*일정|강의\s*일정/,'수업',[27,22],'book',['디자인 기초','자료구조','교양 영어'],[['시간',['오전 9:00','오전 11:00','오후 2:00']],['강의실',['본관 301호','공학관 204호','인문관 105호']]],['교재 3장 읽기','과제 제출하기','발표 자료 만들기'],dated],
 [/근무표|근무\s*(?:일정|시간|교대|관리)|교대\s*(?:표|근무)|알바\s*일정|스케줄\s*근무/,'근무',[18,22],'clock',['오픈 근무','점심 근무','마감 근무'],[['시간',['오전 8:00','낮 12:00','오후 4:00']],['같이',['하린','도윤','서아']]],['재료 채워 두기','계산대 정리하기','쓰레기 비우기'],dated],
 [/회의(?!록)|미팅/,'회의',[18,22],'desk',['기획 회의','디자인 검토','주간 공유'],[['시간',['오전 10:00','오후 1:30','오후 4:00']],['장소',['2층 회의실','화상 회의','3층 라운지']]],['안건 정리하기','자료 미리 보내기','회의록 쓰기'],dated],
 [/여행\s*(?:일정|계획|플래너|스케줄)/,'여행 일정',[9,22],'suitcase',['공항 도착','해안 도로 산책','흑돼지 저녁 식사'],[['시간',['오전 10:20','오후 2:00','저녁 6:30']],['장소',['제주공항','애월','서귀포']]],['여권과 항공권 챙기기','휴대폰 충전기 넣기','접이식 우산 넣기'],dated],
 [/가족.{0,8}(?:일정|캘린더|달력|스케줄)/,'가족 일정',[22,25],'desk',['엄마 병원 진료','동생 학원 상담','가족 저녁 식사'],[['시간',['오전 10:30','오후 4:00','저녁 7:00']],['누가',['엄마','동생','모두']]],['우유 사 오기','택배 찾아오기','저녁 메뉴 정하기'],dated],
 [/(?:교회|성당)\s*(?:일정|달력|캘린더|스케줄)/,'교회 일정',[22,25],'clock',['주일 예배','성가대 연습','수요 모임'],[['시간',['오전 11:00','오후 1:30','저녁 7:30']],['장소',['본당','2층 연습실','소모임실']]],['악보 챙기기','간식 준비하기','모임 자료 읽기'],dated],
 [/약속/,'약속',[22,32],'clock',['지우와 점심','대학 친구 모임','치과 정기 검진'],[['시간',['낮 12:30','저녁 7:00','오전 10:00']],['장소',['연남동 국숫집','성수역 3번 출구','시청 앞 치과']]],['식당 자리 확인하기','작은 선물 사기','진료 시간 확인하기'],dated],
 [/할\s*일|투\s*두|to-?do|업무|체크\s*리스트/i,'할 일',[22],'desk',['회의 자료 보내기','치과 예약하기','겨울옷 정리하기'],[['마감일',['오늘 마감','내일 마감','3일 뒤 마감']],['분류',['일','건강','집']]],['회의 자료 보내기','치과 예약하기','겨울옷 정리하기'],tasks],
 [/일정|캘린더|달력|플래너|스케줄|다이어리/,'일정',[22],'desk',['팀 회의','친구와 점심','저녁 운동'],[['시간',['오전 10:00','낮 12:30','저녁 7:00']],['장소',['2층 회의실','연남동 국숫집','동네 체육관']]],['회의 자료 보내기','운동복 챙기기','우유 사 오기'],dated]
]
// Bookings, shops, clubs and the plans of a business work differently.
const other=/예약|예매|신청|쇼핑|구매|판매|거래|중고|모집|동호회|동아리|대회|회원|손님|고객|환자|매장\s*매출|미션|퀘스트|레벨|게임|추천|봉사|전시|행사|공연|경기|배송|배달|식물|화분|물\s*주|반려|강아지|고양이|약\s*(?:먹|복용)|영상|화상|캠|투표|채팅|소개|후기|갔던/
const wide=/^(?:할 일|일정)$/
// The two widest topics give way when the request is about something of its own.
export function planFor(text:string,asked?:Rows,subject='오늘'):Agenda|undefined{
 if(other.test(text)||asked?.people)return
 const found=list.find(([cue])=>cue.test(text))
 if(!found||wide.test(found[1])&&!/^(?:오늘|할 일|일정|업무|플래너|캘린더|달력|다이어리|스케줄|투두.*|체크.*|시간|하루|나|주간|월간|주말|개인|지우|간단.*|집중.*|한눈.*)$/.test(subject))return
 const [,noun,types,scene,examples,details,tasks,kinds,pack]=found
 const columns:Detail[]=(asked?.columns||[]).slice(0,3)
 for(const [name,v] of details)if(columns.length<2&&!columns.some(d=>d.name===name||d.values.some(x=>v.includes(x))))columns.push({name,values:v,badge:false})
 const badge=columns.find(d=>d.badge),shown=columns.filter(d=>d!==badge)
 return {noun,types,scene,pack,kinds,examples:[...examples],tasks:[...tasks],
  rows:{exact:true,columns,details:[0,1,2].map(i=>shown.map(d=>d.values[i]).join(' · ')),states:badge?.values.slice()||[]} as Rows}
}
// What one entry is called: a move is made of things to do, not of moves.
export const entryOf=(noun:string)=>noun==='이사'?'할 일':noun==='장보기'?'살 것':noun
// "3일 남음", "D-3" and "내일 마감" as a number of days; a clock time as text.
export function dueOf(detail:string){
 const m=/(\d+)일\s*(?:남|뒤|후|전)|D-(\d+)/i.exec(detail)
 return m?Number(m[1]||m[2]):/오늘/.test(detail)?0:/내일/.test(detail)?1:/모레/.test(detail)?2:/다음\s*주/.test(detail)?7:undefined
}
export const clockOf=(detail:string)=>/(?:(?:오전|오후|저녁|낮|밤|아침|새벽)\s*)?\d{1,2}:\d\d|(?:오전|오후|저녁|낮|밤|아침|새벽)\s*\d{1,2}시(?:\s*\d+분)?|\d교시/.exec(detail)?.[0]
