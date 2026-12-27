import assert from 'node:assert/strict'
import test from 'node:test'
import {localComposition} from '../src/composed/local'
import {devicePlan,finish,matches,type StudioPlan} from '../src/composed/guide'
import {validBlock,validDesign,type Design} from '../src/composed/schema'
import {pairs,typesOf} from '../src/composed/blend'
import {complete} from '../src/composed/guide'
import {pictured} from '../src/composed/artCues'
import {luminance} from '../src/composed/colors'

const parts=(d:Design)=>d.variants.map(v=>v.pages[0].blocks.flatMap(b=>b.part?[b.part.view]:[]))
const make=(text:string)=>{const plan=devicePlan(text);return {plan,design:finish(text,plan,localComposition(text,'app',9,plan)).design}}

test('booking and money requests open on three different blends',()=>{
 for(const text of ['미용실 예약','병원 예약','식당 예약','테니스장 예약','숙소 예약','영화 예매','도자기 공방 수업 예약','가계부','용돈 관리']){
  const {plan,design}=make(text),first=parts(design).slice(0,3)
  assert.ok(first.every(p=>p.length===2),text+JSON.stringify(first))
  assert.equal(new Set(first.map(p=>p[0])).size,3,text)
  assert.ok(first.every(p=>p[0]!==p[1]),text)
  assert.ok(parts(design).slice(3).every(p=>!p.length))
  assert.ok(validDesign(design,undefined,9)&&design.variants.every(v=>matches(v,plan)))
  for(const v of design.variants.slice(0,3)){
   const names=v.pages.map(p=>p.name),button=v.pages[0].blocks.find(b=>b.kind==='button')
   assert.equal(new Set(names).size,names.length)
   assert.ok(button&&names.includes(button.items[0]),text)
  }
 }
})
test('a home follows the colours of its lead, but not over a colour asked for',()=>{
 const plain=make('병원 예약').design.variants.slice(0,3)
 assert.equal(new Set(plain.map(v=>v.bg)).size,3)
 const asked=make('병원 예약 앱. 보라색으로').design.variants.slice(0,3)
 assert.ok(asked.every(v=>v.pages[0].blocks.some(b=>b.part)))
 assert.ok(asked.every(v=>!plain.some(p=>p.accent===v.accent)))
})
test('requests the liked homes do not suit keep their own layouts',()=>{
 for(const text of ['친구들과 같이 공부하는 화상 앱','세탁기가 비었는지 확인','예약 손님 명단 관리'])
  assert.ok(localComposition(text).variants.every(v=>v.pages[0].blocks.every(b=>!b.part||/^(?:write|trio|all|today|week|clock|find)$/.test(b.part.view)&&!b.part.big)),text)
 assert.ok(localComposition('스터디 카페 빈자리를 보여줘').variants.every(v=>v.pages[0].blocks.find(b=>b.part)?.part?.view==='tool'))
})
test('exclusions and requested details hold inside a blend',()=>{
 const none=make('달력 빼고 미용실 예약').design
 assert.ok(!none.variants.some(v=>v.pages.some(p=>p.blocks.some(b=>b.kind==='calendar'))))
 const noCart=make('립스틱 쇼핑몰. 장바구니 없이').design
 assert.ok(!parts(noCart).flat().includes('cart'))
 const {plan,design}=make('미용실 예약. 별점도 보고 싶어')
 assert.ok(plan.details.some(d=>d.name==='별점'))
 assert.ok(design.variants.slice(0,3).every(v=>v.pages[0].blocks.some(b=>b.items[0]?.includes(plan.details.find(d=>d.name==='별점')!.values[0]))))
})
test('an AI plan fills the same parts with its own words',()=>{
 const plan:StudioPlan={purpose:'반려견 유치원을 예약한다',audience:'직장인',subject:'유치원',style:'',required:['calendar','list','chat'],excluded:[],examples:['하루 돌봄','반나절 돌봄','산책 추가'],unsupported:[],
  details:[{name:'가격',values:['45,000원','28,000원','12,000원'],badge:false}]}
 const {design}=finish('강아지 유치원 예약',plan,localComposition('강아지 유치원 예약','app',9,plan))
 assert.ok(parts(design).slice(0,3).every(p=>p.length===2))
 for(const v of design.variants.slice(0,3)){
  assert.ok(matches(v,plan))
  assert.ok(v.pages.some(p=>p.blocks.some(b=>b.kind==='chat')))
  assert.ok(v.pages.flatMap(p=>p.blocks).some(b=>b.items[0]==='하루 돌봄|45,000원'))
 }
})
test('pairs are chosen per request and saved parts are checked',()=>{
 assert.deepEqual(typesOf('미용실 예약'),[8]);assert.deepEqual(typesOf('심심할 때 쓰는 앱'),[])
 assert.equal(pairs({text:'심심할 때 쓰는 앱',name:'앱',subject:'오늘',kinds:['list'],painted:false,block:kind=>({kind,label:'목록',items:['가','나'],span:'full'}),step:()=>''}).length,0)
 const block={kind:'list',label:'시술',span:'full',items:['커트|35,000원'],part:{view:'choices'}}
 assert.ok(validBlock(block))
 assert.ok(!validBlock({...block,part:{view:'wheel'}}))
 assert.ok(!validBlock({...block,part:{view:'dates'}}))
 assert.ok(!validBlock({...block,part:{view:'swatch',tones:['red']}}))
 assert.ok(!validBlock({...block,shop:{form:'shelf',columns:[]}}))
})

