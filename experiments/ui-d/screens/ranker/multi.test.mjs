import test from 'node:test'
import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {entries} from './model.ts'

const bundle=await build({entryPoints:[fileURLToPath(new URL('multi.ts',import.meta.url))],bundle:true,write:false,metafile:true,format:'esm',platform:'browser'})
const {suggestMany,suggestEnhanced}=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].contents).toString('base64'))
const first=q=>suggestMany(q).map(g=>g.items[0].name)
const fresh=JSON.parse(readFileSync(new URL('fresh-requests.json',import.meta.url),'utf8'))
test('런타임 번들에는 가중치와 추론 코드만 포함',()=>{
 assert.ok(Object.keys(bundle.metafile.inputs).some(path=>path.endsWith('multi-model.ts')))
 assert.ok(Object.keys(bundle.metafile.inputs).every(path=>path.endsWith('.ts')))
})
test('기존 단일 요청을 쪼개지 않고 1위와 행동을 유지',()=>{
 for(const [q,action,names] of fresh){
  const result=suggestMany(q)
  assert.equal(result.length,1,q)
  assert.equal(result[0].action,action,q)
  assert.ok(names.includes(result[0].items[0].name),q)
 }
})
const examples=[
 ['다음 달 달력에서 예약일을 고르고 신청이 끝나면 결과를 잠깐 보여줘','월간 달력','토스트'],
 ['대기 순번과 처리 단계를 보여줘','대기 순번','단계 진행 표시'],
 ['활동을 시작할 때 결제 버튼을 누르면 완료 메시지가 떠야 해','주요 버튼','완료 상태'],
 ['하단 메뉴와 달력, 토스트를 추가해 줘','하단 내비게이션','날짜 선택','토스트'],
 ['진행바와 회전 표시, 스켈레톤','진행 막대','회전 표시','스켈레톤'],
 ['상단 공지와 입력칸 바로 밑 오류 알림','상단 배너','인라인 안내'],
 ['저장과 취소 버튼','주요 버튼','보조 버튼'],
 ['월간 달력과 주간 달력, 진행률과 대기열을 한 화면에서 비교 가능하게 해줘','월간 달력','한 주 달력','진행 막대','대기 순번'],
 ['하단메뉴랑월간달력그리고대기순번과토스트','하단 내비게이션','월간 달력','대기 순번','토스트'],
 ['이번 달 달력에서 날짜를 고른 후, 아래 창에서 주소를 검색하고, 결제 버튼과 완료 후 짧게 뜨는 알림을 넣어줘','월간 달력','검색형 시트','주요 버튼','토스트'],
 ['토스트랑 대기 순번은 필요없고 월간 달력만 넣어줘','월간 달력'],
 ['하단 메뉴는 색만 바꾸고 달력은 넣어줘','날짜 선택'],
 ['토스트 말고 스낵바','스낵바'],
 ['아래에서 여러 개를 선택하고 적용해줘','여러 개 선택 시트'],
 ['지도와 목록','지도와 목록'],
 ['기존 하단 메뉴는 그대로 두고 토스트를 추가해줘','토스트'],
 ['아래에서 여러 조건을 선택하고 적용','여러 조건 필터'],
 ['날짜를 선택하고 시간을 고르고 완료되면 잠깐 알려줘','단계별 선택','토스트'],
 ['달력, 토스트, 스낵바 지워 줘'],
 ['버튼 색을 빨갛게 하고 달력 글자만 키워 줘'],
 ['달력을 넣고 달력을 빼줘'],
 ['주요 버튼 - 보조 버튼 - 로딩 버튼 - 대기 순번 - 월간 달력','주요 버튼','보조 버튼','로딩 버튼','대기 순번','월간 달력'],
 ['달력-스낵바-진행 막대-아코디언','날짜 선택','스낵바','진행 막대','아코디언'],
 ['아래에 소식, 지도, 홈으로 오가는 메뉴를 계속 고정해 주세요','하단 내비게이션'],
 ['이전에 말한 높이 조절 시트는 취소. 토스트를 띄워 줘','토스트'],
 ['오늘 날씨 알려줘'],
 ['내일 모임이 몇 시였지?'],
 ['토스트와 스낵바의 차이가 뭐야?'],
 ['']
]
for(const [q,...expected] of examples)test(q||'빈 입력',()=>{
 const groups=suggestMany(q)
 assert.deepEqual(first(q),expected)
 assert.deepEqual(suggestMany(q.normalize('NFD')),groups)
 const ids=new Set()
 for(const {text,action,items} of groups){
  assert.ok(q.includes(text)&&text)
  for(const {id,name,reason} of items){
   assert.ok(!ids.has(id))
   ids.add(id)
   const e=entries.find(x=>x.id===id)
   assert.equal(name,e.name)
   assert.ok(e.actions.includes(action))
   assert.ok([e.pro,e.description].includes(reason))
  }
 }
})
test('모든 정식 이름을 단독 또는 한꺼번에 지정하고 반복해도 순서와 구분 유지',()=>{
 const names=entries.map(e=>e.name)
 for(const name of names)assert.deepEqual(first(name),[name])
 for(const join of [', ',' 그리고 ','이랑 ','과 ','-'])assert.deepEqual(first(names.concat(names).join(join)),names,join)
})
test('제외한 부품은 같은 행동의 보조 후보에서도 제외',()=>{
 assert.ok(!suggestMany('토스트 말고 스낵바')[0].items.some(x=>x.name==='토스트'))
})
test('긴 반복 요청에서 중복을 제거하고 끝에 등장하는 새 의도까지 보존',()=>{
 assert.deepEqual(first('월간 달력, 토스트, '.repeat(1200)+'분할 실행 버튼'),['월간 달력','토스트','분할 실행 버튼'])
})
test('독립적인 절마다 추가 해석을 호출하고 거부·꾸미기 대상은 전달하지 않음',()=>{
 const q='보조 버튼은 지워줘. 월간 달력 - 네모난 칸에 묶기. 아이콘 크기만 키워줘.'
 const calls=[]
 const [extra]=suggestMany('정보 카드')
 const groups=suggestEnhanced(q,(text,base)=>{
  calls.push([text,base?.items[0].name])
  return base??{...extra,text}
 })
 assert.deepEqual(calls,[['월간 달력','월간 달력'],['네모난 칸에 묶기',undefined]])
 assert.deepEqual(groups.map(g=>g.items[0].name),['월간 달력','정보 카드'])
})
test('사용할 수 있는 동작들의 열거는 하나의 절로 보존',()=>{
 const calls=[]
 const actions='항목을 누르면 아래에서 보관하기, 내보내기, 복사 중에 정하게 하고'
 const rest='가운데 달력을 넣어줘'
 suggestEnhanced(actions+' '+rest,(text,base)=>{
  calls.push(text)
  return base
 })
 assert.deepEqual(calls,[actions,rest])
})
