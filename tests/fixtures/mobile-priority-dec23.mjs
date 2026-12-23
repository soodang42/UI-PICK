// Unseen set for what the first screen shows first. Its only blind run, over
// 180 homes: main part first 129 (77 before priority.ts), nothing unrequested
// 147 (60 before). The rules were extended from it, so it is development data.
// [id, request, parts that answer it, other parts it asks for]
export const prompts=[
 ['Q01','강아지 산책 시간을 재고 오늘 몇 번 나갔는지 보고 싶어.','timer rows stats counter','field'],
 ['Q02','동네 카페가 지금 열었는지, 자리가 있는지 보고 싶어.','rows','map'],
 ['Q03','매달 나가는 돈을 적고 이번 달 합계를 보고 싶어.','rows field stats','chart'],
 ['Q04','헬스장에서 쉬는 시간 90초를 재고 싶어.','timer',''],
 ['Q05','아이 키를 달마다 적고 얼마나 컸는지 그래프로 보고 싶어.','chart field','rows'],
 ['Q06','마트에서 살 것을 적고 담은 건 체크하고 싶어.','checklist','field rows'],
 ['Q07','친구들이랑 여행 날짜를 투표로 정하고 싶어.','vote','people invite calendar'],
 ['Q08','팔굽혀펴기 횟수를 세는 앱을 만들어 줘.','counter',''],
 ['Q09','가까운 약국이 어디 있는지 지도에서 보고 싶어.','map','rows'],
 ['Q10','택배가 언제 오는지 한곳에서 보고 싶어.','rows',''],
 ['Q11','매일 감사한 일 한 줄씩 적고 싶어.','field','rows'],
 ['Q12','중고차 가격과 연식을 비교하고 싶어.','rows',''],
 ['Q13','미용실 예약을 달력에서 확인하고 싶어요.','calendar','rows'],
 ['Q14','영수증을 사진으로 찍어서 모으고 싶어.','photo','rows'],
 ['Q15','직원들 이번 주 근무표를 보고 싶어요.','rows calendar','people'],
 ['Q16','빌린 책 반납일이 며칠 남았는지 보고 싶어.','rows',''],
 ['Q17','공부할 때 틀어 놓을 빗소리를 듣고 싶어.','audio','timer'],
 ['Q18','저축 목표를 얼마나 채웠는지 보고 싶어.','progress','rows stats'],
 ['Q19','반 아이들 숙제 제출 여부를 확인하고 싶어요.','rows checklist','people'],
 ['Q20','레시피를 재료로 검색하고 저장하고 싶어.','rows',''],
]
