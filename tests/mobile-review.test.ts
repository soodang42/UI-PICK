import {test} from 'node:test'
import assert from 'node:assert/strict'
import {reviewScores,reviewAreas} from '../src/preference/mobileReview'
import type {MobileBox} from '../src/composed/mobileAppeal'
import model from '../src/preference/mobile-review.json'

test('review model matches Python on synthetic phone elements, independent of DOM order',()=>{
 const boxes:MobileBox[]=(['button','image','row','field','text','icon'] as const)
  .map((k,i)=>[k,20+i*10,930-i*60,60+i*110,140+i*110])
 boxes[5]=['icon',70,130,610,690]
 const expected=[0.72931744,0.3906582,0.34160317,0.40777698,0.3924623,0.35437804]
 assert.deepEqual(reviewScores(boxes).map(v=>+v.toFixed(8)),expected)
 assert.deepEqual(reviewScores([...boxes].reverse()).reverse(),reviewScores(boxes))
 assert.deepEqual(reviewAreas(boxes).map(v=>v.box[0]),['button','field'])
 assert.deepEqual(reviewAreas([]),[])
 assert.deepEqual(reviewAreas(Array(251).fill(boxes[0])),[])
})

test('review point ranking improves AP and Brier in separate splits versus type and size models',()=>{
 assert.equal(model.enabled,true)
 for(const s of [model.metrics.valid,model.metrics.test]){
  for(const baseline of [s.type,s.size]){
   assert.ok(s.context.ap>baseline.ap)
   assert.ok(s.context.brier<baseline.brier)
   assert.ok(s.context.hits2>=baseline.hits2)
  }
 }
})
