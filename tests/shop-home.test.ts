import assert from 'node:assert/strict'
import test from 'node:test'
import {cameraRequested,localComposition} from '../src/composed/local'
import {devicePlan,finish,matches,type Review,type StudioPlan} from '../src/composed/guide'
import {goodsFor,measure} from '../src/composed/goods'
import {validBlock,validDesign,type Design} from '../src/composed/schema'

const main=(d:Design,i:number)=>d.variants[i].pages[0].blocks.find(b=>b.shop||b.part&&b.part.view!=='find')
const forms=(d:Design)=>d.variants.map((_,i)=>{const b=main(d,i);return b?.shop?.form||b?.part?.view})
const first=(d:Design)=>forms(d).slice(0,3)
const all=['hero','market','grid']

test('a shop request shows goods in three different ways',()=>{
 for(const [text,item] of [['옷 쇼핑몰 앱을 만들고 싶어','리브 가디건'],['중고 자전거 거래 앱을 만들고 싶어','7단 시티 자전거'],['카페 주문 앱을 만들고 싶어','솔티 크림 라테'],
   ['꽃 배달 앱','분홍 작약 꽃다발'],['과일 주문 앱','제주 감귤 1kg'],['키링 쇼핑몰','키링 기본형'],['중고거래 앱','블루투스 헤드폰']]){
  const plan=devicePlan(text),{design}=finish(text,plan,localComposition(text,'app',9,plan))
  for(const d of [localComposition(text),design]){
   // Everything on sale has a picture, so all shops use the homes the team liked.
   // Used goods are not collected in a cart, so those are compared instead.
   const seen=first(d)
   assert.equal(new Set(seen).size,3,text)
   assert.deepEqual([...seen].sort(),/중고/.test(text)?['grid','hero','versus']:['grid','hero','market'],text)
   for(const v of d.variants.slice(0,3)){
    const shop=v.pages[0].blocks.find(b=>b.shop||b.part)!
    assert.match(shop.items[0],new RegExp('^'+item+'\\|[\\d,]+원'),text)
    const names=v.pages.map(p=>p.name)
    assert.equal(new Set(names).size,names.length)
    assert.ok(names.length>=2&&names.length<=5)
    const next=v.pages[0].blocks.find(b=>b.kind==='button')
    assert.ok(next?names.includes(next.items[0]):v.pages[0].blocks.some(b=>b.part?.view==='cart'||b.part?.view==='grid'&&v.pages.some(p=>p.blocks.some(b=>b.part?.view==='detail'))))
   }
  }
  assert.ok(validDesign(design,undefined,9))
  assert.ok(!design.variants.some(v=>v.pages.some(p=>p.blocks.some(b=>b.items.some(s=>s.includes('오늘 남긴'))))),text)
 }
})

test('records, stock, bookings and food delivery are not turned into shops',()=>{
 for(const text of ['구매 내역을 기록하는 가계부','쇼핑 목록 체크리스트','옷장 정리 앱','옷 수선 예약','재고 관리 앱','배달 앱','주문 상태를 확인하는 앱','판매 통계 앱','카페 지도','꽃 사진 일기','자전거 코스 기록','중고차 시세 분석']){
  assert.equal(goodsFor(text),undefined,text)
  assert.ok(localComposition(text).variants.every(v=>!v.pages[0].blocks.some(b=>b.shop)),text)
 }
})

test('following an order is not a shop, unless goods are sold too',()=>{
 for(const text of ['쇼핑몰 주문이 배송 중인지 완료됐는지 확인하고 싶어요.','택배 조회 앱'])assert.equal(goodsFor(text),undefined,text)
 for(const text of ['옷 쇼핑몰. 주문 조회도 하고 싶어','물건을 고르고 배송 조회도 하는 쇼핑몰'])assert.ok(goodsFor(text),text)
})

