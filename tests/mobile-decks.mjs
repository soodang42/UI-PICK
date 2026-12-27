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
// A home keeps to what the request asks for, so a request about one thing has
// few block orders to offer. The form of the leading part then tells homes apart.
const shape=v=>{
 const blocks=v.pages[0].blocks,lead=blocks.find(b=>!['button','text'].includes(b.kind)&&b.part?.view!=='find')
 return blocks.map(b=>b===lead?b.kind+':'+(b.part?.form||b.look||''):b.kind).join(',')
}
for(const test of tests){
 const t=test.prompt
 const d=localComposition(t,'app',9)
 if(!validComposition({origin:'local',design:d,index:8})){failures.push([test.key,d.name])}else good++
 const layouts=new Set(d.variants.map(v=>shape(v)))
 const lead=new Set(d.variants.map(v=>v.pages[0].blocks.find(b=>!['button','text'].includes(b.kind))?.kind))
 const dock=new Set(d.variants.map(v=>v.suggestedDock))
 folds+=layouts.size;distinct+=lead.size
 plan.push([test.key,d.name,layouts.size,lead.size,dock.size])
}
console.log({good,failures,folds,distinct,worst:plan.sort((a,b)=>a[2]-b[2]).slice(0,4)})
assert.equal(good,tests.length)
assert.ok(plan.every(([, , layouts])=>layouts>=4),'Check repeated home layouts')
assert.ok(plan.filter(([, , layouts])=>layouts>=8).length>=plan.length*.8,'Most requests keep at least eight different homes')
