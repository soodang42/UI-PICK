import test from 'node:test'
import assert from 'node:assert/strict'
import {registerHooks} from 'node:module'
registerHooks({load(url,context,next){return /\.(css|webp)$/.test(url)?{shortCircuit:true,format:'module',source:'export default ""'}:next(url,context)}})
const {makeProject}=await import('../src/data')
const {startDesign,readProject}=await import('../src/project/model')
const {localComposition}=await import('../src/composed/local')
const {buildComposition}=await import('../src/composed/generate')
const {targets,stamp,validEdits,applyEdits,copyEdited}=await import('../src/edits/model')
const make=()=>{
 const p=startDesign(makeProject('도자기 소성 일정을 기록하고 사진과 비교하는 앱'),'both')
 p.screens[0].elements[0].locked=true
 return p
}
test('AI 수정은 명시한 임시 번호와 속성·값만 허용하고 대상·동작·코드·중복을 거부한다',()=>{
 const p=make(),scope=targets(p,'app',p.screens[0].id).filter(t=>!t.locked).slice(0,1)
 const id=scope[0].alias,text='글자 크기를 18px로, 글자색을 #123a7c로 바꿔 줘.'
 assert.ok(validEdits([{target_id:id,property:'size',value:'18'}],scope,['size'],text))
 assert.ok(validEdits([{target_id:id,property:'color',value:'#123A7C'}],scope,['color'],text))
 for(const edit of [
  {target_id:'other',property:'size',value:'18'},
  {target_id:id,property:'action',value:'cancel'},
  {target_id:id,property:'size',value:'30'},
  {target_id:id,property:'size',value:'18px'},
  {target_id:id,property:'size',value:'NaN'},
  {target_id:id,property:'color',value:'#000000'},
  {target_id:id,property:'bg',value:'url(script)'},
 ])assert.equal(validEdits([edit],scope,['size','color'],text),false)
 const edit={target_id:id,property:'size' as const,value:'18'}
 assert.equal(validEdits([edit,edit],scope,['size'],text),false)
 assert.equal(validEdits([edit],[{...scope[0],locked:true}],['size'],text),false)
})
test('사용자가 고른 변경만 적용하고 원문·입력·잠금·연결·다른 화면을 보존한다',()=>{
 const p=make(),before=structuredClone(p),owner=p.screens[0].id,scope=targets(p,'app',owner).filter(t=>!t.locked).slice(0,1)
 const text='글자 크기를 18px로 바꿔 줘.',edit={target_id:scope[0].alias,property:'size' as const,value:'18'}
 const next=applyEdits(p,stamp(p),scope,['size'],text,[edit])!
 assert.ok(next)
 assert.equal(next.screens[0].elements.find(e=>e.id===scope[0].id)?.style?.size,18)
 assert.deepEqual(next.web,p.web)
 assert.deepEqual(next.screens[0].elements[0],p.screens[0].elements[0])
 for(const old of p.screens[0].elements){
  const value=next.screens[0].elements.find(e=>e.id===old.id)!
  assert.equal(value.label,old.label);assert.equal(value.action,old.action);assert.equal(value.target,old.target)
 }
 assert.deepEqual(next.screens.slice(1),p.screens.slice(1))
 assert.deepEqual(p,before)
})
test('대기 중 원본 값·잠금·역할이 바뀌면 늦은 응답과 미리보기 적용을 모두 막는다',()=>{
 const p=make(),snapshot=stamp(p),owner=p.screens[0].id,scope=targets(p,'app',owner).filter(t=>!t.locked).slice(0,1)
 const edit={target_id:scope[0].alias,property:'size' as const,value:'18'},text='글자 18px'
 for(const change of ['style','lock','role','delete']){
  const next=structuredClone(p),el=next.screens[0].elements.find(e=>e.id===scope[0].id)!
  if(change==='style')el.style={size:22}
  if(change==='lock')el.locked=true
  if(change==='role')next.screens[0].roles=['admin']
  if(change==='delete')next.screens[0].elements=next.screens[0].elements.filter(e=>e.id!==el.id)
  assert.equal(applyEdits(next,snapshot,scope,['size'],text,[edit]),undefined)
 }
})
test('웹은 렌더러가 지원하는 속성만 수정하고 새 값으로 백업·복원을 할 수 있다',()=>{
 const p=buildComposition(startDesign(makeProject('도자기 사진과 소성 기록을 비교'),'both'),{design:localComposition('도자기 사진과 소성 기록을 비교','both'),index:0,origin:'local'})
 const owner=p.web!.pages[0].id,scope=targets(p,'web',owner).slice(0,1)
 assert.deepEqual(scope[0].allowed,['size','color','bg'])
 const text='글자 크기를 18px, 배경색 #f1f2f3으로 바꿔 줘.'
 const edits=[{target_id:scope[0].alias,property:'size' as const,value:'18'},{target_id:scope[0].alias,property:'bg' as const,value:'#f1f2f3'}]
 const next=applyEdits(p,stamp(p),scope,['size','bg'],text,edits)!
 assert.equal(next.web!.pages[0].sections[0].pattern?.style?.size,18)
 assert.deepEqual(next.screens,p.screens)
 assert.doesNotThrow(()=>readProject(JSON.parse(JSON.stringify(next))))
 assert.equal(validEdits([{target_id:scope[0].alias,property:'x',value:'12'}],scope,['x'],'가로 12px'),false)
})
test('복사본 수정은 프로젝트 번호와 이력을 분리하고 원본 데이터와 기록을 유지한다',()=>{
 const p=make(),before=structuredClone(p),copy=copyEdited(p)
 assert.notEqual(copy.id,p.id);assert.deepEqual(copy.history,[])
 copy.screens[0].elements[0].label='복사본에서만 수정'
 copy.plan.features.push('새 기능')
 assert.deepEqual(p,before)
})
