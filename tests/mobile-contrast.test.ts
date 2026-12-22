import test from 'node:test'
import assert from 'node:assert/strict'
import {localComposition} from '../src/composed/local'
import {fold} from '../src/composed/measureLayout'
import {predictOverlap,contrastFeatures} from '../src/composed/homeContrast'
import {columnsFor} from '../src/composed/collectionFit'
import {directions} from '../src/composed/directions'
import {nouns} from '../src/composed/briefNouns'
import weights from '../src/composed/contrast.json'

test('overlap uses both orders equally and keeps the published feature schema',()=>{
 const brief='영화 소품을 사진과 메모로 정리하고 크기를 비교하는 앱'
 const nine=localComposition(brief,'app',9).variants
 const views=nine.map(v=>fold(v.pages[0].blocks,{brief,form:v.proportions!,nav:v.nav}))
 for(const a of views)for(const b of views){
  const score=predictOverlap(a,b)
  assert.ok(score>=0&&score<=1)
  assert.ok(Math.abs(score-predictOverlap(b,a))<1e-10)
  assert.deepEqual(Object.keys(contrastFeatures(a,b)),Object.keys(weights.weights))
 }
 assert.deepEqual(nine.slice(0,3),localComposition(brief).variants)
 assert.ok(directions(brief).every(r=>r.structure.length===8&&r.structure.every(Number.isInteger)))
})
test('short labels can share a row while edited descriptions retain space',()=>{
 assert.ok(columnsFor(['오래된 종이','표백지','질감지']))
 assert.ok(!columnsFor(['오래된 종이|빛이 바래 황갈색으로 변한 표면','표백지']))
 assert.ok(!columnsFor(['한 개']))
 assert.ok(!columnsFor(['하나','둘','셋','넷','다섯']))
})
test('noun extraction omits short function words, contact details and predicates',()=>{
 const terms=nouns('흰 배경에 만년필을 써서 필기한 뒤의 번짐을 기록하고 잉크 샘플을 모아서 비교하는 앱 hello@example.com')
 assert.ok(terms.includes('만년필')&&terms.includes('샘플'))
 assert.ok(!terms.some(t=>['배경','배경에','써서','필기한','뒤의','모아서','hello','example'].includes(t)))
})
