import test from 'node:test'
import assert from 'node:assert/strict'
import {registerHooks} from 'node:module'
import {generated,validDesign,type Design,type Variant} from '../src/composed/schema'
registerHooks({load(url,context,next){
 return /\.(webp|css)$/.test(url)?{shortCircuit:true,format:'module',source:'export default ""'}:next(url,context)
}})
const {makeProject}=await import('../src/data')
const {buildComposition}=await import('../src/composed/generate')
const {readProject,startDesign}=await import('../src/project/model')

function example():Design{
 const variant:Variant={title:'별의 동선',reason:'자리별 밝기를 비교해요.',nav:'rail',accent:'#fecc88',ink:'#f8f2ee',bg:'#120f28',font:'mono',round:5,
 pages:[{name:'관측소',blocks:[
  {kind:'scene',label:'고도별 관측 위치',items:['15|45|40|20|#35598F|oval|북쪽 관측석'],span:'half'},
  {kind:'choice',label:'관측 대상',items:['수성','목성'],span:'half'},
  {kind:'button',label:'시야 기록하기',items:['별노트'],span:'full'}]},
  {name:'별노트',blocks:[{kind:'field',label:'밝기와 방향',items:['관측한 내용을 적어요'],span:'full'}]}]}
 return {name:'밤눈',variants:[variant,{...variant,title:'한밤',nav:'bar',pages:[...variant.pages].reverse()},
  {...variant,title:'관측 일기',nav:'tabs',pages:[{...variant.pages[0],blocks:[...variant.pages[0].blocks].reverse()},variant.pages[1]]}]}
}
test('an unfamiliar scene and button targets come from the returned pages, including on reload',()=>{
 const design=example()
 assert.ok(validDesign(design))
 for(const surface of ['web','app','both'] as const){
  const p=startDesign(makeProject('천문대 관측 자리와 별의 이동을 기록하고 싶어'),surface)
  const built=buildComposition(p,{design,index:0,origin:'ai',model:'test-provider'})
  const reread=readProject(JSON.parse(JSON.stringify(built)))
  assert.equal(reread.name,'밤눈')
  const first=reread.screens[0]
  assert.equal(generated(first.elements[0])?.items[0],'15|45|40|20|#35598F|oval|북쪽 관측석')
  assert.equal(first.elements[2].target,reread.screens[1].id)
  assert.equal(reread.composed?.origin,'ai')
  if(surface!=='app')assert.equal(reread.web!.pages[0].sections[2].target,reread.web!.pages[1].id)
  assert.equal(buildComposition(p,{design,index:1,origin:'ai'}).screens[0].name,'별노트')
 }
})
test('invalid shapes and unrecognized pages never become interactive',()=>{
 for(const value of ['0|0|99|999|#faaaaa|oval|A','0|0|10|10|red|oval|B','0|0|10|10|#112233|script|C']){
  const design=example()
  design.variants[0].pages[0].blocks[0].items=[value]
  assert.equal(validDesign(design),false)
 }
 const bad=example()
 bad.variants[0].pages[0].blocks[2].items=['없는 화면']
 assert.equal(validDesign(bad),false)
})
test('app transfer preserves visible control names and drops the old label, full brief and edit history',async()=>{
 const {appData}=await import('../src/export/package')
 const request='관측 대상 또는 시야 기록하기를 포함해줘. 비공개 메모 EXTRA-369'
 const p=buildComposition(startDesign(makeProject(request),'app'),{design:example(),index:0,origin:'ai'})
 const page=p.screens[0]
 const field=page.elements.find(e=>e.label==='관측 대상')!
 assert.ok(field)
 const change=page.elements.find(e=>e.label==='시야 기록하기')!
 change.label='기록 남기기'
 const out=appData(p)
 const packed=JSON.stringify(out)
 assert.match(packed,/관측 대상/)
 assert.match(packed,/기록 남기기/)
 assert.doesNotMatch(packed,/시야 기록하기|EXTRA-369/)
 assert.equal(out.screens[0].elements.find(e=>e.id===field.id)?.label,'관측 대상')
 assert.equal(change.block?.label,'시야 기록하기')
 assert.ok(!out.attachments?.length&&!out.history.length)
})
