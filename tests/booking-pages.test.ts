import assert from 'node:assert/strict'
import test from 'node:test'
import {localComposition} from '../src/composed/local'
import {devicePlan,finish,matches} from '../src/composed/guide'
import {shareRows} from '../src/composed/sameRows'
import {validBlock,validDesign} from '../src/composed/schema'

const make=(text:string)=>{const plan=devicePlan(text);return {plan,design:finish(text,plan,localComposition(text,'app',9,plan)).design}}
const views=(p:{blocks:{part?:{view:string}}[]})=>p.blocks.flatMap(b=>b.part?[b.part.view]:[])
test('a booking app leads from the home to a kept booking',()=>{
 for(const text of ['미용실 예약','병원 예약','숙소 예약','식당 예약','영화 예매','테니스장 예약','헬스장 예약','미용실 예약하고 예약 내역 보고 채팅도 하는 앱']){
  const {plan,design}=make(text)
  assert.ok(validDesign(design,undefined,9)&&design.variants.every(v=>matches(v,plan)),text)
  for(const v of design.variants.slice(0,3)){
   const by=(name:string)=>v.pages.find(p=>p.name===name)!,to=(p:{blocks:{kind:string;items:string[]}[]})=>p.blocks.find(b=>b.kind==='button')?.items[0]
   assert.equal(to(v.pages[0]),'예약',text);assert.equal(to(by('예약')),'예약 확인');assert.equal(to(by('예약 확인')),'내 예약')
   assert.deepEqual(views(by('예약 확인')),['review']);assert.deepEqual(views(by('내 예약')),['mine'])
   assert.ok(v.pages.length<=6,text+' keeps five places in the menu')
  }
  // One of the three picks the day on a month, the others on a week.
  assert.deepEqual(design.variants.slice(0,3).map(v=>views(v.pages.find(p=>p.name==='예약')!).at(-1)),['slots','month','slots'],text)
 }
})
test('apps without a booking get no booking pages',()=>{
 for(const text of ['일정 관리','가계부','화장품 쇼핑몰','수면 기록','달력 없이 미용실 예약'])
  assert.ok(!make(text).design.variants.some(v=>v.pages.some(p=>views(p).some(x=>x==='review'||x==='mine'))),text)
 assert.ok(validBlock({kind:'calendar',label:'내 예약',span:'full',items:[],part:{view:'mine'}})&&!validBlock({kind:'list',label:'내 예약',span:'full',items:['a|b'],part:{view:'mine'}}))
})
test('rows edited in one place follow on the other pages, locked ones stay',()=>{
 const el=(id:string,items:string[],more={})=>({id,type:'list',label:'시술',action:'demo',block:{kind:'list',label:'시술',span:'full',items,part:{view:'choices'}},...more})
 const p=(a:any[],b:any[])=>({id:'p',screens:[{id:'home',elements:a},{id:'s',elements:b}]}) as any
 const rows=['커트|35,000원','펌|120,000원'],edited=['앞머리 커트|35,000원','펌|120,000원']
 const out=shareRows(p([el('a',rows)],[el('b',rows),el('c',rows,{locked:true}),el('d',['염색|90,000원'])]),p([el('a',edited)],[el('b',rows),el('c',rows,{locked:true}),el('d',['염색|90,000원'])]))
 assert.deepEqual(out.screens[1].elements.map(e=>e.block!.items[0]),['앞머리 커트|35,000원','커트|35,000원','염색|90,000원'])
})
