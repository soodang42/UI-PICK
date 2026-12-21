import test from 'node:test'
import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {fileURLToPath} from 'node:url'
import {readFileSync} from 'node:fs'
const bundle=await build({stdin:{
 contents:"export * from './recommendKit';export * from './ranker/model';export * from './assembly';",
 resolveDir:fileURLToPath(new URL('..',import.meta.url))
},write:false,bundle:true,format:'esm',platform:'browser',metafile:true})
const {planKit,entries,blocks,blockFor,initialKit}=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].contents).toString('base64'))
function ids(t){return planKit(t).map(g=>blockFor(g,g.items[0].id))}
test('추천 번들에 평가 문장과 정답을 포함하지 않음',()=>{
 const files=Object.keys(bundle.metafile.inputs)
 assert.ok(!files.some(f=>/\.(?:csv|json)$|holdout|evaluate-|learn-/.test(f)))
})
test('기본 바로가기 × 도감 요소 · 양방향, 삭제나 대체 없이 독립적으로 제안',()=>{
 const failures=[]
 for(const [id,name] of blocks){
  for(const {id:sample,name:title} of entries){
   for(const [q,correct] of [[name+', '+title+'을 추가해 줘',[id,'ui:'+sample]],[title+' 그리고 '+name+'도 넣어줘',['ui:'+sample,id]]]){
    const found=ids(q)
    if(correct.join()!==found.join())failures.push([q,correct,found])
   }
  }
 }
 assert.equal(failures.length,0,JSON.stringify(failures.slice(0,7)))
})
test('단일 추천을 유지하고 도감에 없는 기능은 임의의 항목으로 만들지 않음',()=>{
 const examples=JSON.parse(readFileSync(new URL('fresh-requests.json',import.meta.url)))
 for(const [q,action,targets] of examples){
  const groups=planKit(q)
  assert.equal(groups.length,1,q)
  assert.equal(groups[0].action,action)
  assert.ok(targets.includes(groups[0].items[0].name),q)
 }
 for(const q of ['서버를 구축해 줘','토스트 만드는 법 알려줘','오늘 저녁 메뉴 추천해줘','월간 달력과 토스트를 삭제해줘','토스트를 넣지마','이번 주 금요일 몇시에 만나지?','지도와 목록을 연동하지 마','카드 결제 금액 얼마인지 계산해줘'])assert.deepEqual(ids(q),[],q)
})
test('상세 목록, 부품 혼합, 제외, 중복, 동작 이름이 같은 다른 부품',()=>{
 for(const [q,list] of [
  ['표와 차트, 하단 메뉴와 플로팅 버튼을 추가해줘',['sheet','chart','ui:bottom-navigation','ui:floating-action-button']],
  ['메모와 체크리스트 그리고 저장 버튼과 취소 버튼을 넣어줘',['note','check','ui:primary-button','ui:secondary-button']],
  ['채팅방, 멤버 초대, 월간 달력',['rooms','teamSpace','ui:pro-month']],
  ['홈에 메모장하고 타이머하고 월간 달력하고 토스트 추가해줘',['note','timer','ui:pro-month','ui:toast']],
  ['타이머 - 메모 - 체크리스트 - 토스트 - 월간 달력',['timer','note','check','ui:toast','ui:pro-month']],
  ['채팅과 프로필 설정, 저장 버튼과 저장 후 알림을 잠시 띄워줘',['rooms','editMe','ui:primary-button','ui:toast']],
  ['다음 달 예약 날짜를 고르고 저장하면 알림이 잠깐 떴으면 좋겠어',['ui:pro-month','ui:toast']],
  ['토스트는 빼고 월간 달력과 진행 막대만 추가해줘',['ui:pro-month','ui:progress-bar']],
  ['검색창과 하단탭, 결제 버튼 그리고 취소 버튼',['ui:searchable-sheet','ui:bottom-navigation','ui:primary-button','ui:secondary-button']],
  ['월간 달력, 날짜 직접 입력, 월간 달력, 토스트, 스낵바',['ui:pro-month','ui:pro-direct','ui:toast','ui:snackbar']],
  ['하단 탭이랑 플로팅 버튼, 검색창을 만들어 줘',['ui:bottom-navigation','ui:floating-action-button','ui:searchable-sheet']],
  ['메모, 달력, 채팅, 배송 조회',['note','ui:date-picker','rooms','tracking']]
 ]){
  assert.deepEqual(ids(q),list,q)
  const all=planKit(q).flatMap(g=>g.items.map(i=>blockFor(g,i.id)))
  assert.equal(all.length,new Set(all).size)
 }
 assert.deepEqual(initialKit('표, 토스트, 일정'),['sheet','agenda'])
})
test('전체 카탈로그를 한 문장으로 요청한 경우에도 기능 수 제한 없음',()=>{
 const names=[...blocks.map(b=>b[1]),...entries.map(e=>e.name)]
 const found=ids(names.join(', ')+'을 추가해줘')
 assert.equal(found.length,names.length)
 assert.equal(new Set(found).size,names.length)
})
test('앱 목적이 섞여도 앱 기능과 개별 요소를 한 번씩 담을 수 있음',()=>{
 for(const [text,expected] of [
  ['친구랑 캠 켜놓고 공부하는 앱에 타이머랑 채팅방, 체크리스트 추가하고 공부시간 통계도 보고 싶어',['callLobby','timer','rooms','check','insights']],
  ['남은 시간 타이머와 대화방을 추가하고 끝나면 잠시 알림을 보여 줘',['timer','rooms','ui:toast']],
  ['중고거래 앱에 검색창, 지도, 상품을 찜할 수 있는 두 열 목록, 프로필, 채팅을 만들어줘',['ui:searchable-sheet','mapSearch','ui:pro-products','editMe','rooms']],
  ['다이어트 일기 앱에 표랑 그래프랑 사진 첨부하는 거랑 한달 달력도 있었으면 좋겠어',['sheet','chart','gallery','ui:pro-month']],
  ['멘토링 앱에 영상 통화랑 채팅, 파일 보관함, 일정표, 내 프로필과 알림함이 필요해',['callLobby','rooms','collections','agenda','editMe','inbox']],
  ['공방 예약 앱에 달력으로 날짜 고르고, 결제 버튼이랑 결제 끝나면 잠깐 알림, 내 프로필을 넣고 싶어',['ui:date-picker','ui:primary-button','ui:toast','editMe']]
 ]){
  assert.deepEqual(ids(text),expected,text)
  assert.deepEqual(initialKit(text),expected.filter(id=>!id.startsWith('ui:')),text)
 }
})

test('도감과 기본 기능 83개에서 서로 다른 이름 두 개를 순서대로 고르는 6,806건',()=>{
 const known=[...blocks.map(([id,name])=>[id,name]),...entries.map(e=>['ui:'+e.id,e.name])]
 let tested=0
 for(const [first,a] of known)for(const [second,b] of known){
  if(first===second)continue
  const sentence=a+' 그리고 '+b+' 추가해 주세요'
  assert.deepEqual(ids(sentence),[first,second],sentence)
  tested++
 }
 assert.equal(tested,6806)
})
