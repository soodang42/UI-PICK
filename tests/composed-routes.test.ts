import assert from 'node:assert/strict'
import test from 'node:test'
import type {Page} from '../src/composed/schema'
import {connectPages} from '../src/composed/routes'

const page=(name:string,...destinations:string[]):Page=>({name,
 blocks:destinations.map(d=>({kind:'button',items:[d],label:d,span:'full'}))})
const tabs=['홈','보관함','나'].map(target=>({label:target,target,icon:'home'}))
const targets=(p:Page)=>p.blocks.map(b=>b.items[0])

test('a missing branch gains an entry, linked pages and tab destinations remain untouched',()=>{
 const pages=[page('시작 화면','홈'),page('홈','보관함'),page('촬영','후보 선택'),page('후보 선택'),
  page('분석 결과'),page('보관함'),page('나')]
 const connected=connectPages(pages,tabs)
 assert.deepEqual(targets(connected[1]),['보관함','촬영'])
 assert.deepEqual(targets(connected[2]),['후보 선택'])
 assert.deepEqual(targets(connected[3]),['분석 결과'])
 assert.deepEqual(targets(pages[1]),['보관함'])
 assert.deepEqual(connectPages(connected,tabs),connected)
 assert.equal(connectPages(pages,[]),pages)
})

test('layout buttons count as real links, even when their labels differ from the target',()=>{
 const home=page('홈')
 home.blocks.push({kind:'layout',span:'full',label:'작업 영역',items:['0|col||','1|button|계속|target=새 작업 form=fill']})
 const pages=[home,page('새 작업','작업 상세'),page('작업 상세'),page('보관함'),page('나')]
 assert.deepEqual(connectPages(pages,tabs),pages)
})

test('an isolated cycle becomes reachable once and a home-only preview stays untouched',()=>{
 const pages=[page('홈'),page('메모','달력'),page('달력','메모'),page('나'),page('보관함')]
 const connected=connectPages(pages,tabs)
 assert.deepEqual(targets(connected[0]),['메모'])
 assert.deepEqual(connected.slice(1),pages.slice(1))
 const preview=[page('홈')]
 assert.equal(connectPages(preview,tabs),preview)
})
