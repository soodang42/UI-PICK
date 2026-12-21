import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {searchApps,matchHomes,needsTopic} from './recommend.ts'

const gallery=JSON.parse(readFileSync(new URL('./manifest.json',import.meta.url),'utf8'))
const apps=gallery.apps.map(a=>({...a,specs:gallery.screens.filter(s=>s.appId===a.key)}))

function expectTopic(key,text){
 const matches=searchApps(apps,text)
 assert.equal(matches[0]?.app.key,key,text)
 assert.equal(needsTopic(matches),false,text)
 return matches[0].app
}

test('조작과 대상이 함께 나오면 말투가 달라도 주제를 찾는다',()=>{
 for(const [key,q] of [
  ['campus','혼자 자습하기 심심해서 친구랑 얼굴 보며 공부할래'],
  ['ward','강쥐 밥 줬는지 식구들하고 확인할게'],
  ['route','유아차로 문턱을 피할 수 있는 경로가 궁금해'],
  ['petcam','혼자 있는 냥이 실시간으로 볼래'],
  ['garage','근처에서 차 세워 놓을 자리 찾는 앱'],
  ['book','다 읽은 소설책을 동네에서 바꾸고 싶어요'],
  ['ferry','공유바이크를 어디로 반납해야 할까'],
  ['split','모임 식비를 각자 나눠 낼 수 있게 해 줘'],
  ['kiosk','등교 전에 아아 하나 미리 시켜 둘래'],
  ['sortit','우유팩을 어떻게 버려야 할까요'],
  ['post','오늘 쓴 글을 다음 생일에 열어볼 수 있을까'],
  ['rip','엘피판 녹음해서 한 곡씩 나누기'],
  ['vinyl','엘피판 수록곡을 들으면서 감상 적기'],
  ['cue','연극 대본에 조명 신호 시각을 남길래']
 ]){
  expectTopic(key,q)
  expectTopic(key,q.normalize('NFD'))
 }
})

test('방금 수정한 주제를 반영하며 대체할 주제가 모호하면 사용자에게 확인한다',()=>{
 expectTopic('resale','필카 대여 말고 중고 필카에 입찰하고 싶어요')
 expectTopic('kiosk','기차 시간표가 아니라 카페 음료 주문이 필요해요')
 for(const q of [
  '스터디 앱 말고 수학 학원 공지','소리 녹음 말고 캘리그래피',
  '강아지 산책과 펫캠을 한 번에','호텔 예약이랑 여행비 정산 모두',
  '택배함하고 열람실 좌석 예약 둘 다','어떤 기능이 필요할지 아직 잘 모르겠어'
 ])assert.ok(needsTopic(searchApps(apps,q)),q)
})

test('도감과 다른 업종의 같은 단어만으로 바로 열지 않는다',()=>{
 for(const q of [
  '휴대폰 기종 비교할래','비행기표 예매할 때 좌석 선택','아파트 경매 결과 조회',
  '미용실에서 염색할 색을 고르는 앱','오디오북 읽은 부분 저장',
  '강아지 사료를 매달 정기 배송 받고 싶어','중고차 입찰 시세 조회',
  'SQL 테이블의 레코드를 분리해 파일로 추출','학교 도서관에서 책을 반납할 날짜 확인'
 ])assert.ok(needsTopic(searchApps(apps,q)),q)
})

test('첫 동작을 우선하되 사용자가 고르거나 건너뛴 선택을 유지한다',()=>{
 for(const [key,q,v] of [
  ['keycaps','키캡 쇼핑몰을 열자마자 가장 싼 순으로 보여줘',0],
  ['keycaps','키캡의 컬러부터 정하고 싶어',1],
  ['cue','조명 큐 앱에서 타임라인이 중심인 화면',2],
  ['podcast','팟캐스트를 켜자마자 듣다 만 방송을 이어 재생할래',0],
  ['stadium','야구장에 가기 전에 관중석 시야부터 보여줘',2],
  ['car','자동차 정비할 때 킬로수부터 적기',1]
 ]){
  const app=expectTopic(key,q)
  assert.equal(matchHomes(app,q).preferred,v,q)
  assert.equal(matchHomes(app,q,(v+1)%3).preferred,(v+1)%3)
  assert.equal(matchHomes(app,q,-1).preferred,null)
 }
})
