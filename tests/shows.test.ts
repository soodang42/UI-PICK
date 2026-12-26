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
test('listening, watching, reading and cooking are told apart',()=>{
 for(const [text,mode] of [['음악 앱','listen'],['팟캐스트 듣는 앱','listen'],['영화 추천 앱','watch'],['유튜브 같은 영상 앱','watch'],['넷플릭스 같은 앱','watch'],['뉴스 앱','read'],['웹툰 앱','read'],['전자책 앱','read'],['요리 레시피 앱','cook']])assert.equal(lifeFor(text)?.mode,mode,text)
 for(const text of ['영화 예매 앱','독서 기록 앱','음악 연습 기록 앱','요리 수업 예약','영화 감상 기록 앱','동네 뉴스 게시판','노래방 예약'])assert.equal(lifeFor(text)?.mode,undefined,text)
 assert.equal(lifeFor('강의 영상 앱')?.mode,'course')
 assert.equal(lifeFor('드라마 추천')?.noun,'드라마')
})
test('each opens on three different homes and leads to where it is used',()=>{
 for(const [text,use] of [['음악 앱','player'],['영화 추천 앱','player'],['뉴스 앱','reader'],['웹툰 앱','reader'],['전자책 앱','reader'],['요리 레시피 앱','recipe']]){
  const three=first(text)
  assert.ok(three.every(v=>v.pages[0].blocks.some(b=>b.part)),text+' is blended')
  assert.equal(new Set(three.map(v=>views(v.pages[0])[0])).size,3,text)
  for(const v of three){
   const inner=v.pages.slice(1),seen=inner.flatMap(views)
   assert.ok([use,'titles','kept','find','topics'].every(p=>seen.includes(p)),text+' '+seen)
   assert.ok(inner.every(p=>p.blocks.every(b=>b.part)),text+' keeps one look')
  }
 }
})
test('what was left out stays out',()=>{
 for(const v of first('검색 빼고 영화 추천 앱'))assert.ok(v.pages.every(p=>p.blocks.every(b=>b.kind!=='search')))
})