test('requested details and exclusions win over the samples',()=>{
 const rated=devicePlan('옷 쇼핑몰. 별점을 보고 싶어')
 assert.equal(rated.details[0].name,'별점')
 assert.ok(rated.details.some(d=>d.name==='가격'))
 const quiet=localComposition('채팅 없이 중고 자전거 거래','app',9)
 assert.ok(!quiet.variants.some(v=>v.pages.some(p=>p.blocks.some(b=>b.kind==='chat'))))
 const plain=localComposition('검색은 빼고 신발 쇼핑몰','app',9)
 assert.ok(!plain.variants.some(v=>v.pages.some(p=>p.blocks.some(b=>b.kind==='search'))))
 assert.ok(cameraRequested('카메라 켜고 같이 공부'))
 assert.ok(!cameraRequested('중고 카메라를 비교하고 사는 앱'))
 assert.ok(!cameraRequested('카메라 쇼핑몰'));assert.ok(cameraRequested('카메라로 식물을 비추는 앱'))
})

// The same shape the AI returns, for goods this device knows nothing about.
const ai:StudioPlan={purpose:'희귀 LP를 고르고 구매한다',audience:'직장인',subject:'희귀 음반',style:'',required:['cards','search','list','map'],excluded:['chat'],
 examples:['밤의 재즈 1집','겨울 소나타','바다 라이브'],unsupported:['결제'],
 details:[{name:'음반 상태',values:['최상','양호','보통'],badge:true},{name:'가격',values:['85,000원','42,000원','60,000원'],badge:false},{name:'발매',values:['1974년','1981년','1990년'],badge:false}]}
test('an AI plan fills the same layouts with its own goods and tools',()=>{
 const text='희귀 LP 파는 앱',draft=localComposition(text,'app',9,ai),{design}=finish(text,ai,draft)
 assert.deepEqual(first(design),all)
 for(const v of design.variants.slice(0,3)){
  assert.ok(matches(v,ai))
  const shop=v.pages[0].blocks.find(b=>b.part&&b.part.view!=='find')!
  assert.deepEqual(shop.items,['밤의 재즈 1집|85,000원 · 1974년|최상','겨울 소나타|42,000원 · 1981년|양호','바다 라이브|60,000원 · 1990년|보통'])
  assert.deepEqual([...new Set(v.pages.flatMap(p=>p.blocks.map(b=>b.kind)).filter(k=>k!=='text'&&k!=='button'))].sort(),['cards','list','map','search'])
 }
 const review:Review={best:1,notes:Array.from({length:9},(_,i)=>({slot:i+1,reason:'검색부터 보여요',promote:i===1?'search':'keep'}))}
 const next=finish(text,ai,draft,review).design
 assert.deepEqual(first(next),['hero',undefined,'grid'])
 // Without a price nothing can be put in a cart; the goods are still shown.
 const bare={...ai,details:[]}
 assert.deepEqual(first(finish(text,bare,localComposition(text,'app',9,bare)).design),['grid','hero',undefined])
})

test('more tools than tabs stay reachable',()=>{
 const wide:StudioPlan={...ai,excluded:[],required:['cards','search','list','map','chat','photo','field','choice']}
 for(const v of localComposition('희귀 LP 파는 앱','app',9,wide).variants.slice(0,3)){
  assert.ok(v.pages.filter(p=>!p.blocks.some(b=>/^(?:detail|placed)$/.test(b.part?.view||''))).length<=5&&matches(v,wide))
  assert.ok(v.pages.every(p=>p.blocks.length<=8))
 }
})

test('only values with one unit are drawn on an axis',()=>{
 assert.deepEqual(measure(['500m','1.2km']),[42,100])
 assert.deepEqual(measure(['49,000원','24,500원']),[100,50])
 assert.equal(measure(['49,000원','3개']),undefined)
 assert.equal(measure(['오전 9시','오후 1시']),undefined)
})

test('saved blocks reject unknown layouts',()=>{
 const block={kind:'cards',label:'옷',span:'full',items:['셔츠|39,000원'],shop:{form:'shelf',columns:['가격']}}
 assert.ok(validBlock(block))
 assert.ok(!validBlock({...block,shop:{form:'wheel',columns:[]}}))
 assert.ok(!validBlock({...block,kind:'chat'}))
 assert.ok(!validBlock({...block,shop:{form:'shelf',columns:['가'.repeat(11)]}}))
})
