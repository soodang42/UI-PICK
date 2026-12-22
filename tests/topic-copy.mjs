// node --test tests/topic-copy.mjs   (Node 24, no network or build step)
import assert from 'node:assert/strict'
import {test} from 'node:test'
import {topicCopy} from '../src/composed/topicCopy.ts'

test('sample labels are short, specific, independent from the source request',()=>{
 const cases=[
  ['친구들과 여행 경비를 나누고 싶어','공동 경비'],
  ['할머니랑 떠날 여행 준비물 목록','여행 준비'],
  ['주말에 강아지를 산책시키고 길을 기록하고 싶어','산책'],
  ['고양이 홈캠으로 외출했을 때 지켜보고 싶어','반려동물'],
  ['가족이 함께 강아지 밥 주는 시간을 기록해 줘','돌봄'],
  ['연습실에서 합창단 파트 연습을 하려고 해','합창'],
  ['유리병을 분리 배출하는 방법을 검색할래','배출 품목'],
  ['필름 카메라 대여 신청 앱','카메라'],
  ['중고 카메라 입찰 내역을 한눈에 볼래','중고 카메라'],
  ['ＬＰ 음원 변환 단계를 보고 싶어','음원 변환'],
  ['내가 모은 LP판을 기록하는 앱','음반'],
  ['생활 습관 플래너','습관'],
  ['코바늘로 뜰 때 단수를 세고 싶어','뜨개'],
  ['작은 카페에서 픽업 주문을 받고 싶어','카페 메뉴'],
  ['배구가 아닌 테니스 코트 예약','테니스'],
  ['주차장 말고 공유 자전거 대여소를 찾고 싶어','대여소'],
 ]
 for(const [text,subject] of cases){
  const item=topicCopy(text,'')
  assert.equal(item?.subject,subject,text)
  assert.match(item.accent,/^#[a-f0-9]{6}$/i)
  assert.ok(item.name.length<=12&&!item.name.includes(text))
  assert.equal(new Set(item.examples).size,3)
  for(const label of item.examples)assert.ok(label.length<=20&&!/[|\n]/.test(label),label)
  assert.ok(item.support.length>=2&&new Set(item.support).size===item.support.length)
  assert.ok(!item.support.includes('camera'))
 }
})

test('generic actions, references and exclusions do not turn into a topic',()=>{
 for(const text of ['','타이머와 목록을 만들어 줘','친구를 초대하고 의견을 남기기','주차장 기능 없이 지도만','별자리 같은 느낌의 회원 관리','분리수거는 제외하고 알림만','자동차 창문을 닦는 순서','영어 단어를 하루에 다섯 개씩 외울래']){
  assert.equal(topicCopy(text,'주차장'),undefined,text)
 }
})

test('cue in the extracted subject can prioritize a topic, arrays belong to the caller',()=>{
 const text='숙소 예약과 여행 준비물을 관리하고 싶어'
 const result=topicCopy(text,'숙소 예약')
 assert.equal(result.subject,'숙소')
 result.examples.length=0
 result.support.length=0
 const next=topicCopy(text,'숙소 예약')
 assert.equal(next.examples.length,3)
 assert.ok(next.support.length>0)
 assert.equal(topicCopy(text,'여행 준비물').subject,'여행 준비')
})
