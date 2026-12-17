import assert from 'node:assert/strict'
import test from 'node:test'
import {registerHooks} from 'node:module'

registerHooks({load(url,context,next){
  return /\.(webp|css)$/.test(url)?{shortCircuit:true,format:'module',source:'export default ""'}:next(url,context)
}})
const {makeProject,ideas}=await import('../src/data')
const {generateFlow}=await import('../src/screens/flow')
const {startDesign,readBackup,readProject,storedProject,normalizeProject,linkWarnings}=await import('../src/project/model')
const {withTargets,sourceFields}=await import('../src/intake/model')

test('v1 → v2 마이그레이션 후 이름·순서를 바꿔도 동작과 상태·조건 번호를 유지한다',()=>{
  const before=makeProject('일상 기록')
  const value=readBackup(JSON.stringify({version:1,project:before}))
  assert.equal(value.id,before.id)
  assert.equal(value.schemaVersion,2)
  assert.equal(value.surface,'app')
  const after=normalizeProject({...value,screens:value.screens.map((s,i)=>({...s,name:'변경 '+i})).reverse()})
  for (const entry of value.graph!)assert.deepEqual(after.graph?.find(x=>x.id===entry.id),entry)
  assert.deepEqual(after.requirements,value.requirements)
  assert.deepEqual(readBackup(JSON.stringify({version:2,project:after})).graph,after.graph)
})
test('기존 시연판에서 선택 화면이 사라진 경우 유효한 화면으로 복귀한다',()=>{
  for(const text of Object.values(ideas)){
    const p=generateFlow(makeProject(text))
    const migrated=readProject({...p,selectedScreen:'gone'})
    assert.equal(migrated.selectedScreen,p.screens[0].id)
    assert.deepEqual(migrated.screens,p.screens)
  }
})
test('일부 연결을 아직 만들지 않은 초안은 살리고 설정에 경고를 제공한다',()=>{
  const p=makeProject('일상 기록')
  p.screens[0].elements.find(e=>e.action==='navigate')!.target='absent'
  assert.match(linkWarnings(readProject(p)).join(' '),/도착 화면/)
})
test('복원 시 중복 번호·허용되지 않은 역할 연결·잘못된 버전을 거부한다',()=>{
  const p=makeProject('일상 기록')
  const duplicate=structuredClone(p)
  duplicate.screens[1].elements[0].id=p.screens[0].elements[0].id
  assert.throws(()=>readProject(duplicate),/같은 요소/)
  const inconsistent=structuredClone(p)
  inconsistent.screens[1].roles=['admin']
  assert.throws(()=>readProject(inconsistent),/역할/)
  assert.throws(()=>readBackup('{"version":100}'))
  assert.throws(()=>readBackup('not JSON'))
})
test('웹 페이지·섹션 중복과 잘못된 링크·너비 설정을 거부한다',()=>{
  const original=startDesign(makeProject('기록 서비스'),'web')
  for(const change of [
    (w:typeof original.web)=>{w!.layouts.mobile.width=-50},
    (w:typeof original.web)=>{w!.pages[1].id=w!.pages[0].id},
    (w:typeof original.web)=>{w!.pages[1].sections[0].id=w!.pages[0].sections[0].id},
    (w:typeof original.web)=>{w!.pages[0].sections[0].target='unknown'}
  ]){
    const p=structuredClone(original)
    change(p.web)
    assert.throws(()=>readProject(p))
  }
})
test('원문을 한 번만 저장한 구형 압축 자료와 잠금 속성을 함께 복구한다',()=>{
  const source=sourceFields('원문',[{name:'문서.md',text:'파일 본문'}])
  const p=makeProject(source.idea)
  p.screens[0].elements[0].locked=true
  const copy=storedProject({...p,...source,idea:'',compactBrief:true})
  assert.equal(copy.idea,source.idea)
  assert.equal(copy.screens[0].elements[0].locked,true)
})
test('iOS·Android에서 이전에 보고 있던 화면과 웹 레이아웃이 독립적으로 남는다',()=>{
  const os=['iOS','Android'] as const
  const p=startDesign(withTargets(makeProject('기록'),[...os]),'both')
  const android=normalizeProject(withTargets(p,[...os],'Android'))
  const second=normalizeProject({...android,selectedScreen:p.screens[1].id})
  const ios=normalizeProject(withTargets(second,[...os],'iOS'))
  assert.equal(ios.selectedScreen,p.selectedScreen)
  assert.equal(ios.appViews?.Android?.screenId,p.screens[1].id)
  assert.deepEqual(ios.web,p.web)
  assert.deepEqual(ios.graph,p.graph)
})
