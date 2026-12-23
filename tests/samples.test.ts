import assert from 'node:assert/strict'
import {test} from 'node:test'
import {localComposition} from '../src/composed/local'
import {wanted} from '../src/composed/exclusions'
import {sampleFor,neutral} from '../src/composed/samples'
import {prompts as first} from './fixtures/mobile-copy-dec23.mjs'
import {prompts as second} from './fixtures/mobile-copy-dec23b.mjs'

const blocks=(text:string)=>localComposition(text,'app',9).variants.flatMap(v=>v.pages.flatMap(p=>p.blocks))
const items=(text:string,kind:string)=>blocks(text).find(b=>b.kind===kind)?.items

test('items are written samples or neutral phrases, never words cut from the brief',()=>{
 for(const [id,text] of [...first,...second] as [string,string][]){
  for(const b of blocks(text))if(['list','cards','search','checklist','vote','audio'].includes(b.kind)){
   assert.equal(new Set(b.items).size,b.items.length,id)
   for(const item of b.items){
    assert.ok(!/최근 항목|즐겨찾기/.test(item),id+' '+item)
    assert.ok(!/^(?:않|표시하지|꽂고|돌면서|먹어|챙기|늦지)/.test(item),id+' '+item)
   }
  }
 }
})
test('familiar topics get their own examples',()=>{
 assert.deepEqual(items('동네 빵집을 돌면서 먹어 본 빵 목록을 보고 싶어','list'),['소금빵','무화과 깜빠뉴','밤식빵'])
 assert.deepEqual(items('캠핑 준비물을 체크리스트로 챙기고 싶어','checklist'),['텐트와 폴대','랜턴','침낭'])
 assert.equal(sampleFor('버스킹 공연 위치')?.subject,'곡')
 assert.notEqual(sampleFor('추출 시간을 재고 원두를 고르는 앱')?.subject,'재고')
 assert.equal(sampleFor('낡은 우표처럼 각진 수리함')?.subject,'수리')
 assert.equal(sampleFor('산책하며 본 새를 기록')?.subject,'새')
})
test('ruled-out features and corrections do not set the topic',()=>{
 assert.ok(!/음악/.test(wanted('줄넘기 횟수를 세고 싶어. 음악은 틀지 않을 거야.')))
 assert.ok(!/독서/.test(wanted('퍼즐 사진을 모아 보고 싶어. 독서 기록은 필요 없어.')))
 assert.ok(/배관/.test(wanted('동굴이 아니라 실내 배관의 공명음'))&&!/동굴/.test(wanted('동굴이 아니라 실내 배관의 공명음')))
 assert.equal(wanted('카메라 없이'),'카메라 없이')
})
test('neutral phrases read as a record of any subject',()=>{
 assert.deepEqual(neutral('list','치과'),['오늘 남긴 치과 기록','지난주 치과 기록','처음 남긴 치과 기록'])
 assert.equal(neutral('list','오늘')[1],'지난주 기록')
})
