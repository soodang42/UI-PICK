// Evaluation only. This program is not imported by the trainer or by the app.
// Use a snapshot directory (containing ranker/) to compare earlier implementations.
import {build} from 'esbuild'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {fileURLToPath} from 'node:url'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
import {entries} from './model.ts'
const here=fileURLToPath(new URL('..',import.meta.url))
const secondary=process.argv.includes('--second')
const finalPack=process.argv.includes('--blind')
const packs=finalPack?[
 ['unseen-pack-d.json','3229494bbf9105c2947dfd7e16637e3147c46f1383bef09a8a3dbb161829f57e']
]:secondary?[
 ['unseen-pack-c.json','2fdabc46c456d47d311d5777ab2f4603f38c511024fff43f4d3178daa4f46c4b']
]:[
 ['unseen-pack-a.json','a6bb48748ec48e8e93e8fc140796c7bf018e73c9d38547176f1d2f7e7269e3d5'],
 ['unseen-pack-b.json','03625646c554233dd133069aa267d75540f91ad1d715bb87efb66082ad503433']
]
const normalize=t=>t.normalize('NFKC').replace(/[\s\p{P}]/gu,'')
const training=Object.values(JSON.parse(readFileSync(new URL('utterances.json',import.meta.url)))).flat()
const dev=JSON.parse(readFileSync(new URL('fresh-requests.json',import.meta.url))).map(row=>row[0])
const seen=new Set([...training,...dev].map(normalize))
if(finalPack)for(const id of ['a','b','c']){
 for(const [q] of JSON.parse(readFileSync(new URL('unseen-pack-'+id+'.json',import.meta.url),'utf8')))seen.add(normalize(q))
}
const rows=packs.flatMap(([file,hash])=>{
 const buf=readFileSync(new URL(file,import.meta.url),'utf8').replaceAll('\r\n','\n')
 assert.equal(createHash('sha256').update(buf).digest('hex'),hash,file)
 return JSON.parse(buf.replace(/^\uFEFF/,''))
})
assert.equal(rows.length,finalPack?64:secondary?80:100)
for(const [text,action,names] of rows){
 assert.ok(!seen.has(normalize(text)),'duplicate phrase')
 seen.add(normalize(text))
 if(action===null)assert.equal(names.length,0)
 else{
  assert.ok(names.length)
  for(const name of names)assert.ok(entries.some(i=>i.name===name&&i.actions.includes(action)),name)
 }
}
const count=xs=>xs.filter(Boolean).length
const dirs=process.argv.slice(2).filter(x=>!x.startsWith('--'))
const runs=dirs.map(dir=>({dir,name:'reference'}))
runs.push({dir:here,name:'without language'},{dir:here,name:'current'})
for(const {dir,name} of runs){
 // The ablation uses the same candidate constraints and team model.
 const plugins=name==='without language'?[{name:'disable-language',setup(b){
   b.onLoad({filter:/language-model\.ts$/},()=>({contents:'export const lexicon={}',loader:'ts'}))
 }}]:[]
 const bundle=await build({entryPoints:[resolve(dir,'ranker/index.ts')],bundle:true,plugins,write:false,format:'esm'})
 const {suggest}=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].contents).toString('base64'))
 const scores=rows.map(([text,action,names],i)=>{
  const found=suggest(text)
  const correct=action!==null&&action===found?.action
  const rank=correct?found.items.findIndex(c=>names.includes(c.name)):-1
  if(process.env.DETAIL&&(action?rank<0:found))console.log(i+1,action,names,found?.items.map(e=>e.name),text)
  return {action,correct,rank,skip:!found}
 })
 const positive=scores.filter(s=>s.action)
 const negative=scores.filter(s=>!s.action)
 const summarize=xs=>({N:xs.length,action:count(xs.map(x=>x.correct)),first:count(xs.map(x=>x.rank===0)),top3:count(xs.map(x=>x.rank>=0)),skip:count(xs.map(x=>x.skip))})
 console.log(name,summarize(positive),{abstain:count(negative.map(x=>x.skip)),N:negative.length})
 if(name==='current')console.table(Object.fromEntries([...new Set(positive.map(p=>p.action))].map(a=>[a,summarize(positive.filter(s=>s.action===a))])))
}