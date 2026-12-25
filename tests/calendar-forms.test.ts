import {test} from 'node:test'
import assert from 'node:assert/strict'
import {hours,isOpen,sayDate,sayTime,slotsFor,weekOf,dayAfter} from '../src/open/times'
import {formOf,formsFor,suggestForm,withForm} from '../src/composed/forms'
import {localComposition} from '../src/composed/local'
import type {El} from '../src/types'

const el=(block:object)=>({id:'a',type:'pro-month',label:'헤어 예약',style:{x:4},action:'go',block:{label:'헤어 예약',items:[],span:'full',...block}}) as unknown as El
test('changing the calendar form touches nothing but the form',()=>{
 const strip=el({kind:'calendar'}),month=withForm(strip,'month')
 assert.deepEqual([formOf(strip),formOf(month)],['strip','month'])
 assert.deepEqual({...month,block:undefined},{...strip,block:undefined})
 assert.deepEqual(withForm(month,'strip'),strip)
 assert.equal(withForm(strip,'strip'),strip)
 assert.equal(withForm(strip,'unknown'),strip)
 assert.deepEqual(formsFor(el({kind:'list'})),[])
 assert.deepEqual(formsFor(undefined),[])
})
test('suggest a form from the request, or stay silent',()=>{
 assert.equal(suggestForm('미용실 예약')?.id,'strip')
 assert.equal(suggestForm('캠핑장 예약 앱')?.id,'month')
 assert.equal(suggestForm('일정 앱'),undefined)
})
test('open hours are stable and past ones are closed',()=>{
 const now=new Date(2026,11,26,13,30)
 for(let i=1;i<60;i++){
  const date=dayAfter('2026-12-26',i),slots=slotsFor(date,now)
  assert.equal(slots.length,hours.length)
  assert.ok(isOpen(date,'14:00',now))
  assert.ok(slots.some(s=>s.state==='full'))
  assert.deepEqual(slots,slotsFor(date,now))
 }
 assert.equal(isOpen('2026-12-26','13:00',now),false)
 assert.equal(isOpen('2026-12-26','14:00',now),true)
 assert.equal(isOpen('2026-12-25','14:00',now),false)
})
test('dates read naturally and open on their own week',()=>{
 assert.equal(sayTime('11:30'),'오전 11:30');assert.equal(sayTime('14:00'),'오후 2:00');assert.equal(sayTime('12:00'),'오후 12:00')
 assert.equal(sayDate('2027-01-02'),'1월 2일 (토)')
 assert.equal(weekOf('2026-12-26','2026-12-26'),'2026-12-26')
 assert.equal(weekOf('2027-01-02','2026-12-26'),'2027-01-02')
 assert.equal(weekOf('2027-01-01','2026-12-26'),'2026-12-26')
})
test('a hair salon gets its own menu and a calendar in every draft',()=>{
 for(const text of ['미용실 예약','미용실 예약 앱을 만들고 싶어']){
  const {variants}=localComposition(text,'app',9)
  assert.equal(variants.length,9)
  for(const v of variants){
   const blocks=v.pages.flatMap(p=>p.blocks)
   assert.ok(blocks.some(b=>b.kind==='calendar'&&/예약$/.test(b.label)))
   assert.ok(!/강아지|발톱|목욕/.test(JSON.stringify(blocks)))
  }
 }
 assert.match(JSON.stringify(localComposition('반려동물 미용 예약','app',9).variants),/발톱 다듬기/)
})
