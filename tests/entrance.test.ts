import assert from 'node:assert/strict'
import test from 'node:test'
import type {Project,Taste} from '../src/types'
import {entranceEffects,entranceFor} from '../src/studio/entrance.ts'

const taste=(motion:string):Taste=>({motion,color:'#333333',font:'Arial',radius:8,spacing:12,structure:'list',large:false})
const threads={type:'app-inbox-threads'}

test('resolve one default per type, including legacy 기본 values',()=>{
 assert.deepEqual([...entranceEffects],['페이드','슬라이드','바운스','확대','없음'])
 for(const [type,expected] of [['modal','확대'],['bottom-sheet','슬라이드'],['toast','페이드'],
  ['pro-love','바운스'],['detail','없음'],[threads.type,'슬라이드']]){
  const entry=entranceFor({},{type})
  assert.equal(entry.defaultMotion,expected)
  assert.equal(entry.motion,expected)
  assert.deepEqual(entranceFor({},{type,style:{motion:'기본'}}),entry)
 }
})

test('explicit choices outrank automatic motion, including either opt-out',()=>{
 const p={taste:taste('페이드')}
 assert.equal(entranceFor(p,threads).motion,'슬라이드')
 assert.equal(entranceFor(p,{type:'title'}).motion,'페이드')
 const none=entranceFor(p,{...threads,style:{motion:'없음',entrySpeed:2}})
 assert.equal(none.motion,'없음')
 assert.equal(none.duration,undefined)
 const still={taste:taste('없음')}
 assert.equal(entranceFor(still,threads).motion,'없음')
 assert.equal(entranceFor(still,{...threads,style:{motion:'확대'}}).motion,'확대')
})

test('locked elements keep the inherited motion from when they were locked',()=>{
 const frozen={design:{} as Project['design'],taste:taste('확대')}
 const p={taste:taste('페이드')}
 assert.equal(entranceFor(p,{type:'title',frozen,locked:true}).motion,'확대')
 assert.equal(entranceFor(p,{type:'title',frozen,locks:{motion:true}}).motion,'확대')
 assert.equal(entranceFor(p,{type:'title',frozen,locks:{color:true}}).motion,'페이드')
})

test('preview timing supports defaults and ignores gesture speed',()=>{
 assert.equal(entranceFor({},{...threads,style:{entrySpeed:2}}).duration,275)
 assert.equal(entranceFor({},{type:'pro-love',style:{entrySpeed:.5}}).duration,920)
 assert.equal(entranceFor({},{...threads,style:{speed:2,entrySpeed:0}}).duration,550)
})
