import assert from 'node:assert/strict'
import test from 'node:test'
import {aggregate,report} from './aggregate.mjs'
import {aggregateRanks} from './aggregate-core.mjs'
import {match,summary} from './score.mjs'

const at='2026-12-22T00:00:00.000Z',version='012345abcdef'
const timer={key:'timer',name:'타이머',kind:'native'}
const month={key:'ui:pro-month',name:'월간 달력',kind:'ui'}
const note={key:'note',name:'메모',kind:'native'}
function row(id,query,items,expected=[timer,month]){
 const groups=items.map(list=>({text:query,action:'기능',items:list.map(({key,name})=>({key,name,reason:'추천'}))}))
 return {id,version,at,query,groups,expected,...match(expected.map(e=>e.key),groups)}
}
function file(...records){
 return {format:'ui-pick-field-1',topK:3,at,records,counts:summary(records)}
}
const team=()=>[
 file(row('1','테스트 첫 문장',[[timer,month],[timer]])),
 file(row('2','테스트 둘째 문장',[[timer],[month],[note]])),
 file(row('3','테스트 셋째 문장',[]))
]

test('실패와 추천 없음도 포함해 다시 채점하고 원문과 파일 이름은 출력하지 않는다',()=>{
 const files=team()
 assert.deepEqual(aggregate(files),{version,duplicates:0,sentences:3,passed:1,expected:6,matched:4,extraGroups:1})
 const rendered=report(['수진','서현','정민'],()=>'\uFEFF'+JSON.stringify(files.shift()))
 assert.match(rendered,/1 \/ 3 \(33.3%\)/)
 assert.match(rendered,/4 \/ 6 \(66.7%\)/)
 assert.doesNotMatch(rendered,/수진|서현|정민|테스트/)
})

test('공백과 표기, 정답 선택 순서가 달라도 같은 요청은 한 번만 집계한다',()=>{
 const files=team()
 files[2]=file(row('3','테스트 첫문장 !'.normalize('NFD'),[[timer,month],[timer]],[month,timer]))
 assert.deepEqual(aggregate(files),{version,duplicates:1,sentences:2,passed:1,expected:4,matched:4,extraGroups:1})
})

test('같은 요청에 다른 정답 또는 다른 추천 결과가 있으면 임의로 고르지 않는다',()=>{
 const files=team()
 files[2]=file(row('3','테스트 첫문장',[[timer,month],[timer]],[timer,note]))
 assert.throws(()=>aggregate(files),/같은 요청/)
 files[2]=file(row('3','테스트 첫문장',[]))
 assert.throws(()=>aggregate(files),/같은 요청/)
})

test('기록 ID 중복, 버전 혼합, 손상된 기록 및 조작된 점수를 거부한다',()=>{
 for(const edit of [
  row=>{row.id='1'},
  row=>{row.version='cba987654321'},
  row=>{row.hits=0},
  row=>{row.pass=true},
  row=>{row.matches[0].group=2},
  row=>{row.extra=[]},
  row=>{row.expected=[month,month]},
  row=>{row.expected=[month,{...timer,key:'constructor'}]},
  row=>{row.groups[0].items=[]},
  row=>{row.groups[0].items=[timer,month,note,{...timer,key:'another'}]},
  row=>{row.query='   '},
  row=>{row.at='invalid'}
 ]){
  const files=team()
  edit(files[1].records[0])
  assert.throws(()=>aggregate(files),/2번 파일 1번째 기록/)
 }
})

test('파일 개수, 빈 파일, 형식, 합계 검증 및 잘못된 JSON의 원문 보호',()=>{
 const files=team()
 assert.throws(()=>aggregate(files.slice(0,2)),/3개/)
 for(const patch of [{records:[]},{counts:{}},{topK:9},{format:'other'},null]){
  const replacement=patch?{...files[0],...patch}:null
  assert.throws(()=>aggregate([replacement,...files.slice(1)]),/1번 파일/)
 }
 assert.throws(()=>report(['a','b','c'],()=>'{"query":"테스트 원문"'),e=>
  e.message.includes('1번 파일')&&!e.message.includes('테스트 원문'))
})

test('첫 후보만 재채점해 2위와 3위에서 맞힌 문장을 구분하고 기존 집계 형식을 유지한다',()=>{
 const files=team()
 files[2]=file(row('3','테스트 셋째 문장',[[note,timer,month],[timer]]))
 const result=aggregateRanks(files)
 assert.equal(result.firstPassed,0)
 assert.equal(result.counts.passed,2)
 assert.deepEqual(result.counts,aggregate(files))
 assert.equal('firstPassed' in result.counts,false)
})

test('첫 후보 통과도 추가 그룹은 실패이며 중복 요청을 제외한다',()=>{
 const files=team()
 // These first choices match. A top-three assignment may still use two
 // second choices, so filtering the saved rank-three matches is incorrect.
 files[0]=file(row('1','새 문장',[[timer,month],[month,timer]],[timer,month]))
 files[2]=file(row('3','새문장!',[[timer,month],[month,timer]],[month,timer]))
 const {firstPassed,counts}=aggregateRanks(files)
 assert.equal(firstPassed,1)
 assert.equal(counts.duplicates,1)
 assert.equal(counts.passed,1)
 assert.equal(counts.sentences,2)
})
