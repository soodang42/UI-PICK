// Use node --import tsx with the exact same studio revision as the measured DOM.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import fs from 'node:fs'
import {localComposition} from '../../src/composed/local.ts'
import {footprint} from '../../src/composed/measureLayout.ts'
const report=JSON.parse(fs.readFileSync(process.argv[2]||'.local/first-fold/gallery/report.json','utf8'))
assert.equal(report.sha,createHash('sha256').update(fs.readFileSync('dist/index.html')).digest('hex'))
assert.deepEqual(report.errors,[])
const tests=JSON.parse(fs.readFileSync('experiments/ui-d/screens/manifest.json','utf8')).apps
const orders=tests.flatMap(t=>localComposition(t.prompt,'app',9).variants.map((item,i)=>{
 const ctx={form:item.proportions,nav:item.nav,brief:t.prompt}
 const home=item.pages[0].blocks
 const button=home.findIndex(b=>b.kind==='button')
 assert.ok(button>=0)
 const predicted=footprint(home.slice(0,button+1),ctx)
 return {key:t.key,option:i+1,predicted,kinds:home.map(b=>b.kind)}
}))

const data=orders.map(({key,option,predicted,kinds})=>{
 const row=report.rows.find(r=>r.key===key&&r.option===option)
 assert.deepEqual(kinds,row.rows.map(b=>b[0]))
 const head=kinds[0]==='text'?'t':'n'
 const leading=kinds.find(k=>!['text','button'].includes(k))||'-'
 return [tests.findIndex(t=>t.key===key),head+'-'+leading,Math.round(predicted+row.margin/row.scale)]
})
assert.equal(data.length,567)
fs.writeFileSync('training/visual_homes/folds.csv','app,lead,room\n'+data.map(t=>t.join(',')).join('\n')+'\n')
