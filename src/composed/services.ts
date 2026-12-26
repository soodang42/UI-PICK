import type {Detail,Rows} from './records'
// What a person picks when they book. Samples for a request read on the
// device; an AI plan brings its own.
type Service=[cue:RegExp,noun:string,examples:[string,string,string],details:[name:string,values:[string,string,string]][]]
const booking=/예약|예매|신청/
const list:Service[]=[
 [/미용실|헤어(?!팩|밴드)|이발|바버|미장원/,'시술',['커트','펌','염색'],[['가격',['35,000원','120,000원','90,000원']],['걸리는 시간',['40분','2시간','1시간 30분']]]],
 [/네일/,'시술',['젤 네일','손톱 케어','젤 제거'],[['가격',['50,000원','20,000원','10,000원']],['걸리는 시간',['1시간 30분','40분','20분']]]],
 [/동물\s*병원/,'진료',['건강 검진','예방 접종','피부 진료'],[['걸리는 시간',['40분','15분','20분']],['담당',['김 원장','이 원장','김 원장']]]],
 [/치과/,'진료',['정기 검진','스케일링','충치 치료'],[['걸리는 시간',['20분','40분','30분']],['담당',['김 원장','이 원장','김 원장']]]],
 [/병원|의원|진료|한의원|클리닉/,'진료',['내과 진료','피부과 진료','건강 검진'],[['걸리는 시간',['15분','20분','1시간']],['위치',['2층 1진료실','2층 3진료실','3층 검진실']]]],
 [/식당|맛집|레스토랑|음식점/,'식당',['골목 국숫집','시장 안 분식집','언덕 위 작은 식당'],[['거리',['350m','800m','1.2km']],['종류',['국수','분식','한식']]]],
 [/테니스|배드민턴|풋살|축구장|농구장|구장|코트/,'코트',['강변 하드코트','실내 2번 코트','숲길 클레이코트'],[['1시간 요금',['20,000원','28,000원','24,000원']],['거리',['900m','1.4km','2.1km']]]],
 [/숙소|펜션|호텔|민박|게스트\s*하우스|한옥/,'숙소',['마당이 있는 한옥','바닷가의 작은 별채','숲길 끝 다락방'],[['1박 요금',['120,000원','150,000원','89,000원']],['인원',['4명까지','2명까지','3명까지']]]],
 [/영화|공연|연극|뮤지컬|콘서트/,'작품',['파란 오후의 우편함','마지막 정류장','골목 끝 여름'],[['시간',['오후 2:30','오후 5:10','저녁 7:40']],['남은 자리',['12자리 남음','4자리 남음','26자리 남음']]]],
 [/(?:공방|도예|공예|원데이).*(?:수업|클래스|체험|예약)|(?:수업|클래스|체험).*(?:공방|도예|공예)/,'수업',['연남 도예실','다정한 도자기 공방','서촌 유약 연구소'],[['가격',['45,000원','38,000원','52,000원']],['걸리는 시간',['2시간','1시간 30분','2시간 30분']]]]
]
export function serviceFor(text:string,asked?:Rows){
 if(!booking.test(text)||/반려|강아지|애견/.test(text)&&!/동물\s*병원/.test(text))return
 const found=list.find(([cue])=>cue.test(text))
 // A list of people or an owner's ledger is not a menu to choose from.
 if(!found||asked?.people||/손님|고객|명단|매출|관리자/.test(text))return
 const [,noun,examples,own]=found
 const columns:Detail[]=(asked?.columns||[]).slice(0,3)
 for(const [name,values] of own)if(columns.length<2&&!columns.some(d=>d.name===name||/가격|요금|금액/.test(d.name)&&/가격|요금/.test(name)))columns.push({name,values,badge:false})
 const badge=columns.find(d=>d.badge),shown=columns.filter(d=>d!==badge)
 return {noun,examples:[...examples],rows:{exact:true,columns,details:[0,1,2].map(i=>shown.map(d=>d.values[i]).join(' · ')),states:badge?.values.slice()||[]} as Rows}
}
