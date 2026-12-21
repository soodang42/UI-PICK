import test from 'node:test'
import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {fileURLToPath} from 'node:url'
import {readFileSync} from 'node:fs'
import {describe,requirements,vector,score} from './features.ts'
import {entries,weights} from './model.ts'

// Use the same TypeScript import resolution as the studio. No training data needed.
const bundle=await build({entryPoints:[fileURLToPath(new URL('./index.ts',import.meta.url))],bundle:true,write:false,format:'esm',platform:'browser',metafile:true})
const {suggest}=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].contents).toString('base64'))

test('모바일 도감과 학습된 값만 포함하고 원본 문장과 평가 자료 제외',()=>{
 const inputs=Object.keys(bundle.metafile.inputs).map(x=>x.split('/').at(-1)).sort()
 assert.deepEqual(inputs,['features.ts','guard.ts','index.ts','interaction.ts','language-model.ts','model.ts','terms.ts'])
 const source=readFileSync(new URL('../../../../data/ui-catalog.json',import.meta.url),'utf8')
 const items=JSON.parse(source).items
 assert.equal(new Set(entries.map(i=>i.id)).size,entries.length)
 for(const entry of entries){
  const item=items.find(i=>i.id===entry.id)
  assert.ok(item?.devices.includes('Android')&&item.devices.includes('iOS'))
  assert.ok(entry.actions.every(a=>item.actions.includes(a)))
  const {core,support,limits}=entry
  assert.deepEqual(describe(item),{core,support,limits})
  assert.equal(item.name,entry.name)
  assert.equal(item.description,entry.description)
  assert.equal(item.pro,entry.pro)
 }
 assert.ok(weights.every((w,i)=>Number.isFinite(w)&&(i<3?w>=0:w<=0)))
 assert.ok(weights.some(w=>w>0))
})
test('같은 기능 문구라면 식별자가 달라도 같은 점수',()=>{
 const item={name:'시간표',description:'여러 시간대가 한눈에 보여요.',easyName:'주간 시간표',use:'요일과 시간대 고르기',pro:'빈 시간 비교',con:''}
 const x=id=>vector(requirements('주간 시간표의 빈 시간대를 비교'),describe({...item,id}))
 assert.deepEqual(x('a'),x('b'))
 assert.ok(score(x('a'),weights)>0)
})
const samples=[
 ['다음 달 달력에서 강의 날짜를 골라요','날짜 선택','월간 달력'],
 ['카페 대기 번호와 순번을 보여 줘','진행 표시','대기 순번'],
 ['저장 완료를 잠깐 알림으로 띄워줘','결과 알림','토스트'],
 ['중복 클릭을 막는 전송 버튼이 필요해','버튼 실행','로딩 버튼'],
 ['하단 메뉴로 주요 화면을 바로 오가고 싶어','화면 이동','하단 내비게이션'],
 ['아래에서 여러 개를 골라 한꺼번에 적용해줘','하단 선택','여러 개 선택 시트'],
 ['상품 목록에서 가격과 사진을 나란히 비교','목록 탐색','두 열 상품 격자'],
 ['제목을 눌러 상세 정보를 보여줘','상세 보기']
]
for(const [q,action,name] of samples)test(action+' 추천과 근거',()=>{
 const result=suggest(q)
 assert.equal(result?.action,action)
 if(name)assert.equal(result.items[0].name,name)
 assert.deepEqual(result,suggest(q.normalize('NFD')))
 assert.deepEqual(result,suggest('배경 이야기. '.repeat(900)+q))
 assert.ok(result.items.length>0&&result.items.length<=3)
 assert.equal(new Set(result.items.map(c=>c.id)).size,result.items.length)
 for(const {id,name,reason} of result.items){
  const item=entries.find(e=>e.id===id)
  assert.equal(item?.name,name)
  assert.ok(item.actions.includes(action))
  assert.ok([item.description,item.pro].includes(reason))
 }
})
test('범위 밖이거나 의도가 모호하면 추천 생략',()=>{
 for(const text of ['','앱이 필요해','배경색을 바꿔 줘','날짜 선택과 결과 알림','날짜는 선택하지 말고 넘어가 줘'])assert.equal(suggest(text),null)
})

test('거부하거나 없애려는 요소를 다시 추천하지 않음',()=>{
 for(const text of [
  '저장 버튼은 없애 줘','완료 알림은 끄고 싶어요','달력은 필요 없어요',
  '완료 알림만 꺼 주세요','하단 메뉴를 삭제하고 싶어',
  '하단 메뉴는 없애고 검색창을 추가해 줘','토스트는 보이지 않게 해 줘',
  '날짜를 고르는 건 빼고 바로 결제 버튼을 추가하고 싶어',
  '기차 좌석을 고르고 날짜는 바꾸지 않게 해 줘',
  '저장이 완료되면 아무 표시도 하지 말아 줘',
  '화면 이동은 싫어요. 신청 결과만 알려 주세요.'
 ])assert.equal(suggest(text),null,text)
})
test('이동 없는 알림과 중복 방지는 긍정적인 요구를 보존',()=>{
 for(const prefix of ['화면 이동 없이','새 화면으로 이동하지 않고','화면을 전환하지 말고']){
  const result=suggest(prefix+' 저장 성공을 잠깐 메시지로 알려줘')
  assert.equal(result?.action,'결과 알림')
  assert.equal(result.items[0].name,'토스트')
 }
 assert.equal(suggest('중복 클릭하지 않게 전송 버튼을 만들어 줘')?.items[0].name,'로딩 버튼')
})
test('변환 단계와 대기열의 일상 표현을 구분',()=>{
 for(const text of ['LP 음원 변환 상태를 한눈에 보고 싶어','세 단계 중 몇 단계인지 알려줘']){
  assert.equal(suggest(text)?.items[0].name,'단계 진행 표시')
 }
 assert.equal(suggest('업로드가 몇 퍼센트 끝났는지 보여줘')?.items[0].name,'진행 막대')
 assert.equal(suggest('대기줄에 내 앞에 몇 팀인지 알려줘')?.items[0].name,'대기 순번')
})
test('날짜 직접 입력은 숫자를 입력할 수 있는 후보만 제안',()=>{
 for(const text of ['정확한 날짜와 시간을 직접 입력하고 싶어','키보드로 날짜를 입력하고 싶어','날짜를 숫자로 입력해요']){
  const result=suggest(text)
  assert.deepEqual(result?.items.map(e=>e.name),['날짜 직접 입력'])
 }
 assert.equal(suggest('달력에서 날짜를 직접 골라요')?.items[0].name,'날짜 선택')
 assert.equal(suggest('달력에서 날짜를 고르고 이름은 직접 입력')?.items[0].name,'날짜 선택')
})
test('꾸미기만 요청하거나 뚜렷한 동작이 여럿이면 추천 보류',()=>{
 for(const text of [
  '저장 버튼의 크기만 키워 줘','일정을 내보내는 달력 아이콘을 크게 보여줘',
  '진행 표시를 넣고 나중에 완료 알림도 줘','목록을 누르면 상세 정보도 보고 달력에서 날짜를 고르게 해줘',
  '결제 버튼을 누르면 완료 메시지가 떠야 해'
 ])assert.equal(suggest(text),null,text)
})
