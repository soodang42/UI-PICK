import {writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {fit,readThemes,mean,colors,neutral,distance} from './fit.mjs'
import {infer,finish,lab,contrast,boundary,roles} from './runtime.ts'

const rows=readThemes()
const apps=[...new Set(rows.map(row=>row.app))]
const methods=['neutral','median','style','anchor']
const summary=[]
const readability={n:0,ink:Infinity,muted:Infinity,line:Infinity,onAccent:Infinity,boundary:Infinity,maxChroma:0}
const limits={ink:7,muted:4.5,line:1.15,onAccent:4.5,boundary:3}
function check(p,accent) {
  assert.equal(p.accent,accent)
  const ink=boundary(p)
  for(const [key,min] of Object.entries(limits)) {
    const c=key==='boundary'?ink:p[key]
    assert.match(c,/^#[0-9a-f]{6}$/i)
    const ratio=key==='onAccent'?contrast(c,p.accent):Math.min(contrast(c,p.bg),contrast(c,p.surface))
    assert.ok(ratio>=min,key)
    readability[key]=Math.min(readability[key],ratio)
  }
  for(const k of roles) {
    const [,u,v]=lab(p[k])
    const chroma=Math.hypot(u,v)
    assert.ok(chroma<.07)
    readability.maxChroma=Math.max(readability.maxChroma,chroma)
  }
  readability.n++
}
for(const app of apps) {
  const train=rows.filter(r=>r.app!==app)
  const held=rows.filter(r=>r.app===app)
  assert.equal(train.length,186)
  assert.equal(held.length,3)
  const median=fit(train,1), styleOnly=fit(train,6), anchor=fit(train)
  for(const {dark,style,accent,target,mixed} of held) {
    const palettes=[
      finish(neutral[dark?'dark':'light'],accent,dark),
      infer(median,accent,dark,style),
      infer(styleOnly,accent,dark,style),
      infer(anchor,accent,dark,style),
    ]
    check(palettes[3],accent)
    const error=palettes.map(p=>colors.map((k,i)=>100*distance(lab(p[k]),target[i])))
    summary.push({app,dark,style,error,mixed})
  }
}

const rounded=v=>Number(v.toFixed(5))
const methodsMap=fn=>Object.fromEntries(methods.map((key,i)=>[key,fn(i)]))
function scores(group) {
  return {n:group.length,apps:new Set(group.map(r=>r.app)).size,
    ...methodsMap(i=>rounded(mean(group.map(r=>mean(r.error[i])))))}
}
const results={
  source:createHash('sha256').update(JSON.stringify(rows.map(({app,style,accent,target})=>
    [app,style,accent,target.map(v=>v.map(rounded))]))).digest('hex'),
  total:scores(summary),
  light:scores(summary.filter(r=>!r.dark)),
  dark:scores(summary.filter(r=>r.dark)),
  byRole:Object.fromEntries(colors.map((k,j)=>[k,methodsMap(i=>rounded(mean(summary.map(r=>r.error[i][j]))))])),
  withoutOnAccent:methodsMap(i=>rounded(mean(summary.map(r=>mean(r.error[i].slice(0,5)))))),
  groups:[],
}
for(const dark of [false,true]) for(const style of 'esbdc') {
  const group=summary.filter(r=>r.dark===dark&&r.style===style)
  if(group.length) results.groups.push({dark,styleKey:style,...scores(group)})
}

// Paired differences at the app level, not independent samples per color or theme.
const appScores=apps.map(app=>methods.map((_,i)=>mean(summary.filter(r=>r.app===app).map(r=>mean(r.error[i])))))
let seed=20723
function rand() {
  seed=(Math.imul(seed,1664525)+1013904223)>>>0
  return seed/4294967296
}
const draws=Array.from({length:10000},()=>apps.map(()=>Math.floor(rand()*apps.length)))
results.improvement={}
for(let i=0;i<3;i++) {
  const gain=appScores.map(scores=>scores[i]-scores[3])
  const samples=draws.map(sample=>mean(sample.map(index=>gain[index]))).sort((a,b)=>a-b)
  results.improvement[methods[i]]={
    mean:rounded(mean(gain)),lo95:rounded(samples[249]),hi95:rounded(samples[9749]),
    appsBetter:gain.filter(v=>v>0).length}
}

// Additional diagnostics only. Mode slices weight each represented app equally.
results.byModeApp={}
for(const dark of [false,true]) {
  const balanced=apps.map(app=>summary.filter(r=>r.dark===dark&&r.app===app)).filter(group=>group.length)
    .map(group=>methods.map((_,i)=>mean(group.map(r=>mean(r.error[i])))))
  const gain=balanced.map(row=>row[1]-row[3])
  const initialSeed=seed
  const samples=draws.map(()=>mean(gain.map(()=>gain[Math.floor(rand()*gain.length)]))).sort((a,b)=>a-b)
  seed=initialSeed
  results.byModeApp[dark?'dark':'light']={apps:gain.length,
    ...methodsMap(i=>rounded(mean(balanced.map(row=>row[i])))),
    appsBetterThanMedian:gain.filter(v=>v>0).length,
    gainVsMedian95:[rounded(samples[249]),rounded(samples[9749])]}
}
results.distribution=methodsMap(i=>{
  const d=summary.map(r=>mean(r.error[i])).sort((a,b)=>a-b)
  return {p50:rounded(d[94]),p95:rounded(d[179]),worst:rounded(d[188])}
})
results.mixedSurfaces=scores(summary.filter(r=>r.mixed))

const final=fit(rows)
const input=['#000','#fff','#777','#000000','#FFFFFF','#ff0000','#00ff00','#0000ff','#ff00ff','#ffff00','#00ffff',
  ...Array.from({length:1000},()=> '#'+Math.floor(rand()*16777216).toString(16).padStart(6,'0'))]
for(const dark of [false,true]) for(const style of 'esbdc') for(const accent of input) {
  check(infer(final,accent,dark,style),accent)
}
results.checks=Object.fromEntries(Object.entries(readability).map(([k,v])=>[k,rounded(v)]))
results.eligible=['light','dark'].every(k=>results[k].anchor<Math.min(results[k].neutral,results[k].median))
  && results.improvement.neutral.lo95>0 && results.improvement.median.lo95>0
  && results.improvement.style.mean>0
function write(name,obj,indent) {
  writeFileSync(new URL(name,import.meta.url),JSON.stringify(obj,null,indent)+'\n')
}
write('results.json',results,2)
if(results.eligible) write('weights.json',final,0)
console.log(JSON.stringify(results,null,2))
