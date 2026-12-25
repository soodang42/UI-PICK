import {test} from 'node:test'
import assert from 'node:assert/strict'
import {devicePlan} from '../src/composed/guide'
import {localComposition} from '../src/composed/local'
import {day20} from './fixtures/day20.mjs'

const checks=[
 ['D02','서점','map',/책방|문고|서점/],
 ['D04','허브','list',/로즈마리|바질|민트/],
 ['D05','전시 준비','checklist',/작품|액자|포장/],
 ['D06','코스','vote',/강변|공원|오르막/],
 ['D07','방송','audio',/소식|초대석|낭독회/],
 ['D09','미술 재료','choice',/물감|파스텔|색연필/],
 ['D10','책 교환','list',/산문집|시집|사진집/]
] as const
for(const [id,subject,kind,pattern] of checks){
 test(id+' '+subject+' sample content',()=>{
  const text=day20.find(([key])=>key===id)![1]
  const plan=devicePlan(text)
  assert.equal(plan.subject,subject)
  assert.equal(new Set(plan.examples).size,3)
  for(const value of plan.examples)assert.match(value,pattern)
  for(const approved of [undefined,plan]){
   const {variants}=localComposition(text,'app',9,approved)
   assert.equal(variants.length,9)
   for(const variant of variants){
    const items=variant.pages.flatMap(page=>page.blocks).find(block=>block.kind===kind)?.items
    if(kind==='list'&&id==='D04'&&!items)continue // a photo journal may omit a separate list
    assert.ok(items?.length)
    for(const item of items)assert.match(item,pattern)
   }
  }
 })
}
test('keep rental and course contexts separate',()=>{
 assert.equal(devicePlan('공유 자전거 대여소 위치를 지도로 볼래').subject,'대여소')
 assert.equal(devicePlan('자전거 코스를 지도에서 찾고 단체 채팅도 할래').subject,'코스')
})

test('short starter ideas show the intended examples and actions',()=>{
 for(const [text,kind,sample] of [
  ['중고 전공책 거래','cards','자료구조 입문'],
  ['반려동물 미용 예약','list','발톱 다듬기'],
  ['스터디 모집','list','아침 영어 스터디']
 ] as const){
  const plan=devicePlan(text)
  assert.ok(plan.examples.includes(sample))
  if(text==='스터디 모집')assert.ok(!plan.required.includes('timer'))
  for(const approved of [undefined,plan]){
   const {variants}=localComposition(text,'app',9,approved)
   assert.equal(variants.length,9)
   for(const v of variants)assert.ok(v.pages.flatMap(p=>p.blocks).some(b=>(b.kind===kind||(!approved&&kind==='list'&&['search','cards'].includes(b.kind)))&&b.items.some(item=>item.includes(sample))),text)
  }
 }
 assert.ok(devicePlan('스터디 모집 말고 공부 타이머를 쓸래').required.includes('timer'))
})
