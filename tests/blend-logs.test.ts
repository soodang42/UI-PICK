import assert from 'node:assert/strict'
import test from 'node:test'
import {localComposition} from '../src/composed/local'
import {devicePlan,finish,matches,type StudioPlan} from '../src/composed/guide'
import {goalOf,quantity,runOf} from '../src/composed/blend'
import {logFor} from '../src/composed/logs'
import {validBlock,validDesign,type Design} from '../src/composed/schema'

const parts=(d:Design)=>d.variants.map(v=>v.pages[0].blocks.flatMap(b=>b.part?[b.part.view]:[]))
const make=(text:string)=>{const plan=devicePlan(text);return {plan,design:finish(text,plan,localComposition(text,'app',9,plan)).design}}
const light=(c:string)=>[1,3,5].reduce((s,i)=>s+parseInt(c.slice(i,i+2),16),0)>=330

test('records of health, exercise and daily life open on three different blends',()=>{
 for(const text of ['수면 기록','체중 기록','혈압 기록','혈당 관리','물 마시기 기록','약 복용 체크','생리 주기 기록','식단 기록','러닝 기록 앱','걷기 앱','요가 앱','명상 앱','운동 기록','홈트 앱','습관 기록','독서 기록','일기','육아 기록']){
  const {plan,design}=make(text),first=parts(design).slice(0,3)
  assert.ok(first.every(p=>p.length===2),text+JSON.stringify(first))
  assert.equal(new Set(first.map(p=>p[0])).size,3,text)
  assert.ok(validDesign(design,undefined,9)&&design.variants.every(v=>matches(v,plan)),text)
  assert.ok(design.variants.slice(0,3).some(v=>light(v.bg)),text+' is not dark three times')
 }
})
test('each topic keeps its own units, and exclusions still hold',()=>{
 for(const [text,unit] of [['체중 기록','kg'],['혈당 관리','mg/dL'],['걷기 앱','걸음'],['독서 기록','쪽']]){
  const blocks=make(text).design.variants.flatMap(v=>v.pages.flatMap(p=>p.blocks))
  assert.ok(blocks.filter(b=>b.kind==='chart').every(b=>b.items.every(i=>i.endsWith(unit))),text)
 }
 const none=make('그래프 없이 체중 기록').design.variants.flatMap(v=>v.pages.flatMap(p=>p.blocks))
 assert.ok(!none.some(b=>b.kind==='chart'))
})
test('shops, bookings, clubs and other people\'s records are not a diary',()=>{
 for(const text of ['운동화 쇼핑몰','요가 수업 예약','러닝 크루 모집','회원 체중 관리','강아지 체중 기록','독서 모임','바다 유리 채집 기록','공부 타이머'])assert.equal(logFor(text),undefined,text)
 assert.ok(localComposition('운동 타이머').variants.every(v=>v.pages[0].blocks.every(b=>!b.part||b.part.view==='tool'||b.part.view==='all'&&!b.part.past)))
})
test('a goal, a run of days and hours are read from the written values',()=>{
 assert.deepEqual(quantity('7시간 20분'),{n:440,unit:'분'});assert.deepEqual(quantity('1,250ml'),{n:1250,unit:'ml'});assert.equal(quantity('118/76'),undefined)
 assert.equal(goalOf(['오늘|1,000ml','목표|2,000ml']),.5)
 assert.equal(goalOf(['오늘|62.4kg','목표|60kg']),undefined)
 assert.equal(goalOf(['오늘|3권']),undefined)
 assert.equal(runOf(['이번 주|22알','연속|12일']),12)
 const stats={kind:'stats',label:'수면',span:'full',items:['오늘|7시간','목표|8시간']}
 assert.ok(validBlock({...stats,part:{view:'ring'}})&&validBlock({...stats,part:{view:'big',scene:'sleep'}}))
 assert.ok(!validBlock({...stats,part:{view:'today'}})&&!validBlock({...stats,part:{view:'big',scene:'moon'}}))
})
test('an AI plan for a diary brings its own rows',()=>{
 const plan:StudioPlan={purpose:'매일 잠든 시간을 기록한다',audience:'직장인',subject:'수면',style:'',required:['field','stats','chart','list'],excluded:[],examples:['야근한 날','일찍 누운 날','주말'],unsupported:[],
  details:[{name:'잔 시간',values:['5시간','8시간','9시간'],badge:false}]}
 const {design}=finish('잠든 시간 기록',plan,localComposition('수면 시간을 기록하고 싶어','app',9,plan))
 assert.ok(parts(design).slice(0,3).every(p=>p.length===2))
 assert.ok(design.variants.every(v=>matches(v,plan)&&v.pages.flatMap(p=>p.blocks).some(b=>b.items[0]==='야근한 날|5시간')))
})
