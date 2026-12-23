import test from 'node:test'
import assert from 'node:assert/strict'
import {localCoverage,readBrief} from '../src/composed/coverage'
import {localComposition} from '../src/composed/local'

test('the device result is kept when it covers the request',()=>{
 for(const brief of [
  '뜨개질하다가 단수를 자꾸 까먹어. 한 단 뜰 때마다 숫자를 올리는 카운터랑 어디까지 떴는지 남길 메모장이 필요해. 타이머는 넣지 마.',
  '친구랑 캠을 키고 공부하는 앱을 만들고 싶어',
  '동네 빵집을 돌면서 먹어 본 빵을 사진으로 남기고 별점을 매기고 싶어.',
 ]){
  const result=localCoverage(brief)
  assert.equal(result.ok,true,brief+' '+JSON.stringify(result))
 }
})

test('an excluded feature that still appears sends the request to AI',()=>{
 // Drafts that contain chat, checked against a brief that rules chat out.
 const withChat=localComposition('친구들과 단체 채팅으로 이야기하는 앱','app',3)
 assert.ok(withChat.variants.some(v=>v.pages.some(p=>p.blocks.some(b=>b.kind==='chat'))))
 const result=localCoverage('채팅은 빼 줘. 오늘 한 일을 메모로 남기는 앱',withChat)
 assert.equal(result.ok,false)
 assert.ok(result.leaked.includes('chat'))
})

test('a request with no feature the device knows is sent to AI',()=>{
 const result=localCoverage('좋아하는 라멘 가게에서 몇 팀이 기다리는지 확인하고 인원에 맞게 대기를 걸고 싶어.')
 assert.equal(result.ok,false)
 assert.equal(result.unrecognized,true)
})

test('negation is read per clause and wins over a passing mention',()=>{
 const brief=readBrief('사진은 올리고 싶은데 채팅은 필요 없어.')
 assert.ok(brief.requested.includes('photo'))
 assert.ok(brief.excluded.includes('chat'))
 assert.ok(!brief.requested.includes('chat'))
})

test('words that only look like a feature do not count',()=>{
 // A film camera to rent is an object, not a live camera view.
 assert.ok(!readBrief('필름 카메라를 빌리고 반납 날짜를 확인하고 싶어.').requested.includes('camera'))
 // "빠짐없이" is not an exclusion.
 assert.deepEqual(readBrief('빠짐없이 기록하고 싶어').excluded,[])
})

test('any verb negated with 지 않/말/마 or 안 excludes the feature before it',()=>{
 for(const [brief,kind] of [
  ['음악은 틀지 않을 거야. 줄넘기 횟수를 세고 싶어','audio'],
  ['통계는 안 봐도 돼요. 신간 목록을 보고 싶어요','stats'],
  ['지도는 띄우지 말고 목록만 보여 줘','map'],
  ['사진은 안 올려도 돼. 물 준 날짜를 달력에 남길래','photo'],
 ] as const)assert.ok(readBrief(brief).excluded.includes(kind),brief)
})

test('a negated purpose verb does not exclude anything',()=>{
 for(const [brief,kind] of [
  ['약 먹을 시간을 잊지 않게 타이머로 알려 주는 앱','timer'],
  ['하루도 안 빠지고 운동한 날을 달력에 표시하고 싶어','calendar'],
  ['마감 일정을 놓치지 않도록 달력으로 보고 싶어','calendar'],
 ] as const){
  const reading=readBrief(brief)
  assert.equal(reading.excluded.length,0,brief)
  assert.ok(reading.requested.includes(kind),brief)
 }
})
