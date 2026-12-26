import assert from 'node:assert/strict'
import test from 'node:test'
import {localComposition} from '../src/composed/local'
import {devicePlan,finish,matches} from '../src/composed/guide'
import {validDesign} from '../src/composed/schema'
import {lifeFor} from '../src/composed/studyMoney'
import {grow,growRows,shareOf,type Entry} from '../src/composed/entries'

const first=(text:string)=>{
 const plan=devicePlan(text),design=finish(text,plan,localComposition(text,'app',9,plan)).design
 assert.ok(validDesign(design,undefined,9)&&design.variants.every(v=>matches(v,plan)),text)
 return design.variants.slice(0,3)
}
const views=(p:{blocks:{part?:{view:string}}[]})=>p.blocks.flatMap(b=>b.part?[b.part.view]:[])
const entry=(e:Partial<Entry>):Entry=>({id:1,name:'',detail:'',state:'',day:0,past:true,...e})
test('banks, savings, words and lessons are told apart',()=>{
 for(const [text,mode] of [['은행 앱','bank'],['송금 앱','bank'],['모임 통장','bank'],['친구에게 송금하고 잔액을 확인하는 앱','bank'],['적금 관리','save'],['저축 앱','save'],['영어 단어 암기','words'],['일본어 단어장','words'],['온라인 강의 앱','course'],['인강 앱','course']])
  assert.equal(lifeFor(text)?.mode,mode,text)
 for(const text of ['은행나무 기록','은행 예약 앱','용돈 저축 앱','가계부','강의실 찾기','강의 평가','강의 시간표','중고 거래','혈액은행 관리','영상 강의 추천','듣고 싶은 온라인 강좌의 가격과 별점을 보고 고를래.','통장별 잔액과 이번 달 저축 금액을 보고 싶어.','시를 쓰다 떠오른 구절이나 단어만 적어둘래'])assert.equal(lifeFor(text),undefined,text)
 assert.deepEqual(lifeFor('일본어 단어장')!.examples,['旅','花火','約束'])
})
test('each of the first three opens on what the app is for',()=>{
 for(const [text,start,page] of [['은행 앱','people','send'],['적금 관리','goals','send'],['영어 단어 암기','flip','flip'],['온라인 강의 앱','resume','lessons'],['공부 타이머','clock','clock']]){
  const three=first(text)
  assert.ok(three.every(v=>v.pages[0].blocks.some(b=>b.part)),text+' is blended')
  assert.equal(new Set(three.map(v=>views(v.pages[0])[0])).size,3,text+' has three different homes')
  assert.ok(three.some(v=>views(v.pages[0]).includes(start)),text+' '+start)
  assert.ok(three.every(v=>v.pages.some(p=>views(p).includes(page))),text+' '+page)
  for(const v of three){
   assert.ok(v.pages.filter(p=>!views(p).some(x=>['sendcheck','sent'].includes(x))).length<=5,text)
   assert.ok(v.pages.slice(1).every(p=>p.blocks.every(b=>b.part||b.kind==='button')),text+' keeps one look')
  }
 }
 for(const v of first('은행 앱'))for(const [a,b] of [['send','sendcheck'],['sendcheck','sent']])
  assert.equal(v.pages.find(p=>views(p).includes(a))!.blocks.find(b=>b.kind==='button')!.items[0],v.pages.find(p=>views(p).includes(b))!.name)
 for(const text of ['미용실 예약','수면 기록','가계부','일정 관리'])for(const v of first(text))assert.ok(!v.pages.some(p=>views(p).some(x=>['send','flip','lessons','clock','people'].includes(x))),text)
})
test('numbers nobody asked for stay off the home of a longer request',()=>{
 for(const v of localComposition('단어를 검색하고 외운 단어를 저장하고 싶어.','app',3).variants)assert.ok(!v.pages[0].blocks.some(b=>b.kind==='stats'||b.kind==='chart'),v.title)
})
test('money, lessons and words add up',()=>{
 const sums=['내 통장|2,480,000원','이번 달 쓴 돈|684,500원','들어온 돈|2,300,000원'],sent=entry({name:'민지에게 보냄',detail:'-30,000원 · 보낸 돈'})
 assert.deepEqual(grow(sums,[sent]),['내 통장|2,450,000원','이번 달 쓴 돈|714,500원','들어온 돈|2,300,000원'])
 assert.deepEqual(grow(['토|38,000원'],[sent],true),['토|68,000원'])
 const saved=entry({name:'여행 적금에 저금',detail:'+50,000원',into:'여행 적금'})
 assert.deepEqual(grow(['모은 돈|2,690,000원','이번 달|300,000원','목표|4,600,000원'],[saved]),['모은 돈|2,740,000원','이번 달|350,000원','목표|4,600,000원'])
 assert.deepEqual(growRows(['여행 적금|1,200,000원 · 목표 2,000,000원','비상금|1원'],[saved]),['여행 적금|1,250,000원 · 목표 2,000,000원','비상금|1원'])
 assert.equal(shareOf('9강 · 모두 12강')!.share,.75);assert.equal(shareOf('여행, 여정'),undefined)
})
test('the menu keeps at most five places in longer requests',()=>{
 for(const text of ['저축 목표를 얼마나 채웠는지 보고 싶어.','적금 진행률과 할 일 체크','인터넷 강의마다 어디까지 들었는지, 남은 강의가 몇 개인지 보고 싶어.'])for(const v of first(text))
  assert.ok(v.pages.filter(p=>!views(p).some(x=>['sendcheck','sent'].includes(x))).length<=5,text)
})
