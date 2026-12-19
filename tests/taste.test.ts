import assert from 'node:assert/strict'
import {test} from 'node:test'
import {compositionAxes,emptyPreference,learn,learnChoice,migrate,nomination,tastes} from '../src/composed/taste'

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

test('focused choices learn only supported visible differences and preserve other weights',()=>{
 const old={count:3,share:true,weights:Array(23).fill(.08)}
 const group=[0,1].map(v=>({features:Array(23).fill(v),support:Array(23).fill(true),base:null}))
 const next=learnChoice(old,group,1,'control')
 assert.equal(next.count,4)
 assert.equal(next.share,true)
 assert.deepEqual(next.weights.map((v,i)=>v!==old.weights[i]?i:-1).filter(i=>i>=0),[16,17,18])
 assert.equal(tastes(next)[0].key,'stretch')
 assert.deepEqual(learnChoice(old,group,1,'control'),next)
 group[0].support.fill(false,16,19)
 assert.equal(learnChoice(old,group,1,'control'),old)
 assert.equal(learnChoice(old,group,0,'control'),old)
 assert.equal(learnChoice(old,group,1,'type').count,4)
 const symbols=learnChoice(emptyPreference(),group,1,'symbol')
 assert.deepEqual(nomination(group,symbols),{personal:true,index:1})
 group[1].support.fill(false,19,23)
 assert.equal(nomination(group,symbols),null)
})

test('v1 profiles retain votes, sharing decision, pixel and mobile weights across migration',()=>{
 for(const web of [true,false])for(const oldLength of [7,10]){
  const old={count:5,share:web,weights:Array.from({length:oldLength+68+(web?0:71)},(_,i)=>i/100)}
  const next=migrate(old,web)
  assert.deepEqual(next,{...old,weights:[...old.weights.slice(0,oldLength),...Array(23-oldLength).fill(0),...old.weights.slice(oldLength)]})
  assert.equal(migrate(next,web),next)
 }
})
