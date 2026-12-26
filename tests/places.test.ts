import assert from 'node:assert/strict'
import test from 'node:test'
import {localComposition} from '../src/composed/local'
import {devicePlan,finish,matches} from '../src/composed/guide'
import {validDesign} from '../src/composed/schema'
import {lifeFor} from '../src/composed/studyMoney'

const views=(p:{blocks:{part?:{view:string}}[]})=>p.blocks.flatMap(b=>b.part?[b.part.view]:[])
const first=(text:string)=>{
 const plan=devicePlan(text),design=finish(text,plan,localComposition(text,'app',9,plan)).design
 assert.ok(validDesign(design,undefined,9)&&design.variants.every(v=>matches(v,plan)),text)
 return design.variants.slice(0,3)
}
test('places, ways, taxis and buses are told apart',()=>{
 for(const [text,mode] of [['지도 앱','spots'],['맛집 찾기','spots'],['주차장 찾기 앱','spots'],['길찾기 앱','route'],['내비게이션 앱','route'],['택시 호출 앱','ride'],['버스 도착 앱','bus'],['지하철 앱','bus'],['버스와 지하철 길찾기 앱','route'],['카페 찾기 앱','spots'],['약국을 찾는 앱','spots'],['전기차 충전소 찾기 앱','spots']])assert.equal(lifeFor(text)?.mode,mode,text)
 for(const text of ['맛집 예약 앱','버스 승차권 예매','고속버스 예약','반려동물 산책 지도','맛집 배달 앱','주차장 빈자리와 요금을 비교하고 싶어.','동네 독립 서점들을 지도에 표시하고 가게 이름으로 검색하게 해줘.'])assert.equal(lifeFor(text)?.mode,undefined,text)
 assert.equal(lifeFor('맛집 공유 커뮤니티 앱')?.mode,'board')
 assert.equal(lifeFor('공중화장실 지도 앱')?.noun,'화장실')
 assert.equal(lifeFor('지하철 앱')?.noun,'지하철')
})
test('each opens on three different homes and is followed on a page of its own',()=>{
 for(const [text,step,places] of [['지도 앱','spotinfo',['places','mapview','saved']],['맛집 찾기 앱','spotinfo',['places','mapview','saved']],['주차장 찾기 앱','spotinfo',['places','mapview','saved']],['길찾기 앱','guide',['where','ways','mapview']],['택시 호출 앱','called',['where','cars','trips']],['버스 도착 앱','stops',['arrivals','mapview']]] as [string,string,string[]][]){
  const three=first(text)
  assert.ok(three.every(v=>v.pages[0].blocks.some(b=>b.part)),text+' is blended')
  assert.equal(new Set(three.map(v=>views(v.pages[0])[0])).size,3,text)
  for(const v of three){
   const inner=v.pages.slice(1),seen=inner.flatMap(views)
   assert.ok(seen.includes(step)&&places.every(p=>seen.includes(p)),text+' '+seen)
   assert.ok(inner.every(p=>p.blocks.every(b=>b.part)),text+' keeps one look')
   assert.ok(v.pages.length<=6,text)
  }
 }
})
test('what was left out stays out',()=>{
 for(const v of first('지도 빼고 맛집 찾기 앱'))assert.ok(v.pages.every(p=>p.blocks.every(b=>b.kind!=='map')))
})
