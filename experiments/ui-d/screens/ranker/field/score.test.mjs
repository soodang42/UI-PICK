import test from 'node:test'
import assert from 'node:assert/strict'
import {checkInput,match,summary} from './score.mjs'

const groups=(...all)=>all.map(keys=>({items:keys.map(key=>({key}))}))

test('한 그룹은 두 정답을 동시에 맞힐 수 없다',()=>{
 const result=match(['x','y'],groups(['y','x']))
 assert.equal(result.hits,1)
 assert.equal(result.pass,false)
})
test('앞에서 고른 그룹을 바꾸면 모두 맞는 경우를 찾는다',()=>{
 const result=match(['x','y'],groups(['x','y'],['x']))
 assert.deepEqual(result.matches,[{key:'x',group:2,rank:1},{key:'y',group:1,rank:2}])
 assert.equal(result.pass,true)
})
test('세 번째 후보까지 인정하고 네 번째는 제외한다',()=>{
 const result=match(['x','y'],groups(['a','b','x'],['a','b','c','y']))
 assert.equal(result.hits,1)
 assert.equal(result.matches[0].rank,3)
 assert.equal(result.matches[1].rank,null)
 assert.deepEqual(result.extra,[2])
 assert.equal(result.pass,false)
})
test('모두 맞혀도 추가 그룹이 남으면 실패로 기록한다',()=>{
 const expected=['x','y'].map(key=>({key,name:key}))
 const row={expected,...match(['x','y'],groups(['x'],['y'],['z']))}
 assert.equal(row.hits,2)
 assert.equal(row.pass,false)
 const another={expected,...match(['x','y'],groups(['x']))}
 const totals=summary([row,another])
 assert.deepEqual(totals,{sentences:2,passed:0,matched:3,expected:4,extraGroups:1,
  features:{x:{name:'x',expected:2,matched:2},y:{name:'y',expected:2,matched:1}}})
})
test('빈 요청, 같은 기능 두 번, 이미 본 문장은 제출할 수 없다',()=>{
 const items=['a','b'],query='서로 다른 두 기능'
 assert.ok(checkInput('  ',items,[]))
 assert.ok(checkInput(query,['a','a'],[]))
 assert.ok(checkInput('서로다른두기능!'.normalize('NFD'),items,[{query}]))
 assert.equal(checkInput(query,items,[]),'')
})
