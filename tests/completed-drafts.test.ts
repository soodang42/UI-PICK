import test from 'node:test'
import assert from 'node:assert/strict'
import {validComposition,validDesign,type Composition,type Variant} from '../src/composed/schema'

function gallery(count:number):Composition{
 const screens=[{name:'시작',goal:'열기'},{name:'편집',goal:'작성'}]
 const variants=Array.from({length:count},(_,i):Variant=>({
  title:'구성 '+i,reason:'바로 시작',bg:'#ffffff',ink:'#202020',accent:'#0a1b2c',
  font:'sans',nav:'tabs',round:8,
  pages:screens.map(({name})=>({name,blocks:[{kind:'text',label:name,items:[],span:'full'}]}))
 }))
 return {design:{name:'기록',variants},origin:'ai',prompt:'글쓰기 앱',index:count-1,
  outline:{name:'기록',bindings:'',directions:['A','B','C'],screens}}
}

test('완성된 독립 시안 1~2개는 선택 후 다시 열 수 있고 기본 일괄 제작은 여전히 3개가 필요하다',()=>{
 for(const count of [1,2]){
  const draft=gallery(count)
  assert.equal(validComposition(JSON.parse(JSON.stringify(draft))),true)
  assert.equal(validDesign(draft.design),false)
  for(const override of [{index:count},{origin:'local'},{outline:undefined},{prompt:''}]){
   assert.equal(validComposition({...draft,...override}),false)
  }
 }
 for(const count of [3,6,9])assert.ok(validComposition({...gallery(count),outline:undefined}))
})

test('일부 화면 누락, 순서 변경, 잘못된 연결이 있는 시안은 선택하지 못한다',()=>{
 for(const count of [1,2]){
  const draft=gallery(count)
  const pages=draft.design.variants[0].pages
  pages.reverse()
  assert.equal(validComposition(draft),false)
  pages.reverse()
  pages[0].blocks.push({kind:'button',label:'다음',items:['없는 화면'],span:'full'})
  assert.equal(validComposition(draft),false)
  pages[0].blocks.pop()
  pages.pop()
  assert.equal(validComposition(draft),false)
 }
})
