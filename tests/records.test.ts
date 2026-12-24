import assert from 'node:assert/strict'
import {test} from 'node:test'
import {localComposition} from '../src/composed/local'
import {readRows,detailRows} from '../src/composed/records'
import {validDesign} from '../src/composed/schema'
import {prompts as dev} from './fixtures/mobile-records-dev.mjs'

const all=(text:string)=>localComposition(text,'app',9).variants.flatMap(v=>v.pages.flatMap(p=>p.blocks))
const rows=(text:string)=>all(text).find(b=>b.kind==='list'||b.kind==='cards'||b.kind==='search')!.items

test('rows carry the details each request asks about',()=>{
 for(const [id,text,need] of dev as [string,string,string][]){
  const found=all(text).filter(b=>['list','cards','search'].includes(b.kind)).map(b=>b.items.join('/'))
  for(const n of need.split('|'))assert.ok(found.some(x=>x.includes(n)),id+' '+n+' '+found[0])
 }
})
test('the list is about the thing being checked, and its state agrees with its details',()=>{
 assert.deepEqual(rows('기숙사 세탁기가 비었는지, 몇 분 뒤에 끝나는지 보고 싶어.'),
  ['3번 세탁기|지금 사용 가능|비어 있음','1번 세탁기|12분 남음|사용 중','5번 세탁기|35분 남음|사용 중'])
 assert.ok(rows('세차장 가격과 거리를 비교하는 앱').every(r=>/^세차장 [ABC]\|.*원 · /.test(r)))
 const choice=all('동아리 회비를 누가 냈는지 확인하는 앱').find(b=>b.kind==='choice')
 if(choice)assert.deepEqual(choice.items,['전체','납부','미납'])
})
test('a seat map answers free seats, a class keeps its rows',()=>{
 const kinds=(text:string)=>new Set(all(text).map(b=>b.kind))
 assert.ok(kinds('독서실 빈 좌석을 보고 바로 앉고 싶어.').has('seats'))
 for(const text of ['요가 수업 시간과 남은 자리를 보고 예약하고 싶어.','수영 강습 시간표와 남은 자리를 보고 신청하는 앱.','주차장 빈자리와 요금을 비교하는 앱.'])assert.ok(!kinds(text).has('seats'),text)
 const cafe=all('스터디 카페 빈자리와 요금을 보고 싶어.')
 assert.ok(cafe.some(b=>b.kind==='seats')&&!cafe.some(b=>b.kind==='timer'))
 assert.deepEqual(rows('스터디 카페 빈자리와 요금을 보고 싶어.'),['1시간권|2,000원','3시간권|5,000원','종일권|12,000원'])
})
test('measuring, look and unrelated words do not add details',()=>{
 for(const text of ['추출 시간을 타이머로 재고 원두를 고르는 앱','카세트테이프 목록을 보고 싶어','캐리어 무게 재는 앱'])
  assert.ok(!all(text).some(b=>b.items.some(i=>/남음|세트$|kg/.test(i)&&b.kind==='list')),text)
 assert.equal(readRows('그림을 모아 보는 앱','그림'),undefined)
})
test('looking at two details together is not an invitation',()=>{
 const kinds=new Set(all('할 일을 적고 마감일이랑 중요도를 같이 보고 싶어.').map(b=>b.kind))
 assert.ok(!kinds.has('people')&&!kinds.has('invite'))
 assert.ok(all('친구랑 같이 할 일을 나누고 싶어').some(b=>b.kind==='people'))
})
test('amounts written into samples line up as details and designs stay valid',()=>{
 assert.deepEqual(detailRows(['점심 식사 8,500원','산책']),['점심 식사|8,500원','산책'])
 for(const [,text] of dev as [string,string][])assert.ok(validDesign(localComposition(text,'app',9),undefined,9),text)
})
