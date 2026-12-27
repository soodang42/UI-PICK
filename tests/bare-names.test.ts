import test from 'node:test'
import assert from 'node:assert/strict'
import {localComposition} from '../src/composed/local'
import {devicePlan,finish} from '../src/composed/guide'
import {addedTo,askedOf} from '../src/composed/brief'
import {logFor} from '../src/composed/logs'

const homes=(text:string)=>{
 const plan=devicePlan(text)
 return [localComposition(text,'app',3),finish(text,plan,localComposition(text,'app',3,plan)).design].map(d=>d.variants.map(v=>v.pages[0].blocks.flatMap(b=>b.part?[b.part.view as string]:[])))
}
test('a bare name opens on what people do there, with and without a plan',()=>{
 for(const [text,view] of [['꽃집 앱',/hero|market|grid/],['병원 앱',/dates|choices|strip|ticket/],['세탁소 앱',/dates|choices|strip|ticket/],['부동산 앱',/mapview|spot|places/],['커플 앱',/dday|next|today/]] as const)
  for(const drafts of homes(text))for(const views of drafts)assert.ok(views.some(v=>view.test(v)),text+' '+views)
})
test('a request that says more than a name is left as it is',()=>{
 for(const text of ['병원 진료 기록 앱','꽃집 매출 관리 앱','카페 아르바이트 시간표','고양이 사진 앱'])assert.equal(askedOf(text),text)
 assert.equal(addedTo('병원 앱'),'병원 예약 앱');assert.equal(addedTo('병원 예약 앱'),'')
})
test('living things, cars and things only looked at have rows of their own',()=>{
 assert.equal(logFor('강아지 산책 기록')?.noun,'산책');assert.equal(logFor('자동차 정비 기록')?.noun,'차량');assert.equal(logFor('식물 관리')?.noun,'식물')
 for(const text of ['날씨 앱','주식 앱','환율 앱','택배 조회']){
  assert.ok(logFor(text)?.look,text)
  assert.ok(!localComposition(text).variants.some(v=>v.pages.some(p=>p.blocks.some(b=>b.kind==='field'))),text+' has nothing to write')
 }
 for(const text of ['강아지 산책 친구 찾기','반려식물 쇼핑몰','동물병원 예약'])assert.equal(logFor(text),undefined,text)
})
test('a focus timer keeps to work, not to studying',()=>{
 for(const text of ['집중 타이머','뽀모도로 타이머'])for(const v of localComposition(text).variants){
  assert.ok(v.pages.some(p=>p.blocks.some(b=>b.part?.view==='clock')),text)
  assert.ok(!v.pages.some(p=>p.blocks.some(b=>/공부|복습/.test([b.label,...b.items].join()))),text)
 }
})
