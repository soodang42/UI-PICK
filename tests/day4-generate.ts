import assert from 'node:assert/strict'
import test from 'node:test'
import {registerHooks} from 'node:module'
import type {Planning} from '../src/planning/types'

registerHooks({load(url,context,next){
  return /\.(webp|css)$/.test(url)?{shortCircuit:true,format:'module',source:'export default ""'}:next(url,context)
}})
const {makeProject}=await import('../src/data')
const {startDesign,readProject}=await import('../src/project/model')
const {localPlan,item,resolve}=await import('../src/planning/model')
const {buildPlanned}=await import('../src/planning/generate')
const {canVisit,canRun,previewPages}=await import('../src/planning/access')
const {describePattern}=await import('../src/library/registry')
const {routeMap}=await import('../src/routes/model')
const base=startDesign(makeProject('수영장 예약 앱'),'both')
const input=resolve(resolve(resolve(localPlan(base),'role','고객과 관리자 모두'),'approval','관리자 승인'),'auth','로그인 필수')

test('첫 문장과 AI 추출 결과를 합쳐도 예약은 한 번만 생성하고 제외 항목은 반영하지 않음',()=>{
  const plan:Planning={...input,items:[...input.items,item('feature','예약','ai'),item('feature','결제','file'),
    item('exclude','결제 제외','typed'),item('screen','채팅','ai','pending'),item('audience','고령층','answer')]}
  const p=buildPlanned(base,plan)
  const request=p.screens.filter(s=>s.elements.some(e=>e.action==='request'))
  assert.equal(request.length,1)
  assert.equal(request[0].elements.find(e=>e.action==='request')?.style?.size,undefined)
  assert.equal(p.screens.filter(s=>/결제|채팅/.test(s.name)).length,0)
  assert.equal(p.web!.pages.filter(s=>/결제|채팅/.test(s.name)).length,0)
  assert.ok(p.planning!.items[0].screenIds.includes(request[0].id))
  assert.equal(p.planning!.items.find(i=>i.source==='ai'&&i.text==='예약')?.screenIds.length,2)
  assert.ok(p.screens.some(s=>s.elements.some(e=>e.action==='approve')))
  for(const page of p.web!.pages)for(const section of page.sections){
    if(section.pattern)assert.ok(describePattern(section.pattern.type))
    if(section.target)assert.ok(p.web!.pages.some(t=>t.id===section.target&&t.roles?.some(id=>page.roles?.includes(id))))
  }
  assert.doesNotThrow(()=>readProject(JSON.parse(JSON.stringify(p))))
})
test('로그인 전후와 고객·관리자 경로 및 작업 권한',()=>{
  const p=buildPlanned(base,input)
  for(const id of ['admin','a'] as const){
    const pre=previewPages(p,p.screens,id)
    assert.equal(pre.length,1)
    assert.match(pre[0].name,/로그인/)
    const after=previewPages(p,p.web!.pages,id,true)
    assert.ok(after.length>1&&after.every(s=>!s.name.includes('로그인')&&s.roles?.includes(id)))
    assert.ok(p.graph!.filter(event=>after.some(page=>event.owner===page.id)).every(event=>event.roles.includes(id)))
  }
  const approval=p.screens.find(s=>s.elements.some(e=>e.action==='approve'))!
  assert.equal(canVisit(p,approval,'a'),false)
  assert.equal(canRun(p,{...approval,roles:['admin','a']},approval.elements.find(e=>e.action==='approve')!,'a'),false)
  assert.throws(()=>readProject({...p,web:{...p.web,pages:p.web!.pages.map(page=>({...page,roles:['root']}))}}))
})
test('재구성 시 잠금, 직접 추가한 요소, 사용자 순서를 보존하고 제외된 권한은 실행하지 않음',()=>{
  const old=buildPlanned(base,input)
  const edited=old.screens.find(s=>s.id.endsWith('a-home'))!
  edited.elements[0]={...edited.elements[0],label:'수영장 이용권',locked:true}
  edited.elements.splice(1,0,{id:'user-created',label:'개인 안내',type:'title',action:'none'})
  old.journey!.reverse()
  old.web!.pages[1].sections[0].title='직접 만든 웹 제목'
  const plan:Planning={...input,role:'customer',auth:'guest',items:[...input.items,item('feature','체온 측정','file'),item('environment','큰 글씨','typed')]}
  const p=buildPlanned(old,plan,true)
  assert.deepEqual(p.screens.find(s=>s.id===edited.id)?.elements.slice(0,2),edited.elements.slice(0,2))
  assert.equal(p.web!.pages[1].sections[0].title,'직접 만든 웹 제목')
  assert.deepEqual(p.journey?.filter(id=>old.journey!.includes(id)),old.journey?.filter(id=>!p.planning?.inactive?.includes(id)))
  assert.ok(p.screens.some(s=>s.name==='체온 측정'&&s.elements[0].style?.size===26))
  assert.equal(previewPages(p,p.screens,'admin').length,0)
  assert.equal(p.routeSettings?.auth.length,0)
  assert.doesNotThrow(()=>readProject(JSON.parse(JSON.stringify(p))))
})
test('관리자 전용 웹도 내부 호환 화면과 권한이 일치하고 정상적으로 복원됨',()=>{
  const p=buildPlanned(startDesign(base,'web'),{...input,role:'admin'})
  assert.ok(p.web!.pages.every(page=>page.roles?.join()==='admin'))
  assert.ok(!p.web!.pages.some(page=>page.id.endsWith('request')))
  assert.doesNotThrow(()=>readProject(JSON.parse(JSON.stringify(p))))
})
test('로그인 제외와 예약 기능을 분리하고 한 손 조작과 야외 사용을 반영함',()=>{
  const base=startDesign(makeProject('지역 수영장 예약 서비스. 고객은 로그인 없이 이번 주에 남는 시간을 찾아 날짜를 정하고 예약해요. 관리자는 신청을 확인하고 승인해요. 밝은 야외에서 한 손으로 쓸 수 있게 해 주세요.'),'both')
  const p=buildPlanned(base,localPlan(base))
  assert.equal(p.planning?.auth,'guest')
  assert.equal(p.planning?.role,'both')
  assert.ok(!p.screens.some(s=>s.id.endsWith('login')))
  const flat=p.screens.flatMap(s=>s.elements)
  assert.equal(flat.find(e=>e.action==='request')?.zone,'bottom')
  assert.equal(flat.find(e=>e.action==='request')?.style?.height,52)
  assert.ok(flat.some(e=>e.type==='pro-dates')&&flat.some(e=>e.type==='pro-slots'))
  assert.ok(flat.some(e=>e.action==='approve'))
  assert.equal(p.design.accent,'#103776')
  assert.ok(p.graph?.some(e=>e.owner==='plan-web-admin-admin'&&e.action==='approve'&&e.roles.join()==='admin'))
  for(const area of ['app','web'] as const)for(const role of ['a','admin'] as const)
    assert.deepEqual(routeMap(p,area,role,true).issues,[],area+' '+role)
  assert.doesNotThrow(()=>readProject(JSON.parse(JSON.stringify(p))))
})
