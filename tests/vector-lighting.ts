import assert from 'node:assert/strict'
import test from 'node:test'
import {lighting} from '../src/composed/vectorLighting.ts'
import model from '../src/composed/vector-lighting.json' with {type:'json'}

test('vector shading ranks unseen shape pairs above the coin-flip baseline',()=>{
  assert.equal(model.enabled,true)
  assert.equal(model.train+model.test,338)
  assert.equal(model.trainPaths+model.testPaths,3205)
  assert.ok(model.brier<model.base)
  assert.equal(model.pairsByIcon,95)
  assert.ok(model.pairInterval[0]>.5 && model.agreement>model.pairInterval[0])
  assert.ok(model.pairInterval[1]>model.agreement && model.pairInterval[1]<=1)
})
test('shading estimate agrees with Python on size, shape and order combinations',()=>{
  for (const [width,height,order,result] of [
    [.4,.27,.75,.54433065],[.1,.2,0,.41214762],[.9,.7,.1,.71124237]
  ]){
    assert.ok(Math.abs(lighting({width,height,order})-result)<1e-7)
  }
})
test('non-area paths and invalid measurements do not trigger this treatment',()=>{
  for (const width of [0,-1,NaN,Infinity])assert.equal(lighting({width,height:.7,order:.5}),0)
  assert.equal(lighting({width:1.25,height:.8,order:2}),lighting({width:1,height:.8,order:1}))
  assert.equal(lighting({width:.6,height:.8,order:NaN}),0)
})
