import assert from 'node:assert/strict'
import {test} from 'node:test'
import {localComposition} from '../src/composed/local'
import {validDesign,type Block} from '../src/composed/schema'
import {prompts} from './fixtures/mobile-priority-dev.mjs'

const homes=(text:string)=>localComposition(text,'app',9).variants.map(v=>v.pages[0].blocks)
const parts=(home:Block[])=>home.filter(b=>!['text','button'].includes(b.kind))
const group=(k:string)=>['list','cards','search'].includes(k)?'rows':k

test('homes open on what was asked and leave out parts nobody asked for',()=>{
 let first=0,clean=0,total=0
 for(const [id,text,main,other] of prompts as [string,string,string,string][]){
  const wanted=main.split(' '),asked=[...wanted,...other.split(' ')]
  const design=localComposition(text,'app',9)
  assert.ok(validDesign(design,undefined,9),id)
  for(const v of design.variants){
   const home=parts(v.pages[0].blocks);total++
   // Entries about one's own days come back as a figure or a graph.
   const summed=(b:Block)=>!!b.part&&['stats','chart'].includes(b.kind)&&asked.includes('field')
   first+=+(wanted.includes(group(home[0].kind))||summed(home[0]))
   // A calendar comes with the entries of its days.
   const entries=(b:Block)=>!!b.part&&b.kind==='list'&&wanted.includes('calendar')
   // The picture of a liked home stands beside the tool.
   clean+=+home.every(b=>asked.includes(group(b.kind))||summed(b)||entries(b)||b.part?.view==='browse'||wanted.includes('rows')&&(group(b.kind)==='rows'||b.kind==='choice'))
   assert.ok(v.pages.length>1&&v.pages[0].blocks.some(b=>b.kind==='button'||/^(?:cart|grid|tool)$/.test(b.part?.view||'')),id+' keeps a next step')
  }
 }
 assert.ok(first/total>=.88,'main part first '+first+'/'+total)
 assert.ok(clean/total>=.98,'only requested parts '+clean+'/'+total)
})
test('a shortcut to an unrequested page never stands above the main part',()=>{
 for(const home of homes('기숙사 세탁기가 비었는지, 몇 분 뒤에 끝나는지 보고 싶어.')){
  const at=home.findIndex(b=>b.kind==='button')
  assert.ok(home.slice(0,at).some(b=>group(b.kind)==='rows'||b.kind==='choice'))
  assert.ok(!home.some(b=>b.kind==='field'))
 }
})
test('a counter opens large, and leading rows take several forms',()=>{
 assert.ok(homes('뜨개질 단 수를 크게 세고 싶어.').every(h=>parts(h)[0].kind==='counter'&&parts(h)[0].look==='print'))
 const looks=homes('택배가 언제 오는지 한곳에서 보고 싶어.').map(h=>parts(h)[0]).filter(b=>b.kind==='list').map(b=>b.look)
 assert.ok(new Set(looks).size>=3)
})
test('stock titles do not sit above an unrelated screen',()=>{
 for(const text of ['기숙사 세탁기가 비었는지 보고 싶어.','동아리 회비를 누가 냈는지 확인하고 싶어.'])
  for(const home of homes(text))assert.ok(!home.some(b=>b.kind==='text'&&/오늘 남길 이야기|나에게 맞게|나의 보관함/.test(b.label)),text)
})
