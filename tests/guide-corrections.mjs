// Run with node --import tsx tests/guide-corrections.mjs
import assert from 'node:assert/strict'
import {devicePlan,isPlan,snapshot} from '../src/composed/guide.ts'
import {localComposition} from '../src/composed/local.ts'
import {validDesign} from '../src/composed/schema.ts'

const examples=[
 ['동아리에서 쓸 건 채팅이 아니라 투표야.', ['vote'], ['chat']],
 ['약속 장소는 지도가 아니라 목록으로 보여 줘.', ['list'], ['map']],
 ['스터디 카페에서 공부 타이머가 아니라 빈자리를 확인하고 싶어.', ['seats'], ['timer']],
 ['독서 모임에 필요한 건 통계가 아니라 달력이야.', ['calendar'], ['stats']],
 ['연습할 때 필요한 건 음악 재생이 아니라 횟수 카운터야.', ['counter'], ['audio']],
 ['수업 시간표를 보여 주고 채팅 기능이 아니라 투표 기능을 넣어 줘.', ['calendar','vote'], ['chat']],
 ['독서 기록 앱에 사진 첨부가 아니라 메모를 넣어 줘.', ['field'], ['photo']],
 ['공방 앱에 채팅과 초대가 아니라 일정과 투표를 넣어 줘.', ['calendar','vote'], ['chat','invite']],
 ['공연 날짜를 정할 때 채팅이 아니고 투표를 쓸래.', ['vote'], ['chat']],
 ['공원 위치를 찾을 때 목록이 아니라 지도로 보여 줘.', ['map'], ['list']],
 ['공연 모임에서 채팅뿐만 아니라 투표도 하고 싶어.', ['chat','vote'], []],
 ['여행 기록에 사진뿐 아니라 지도도 넣어 줘.', ['photo','map'], []],
 ['채팅을 넣고 지도 대신 달력으로 일정을 보여 줘.', ['chat','calendar'], ['map']],
 ['공연 포스터에 사진은 빼지 말고 메모도 추가해 줘.', ['photo','field'], []],
 // Follow-up examples written after the initial change.
 ['모임 앱에 내가 원하는 건 달력이 아니라 참여자 명단이야.', ['people'], ['calendar']],
 ['사진이 아니고, 음악을 재생하는 화면을 원해.', ['audio'], ['photo']],
 ['산책 경로를 지도로 보여 주고 통계가 아니라 메모 기능을 넣어 줘.', ['map','field'], ['stats']],
 ['날짜랑 투표 기능은 빼지 마세요. 채팅은 필요 없어요.', ['calendar','vote'], ['chat']],
 ['공연 모임에서 초대 기능은 제외하지 말고 채팅은 빼 줘.', ['invite'], ['chat']],
 ['도서관에서 빈자리를 확인하고 좌석 목록도 생략하지 말아 줘.', ['seats','list'], []],
 ['달력뿐만 아니라 사진과 메모도 있어야 해.', ['calendar','photo','field'], []],
 ['지도는 빼고 타이머는 없애지 마.', ['timer'], ['map']]
]
let failed=0
for(const [text,must,ban] of examples){
 const p=devicePlan(text)
 const problems=tools=>[...must.filter(k=>!tools.includes(k)),...ban.filter(k=>tools.includes(k))]
 const bad=problems(p.required)
 const omitted=ban.filter(k=>!p.excluded.includes(k))
 const results=[undefined,p].map(plan=>{
  const d=localComposition(text,'app',9,plan)
  assert.ok(validDesign(d,undefined,9))
  return d.variants.filter((v,i)=>{
   const card=snapshot(v,i)
   return !problems(card.tools).length&&(!must.includes('seats')||card.home[0]==='seats')
  }).length
 })
 if(!isPlan(p)||bad.length||omitted.length||results.some(n=>n!==9)){
  failed++
  console.error(text,p.required,p.excluded,results)
 }
}
console.log(examples.length-failed,'/',examples.length,'Korean correction and inclusion checks passed')
assert.equal(failed,0)
