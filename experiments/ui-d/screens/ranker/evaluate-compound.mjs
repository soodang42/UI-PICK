// Run with Node. --baseline-only never loads multi.ts. --details prints individual misses.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {parseArgs} from 'node:util'
import {build} from 'esbuild'
import {entries} from './model.ts'

const suite={
 mix28:['mix28','26079a1c2819fbe4ae3fe5cf8a241d34aba4a6af9fbfc936502077372fd97c55',[40,20,10,10]],
 field27:['field27','bfce57432361a04aeb307a678a7853e07b1654fa207f531926690dc071cf65b8',[40,20,10,10]],
 dialog:['dialog','acc57d2e69c51417e7957c839ee8ba2d5630d1d98ccfd22d2a17106118b4d37a',[24,12,6,6]],
 field26:['field26','3e111202733933c3f5b7c4eea40692497615bb6dd03bd1dcab4a7cae3cb919bd',[40,20,10,10]],
 default:['blind','e4f5362549e180469e2cda3066b997e3a17038f35b6b237b35567eca06901918',[24,10,4,6,8,6,6]],
 final:['final','d2f796b5b777fd451b2ca125444c8cfcf84714ef4e5c7bc351fc650f62049f20',[20,12,4,4]],
 unseen:['unseen','f802b5c06beb5dcc2485bca16ace8bcb9c65081e58fdb7e844f4cc21e5ec1a24',[24,12,6,6]],
 holdout:['holdout','74509735d6f8b314cfd4b67df95c1dbffc5536a5ed24c174e1bc3c161446200e',[32,16,8,8]],
 external:['external','ecf0520510a003f68913ffa24c3b915a53d29eb8c85dbd8f49e5d2ce927a33f3',[40,20,10,10]]
}
const names=Object.keys(suite).filter(name=>name!=='default')
const options=[...names,'baseline-only','details','json','gate','first']
const {values:flags}=parseArgs({options:Object.fromEntries(options.map(k=>[k,{type:'boolean'}]))})
assert.ok(!flags.first||flags.gate,'--first requires --gate')
assert.ok(!flags.gate||!flags['baseline-only'],'--gate requires the full recommendation engine')
const selected=names.filter(n=>flags[n])
assert.ok(selected.length<=1)
const [file,digest,sizes]=suite[selected[0]||'default']
const raw=readFileSync(new URL('./compound-'+file+'.json',import.meta.url),'utf8').replaceAll('\r\n','\n')
assert.equal(createHash('sha256').update(raw).digest('hex'),digest)
const types=['two','three','four','same-action','single','mixed','negative']
const categories=sizes.map((n,i)=>[types[i],n,[2,3,4,2,1,1,0][i]])
const groups=categories.flatMap(([name,size,arity])=>Array(size).fill({name,arity}))
const rows=JSON.parse(raw)
// New collections can arrive shuffled. Group only for reporting, after
// checking the original digest. Neither prompts nor label sets are edited.
if(file==='field26'){
 const group=([,labels])=>labels.length===2&&labels[0][0]===labels[1][0]?5:labels.length
 rows.sort((a,b)=>group(a)-group(b))
}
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
 if(!flags.json)console.log(label)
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
 if(flags.json)console.log(JSON.stringify({file,label,...report}))
 else console.table(report)
 if(flags.gate&&label==='planKit'){
  const c=report.compound
  assert.ok(c.requests>0&&5*c['all@3']>=4*c.requests, file+' 전체 기능 일치가 80% 미만입니다.')
  if(flags.first)assert.ok(5*c['all@1']>=4*c.requests,file+' 첫 후보만으로 전체 기능 일치가 80% 미만입니다.')
 }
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
