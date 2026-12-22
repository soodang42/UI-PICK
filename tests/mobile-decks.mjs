// node --import tsx tests/mobile-decks.mjs
// Internal development coverage only. A different block order (including a
// heading) does not imply a perceptually different or preferred design.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {localComposition} from '../src/composed/local.ts'
import {validComposition} from '../src/composed/schema.ts'
const tests=JSON.parse(fs.readFileSync('experiments/ui-d/screens/manifest.json','utf8')).apps
let good=0,failures=[],folds=0,distinct=0
const plan=[]
for(const test of tests){
 const t=test.prompt
 const d=localComposition(t,'app',9)
 if(!validComposition({origin:'local',design:d,index:8})){failures.push([test.key,d.name])}else good++
 const layouts=new Set(d.variants.map(v=>v.pages[0].blocks.map(b=>b.kind).join(',')))
 const lead=new Set(d.variants.map(v=>v.pages[0].blocks.find(b=>!['button','text'].includes(b.kind))?.kind))
 const dock=new Set(d.variants.map(v=>v.suggestedDock))
 folds+=layouts.size;distinct+=lead.size
 plan.push([test.key,d.name,layouts.size,lead.size,dock.size])
}
console.log({good,failures,folds,distinct,worst:plan.sort((a,b)=>a[2]-b[2]).slice(0,4)})
assert.equal(good,tests.length)
assert.ok(plan.every(([, , layouts])=>layouts>=8),'Check repeated home layouts')
