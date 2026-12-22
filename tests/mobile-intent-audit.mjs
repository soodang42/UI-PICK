// node --import tsx tests/mobile-intent-audit.mjs [--fresh] [--before] [--json]
// Internal diagnostic, no training or automatic changes to the expected answers.
// Optional --before requires the local source snapshot; default uses live source.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
const fresh=process.argv.includes('--fresh')
const file=fresh?'./fixtures/mobile-fresh.mjs':'./fixtures/mobile-intent.mjs'
const {prompts}=await import(file)

const sha=createHash('sha256').update(readFileSync(new URL(file,import.meta.url),'utf8').replaceAll('\r\n','\n')).digest('hex')
assert.equal(sha,fresh?'684535b9928765183969bb2a4e5f0d0bd8d98bd2b1001aa2ad51ac66644efbd1':'c0122ba540adb95746767e7b5a3642cf6e7963757a1e5f32f245264562bfb2ad','Changed prompts or labels invalidate the original baseline')
const before=process.argv.includes('--before')
const code=before?'../.local/before12/src/composed/':'../src/composed/'
const {localComposition}=await import(code+'local.ts')
const {validComposition,pattern}=await import(code+'schema.ts')
const count=9
const split=s=>s.trim().split(/\s+/)
assert.equal(new Set(prompts.map(([id])=>id)).size,prompts.length)
const rows=[]
for(const [id,text,required,forbidden,style={}] of prompts){
 const must=split(required),ban=split(forbidden)
 assert.ok(!must.some(k=>ban.includes(k))&&[...must,...ban].every(k=>Object.hasOwn(pattern,k)),id)
 const design=localComposition(text,'app',count)
 assert.equal(design.variants.length,count,id)
 for(const [index,v] of design.variants.entries()){
  const valid=validComposition({origin:'local',design,index})
  const kinds=new Set(v.pages.flatMap(p=>p.blocks.map(b=>b.kind)))
  const missing=must.filter(k=>!kinds.has(k))
  const leaked=ban.filter(k=>kinds.has(k))
  const styleMiss=Object.entries(style).filter(([key,val])=>String(v[key]).toLowerCase()!==val.toLowerCase()).map(([key])=>key)
  const functions=valid&&!missing.length&&!leaked.length
  // If an explicit tool remains on another page, does the main button
  // open on a requested tool? This is a secondary measure, never an oracle.
  const home=v.pages[0].blocks
  const onHome=home.map(b=>b.kind)
  const button=home.find(b=>b.kind==='button')
  const destination=v.pages.slice(1).find(p=>p.name===button?.items[0])
  const first=destination?.blocks[0]?.kind
  const eligible=must.some(k=>kinds.has(k)&&!onHome.includes(k))
  rows.push({id,index,valid,missing,leaked,styleMiss,functions,all:functions&&!styleMiss.length,
   eligible,first: first??null,opened:eligible&&must.includes(first)})
 }
}
const total=rows.length
const details=prompts.map(([id])=>{
 const batch=rows.filter(row=>row.id===id)
 const collect=key=>[...new Set(batch.flatMap(row=>row[key]))]
 return {id,valid:batch.every(row=>row.valid),functions:batch.filter(row=>row.functions).length,
  all:batch.filter(row=>row.all).length,missing:collect('missing'),leaked:collect('leaked'),styleMiss:collect('styleMiss'),
  eligible:batch.filter(row=>row.eligible).length,opened:batch.filter(row=>row.opened).length}
})
const pairs=[...new Set(details.map(row=>row.id.slice(0,-1)))]
const summary={
 snapshot:before?'before12':'working copy',sha,
 briefs:{total:details.length,all9:details.filter(row=>row.all===count).length,functions9:details.filter(row=>row.functions===count).length,
  noMissing:details.filter(row=>!row.missing.length).length,noLeaks:details.filter(row=>!row.leaked.length).length,
  explicitStyle:prompts.filter(row=>row[4]).length,styleMiss:details.filter(row=>row.styleMiss.length).length},
 scenarios:fresh?undefined:{total:pairs.length,bothPass:pairs.filter(pair=>details.filter(row=>row.id.startsWith(pair)).every(row=>row.all===count)).length},
 drafts:{total,valid:rows.filter(row=>row.valid).length,functions:rows.filter(row=>row.functions).length,all:rows.filter(row=>row.all).length,
  eligible:rows.filter(row=>row.eligible).length,opened:rows.filter(row=>row.opened).length}
}
if(process.argv.includes('--json'))console.log(JSON.stringify({summary,details,rows}))
else {
 console.log(summary)
 console.table(details.map(d=>({...d,missing:d.missing.join(' '),leaked:d.leaked.join(' '),styleMiss:d.styleMiss.join(' ')})))
}
