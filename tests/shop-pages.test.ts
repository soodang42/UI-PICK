import assert from 'node:assert/strict'
import test from 'node:test'
import {localComposition} from '../src/composed/local'
import {devicePlan,finish,matches} from '../src/composed/guide'
import {validDesign} from '../src/composed/schema'

const make=(text:string)=>{const plan=devicePlan(text);return {plan,design:finish(text,plan,localComposition(text,'app',9,plan)).design}}
const first=(text:string)=>{
 const {plan,design}=make(text)
 assert.ok(validDesign(design,undefined,9)&&design.variants.every(v=>matches(v,plan)),text)
 return design.variants.slice(0,3)
}
const view=(p:any)=>p.blocks.find((b:any)=>['detail','bag','placed'].includes(b.part?.view))?.part.view
const to=(p:any)=>p.blocks.find((b:any)=>b.kind==='button')?.items[0]
test('a shop leads from the home to a placed order',()=>{
 for(const text of ['화장품 쇼핑몰','신발 쇼핑몰','립스틱 쇼핑몰','배달 앱','떡볶이 배달','꽃 배달','케이크 주문 앱'])for(const v of first(text)){
  const step=(name:string)=>v.pages.find(p=>view(p)===name)!
  assert.ok(step('detail')&&step('bag')&&step('placed'),text+' '+v.title)
  assert.equal(to(step('detail')),step('bag').name);assert.equal(to(step('bag')),step('placed').name);assert.equal(to(step('placed')),v.pages[0].name)
  // Without a cart on the home, its button or its pictures open the product.
  const shelf=v.pages[0].blocks.some(b=>b.part?.view==='grid'&&b.part.form!=='seek')
  if(shelf)assert.ok(!v.pages[0].blocks.some(b=>b.kind==='button'),text)
  else if(!v.pages[0].blocks.some(b=>b.part?.view==='cart'))assert.equal(to(v.pages[0]),step('detail').name,text)
  assert.ok(v.pages.filter(p=>!['detail','placed'].includes(view(p)!)).length<=5,text+' keeps five places in the menu')
 }
})
test('what a shop leaves out stays out',()=>{
 for(const v of first('중고 카메라 거래')){
  assert.deepEqual(v.pages.map(view).filter(Boolean),['detail']);assert.equal(to(v.pages[1]),'채팅')
 }
 for(const v of first('장바구니 없이 옷 쇼핑몰'))assert.deepEqual(v.pages.map(view).filter(Boolean),['detail','placed'])
 for(const text of ['미용실 예약','가계부','일정 관리','장보기 목록','수면 기록'])for(const v of first(text))assert.ok(!v.pages.some(view),text)
 for(const text of ['배달 앱'])for(const v of first(text))assert.ok(v.pages.find(p=>view(p)==='bag')!.blocks.some(b=>b.kind==='choice'&&!/정렬/.test(b.label)),'receiving is chosen in the cart')
})
test('the pages behind a home are drawn as large as the home, in every kind of app',()=>{
 for(const text of ['화장품 쇼핑몰','중고거래 앱','배달 앱','미용실 예약','가계부','은행 앱','운동 기록','할 일 관리 앱','채팅 앱','모임 앱','지도 앱','음악 앱','캠 스터디','집중 타이머'])for(const v of first(text)){
  assert.ok(!v.pages[0].blocks.some(b=>b.part?.page),text+' leaves the home alone')
  for(const p of v.pages.slice(1))for(const b of p.blocks){
   assert.ok(!b.part||b.part.page,text+' '+p.name)
   assert.ok(!['timer','search','chat','checklist'].includes(b.kind)||b.part,text+' '+p.name+' '+b.kind)
  }
 }
})
