import assert from 'node:assert/strict'
import {digest} from './audit.mjs'

// Load the current project's actual ranker in memory. Never run the training entrypoint.
export async function baseline(root){
  const {build}=await import('esbuild')
  const b=await build({absWorkingDir:root,bundle:true,write:false,entryPoints:['src/learned/rank.ts'],
    platform:'node',format:'esm',loader:{'.webp':'empty'}})
  const source=b.outputFiles[0].text
  const {learnedDecision}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'))
  return {predict:learnedDecision,version:digest(source)}
}

export const fields=[
  ['name','easyName','alias'],['actions','feature'],['use','description'],['pro'],
  ['con','warning'],['styles','behavior','structure'],['devices'],['access','audience']
]
function grams(values){
  const clean=values.flat().filter(Boolean).map(t=>String(t).normalize('NFKC').toLowerCase().replace(/안드로이드/g,'android').replace(/아이폰/g,'ios').replace(/[^가-힣0-9a-z]/g,''))
  const v=new Set()
  for(const t of clean)for(const n of [2,3])for(let i=0;i+n<=t.length;i++)v.add(t.slice(i,i+n))
  return v
}
function similarity(a,b){
  let n=0
  for(const v of b)if(a.has(v))n++
  return n/Math.sqrt(a.size*b.size||1)
}
function features(q,c){return fields.map(names=>similarity(q,grams(names.map(k=>c[k]))))}
export function prepare(rows,predict){
  return rows.map(r=>{
    const q=grams([r.query])
    // An upstream abstention retains a deterministic neutral order for both methods.
    const candidates=[...r.candidates].sort((a,b)=>digest([r.query,a.id]).localeCompare(digest([r.query,b.id])))
    const prior=predict(r.query,candidates.map(c=>c.id))
    const opts=candidates.map((c,i)=>({id:c.id,grade:r.grades?.[c.id],x:[...features(q,c),prior.scores[i]]}))
    return {id:r.project_id,group:r.group_id,prior,opts}
  })
}
const dot=(xs,ys)=>xs.reduce((a,x,i)=>a+x*ys[i],0)
export function fit(set, penalty){
  const groups=Map.groupBy(set,r=>r.group)
  const pairs=[]
  for(const subset of groups.values()){
    const local=[]
    for(const row of subset)for(const a of row.opts)for(const b of row.opts){
      if(a.grade>b.grade)local.push(a.x.map((x,i)=>x-b.x[i]))
    }
    if(local.length)for(const x of local)pairs.push({x,w:1/local.length/groups.size})
  }
  assert(pairs.length,'등급이 다른 후보가 필요합니다.')
  const weights=pairs[0].x.map(()=>0)
  for(let step=0;step<280;step++){
    const grad=weights.map(v=>-v*penalty)
    for(const {x,w} of pairs){
      const k=w/(1+Math.exp(dot(x,weights)))
      x.forEach((v,i)=>grad[i]+=v*k)
    }
    grad.forEach((v,i)=>weights[i]+=v*.55)
  }
  return weights
}

function summary(rows,weights){
  const out={total:rows.length,groups:new Set(rows.map(r=>r.group)).size,top1:0,top3:0,abstained:0}
  for(const r of rows){
    let order
    if(weights)order=[...r.opts].sort((a,b)=>dot(b.x,weights)-dot(a.x,weights)).map(c=>c.id)
    else{order=r.prior.ids;if(!r.prior.applied)out.abstained++}
    const grades=order.map(id=>r.opts.find(c=>c.id===id).grade)
    if(grades[0]===2)out.top1++
    if(grades.slice(0,3).includes(2))out.top3++
  }
  return out
}
export function train(set,stamp){
  const groups=[...new Set(set.map(r=>r.group))].sort((a,b)=>digest(a).localeCompare(digest(b)))
  assert(groups.length>=16,'평가와 합의가 끝난 훈련 그룹이 16개 이상 필요합니다.')
  const folds=Array.from({length:4},(_,i)=>groups.filter((_,j)=>j%4===i))
  const trials=[.1,.01,.001].map(penalty=>{
    const metrics=folds.map(ids=>{
      const train=set.filter(r=>!ids.includes(r.group)), test=set.filter(r=>ids.includes(r.group))
      const w=fit(train,penalty)
      return summary(test,w)
    })
    return {penalty,metrics,top1:metrics.reduce((a,r)=>a+r.top1,0),top3:metrics.reduce((a,r)=>a+r.top3,0)}
  }).sort((a,b)=>b.top1-a.top1||b.top3-a.top3)
  return {version:1,stamp,folds,trials,prior:summary(set),features:[...fields,['priorScore']],
    weights:fit(set,trials[0].penalty),adopted:false}
}
export function evaluate(rows,model){
  assert(new Set(rows.map(r=>r.group)).size>=8,'평가와 합의가 끝난 확인 그룹이 8개 이상 필요합니다.')
  const used=new Set(model.folds.flat())
  assert(!rows.some(r=>used.has(r.group)),'그룹 중복으로 확인을 중단했습니다.')
  return {version:1,stamp:model.stamp,prior:summary(rows),challenger:summary(rows,model.weights),adopted:false}
}
