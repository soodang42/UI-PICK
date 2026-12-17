import assert from 'node:assert/strict'
import test from 'node:test'
import {registerHooks} from 'node:module'
import {readFileSync} from 'node:fs'
import type {Planning} from '../src/planning/types'
import {actionIds,hasTool,recommendLayout,tagFor,toolFrom} from '../src/open/design'
registerHooks({load(url,context,next){
 return /\.(webp|css)$/.test(url)?{shortCircuit:true,format:'module',source:'export default ""'}:next(url,context)
}})
const {makeProject}=await import('../src/data')
const {startDesign,readProject}=await import('../src/project/model')
const {generateFlow}=await import('../src/screens/flow')
const {newPlan,quickDesign,replan}=await import('../src/planning/creation')
const {localPlan,isPlanning,item}=await import('../src/planning/model')
const {routeMap}=await import('../src/routes/model')
const {forSharing}=await import('../src/export/privacy')
const base=(text:string)=>startDesign(generateFlow(makeProject(text)),'both')
const planned=(text:string,params:Partial<Planning>={})=>{
 const p=base(text)
 return newPlan(p,{...localPlan(p),...params})
}
test('공개 앱명 매칭과 직접 쓴 동작으로 만든 화면은 편집용 요소와 양쪽 경로를 유지한다',()=>{
 for(const [text,tool] of [['Organic Maps 같은 앱','map'],['AntennaPod처럼 써보고 싶어','play'],['Transportr','schedule'],['NewPipe 같은 서비스','play']]){
  const p=quickDesign(base(text))
  assert.equal(p.planning?.composition?.origin,'catalog',text)
  assert.ok(!p.name.includes(text.split(' ')[0]))
  assert.ok(p.screens.some(s=>s.elements.some(e=>toolFrom(e)===tool)),text)
  assert.ok(p.web!.pages.some(s=>s.sections.some(e=>toolFrom(e.pattern)===tool)),text)
  for(const surface of ['app','web'] as const)assert.deepEqual(routeMap(p,surface,'a',true).issues,[])
 }
})
test('처음 듣는 이름만 받으면 용도를 단정하지 않고, 직접 선택한 주제와 순서를 우선한다',()=>{
 const text='네오리푸라 같은 앱'
 assert.equal(planned(text).planning?.composition?.origin,'suggestion')
 const p=planned(text,{customActions:['timer','vote'],customTopic:'도예 모임',layoutChoice:'cover'})
 assert.equal(p.planning?.composition?.topic,'도예 모임')
 assert.deepEqual(p.screens.map(s=>s.name),['홈','타이머','의견 투표'])
 assert.equal(p.planning?.composition?.explicit,'cover')
 assert.doesNotThrow(()=>readProject(JSON.parse(JSON.stringify(p))))
 const copy=forSharing(p,false,new Set())
 assert.equal(copy.planning?.composition?.explicit,'cover')
 assert.equal(copy.idea,'')
 assert.equal(copy.planning?.customTopic,undefined)
 assert.ok(isPlanning(p.planning))
 assert.ok(!isPlanning({...p.planning,composition:{...p.planning?.composition,actions:['unknown']}}))
})
test('명시적으로 뺀 기능은 추천으로 되살리지 않는다',()=>{
 for(const text of ['소리 크기를 기록하고 공유는 빼줘','공유 없이 소리를 기록하고 변화 추이를 보는 앱','소리를 측정하고 기록해요. 공유 제외']){
  const open=planned(text,{manualIntent:'compose'}).planning?.composition
  assert.ok(open?.actions.includes('record'),text)
  assert.ok(!open.actions.includes('share'),text)
 }
 assert.ok(planned('실험 기록을 남기고 점검 항목을 빠짐없이 체크하는 앱').planning?.composition?.actions.includes('checklist'))
})
test('신규 동작을 추가할 때 편집한 화면과 잠금을 보존하고 교체한 위젯은 원래 동작을 끈다',()=>{
 const p=planned('연료량을 기록하고 그래프로 보기')
 const e=p.screens[0].elements[0]
 e.label='내 로고'
 e.locked=true
 const next=replan(p,{...p.planning!,items:[...p.planning!.items,item('feature','타이머','typed')]})
 assert.ok(next.screens.some(s=>s.id.endsWith('tool_timer')))
 assert.equal(next.screens[0].elements[0].label,'내 로고')
 assert.equal(next.screens[0].elements[0].locked,true)
 for(const id of actionIds){
  const tag=tagFor(id),type=tag.split('|')[1]
  assert.equal(toolFrom({tag,type,action:'demo'}),hasTool(id)?id:undefined)
  assert.equal(toolFrom({tag,type:'modal',action:'demo'}),undefined)
 }
})
test('배치 학습 및 검증은 원문과 분리된 가중치만 쓰고 세 가지 배치를 지원한다',()=>{
 const report=JSON.parse(readFileSync('learning/layout/evaluation.json','utf8'))
 assert.equal(report.train.count,15548)
 assert.equal(report.test.count,4217)
 assert.deepEqual(new Set([recommendLayout(['record']),recommendLayout(['capture','share']),recommendLayout(['search','compare','review'])]),new Set(['panel','cover','list']))
})
