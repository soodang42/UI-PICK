import {test} from 'node:test'
import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
const b=await build({entryPoints:[fileURLToPath(new URL('index.ts',import.meta.url))],bundle:true,write:false,format:'esm'})
const {suggest}=await import('data:text/javascript;base64,'+Buffer.from(b.outputFiles[0].contents).toString('base64'))

test('이전 정답과 누락 7건을 함께 보호한다',()=>{
 for(const [q,action,names] of JSON.parse(readFileSync(new URL('fresh-requests.json',import.meta.url)))){
  const got=suggest(q)
  assert.equal(got?.action,action,q)
  assert.ok(names.includes(got.items[0].name),q)
 }
})

const alternatives=[
 ['어딜 읽고 있어도 구석의 글쓰기 단추가 졸졸 따라왔으면 해','플로팅 버튼'],
 ['세로로 한쪽에 그림 아이콘만 고정해서 오른쪽 본문을 옮겨 다닐래','세로 메뉴 레일'],
 ['밑에 올라오는 패널에서 단어 입력하면 보기들이 추려져야 돼','검색형 시트'],
 ['휴지통에 보낸 항목 다시 살릴 수 있게 알림 옆에 복원 달아줘','스낵바'],
 ['무역 용어 카드를 튕기면 뒤쪽에 뜻 보여줘','뒤집는 카드'],
 ['글쓴이 아바타 옆에서 구독 버튼을 켜고 끄고 싶어','미니 프로필'],
 ['결과를 읽어오는 동안 빈 박스를 밑그림으로 먼저 깔아줘','스켈레톤'],
 ['그림 내려받는 동안 희미한 박스가 그 자리에 나타나면 좋겠어','스켈레톤'],
 ['좌측의 폭 좁은 곳에 아이콘 일렬로 놓고 옆에서 본문만 갈아끼워','세로 메뉴 레일']
]
test('주제와 말투, 띄어쓰기, 한글 조합을 바꿔도 같은 조작을 찾는다',()=>{
 for(const [q,expected] of alternatives){
  for(const prompt of [q,'자수 동호회에서 쓸 거예요. '+q,'암석 표본을 연구하는 곳이야! '+q.replaceAll(' ','').normalize('NFD')]){
   assert.equal(suggest(prompt)?.items[0].name,expected,prompt)
  }
 }
})
test('외형이나 삭제, 관련 없는 기능에는 엉뚱한 요소를 붙이지 않는다',()=>{
 const negatives=[
  '맨 위 배너 글씨를 연보라로 고쳐줘','전송 버튼 테두리 색은 #ae107b로','지금 있는 달력의 주말 글자만 빨갛게','공지 목록의 줄 사이를 조금 띄워 주세요',
  '아래 메뉴 글씨를 굵게 바꿀래','버튼 누르는 효과 말고 글자 크기만 줄여 줘','보조 버튼 폭을 10픽셀 좁혀줘','하단 내비게이션 색깔을 통일해 줘',
  '날짜 선택기 없애주세요','작업 보드에서 진행 막대를 빼고 싶다','상단 배너를 더는 띄우지 말아 줘','이제는 메뉴를 보이지 않게 해줘','버튼 실행 취소해줘',
  '친구들이랑 같이 공부할 앱을 찾고 있어','세탁소 손님에게 실제로 문자 자동 발송해줘','후원 결제 금액을 합산해서 메일을 보내줘','오늘 저녁 뭐 먹지',
  '첫 화면에 사진 넣어줘','지금 배경음악을 꺼 줘','회원 비밀번호 바꾸기','동영상 소리도 같이 녹음해줘','로그인 오류가 발생하는 이유를 알려줘',
  '영수증을 PDF로 보내줘','휴대폰 위치 권한을 요청해줘','아래쪽 메뉴를 고정하고 날짜도 고르게 해 줘','새 글 쓰는 버튼이 떠 있었으면 좋겠고 동시에 예약일도 고를래',
  '접수 진행률을 보여 줘. 그리고 앱 하단 메뉴도 만들어 줘','새 달력 추가하고 상품 목록도 가격순으로 탐색하게 해줘'
 ]
 const unexpected=negatives.filter(q=>suggest(q)).map(q=>q+' → '+suggest(q).items[0].name)
 assert.deepEqual(unexpected,[])
})