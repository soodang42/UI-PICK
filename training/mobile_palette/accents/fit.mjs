import assert from 'node:assert/strict'
import {lab} from '../runtime.ts'
import {mix,guard,basis} from './candidate.ts'
import {difference} from './source.mjs'

export const apps=rows=>[...new Set(rows.map(r=>r.app))]
export const mean=values=>values.reduce((sum,v)=>sum+v,0)/values.length
export function balanced(rows,loss) {
  return mean(apps(rows).map(app=>mean(rows.filter(r=>r.app===app).map(loss))))
}

export function fraction(rows) {
  const rates=Array.from({length:61},(_,i)=>i/200)
  const losses=rates.map(rate=>balanced(rows,({ink,bg,accent,target})=>{
    const color=guard(mix(bg,accent,rate),bg,ink)
    assert.ok(color)
    return difference(target,color)
  }))
  return rates[losses.indexOf(Math.min(...losses))]
}

export function holdOut(rows,held) {
  const training=rows.filter(row=>row.app!==held)
  assert.equal(apps(training).length,apps(rows).length-1)
  const test=rows.filter(row=>row.app===held)
  assert.equal(test.length+training.length,rows.length)
  return {test,weights:fit(training),tuned:fraction(training)}
}

// One coefficient per feature and OKLab channel. Fit only on supplied training apps.
export function fit(rows) {
  const train=rows.map(r=>({x:basis(r),y:lab(r.target),
    mass:1/rows.filter(other=>other.app===r.app).length}))
  const n=train[0].x.length
  let score=train.map(()=>1),coef
  for(let round=0;round<10;round++) {
    const gram=Array.from({length:n},()=>new Float64Array(n+3))
    gram.forEach((row,i)=>row[i]=i===0?0:12)
    train.forEach(({x,y,mass},k)=>{
      const joined=x.concat(y)
      for(let i=0;i<n;i++) {
        const weight=x[i]*mass*score[k]
        for(let j=0;j<n+3;j++) gram[i][j]+=weight*joined[j]
      }
    })
    for(let i=0;i<n;i++) {
      const d=gram[i][i]
      assert.ok(d>1e-10)
      for(let j=i;j<n+3;j++) gram[i][j]/=d
      for(let k=0;k<n;k++) if(k!==i) {
        const factor=gram[k][i]
        for(let j=i;j<n+3;j++) gram[k][j]-=factor*gram[i][j]
      }
    }
    coef=[0,1,2].map(j=>gram.map(row=>row[n+j]))
    score=train.map(({x,y})=>{
      const residual=coef.map((w,j)=>w.reduce((sum,v,i)=>sum+v*x[i],0)-y[j])
      return .03/Math.max(.03,Math.hypot(...residual))
    })
  }
  return coef.map(w=>w.map(v=>Number(v.toFixed(6))))
}
