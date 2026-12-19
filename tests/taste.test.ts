import assert from 'node:assert/strict'
import {test} from 'node:test'
import {compositionAxes,emptyPreference,learn,nomination,tastes} from '../src/composed/taste'

const bright=[.9,.2,.1,.4,.3,.2,.1]
const dark=[.1,.7,.4,.9,.8,.7,.6]
const samples=[{features:bright,base:null},{features:dark,base:null}]

test('a favorite changes only the new profile and does not require a mobile rating',()=>{
 const p=emptyPreference()
 assert.equal(nomination(samples,p),null)
 const next=learn(p,dark,[bright])
 assert.equal(next.count,1)
 assert.deepEqual(p,emptyPreference())
 assert.deepEqual(nomination(samples,next),{index:1,personal:true})
 assert.equal(tastes(next)[0].key,'dark')
 assert.ok(tastes(next).length<=3)
 assert.equal(next.share,false)
})

test('ties and duplicate comparisons cannot inflate confidence',()=>{
 const p=emptyPreference()
 assert.equal(learn(p,dark,[dark]),p)
 const a=learn(p,dark,[bright]),b=learn(p,dark,[bright,bright,bright])
 assert.equal(a.count,b.count)
 assert.ok(a.weights.every((v,i)=>Math.abs(v-b.weights[i])<1e-12))
 assert.equal(nomination(samples.map(s=>({...s,base:4})),p),null)
})

test('personal badge can only favor the personal winner',()=>{
 const rated=samples.map((s,i)=>({...s,base:i?1:7}))
 const p=emptyPreference()
 assert.deepEqual(nomination(rated,p),{index:0,personal:false})
 assert.deepEqual(nomination(rated,learn(p,dark,[bright])),{index:1,personal:true})
})

test('distinguishes a focal accent, mirrored balance and vertical detail independently',()=>{
 const x=Array(68).fill(0)
 assert.deepEqual(compositionAxes(x),[.5,.5,.5])
 x[1]=.18;x[25]=.05;x[34]=.35;x[59]=.9
 const [balance,spot,top]=compositionAxes(x)
 x.fill(.1,59);x[32]=.16;x[34]=.65
 const [offset,wash,bottom]=compositionAxes(x)
 assert.ok(balance>offset && spot>wash && top>bottom)
})
