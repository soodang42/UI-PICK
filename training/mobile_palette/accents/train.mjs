/** Run offline, using the captured gallery and no user projects. */
import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'
import {harmonize} from '../index.ts'
import {contrast,lab} from '../runtime.ts'
import {readRows,difference} from './source.mjs'
import {fit,holdOut,apps,mean,balanced} from './fit.mjs'
import {mode,mix,estimate,guard} from './candidate.ts'

const {rows,candidates,stamp}=await readRows()
const methods=['fixed','guarded','tuned','learned']
const reference=methods.slice(0,3)
const report={stamp,screens:189,apps:63,candidates,retained:rows.length,retainedApps:apps(rows).length}
const publish={}
function write(name,value,indent) {
  writeFileSync(new URL(name,import.meta.url),JSON.stringify(value,null,indent)+'\n')
}
const rounded=v=>Number(v.toFixed(5))
function metrics(rows) {
  if(!rows.length) return null
  const scores=Object.fromEntries(methods.map(k=>[k,rounded(balanced(rows,row=>row[k]))]))
  return {screens:rows.length,apps:apps(rows).length,...scores}
}

let seed=78426
function random() {
  seed=(Math.imul(seed,1664525)+1013904223)>>>0
  return seed/4294967296
}
function ci(data,baseline,challenger='learned') {
  const delta=apps(data).map(k=>mean(data.filter(r=>r.app===k).map(r=>r[baseline]-r[challenger])))
  const draws=Array.from({length:10000},()=>mean(delta.map(()=>delta[Math.floor(random()*delta.length)])))
    .sort((a,b)=>a-b)
  return {gain:rounded(mean(delta)),lo95:rounded(draws[249]),hi95:rounded(draws[9749]),
    positive:delta.filter(d=>d>0).length}
}

for(const name of ['light','dark']) {
  const pool=rows.filter(row=>mode(row.bg)===name)
  const ids=apps(pool)
  if(ids.length<24) {
    report[name]={apps:ids.length,screens:pool.length,eligible:false,reason:'insufficient_apps'}
    continue
  }
  const scores=[],rates=[]
  let minContrast=Infinity,maxChroma=0,count=0,minDifference=Infinity
  function verify(row,color) {
    assert.match(color,/^#[0-9a-f]{6}$/i)
    const readability=contrast(row.ink,color)
    const c=Math.hypot(...lab(color).slice(1))
    const gap=difference(row.bg,color)
    assert.ok(readability>=4.5&&c<=.07&&gap<=18.00001)
    minContrast=Math.min(minContrast,readability)
    maxChroma=Math.max(maxChroma,c)
    minDifference=Math.min(minDifference,gap)
    count++
  }
  for(const held of ids) {
    const {test,weights,tuned}=holdOut(pool,held)
    rates.push(tuned)
    for(const row of test) {
      const {ink,bg,accent,style,target,area,app}=row
      const fixed=mix(bg,accent)
      const learned=estimate(weights,{ink,bg,accent,style})
      verify(row,learned)
      scores.push({app,area,style,
        fixed:difference(fixed,target),
        guarded:difference(guard(fixed,bg,ink),target),
        tuned:difference(guard(mix(bg,accent,tuned),bg,ink),target),
        learned:difference(learned,target)})
    }
  }
  const all=metrics(scores)
  const large=metrics(scores.filter(r=>r.area>=5000))
  const gains=Object.fromEntries(reference.map(k=>[k,ci(scores,k)]))
  const final=fit(pool)
  const modeDark=name==='dark'
  for(const style of 'esbdc') {
    for(let v=0;v<4096;v++) {
      const accent='#'+v.toString(16).padStart(3,'0')
      const {bg,ink}=harmonize(accent,modeDark,style)
      const x={accent,bg,ink,style}
      verify(x,estimate(final,x))
    }
  }
  const eligible=reference.every(k=>gains[k].lo95>0)&&all.learned<=all.fixed*.90&&
    gains.fixed.positive*2>all.apps&&large!==null&&large.learned<large.fixed
  report[name]={all,large,small:metrics(scores.filter(r=>r.area<5000)),gains,
    // Exploratory comparison of the baselines only. Never used to select a model.
    baselineDiagnostics:{fixedToTuned:ci(scores,'fixed','tuned'),guardedToTuned:ci(scores,'guarded','tuned')},
    byStyle:Object.fromEntries([...'esbdc'].map(k=>[k,metrics(scores.filter(r=>r.style===k))])),
    mixRange:[Math.min(...rates),Math.max(...rates)],
    checks:{count,minContrast:rounded(minContrast),maxChroma:rounded(maxChroma),minDifference:rounded(minDifference)},
    eligible}
  if(eligible) publish[name]=final
}
write('results.json',report,2)
if(Object.keys(publish).length) write('weights.json',publish,0)
console.log(JSON.stringify(report,null,2))
