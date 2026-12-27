import assert from 'node:assert/strict'
import test from 'node:test'
import {localComposition} from '../src/composed/local'
import {devicePlan,finish,matches,type StudioPlan} from '../src/composed/guide'
import {clockOf,dueOf,planFor} from '../src/composed/plans'
import {validBlock,validDesign,type Design} from '../src/composed/schema'

const parts=(d:Design)=>d.variants.map(v=>v.pages[0].blocks.flatMap(b=>b.part?[b.part.view]:[]))
const make=(text:string)=>{const plan=devicePlan(text);return {plan,design:finish(text,plan,localComposition(text,'app',9,plan)).design}}
const blocks=(d:Design)=>d.variants.flatMap(v=>v.pages.flatMap(p=>p.blocks))

test('things to do, dates and times open on three different blends',()=>{
 for(const text of ['할 일 관리','투두리스트','일정 관리','캘린더 앱','플래너','시간표 앱','대학교 시간표','근무표','과제 마감 관리','팀 프로젝트 관리','회의 일정 관리','가족 일정 공유','집안일 관리','장보기 목록','여행 일정','여행 준비물 체크','기념일 디데이','약속 관리','시험 디데이','버킷리스트','이사 준비 체크리스트']){
  const {plan,design}=make(text),first=parts(design).slice(0,3)
  assert.ok(first.every(p=>p.length===(p[0]==='pack'&&plan.required[0]!=='list'?1:2)),text+JSON.stringify(first))
  assert.equal(new Set(first.map(p=>p[0])).size,3,text+JSON.stringify(first))
  assert.ok(validDesign(design,undefined,9)&&design.variants.every(v=>matches(v,plan)),text)
  assert.ok(!blocks(design).some(b=>b.items.some(i=>/남긴.*기록|지난주/.test(i))),text+' is not a diary')
 }
})
test('what was asked for stays, and what was excluded stays out',()=>{
 const asked=blocks(make('할 일을 적고 마감일이랑 중요도를 같이 보고 싶어').design)
 assert.ok(asked.some(b=>b.kind==='list'&&b.items.some(i=>/높음/.test(i)&&/마감/.test(i))))
 assert.ok(!blocks(make('달력 없이 할 일 관리').design).some(b=>b.kind==='calendar'))
 assert.ok(!blocks(make('체크리스트 빼고 일정 관리').design).some(b=>b.kind==='checklist'))
 assert.equal(make('시험 디데이').design.name,'시험')
})
test('bookings, shops, clubs, care and records are not a plan',()=>{
 for(const text of ['미용실 예약 일정','플래너 쇼핑몰','봉사활동 일정','식물 물 주는 일정','고객 일정 관리','공연 일정','약 먹을 시간','습관 달력','벚꽃 달력'])assert.equal(planFor(text,undefined,devicePlan(text).subject),undefined,text)
})
test('days left and clock times are read from the written words',()=>{
 assert.deepEqual(['3일 남음','D-12','오늘 마감','내일 마감 · 높음','다음 주 마감','토요일마다'].map(dueOf),[3,12,0,1,7,undefined])
 assert.equal(clockOf('오전 10:00 · 2층 회의실'),'오전 10:00');assert.equal(clockOf('저녁 7시'),'저녁 7시');assert.equal(clockOf('3일 남음'),undefined)
 const list={kind:'list',label:'일정',span:'full',items:['회의|오전 10:00','운동|저녁 7:00']}
 assert.ok(validBlock({...list,part:{view:'timeline'}})&&!validBlock({...list,part:{view:'pack'}}))
})
test('an AI plan for a calendar brings its own entries',()=>{
 const plan:StudioPlan={purpose:'오늘 일정을 시간 순서로 본다',audience:'직장인',subject:'일정',style:'',required:['calendar','list'],excluded:[],examples:['치과 진료','월간 보고','요가'],unsupported:[],
  details:[{name:'시간',values:['오전 9:30','오후 2:00','저녁 8:00'],badge:false}]}
 const {design}=finish('일정 관리',plan,localComposition('일정 관리','app',9,plan))
 assert.ok(parts(design).slice(0,3).every(p=>p.length===2),JSON.stringify(parts(design)))
 assert.ok(design.variants.every(v=>matches(v,plan)&&v.pages.flatMap(p=>p.blocks).some(b=>b.items[0]==='치과 진료|오전 9:30')))
})
test('a sentence opens on what it asks for, not on a word mistaken for a topic',()=>{
 const lead=(text:string)=>localComposition(text,'app',9).variants.map(v=>v.pages[0].blocks.find(b=>!['text','button'].includes(b.kind))!.kind)
 assert.ok(lead('여행 준비물을 체크리스트로 확인하고 싶어.').every(k=>k==='checklist'))
 assert.ok(lead('가족 일정을 달력에서 같이 보고 싶어.').filter(k=>k==='calendar').length>=8)
 for(const text of ['오늘 할 일을 간단하게 적고 지우는 앱','주간 일정을 보고 할 일도 체크하고 싶어'])assert.equal(devicePlan(text).subject,'할 일',text)
 assert.ok(!/여권/.test(JSON.stringify(localComposition('캠핑 준비물 체크리스트'))))
})
