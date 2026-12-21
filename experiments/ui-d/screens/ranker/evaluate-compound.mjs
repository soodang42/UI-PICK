// Run with Node. --baseline-only never loads multi.ts. --details prints individual misses.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {parseArgs} from 'node:util'
import {build} from 'esbuild'
import {entries} from './model.ts'

const {values:flags}=parseArgs({options:{'baseline-only':{type:'boolean'},details:{type:'boolean'},final:{type:'boolean'},unseen:{type:'boolean'},holdout:{type:'boolean'},external:{type:'boolean'}}})
assert.ok([flags.final,flags.unseen,flags.holdout,flags.external].filter(Boolean).length<=1)
const raw=readFileSync(new URL(flags.external?'./compound-external.json':flags.holdout?'./compound-holdout.json':flags.unseen?'./compound-unseen.json':flags.final?'./compound-final.json':'./compound-blind.json',import.meta.url),'utf8').replaceAll('\r\n','\n')
assert.equal(createHash('sha256').update(raw).digest('hex'),flags.external?'ecf0520510a003f68913ffa24c3b915a53d29eb8c85dbd8f49e5d2ce927a33f3':flags.holdout?'74509735d6f8b314cfd4b67df95c1dbffc5536a5ed24c174e1bc3c161446200e':flags.unseen?'f802b5c06beb5dcc2485bca16ace8bcb9c65081e58fdb7e844f4cc21e5ec1a24':flags.final?'d2f796b5b777fd451b2ca125444c8cfcf84714ef4e5c7bc351fc650f62049f20':'e4f5362549e180469e2cda3066b997e3a17038f35b6b237b35567eca06901918')
const categories=flags.external?[['two',40,2],['three',20,3],['four',10,4],['same-action',10,2]]:flags.holdout?[['two',32,2],['three',16,3],['four',8,4],['same-action',8,2]]:flags.unseen?[['two',24,2],['three',12,3],['four',6,4],['same-action',6,2]]:flags.final?[['two',20,2],['three',12,3],['four',4,4],['same-action',4,2]]:[
 ['two',24,2],['three',10,3],['four',4,4],['same-action',6,2],
 ['single',8,1],['mixed',6,1],['negative',6,0]
]
const groups=categories.flatMap(([name,size,arity])=>Array(size).fill({name,arity}))
const rows=JSON.parse(raw)
assert.equal(rows.length,groups.length)
for(const [i,[,expected]] of rows.entries()){
 const {name,arity}=groups[i]
 assert.equal(expected.length,arity)
 assert.equal(new Set(expected.map(([action])=>action)).size,name==='same-action'?1:arity)
 for(const [action,...names] of expected){
  assert.ok(names.length)
  for(const name of names)assert.ok(entries.some(e=>e.name===name&&e.actions.includes(action)),name)
 }
}

async function load(file){
 const entry=fileURLToPath(new URL(file,import.meta.url))
 const bundle=await build({entryPoints:[entry],bundle:true,write:false,format:'esm',platform:'browser'})
 return import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].contents).toString('base64'))
}

// Maximum one-to-one matching. A top-three list can cover either of two needs
// with the same action. Reassign it if a later list can cover only one of them.
function hits(expected,found,k){
 const owner=new Map()
 function assign(i,seen){
  const {action,items}=found[i]
  for(const [j,[want,...names]] of expected.entries()){
   if(seen.has(j)||action!==want||!items.slice(0,k).some(item=>names.includes(item.name)))continue
   seen.add(j)
   if(!owner.has(j)||assign(owner.get(j),seen)){
    owner.set(j,i)
    return true
   }
  }
  return false
 }
 for(const i of found.keys())assign(i,new Set())
 return owner.size
}

const pct=(n,d)=>d?(100*n/d).toFixed(1)+'%':'-'
function summarize(scores){
 const sum=f=>scores.reduce((total,s)=>total+f(s),0)
 const want=sum(s=>s.want),got=sum(s=>s.got)
 // Extra counts overproduction per request. FP also includes wrong guesses.
 const stats={requests:scores.length,want,got,extra:sum(s=>Math.max(0,s.got-s.want))}
 for(const k of [1,3]){
  const matched=sum(s=>s[k])
  stats['hits@'+k]=matched
  stats['FP@'+k]=got-matched
  stats['P@'+k]=pct(matched,got)
  stats['R@'+k]=pct(matched,want)
  stats['all@'+k]=sum(s=>Number(s[k]===s.want&&s.got===s.want))
 }
 return stats
}

function evaluate(label,predict){
 console.log(label)
 const scores=rows.map(([query,expected],i)=>{
  const found=predict(query)??[]
  assert.ok(Array.isArray(found),'Expected a list of suggestions')
  const want=expected.length,got=found.length
  const score={group:groups[i].name,want,got,1:hits(expected,found,1),3:hits(expected,found,3)}
  if(flags.details&&(got!==want||score[1]!==want)){
   const predicted=found.map(({action,items})=>[action,...items.slice(0,3).map(item=>item.name)])
   console.log(JSON.stringify({row:i+1,...score,query,expected,predicted}))
  }
  return score
 })
 const report={total:summarize(scores),compound:summarize(scores.filter(s=>s.want>1))}
 for(const [name] of categories)report[name]=summarize(scores.filter(s=>s.group===name))
 console.table(report)
}

const {suggest}=await load('./index.ts')
evaluate('suggest',query=>{
 const result=suggest(query)
 return result?[result]:[]
})
if(!flags['baseline-only']){
 const {planKit}=await load('../recommendKit.ts')
 evaluate('planKit',planKit)
}
