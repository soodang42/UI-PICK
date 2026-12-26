import assert from 'node:assert/strict'
import test from 'node:test'
import {localComposition} from '../src/composed/local'
import {devicePlan,finish,matches} from '../src/composed/guide'
import {validBlock,validDesign} from '../src/composed/schema'
import {ahead,dueText,fieldsOf,grow,onDay,sizeOf,type Entry} from '../src/composed/entries'

const first=(text:string)=>{
 const plan=devicePlan(text),design=finish(text,plan,localComposition(text,'app',9,plan)).design
 assert.ok(validDesign(design,undefined,9)&&design.variants.every(v=>matches(v,plan)),text)
 return design.variants.slice(0,3)
}
const entry=(e:Partial<Entry>):Entry=>({id:1,name:'새 기록',detail:'',state:'',day:0,past:true,...e})
test('record and to-do apps keep the look of the home on every page',()=>{
 for(const text of ['수면 기록','가계부','물 마시기 기록','운동 기록','독서 기록','일기 앱','약 복용 체크','체중 기록','할 일 관리','일정 관리','여행 준비물'])for(const v of first(text)){
  const home=v.pages[0].blocks.flatMap(b=>b.part?[b.part.view]:[])
  for(const p of v.pages.slice(1))for(const b of p.blocks){
   if(['timer','photo','map'].includes(b.kind))continue
   assert.ok(b.part,`${text} ${v.title} ${p.name} ${b.kind}`)
   assert.ok(!home.includes(b.part.view)||b.kind==='checklist',`${text} ${p.name} repeats ${b.part.view}`)
  }
  assert.ok(v.pages.some(p=>p.blocks.some(b=>b.part?.view==='write'&&b.part.fields?.length)),text)
  assert.ok(v.pages.length<=5,text)
 }
 for(const text of ['미용실 예약','화장품 쇼핑몰'])for(const v of first(text))assert.ok(!v.pages.some(p=>p.blocks.some(b=>['write','all','planner'].includes(b.part?.view||''))),text)
 assert.ok(!validBlock({kind:'field',label:'기록',span:'full',items:['예'],part:{view:'write',fields:['']}}))
})
test('the form asks for what the rows show',()=>{
 const kinds=(l:string[])=>fieldsOf(l).map(f=>f.kind)
 assert.deepEqual(kinds(['푹 잔 날|7시간 20분 · 개운해요','깬 밤|5시간 50분 · 피곤해요']),['size','pick'])
 assert.deepEqual(kinds(['회의|오전 10:00 · 2층','점심|낮 12:30 · 식당']),['clock','pick'])
 assert.deepEqual(kinds(['보고서|오늘 마감|일','발표|3일 뒤 마감|집']),['due','pick'])
 assert.deepEqual(kinds(['아침|118/76 · 72회','저녁|124/80 · 78회']),['text','size'])
 assert.deepEqual(kinds(['여권','우산']),[]);assert.deepEqual([0,1,4].map(n=>dueText(n,'오늘 마감')),['오늘 마감','내일 마감','4일 뒤 마감'])
 assert.equal(sizeOf('7시간 20분')!.n,440);assert.equal(sizeOf('1,250ml')!.n,1250);assert.equal(sizeOf('편안해요'),undefined)
})
test('a new entry counts towards the numbers it belongs to',()=>{
 const sums=['이번 달|684,500원','하루 평균|26,300원','남은 예산|115,500원'],spent=entry({detail:'4,500원'})
 assert.deepEqual(grow(sums,[spent]),['이번 달|689,000원','하루 평균|26,300원','남은 예산|111,000원'])
 assert.deepEqual(grow(['금|9,000원','토|38,000원'],[spent],true),['금|9,000원','토|42,500원'])
 assert.deepEqual(grow(['어젯밤|7시간 20분','목표|8시간'],[entry({detail:'6시간 50분',latest:true})]),['어젯밤|6시간 50분','목표|8시간'])
 assert.deepEqual(grow(['이번 달|3권'],[entry({detail:'20쪽'})]),['이번 달|3권'],'other units are left alone')
 assert.deepEqual(grow(['오늘|118/76'],[entry({detail:'121/79 · 70회',latest:true})]),['오늘|121/79'])
 assert.deepEqual(grow(sums,[entry({detail:'4,500원',past:false})]),sums,'plans do not count')
})
test('plans keep their order by day and time',()=>{
 const rows=['팀 회의|오전 10:00','친구와 점심|낮 12:30','저녁 운동|저녁 7:00'],own=entry({name:'치과',detail:'오후 3:00',past:false})
 assert.deepEqual(onDay(rows,[own],0).map(l=>l.line.split('|')[0]),['팀 회의','친구와 점심','치과','저녁 운동'])
 assert.ok(!onDay(rows,[own],1).some(l=>l.made))
 assert.deepEqual(ahead(rows,[own],(_,i)=>i).map(l=>l.line.split('|')[0]),['팀 회의','치과','친구와 점심','저녁 운동'])
 assert.deepEqual(onDay(['a|오늘 마감','b|내일 마감'],[],1).map(l=>l.line),['b|내일 마감'])
})