const ratio=(a:string,b:string)=>{const y=luminance(a),z=luminance(b);return (Math.max(y,z)+.05)/(Math.min(y,z)+.05)}
test('a salon keeps the colours of the homes it comes from until somebody asks for one',()=>{
 const text='미용실 예약 앱',plain=make(text).design.variants.slice(0,3)
 assert.deepEqual(plain.map(v=>v.pages[0].blocks.find(b=>b.part)!.part!.view),['choices','dates','ticket'])
 assert.ok(plain.every(v=>v.pages[0].blocks.find(b=>b.part)!.part!.big))
 // An AI that adds a colour of its own changes nothing; its other words stay.
 const ai:StudioPlan={...devicePlan(text),style:'밝은 보라색 세련된 분위기'},kept=complete(ai,text)
 assert.equal(kept.style,'세련된 분위기')
 const drawn=finish(text,kept,localComposition(text,'app',9,kept)).design.variants.slice(0,3)
 assert.deepEqual(drawn.map(v=>v.accent).sort(),plain.map(v=>v.accent).sort())
 assert.equal(complete(ai,text+'. 보라색으로').style,'보라색 세련된 분위기')
})
test('a colour asked for is worn in three ways and stays readable',()=>{
 for(const hex of ['#8971DE','#F1B644','#35383F','#148875','#D45B89','#3565E5']){
  const three=make('미용실 예약 앱. 대표색 '+hex).design.variants.slice(0,3)
  assert.equal(new Set(three.map(v=>v.bg)).size,3,hex)
  for(const v of three){
   assert.ok(ratio(v.accent,v.tones!.onAccent)>=4.5,hex+v.accent)
   for(const paper of [v.bg,v.tones!.surface])assert.ok(ratio(paper,v.ink)>=4.5&&ratio(paper,v.tones!.muted)>=4.4,hex+paper)
  }
 }
})
test('every booking app opens on large pictures of its own kind of place',()=>{
 for(const [text,scene] of [['네일샵 예약','salon'],['강아지 미용 예약','pet'],['강아지 유치원 예약','pet'],['동물병원 예약','clinic'],['마사지 예약','spa'],['치과 예약','clinic'],['레스토랑 예약','table'],['카페 예약','cafe'],['펜션 예약','stay'],['캠핑장 예약','camp'],['풋살장 예약','futsal'],['농구장 예약','indoor'],['배드민턴 예약','badminton'],['헬스장 PT 예약','fitness'],['필라테스 수업 예약','yoga'],['뮤지컬 예매','stage'],['전시회 예매','gallery'],['회의실 예약','desk'],['기차표 예매','train'],['항공권 예약','plane'],['세차 예약','wash'],['사진관 예약','studio']] as const){
  const homes=make(text).design.variants.slice(0,3).map(v=>v.pages[0].blocks)
  assert.ok(homes.every(h=>h.filter(b=>b.part).length===2&&h.some(b=>b.part?.big)),text)
  assert.deepEqual([...new Set(homes.flatMap(h=>h.flatMap(b=>b.part?.scene||[])))],[scene],text)
  const rows=homes.flatMap(h=>h.filter(b=>b.part&&b.items.length))
  assert.ok(rows.length&&(['stage','gallery'].includes(scene)||rows.every(b=>pictured(b.items.map(i=>i.split('|')[0]),b.label))),text)
 }
})
