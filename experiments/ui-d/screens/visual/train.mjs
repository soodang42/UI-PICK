import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {features} from './features.ts'
const path=file=>new URL(file,import.meta.url)
const read=file=>readFileSync(path(file),'utf8')
const {apps,screens}=JSON.parse(read('../manifest.json'))
const labels=JSON.parse(read('style-labels.json'))
const names=['clean','soft','editorial','bold','dark']
const rows=apps.flatMap(({key,variants})=>{
 if(!labels[key])return []
 assert.equal(labels[key].length,variants.length)
 return variants.map((id,i)=>{
  const cls=names.findIndex(n=>n[0]===labels[key][i])
  assert.ok(cls>=0,key)
  return {key,cls,x:features(screens.find(s=>s.id===id).theme)}
 })
})
const mean=values=>values.reduce((a,b)=>a+b,0)/values.length
const round=x=>Math.round(x*1e7)/1e7
const dot=(w,x)=>w.reduce((s,e,i)=>s+e*x[i],0)
const norm=(x,m,d)=>[1,...x.map((v,j)=>(v-m[j])/d[j])]
const frequencies=data=>names.map((_,i)=>data.filter(r=>r.cls===i).length)
function fit(data){
 const m=data[0].x.map((_,i)=>mean(data.map(r=>r.x[i]))).map(round)
 const d=m.map((v,i)=>Math.max(.01,Math.sqrt(mean(data.map(r=>(r.x[i]-v)**2))))).map(round)
 const w=names.map(()=>Array(m.length+1).fill(0))
 // Estimate weights from this fold's training apps only. Square-root weighting
 // reduces the influence of frequent styles without fully equalizing the priors.
 const weights=frequencies(data).map(n=>Math.sqrt(data.length/(names.length*Math.max(1,n))))
 const inputs=data.map(({cls,x})=>[cls,norm(x,m,d)])
 for(let step=0;step<140;step++){
  const grad=w.map(ws=>ws.map((a,i)=>i?a*3:0))
  for(const [cls,x] of inputs){
   const p=w.map(ws=>Math.exp(dot(ws,x)))
   const total=p.reduce((a,b)=>a+b,0)
   for(let j=0;j<w.length;j++){
    const diff=(p[j]/total-Number(cls===j))*weights[cls]
    for(let i=0;i<x.length;i++)grad[j][i]+=diff*x[i]
   }
  }
  w.forEach((ws,j)=>ws.forEach((v,i)=>ws[i]=v-.45*grad[j][i]/data.length))
 }
 assert.ok(w.every(ws=>ws.every(Number.isFinite)),'Non-finite style model')
 return {names,m,d,w:w.map(ws=>ws.map(round))}
}
function predict({m,d,w},x){
 const scores=w.map(ws=>dot(ws,norm(x,m,d)))
 return scores.indexOf(Math.max(...scores))
}
let hit=0,base=0
const tally=names.map(()=>[0,0])
const predicted=names.map(()=>0)
const groups=new Set(rows.map(r=>r.key))
for(const key of groups){
 const train=rows.filter(r=>r.key!==key),model=fit(train)
 const freq=frequencies(train)
 for(const {cls,x} of rows.filter(r=>r.key===key)){
  const guess=predict(model,x),ok=Number(guess===cls)
  predicted[guess]++
  hit+=ok;tally[cls][0]+=ok;tally[cls][1]++
  base+=Number(cls===freq.indexOf(Math.max(...freq)))
 }
}
console.log({apps:groups.size,heldOutVariants:rows.length,hit,base,
 byClass:Object.fromEntries(names.map((s,i)=>[s,tally[i]])),
 predicted:Object.fromEntries(names.map((s,i)=>[s,predicted[i]]))})
const body='// Generated with node visual/train.mjs. Grouped by application during validation.\nexport const model='+JSON.stringify(fit(rows))+' as const\n'
if(process.argv.includes('--check'))assert.equal(read('model.ts').replaceAll('\r\n','\n'),body)
else writeFileSync(path('model.ts'),body)
