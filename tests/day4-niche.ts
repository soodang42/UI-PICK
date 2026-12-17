import test from 'node:test'
import assert from 'node:assert/strict'
import {registerHooks} from 'node:module'
import {createElement} from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
import {change,dispatch,nicheOf,read,start,tools,type Kind} from '../src/planning/nicheModel'

registerHooks({load(url,context,next){
  return /\.(webp|css)$/.test(url)?{shortCircuit:true,format:'module',source:'export default ""'}:next(url,context)
}})
const {makeProject}=await import('../src/data')
const {startDesign,readProject}=await import('../src/project/model')
const {localPlan}=await import('../src/planning/model')
const {buildPlanned}=await import('../src/planning/generate')
const {Niche,isNicheBlock}=await import('../src/planning/Niche')
const ideas:Record<Kind,string>={
  collection:'우표 수집품 관리',observation:'철새 탐조 관찰 일지',practice:'기타 연습',maintenance:'자전거 정비',
  care:'반려견 먹이 기록',inventory:'창고 재고 관리',craft:'뜨개질 도안',reading:'독서 노트'
}
for(const kind of Object.keys(ideas) as Kind[]){
  test('앱·웹 홈에만 주제별 빠른 조작이 있고 교체와 백업이 가능함 · '+kind,()=>{
    const project=startDesign(makeProject(ideas[kind]),'both')
    const p=buildPlanned(project,localPlan(project))
    const app=p.screens[0].elements.find(e=>isNicheBlock(p,e))
    const web=p.web!.pages[0].sections.find(s=>isNicheBlock(p,s.pattern))?.pattern
    assert.ok(app&&web)
    assert.equal(nicheOf(app),kind)
    assert.equal(nicheOf(web),kind)
    assert.equal(isNicheBlock(p,{...app,type:'pro-love'}),false)
    assert.ok(!p.screens.slice(1).some(s=>s.elements.some(e=>isNicheBlock(p,e))))
    const html=renderToStaticMarkup(createElement(Niche,{p,el:app,live:false}))
    assert.ok(html.includes(tools[kind].title)&&html.includes('<button')&&html.includes('<svg'))
    const saved=readProject(JSON.parse(JSON.stringify(p)))
    assert.equal(saved.screens[0].elements.filter(e=>isNicheBlock(saved,e)).length,1)
  })
}
test('단수·독서 목표를 넘지 않고 입출고 하한과 최소 재고를 별개로 관리함',()=>{
  for(const kind of ['craft','reading'] as const){
    const goal=change(start(kind),{type:'numbers',value:14,goal:15})
    const done=change(goal,{type:'step',by:1})
    assert.equal(done.value,15)
    assert.equal(change(done,{type:'step',by:1}),done)
    assert.equal(change(done,{type:'numbers',value:15,goal:9}),done)
    assert.equal(change(done,{type:'step',by:-1}).value,14)
  }
  const stock=change(start('inventory'),{type:'numbers',value:1,goal:4})
  const empty=change(stock,{type:'step',by:-1})
  assert.equal(empty.value,0)
  assert.equal(change(empty,{type:'step',by:-1}),empty)
  assert.equal(change(empty,{type:'step',by:1}).goal,4)
})
test('돌봄과 관찰 기록은 자정을 넘기면 개수만 초기화하고 점검 일정은 유지함',()=>{
  const now=new Date(2026,11,31,23,58),tomorrow=new Date(2027,0,1,0,5)
  const care=change(start('care',now),{type:'toggle',index:2},now)
  assert.equal(care.value,1)
  assert.deepEqual(change(care,{type:'newDay'},tomorrow).checked,[])
  const record=change(start('observation',now),{type:'observe',text:'참새'},now)
  const fresh=change(record,{type:'observe',text:'까치'},tomorrow)
  assert.equal(fresh.value,1)
  assert.equal(fresh.logs[1].time,'23:58')
  assert.equal(fresh.logs[0].day,'2027-01-01')
  const check=change(start('maintenance',now),{type:'due',text:'2027-02-12'},now)
  assert.equal(change(check,{type:'newDay'},tomorrow).due,'2027-02-12')
  assert.equal(change(check,{type:'due',text:'2025-02-01'},now),check)
})
test('메트로놈 속도와 박자 및 연습 시간 입력을 검증함',()=>{
  const initial=start('practice')
  const faster=change(initial,{type:'numbers',goal:6,value:208})
  assert.equal(faster.goal,6)
  assert.equal(change(faster,{type:'step',by:1}),faster)
  assert.equal(change(faster,{type:'numbers',goal:5,value:120}),faster)
  assert.equal(change(faster,{type:'numbers',goal:3,value:30}),faster)
  assert.match(change(faster,{type:'played',seconds:45}).logs[0].message,/45초/)
})
test('프로젝트끼리 수집 기록을 공유하지 않고 중복 추가를 막음',()=>{
  const before=read('first','collection')
  dispatch('first','collection',{type:'entry',text:'여름 한정 우표'})
  dispatch('first','collection',{type:'entry',text:'여름 한정 우표'})
  dispatch('first','collection',{type:'toggle',index:before.entries.length})
  assert.equal(read('first','collection').entries.length,before.entries.length+1)
  assert.equal(read('first','collection').value,before.value+1)
  assert.equal(read('other','collection').entries.length,before.entries.length)
})
