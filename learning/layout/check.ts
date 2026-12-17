// End-to-end challenge, kept out of all fitting code. Run via node --import tsx learning/layout/check.ts
import {registerHooks} from 'node:module'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
registerHooks({load(url,context,next){
 return /\.(webp|css)$/.test(url)?{shortCircuit:true,format:'module',source:'export default ""'}:next(url,context)
}})
const {makeProject}=await import('../../src/data')
const {startDesign,readProject}=await import('../../src/project/model')
const {generateFlow}=await import('../../src/screens/flow')
const {newPlan,quickDesign}=await import('../../src/planning/creation')
const {localPlan}=await import('../../src/planning/model')
const {routeMap}=await import('../../src/routes/model')
const blind=process.argv.includes('--blind')
const data:string[][]=(blind?['blind']:['unseen','mixed']).flatMap(name=>JSON.parse(readFileSync('learning/layout/'+name+'.json','utf8')))
assert.equal(data.length,blind?24:40)
const aggregate={quick:{app:0,web:0},planned:{app:0,web:0}}
let routeIssues=0
const outputs=[]
for(const [text,wanted,token] of data){
 const p=startDesign(generateFlow(makeProject(text)),'both')
 const quick=quickDesign(p),planned=newPlan(p,localPlan(p))
 const generated=quick.screens.map(s=>s.id.split('tool_')[1]).filter(Boolean)
 const expected=wanted.split(' ')
 const missing=expected.filter(a=>!generated.includes(a))
 const found=quick.planning?.composition?.topic.includes(token)??false
 for(const saved of [quick,planned]){
   readProject(JSON.parse(JSON.stringify(saved)))
   for(const surface of ['app','web'] as const){
     const issues=routeMap(saved,surface,'a',true).issues
     if(issues.length)console.log(outputs.length+1,surface,saved===quick?'quick':'planned',issues)
     routeIssues+=issues.length
     if(!blind)assert.deepEqual(issues,[],text)
   }
 }
 const dual=quick.web!.pages.map(s=>s.id.split('tool_')[1]).filter(Boolean)
 for(const ui of [quick.screens,quick.web!.pages,planned.screens,planned.web!.pages]){
   const got=ui.map(s=>s.id.split('tool_')[1]).filter(Boolean)
   if(expected.every(k=>got.includes(k))){
     aggregate[ui===quick.screens||ui===quick.web!.pages?'quick':'planned'][ui===quick.screens||ui===planned.screens?'app':'web']++
   }else if(!blind)assert.fail(text+' → '+got.join(', '))
 }
 outputs.push({topic:quick.planning?.composition?.topic||quick.name,missing,generated,found,expected,
   both:!missing.length&&expected.every(a=>dual.includes(a))})
}
console.table(outputs.map(x=>[x.topic,x.generated.join(' '),x.missing.join(' '),x.found]))
console.log(JSON.stringify({complete:outputs.filter(x=>x.both).length,topic:outputs.filter(x=>x.found).length,
 expected:outputs.flatMap(x=>x.expected).length,generated:outputs.flatMap(x=>x.generated).length,missing:outputs.flatMap(x=>x.missing).length,aggregate,routeIssues}))
