// node --import tsx tests/mobile-heldout.mjs
// Scores the device engine on held-out requests written after the Dec 23
// exclusion fix. Keep this set for measurement: fixing its failures turns it
// into development data, so write a new set before the next measurement.
import {prompts} from './fixtures/mobile-fresh-dec23.mjs'
import {localComposition} from '../src/composed/local.ts'

const split=s=>s.trim().split(/\s+/).filter(Boolean)
let all=0,noMissing=0,noLeaks=0
const rows=[]
for(const [id,text,required,forbidden] of prompts){
 const must=split(required),ban=split(forbidden)
 const homes=localComposition(text,'app',9).variants.map(v=>new Set(v.pages.flatMap(p=>p.blocks.map(b=>b.kind))))
 const missing=must.filter(k=>homes.some(h=>!h.has(k))),leaked=ban.filter(k=>homes.some(h=>h.has(k)))
 if(!missing.length)noMissing++
 if(!leaked.length)noLeaks++
 if(!missing.length&&!leaked.length)all++
 rows.push({id,missing:missing.join(' '),leaked:leaked.join(' ')})
}
console.table(rows.filter(r=>r.missing||r.leaked))
console.log({total:prompts.length,all9:all,noMissing,noLeaks})
