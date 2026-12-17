import test from 'node:test'
import assert from 'node:assert/strict'
import {registerHooks} from 'node:module'
import {readFileSync} from 'node:fs'
import type {Project,Surface} from '../src/types'
registerHooks({load(url,context,next){
 return /\.(webp|css)$/.test(url)?{shortCircuit:true,format:'module',source:'export default ""'}:next(url,context)
}})
const {makeProject}=await import('../src/data')
const {startDesign,storedProject}=await import('../src/project/model')
const {generateFlow}=await import('../src/screens/flow')
const {quickDesign,newPlan,upgradeKind}=await import('../src/planning/creation')
const {localPlan}=await import('../src/planning/model')
const {buildPlanned}=await import('../src/planning/generate')
const {applyName,oldPlaceholder}=await import('../src/intake/names')
const {parseAvatar}=await import('../src/character/model')
const {routeMap}=await import('../src/routes/model')
const {forSharing}=await import('../src/export/privacy')
const draft=(text:string,surface:Surface='app')=>{
 const p=makeProject(text)
 return startDesign(surface==='web'?p:generateFlow(p),surface)
}
const reopen=(p:Project)=>storedProject(JSON.parse(JSON.stringify(p)))
const quest='매일 게임처럼 할 일을 완료하고 레벨업하는 미션 플래너'
test('참고 앱별 화면 연결 회귀 검사 · 학습에 노출된 이름이므로 정확도 평가로 쓰지 않는다',()=>{
 const refs:{label:string;text:string}[]=JSON.parse(readFileSync('learning/references.json','utf8'))
 assert.equal(refs.length,34)
 for(const row of refs)for(const surface of ['app','web','both'] as const){
  const brand=row.text.split(' · ')[0]
  const p=reopen(quickDesign(draft(brand+' 같은 앱을 만들어 줘',surface)))
  assert.ok(!p.name.includes('같은')&&!p.name.includes(brand),brand)
  assert.ok(p.planning?.intent===row.label||(p.planning?.intent==='recipe'&&row.label==='meal'),brand+' '+p.planning?.intent)
  for(const area of ['app','web'] as const)if(area===surface||surface==='both'){
   const screens=area==='app'?p.screens:p.web!.pages
   assert.ok(screens.length>=3,brand+' '+area)
   assert.deepEqual(routeMap(p,area,'a',true).issues,[],brand+' '+area)
  }
 }
})
test('참고 서비스와 직접 지정한 이름, 사용자 편집은 구분한다',()=>{
 const before=draft('배달의 민족 같은 앱을 만들고 싶어')
 assert.equal(before.name,'한끼온')
 assert.ok(oldPlaceholder({...before,name:'배달의 민족 같은'}))
 assert.equal(draft('배달의 민족 같은 앱. 앱 이름은 소반으로 해줘').name,'소반')
 const splash=before.screens.find(s=>s.id==='app-splash')!
 splash.elements[0].locked=true
 const after=applyName(before,'밥도착')
 assert.equal(after.screens.find(s=>s.id==='app-splash')!.elements[0].label,'한끼온')
 assert.equal(after.screens.find(s=>s.id==='app-feed')!.elements[0].label,'밥도착')
})
test('사용자가 지정한 분야는 자동 분류보다 우선하고 원래 조건은 남는다',()=>{
 const p=draft('작은 소품을 모으는 수집품 관리 앱','both')
 const plan=localPlan(p)
 const x=newPlan(p,{...plan,manualIntent:'practice'})
 assert.equal(x.planning?.intent,'practice')
 assert.equal(x.source,'직접 선택 · 악기 연습')
 assert.ok(x.screens[0].elements.some(e=>e.tag?.includes('|practice|')))
 assert.equal(x.idea,p.idea)
 assert.equal(reopen(x).planning?.manualIntent,'practice')
 assert.equal(newPlan(p,plan).planning?.intent,'collection')
})
test('미션 플래너는 실행 가능한 네 화면과 사용자 수정, 앱·웹 백업을 유지한다',()=>{
 const p=quickDesign(draft(quest,'both'))
 assert.equal(p.name,'하루퀘스트')
 assert.equal(upgradeKind(p),undefined)
 assert.equal(p.screens.length,4)
 assert.equal(p.web?.pages.length,4)
 p.screens[0].elements[0].label='내 캐릭터'
 p.web!.pages[0].sections[0].locked=true
 const again=reopen(buildPlanned(p,p.planning!,true))
 assert.equal(again.screens[0].elements[0].label,'내 캐릭터')
 assert.equal(again.web?.pages[0].sections[0].locked,true)
 assert.equal(again.screens.length,4)
 assert.equal(again.web?.pages.length,4)
 for(const area of ['app','web'] as const)assert.deepEqual(routeMap(again,area,'a',true).issues,[])
})
test('AI 화면별 추가 조작, 색과 캐릭터, 원문 생략 내보내기',()=>{
 const p=draft('마법사 모자를 쓴 토끼 캐릭터가 있는 작은 연구 노트','both')
 const avatar=parseAvatar('보라색 토끼 캐릭터, 노란 왕관을 쓴 채 윙크')
 assert.equal(avatar.kind,'rabbit')
 assert.notEqual(avatar.color,avatar.accent)
 assert.equal(avatar.accessory,'crown')
 assert.equal(avatar.mood,'wink')
 const plan=localPlan(p)
 const screens=['새 실험','관찰 자료','연구원에게 공유'].map((title,i)=>({title,description:'자료를 정리해 보세요.',role:'customer' as const,
  action:title+' 열기',pattern:['text-field','file-upload','list'][i],components:[{pattern:'toggle-switch',label:'협업 허용'}]}))
 const built=reopen(newPlan(p,{...plan,model:'test',blueprint:{name:'실험실',accent:'#426C85',avatar,screens}}))
 assert.equal(built.name,'실험실')
 assert.equal(built.design.accent,'#426C85')
 assert.equal(built.avatar?.kind,'rabbit')
 assert.ok(built.screens.some(s=>s.elements.some(e=>e.label==='협업 허용')))
 assert.equal(forSharing(built,false,new Set()).planning?.blueprint,undefined)
})
