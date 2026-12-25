// node --import tsx tests/mobile-heldout.mjs [dec23|dec23b|dec23c]
// Scores the device engine on held-out requests written during the Dec 23
// exclusion work. dec23 (A) and dec23b (B) were measured once and then used to
// fix the engine, so they are development data now; dec23c (C, the default) is
// the current measurement set. Write a new set before the next measurement.
const set='mobile-fresh-'+(['dec23','dec23b','dec23c'].includes(process.argv[2])?process.argv[2]:'dec23c')
const {prompts}=await import('./fixtures/'+set+'.mjs')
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
