// Hand-written developer scenarios, never loaded in the studio or training process.
// Current: node request-check.mjs. Optional before/after: node request-check.mjs <snapshot-directory>
import {build} from 'esbuild'
import {readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
const here=fileURLToPath(new URL('.',import.meta.url))
const data=JSON.parse(readFileSync(resolve(here,'manifest.json'),'utf8'))
const apps=data.apps.map(a=>({...a,specs:data.screens.filter(s=>s.appId===a.key)}))
const subjects=[
 ['campus','친구들이랑 얼굴 보면서 각자 시험공부 하고 싶어'],
 ['campus','같이 웹캠 켠 채로 각자 공부하는 서비스가 필요해'],
 ['sortit','비닐 라벨 달린 페트병은 어디에 버려야 되는지 알려 주면 좋겠어'],
 ['mission','오늘 할 일 깨면 경험치 얻고 레벨업하는 플래너'],
 ['ward','우리 집 강아지 밥 누가 챙겼는지 가족들끼리 공유하려구'],
 ['petcam','혼자 있는 반려동물을 외출 중에도 실시간 영상으로 보고 싶어'],
 ['cue','연극 대사를 읽으면서 효과음 들어가는 순간마다 시점을 남길래'],
 ['stage','공연 팀이 연습할 공간을 시간별로 빌리는 앱'],
 ['rip','아빠가 모으신 엘피를 파일로 떠서 한 트랙씩 나눌래'],
 ['vinyl','오래된 레코드를 한 장씩 들으며 어떤 기분이었는지 적고 싶어'],
 ['keycaps','내 기계식 키보드 배열에 맞는 키캡 세트를 사고 싶어'],
 ['closet','가지고 있는 옷 중에 오늘 뭐 입을지 코디해 줘'],
 ['split','같이 여행 다녀와서 친구들끼리 누가 얼마씩 보내야 하는지 계산하고 싶어'],
 ['clay','가마 온도에 따라 유약이 어떻게 바뀌는지 전후 기록을 남길래'],
 ['route','유모차 끌고 계단 안 지나는 길을 알려줘'],
 ['shelter','도서관 열람실에서 빈자리 찾고 자리 맡는 앱이 필요해'],
 ['laundry','옷을 문 앞에 두면 세탁소에서 가져가서 다시 배달해 주는 거'],
 ['sky','내일 밖에 이불 널면 잘 마를까 날씨 보고 정하고 싶어'],
 ['rail','부산 가는 KTX에서 창가 좌석 끊고 싶어'],
 ['post','지금 쓴 편지가 몇 년 뒤의 나한테 도착했으면 해'],
 ['book','다 읽은 책을 근처 이웃이 읽은 책과 맞바꾸고 싶어'],
 ['court','테니스 치고 싶은데 토요일에 비어 있는 코트 잡을 수 있을까'],
 ['lens','산책하다 만난 새 이름이랑 발견한 장소를 남기는 관찰 기록장'],
 ['crew','알바생들이 서로 근무 시간을 바꿀 때 매니저가 승인하는 앱']
]
const controls=[
 ['월간 달력','이번 달 전체를 보면서 가능한 날짜를 고를래'],
 ['한 주 달력','다음 주 일곱 날짜 중 하루만 골라 보고 싶어요'],
 ['주간 시간표','일주일 중 비어 있는 시간대를 골라야 해요'],
 ['날짜 직접 입력','달력을 넘기는 대신 생년월일을 숫자로 치고 싶어'],
 ['대기 순번','내 차례까지 앞에 몇 명 남았나 볼래'],
 ['진행 막대','파일 업로드가 몇 프로 됐는지 보여 줘'],
 ['단계 진행 표시','신청이 접수부터 승인까지 어디까지 왔는지 단계별로 보고 싶어'],
 ['스켈레톤','데이터 불러오는 동안 회색 자리만 먼저 보여줘'],
 ['토스트','복사됐다고 잠시 떴다가 알아서 사라지게'],
 ['스낵바','삭제 직후 잠깐 취소할 수 있게 되돌리기 안내 띄워줘'],
 ['상단 배너','인터넷이 끊기면 맨 위에 안내 띠를 띄워줘'],
 ['인라인 안내','입력 오류는 해당 칸 바로 밑에 안내해 줘'],
 ['로딩 버튼','돈 내는 중에 결제 버튼 연타해도 두 번 안 나가게'],
 ['분할 버튼|분할 실행 버튼','저장이 기본이고 버튼 옆 화살표 누르면 다른 방식으로도 저장하고 싶어'],
 ['플로팅 버튼','스크롤해도 글쓰기 버튼이 화면에 떠 있었으면 해'],
 ['확장 플로팅 버튼|펼치는 플로팅 버튼','더하기 버튼을 누르면 여러 작업이 부채꼴로 펼쳐지게 해줘'],
 ['하단 내비게이션','화면 맨 아래 메뉴를 눌러서 홈이랑 내 정보를 오갈래'],
 ['드로어','햄버거 아이콘 누르면 왼쪽에서 메뉴가 밀려 나오게'],
 ['센터 플러스 탭','하단 탭 가운데에는 새 글 쓰는 큰 플러스를 둬'],
 ['세로 메뉴 레일|사이드바','화면 왼편에 세로로 메뉴를 고정해서 이동하고 싶어'],
 ['검색형 시트','아래로부터 올라오는 창에서 이름을 검색하고 선택할래'],
 ['공유 시트','사진을 어디로 공유할지 아래에서 선택하게 해줘'],
 ['여러 개 선택 시트','하단에서 여러 항목을 동시에 체크해 한꺼번에 적용해요'],
 ['요약형 바텀시트','아래쪽 창에 주문 요약과 최종 금액을 같이 보여줘'],
 ['지도와 목록','가까운 가게를 지도하고 목록으로 같이 찾고 싶어'],
 ['두 열 상품 격자','쇼핑할 때 상품 사진과 가격을 두 개씩 나란히 비교할래'],
 ['높이가 다른 사진 격자','세로 사진과 가로 사진이 잘리지 않게 높이가 다른 갤러리를 원해'],
 ['가로 썸네일 목록','여러 사진을 옆으로 쓸어 넘기며 작은 미리보기로 훑을래'],
 ['아코디언','자주 묻는 질문을 누르면 답이 펼쳐지고 다시 누르면 접히게'],
 ['뒤집는 카드|앞뒤 뒤집기','단어 카드를 뒤집어서 뒷면에 뜻을 보여주고 싶어'],
 ['미니 프로필','작성자를 누르면 작은 프로필 카드로 자세히 보고 싶어'],
 ['일정 티켓','예매한 공연의 날짜와 좌석 정보가 입장권처럼 보였으면 해']
]
const abstain=['앱을 만들고 싶어','강아지 산책을 시켜줘','달력을 아예 빼줘','하단 메뉴를 없애줘','배경화면을 산뜻하게 해줘','완료 알림은 끄고 싶어','날짜 선택과 결과 알림이 필요해','전송 버튼의 글자 크기만 줄여줘']
const unknown=['수면 중 코골이 소리를 의학적으로 분석하는 프로그램','태양광 패널의 출력 효율 측정','복잡한 대수식을 풀어 주는 계산기','우리 아이 받아쓰기 연습장','얼굴형별로 어울리는 안경을 가상으로 씌워 보는 앱','조립식 로봇의 관절을 원격 조종하는 앱']
async function read(dir,path){
 const result=await build({entryPoints:[resolve(dir,path)],write:false,bundle:true,format:'esm'})
 return import('data:text/javascript;base64,'+Buffer.from(result.outputFiles[0].contents).toString('base64'))
}
async function evaluate(dir){
 const {searchApps,needsTopic}=await read(dir,'recommend.ts')
 const {suggest}=await read(dir,'ranker/index.ts')
 const matched=subjects.map(([id,text])=>{
  const hits=searchApps(apps,text)
  return !needsTopic(hits)&&hits[0]?.app.key===id
 })
 const ranks=controls.map(([names,text])=>suggest(text)?.items.findIndex(c=>names.split('|').includes(c.name))??-1)
 const count=x=>x.filter(Boolean).length
 const fresh=JSON.parse(readFileSync(resolve(here,'ranker/fresh-requests.json'),'utf8'))
 assert.equal(fresh.length,24)
 const cases=fresh.map(([text,action,targets])=>{
   const hit=suggest(text)
   return {task:hit?.action===action,rank:hit?.action===action?hit.items.findIndex(c=>targets.includes(c.name)):-1}
 })
 const novel={requestN:fresh.length,action:count(cases.map(x=>x.task)),first:count(cases.map(x=>x.rank===0)),top3:count(cases.map(x=>x.rank>=0))}
 const report={novel,topics:count(matched),topicN:subjects.length,askForMore:count(unknown.map(t=>needsTopic(searchApps(apps,t)))),unknownN:unknown.length,
   first:count(ranks.map(x=>x===0)),top3:count(ranks.map(x=>x>=0)),elementN:ranks.length,skip:count(abstain.map(t=>!suggest(t))),skipN:abstain.length}
 if(process.env.DETAIL){
  console.log('missed topics',subjects.filter((_,i)=>!matched[i]).map(x=>x[0]))
  console.log('missed controls',controls.filter((_,i)=>ranks[i]!==0).map(x=>x[0]))
 }
 return report
}
if(process.argv[2])console.log('before',await evaluate(process.argv[2]))
console.log('current',await evaluate(here))
assert.equal(new Set([...subjects,...controls].map(c=>c[1])).size,subjects.length+controls.length)
