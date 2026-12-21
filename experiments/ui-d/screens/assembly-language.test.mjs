import {test} from 'node:test'
import {strict as assert} from 'node:assert'
import {build} from 'esbuild'
import {fileURLToPath} from 'node:url'

const dir=fileURLToPath(new URL('.',import.meta.url))
const bundle=await build({entryPoints:[dir+'/assembly.ts'],write:false,bundle:true,format:'esm'})
const {inferBlocks,editBlocks}=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].contents).toString('base64'))

test('캠을 켜고 공부하는 말투와 촬영·관찰용 카메라 구분',()=>{
 for(const request of [
  '친구들이랑 캠을 켜고 같이 공부하는 앱을 만들고 싶어요.',
  '캠을 키고 친구랑 공부하는 앱','캠 켜고 친구랑 공부하는 앱','캠 켠 채로 같이 공부',
  '웹캠을 키는 스터디 앱','캠 스터디에 영상 통화도 할 수 있게 해줘',
  '카메라 켜고 친구끼리 공부하고 싶어','화상으로 같이 공부하자'
 ])assert.deepEqual(inferBlocks(request),['callLobby'],request)
 for(const request of ['강아지가 궁금해서 홈캠 켜고 지켜볼래','펫캠을 켜고 싶어요','캠을 켜지 않고 공부하고 싶어','캠핑용품 거래','카메라 켜고 음식 사진 찍기'])
  assert.deepEqual(inferBlocks(request),[],request)
 assert.deepEqual(inferBlocks('캠 켜고 공부해. 타이머랑 메모도 추가해줘'),['callLobby','timer','note'])
})
test('결제 기록은 결제나 새 구독 기능을 요청한 것이 아님',()=>{
 for(const request of [
  '이용권 없이 결제 내역','이용권없이결제내역을추가해줘','구독 빼고 결제 기록을 넣어줘',
  '정기 결제 이력만 보고 싶어','결제 취소와 결제 환불','구독 결제 내역을 조회해 줘','결제한 내역을 확인할래'
 ]){
  assert.deepEqual(inferBlocks(request),[],request)
  assert.equal(editBlocks(request,'plans,checkout',false),undefined,request)
 }
 assert.deepEqual(inferBlocks('이용권 없이 결제 기능만 넣어줘'),['checkout'])
 assert.deepEqual(inferBlocks('결제 내역은 빼고 배송 조회와 리뷰만 추가해줘'),['tracking','reviews'])
 assert.deepEqual(inferBlocks('이용권, 결제와 배송 조회'),['plans','checkout','tracking'])
})
test('표를 뜻하지 않는 복합어와 실제 표를 구분',()=>{
 for(const request of [
  '시간표/표시','시간 표를 표시하고 싶어','목표와 시간표를 표시해줘','지도 교수와 목표 그래픽',
  '열차 표를 예매하고 번호표 표시','턴테이블 음량 표시','메모리 사용량 표시'
 ])assert.deepEqual(inferBlocks(request),[],request)
 assert.deepEqual(inferBlocks('기차 표를 예매하고 비교표와 표를 추가해줘'),['sheet'])
 assert.deepEqual(inferBlocks('표는 넣지 말고 타이머만 만들자'),['timer'])
 assert.deepEqual(inferBlocks('메모 · 표 · 체크리스트만 추가해줘'),['note','sheet','check'])
})
test('연결된 명사에는 같은 조건을 적용하고 절이 바뀌면 새로 판별',()=>{
 for(const [input,expected] of [
  ['메모 빼고 체크리스트만 추가해줘',['check']],
  ['메모와 체크리스트는 넣지 말고 채팅만 넣어줘',['rooms']],
  ['프로필하고 채팅방은 필요 없고 알림함만 넣어줘',['inbox']],
  ['채팅과 영상 통화 대신 타이머와 체크리스트를 추가해줘',['timer','check']],
  ['일정 관리와 메모를 추가하고 채팅은 빼줘',['agenda','note']],
  ['메모는 안 넣고 지도랑 통계를 만들어줘',['mapSearch','insights']],
  ['메모가 아니라 채팅을 추가해줘',['rooms']],
  ['메모 추가. 메모는 필요 없고 타이머 추가.',['timer']],
  ['메모 넣지 말고 타이머만 추가. 메모도 다시 넣어줘',['timer','note']],
  ['메모랑 프로필은 그대로 두고 채팅을 추가해줘',['rooms']]
 ])assert.deepEqual(inferBlocks(input),expected,input)
})
test('추가 명령에서 제외한 기존 바로가기는 유지',()=>{
 const kit='note,ui:pro-month,sheet'
 for(const q of [
  '메모 빼고 체크리스트만 추가해줘','메모는 빼지 말고 체크리스트만 추가해줘',
  '메모는 삭제하지 말고 체크리스트를 넣어줘','메모 그대로 두고 체크리스트 만들어줘',
  '메모 대신 체크리스트를 추가해 줘','메모는 필요 없고 체크리스트만 추가해 줘'
 ])assert.equal(editBlocks(q,kit,false)?.value,kit+',check',q)
 assert.equal(editBlocks('메모를 삭제하고 체크리스트만 추가해 줘',kit,false)?.value,'ui:pro-month,sheet,check')
 assert.equal(editBlocks('메모 유지하고 표만 맨 앞으로 옮겨줘',kit,false)?.value,'sheet,note,ui:pro-month')
 assert.equal(editBlocks('메모 삭제하고 표 맨 앞으로, 채팅도 넣어 줘',kit,false)?.value,'sheet,ui:pro-month,rooms')
 assert.equal(editBlocks('메모는 빼고 체크리스트만 추가해줘',kit,true)?.value,undefined)
})
test('내용 삭제와 삭제 금지는 바로가기 삭제로 처리하지 않음',()=>{
 for(const q of [
  '메모 내용 삭제해줘','채팅 기록 삭제','표의 두 번째 행을 지워줘',
  '메모를 삭제하지 마','메모는 빼지 마세요','메모를 지우지 않고 그대로 둘래','채팅 없이',
  '메모를 빼고 싶지 않아','메모 삭제 버튼 추가','메모는 유지하고 채팅은 넣지 마',
  '표 삭제하면 안 돼','메모 내용 지워 줘','채팅방에서 메시지 삭제해 줘',
  '메모를 삭제해줘. 아니, 지우지 마','메모 안의 표를 삭제해줘','채팅방에 있는 메모 삭제'
 ])assert.equal(editBlocks(q,'note,sheet,rooms',false),undefined,q)
 assert.equal(editBlocks('메모 바로가기를 삭제해 주세요','note,sheet,rooms',false)?.value,'sheet,rooms')
 assert.equal(editBlocks('메모와 표를 제거해 줘','note,sheet,rooms',false)?.value,'rooms')
 assert.equal(editBlocks('메모를 삭제해줘','note',false)?.value,'')
})
test('반복·띄어쓰기·긴 입력에서도 순서와 중복 제거를 유지',()=>{
 const q='설명입니다. '.repeat(5000)+'메모,체크 리스트, 메모, 타이머도 추가해줘'
 assert.deepEqual(inferBlocks(q.normalize('NFD')),['note','check','timer'])
 assert.equal(editBlocks(q,'sheet',false)?.value,'sheet,note,check,timer')
})
