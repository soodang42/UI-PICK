/** Run with the existing tsx loader. No external training dependencies. */
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {features,lab,luminance,roles} from './runtime.ts'

export const neutral={
  light:{bg:'#F7F8FA',ink:'#191D25',surface:'#FFFFFF',muted:'#606777',line:'#E0E4EB'},
  dark:{bg:'#14161B',ink:'#F7F8FA',surface:'#22252C',muted:'#ACB1BB',line:'#383D46'},
}
export const colors=[...roles,'onAccent']
export const distance=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]))
export const mean=values=>values.reduce((a,v)=>a+v,0)/values.length

export function readThemes() {
  const read=name=>JSON.parse(readFileSync(new URL('../../experiments/ui-d/screens/'+name,import.meta.url),'utf8'))
  const {apps,screens}=read('manifest.json')
  const styles=read('visual/style-labels.json')
  const source=new Map(screens.map(s=>[s.id,s]))
  assert.equal(new Set(apps.map(a=>a.key)).size,63)
  assert.equal(source.size,189)
  const used=new Set()
  const rows=apps.flatMap(({key,variants},app)=>{
    assert.equal(variants.length,3)
    return variants.map((id,j)=>{
      const {theme,appId}=source.get(id)
      assert.equal(appId,key)
      assert.ok(!used.has(id))
      used.add(id)
      const style=styles[key][j]
      assert.match(style,/^[esbdc]$/)
      const dark=luminance(theme.bg)<.18
      return {app,style,accent:theme.accent,dark,
        mixed:dark!==(luminance(theme.surface)<.18),
        x:features(theme.accent,style), target:colors.map(k=>lab(theme[k]))}
    })
  })
  assert.equal(used.size,189)
  return rows
}

// Each row estimates three channels from the same regularized Gram matrix.
// Ridge penalties keep the system positive definite even for absent categories.
function solve(rows,role,n,weights) {
  const m=Array.from({length:n},()=>new Float64Array(n+3))
  const penalties=[0,3,3,3,3,3,4,4,9,9,6,6]
  m.forEach((row,i)=>row[i]=penalties[i])
  rows.forEach(({x,target},k)=>{
    const y=target[role]
    for(let i=0;i<n;i++) {
      const wx=weights[k]*x[i]
      if(!wx) continue
      for(let j=0;j<n;j++) m[i][j]+=wx*x[j]
      for(let j=0;j<3;j++) m[i][n+j]+=wx*y[j]
    }
  })
  for(let i=0;i<n;i++) {
    const d=m[i][i]
    assert.ok(d>1e-10)
    for(let j=i;j<n+3;j++) m[i][j]/=d
    for(let k=0;k<n;k++) if(i!==k) {
      const factor=m[k][i]
      for(let j=i;j<n+3;j++) m[k][j]-=factor*m[i][j]
    }
  }
  return [0,1,2].map(c=>m.map(row=>row[n+c]))
}

function roleFit(rows,role,n) {
  let weights=rows.map(()=>1), coefficients
  // Intercept-only uses Weiszfeld's geometric median. For the regressions,
  // Huber reweighting limits the influence of a single unusually vivid theme.
  for(let step=0;step<(n===1?40:10);step++) {
    coefficients=solve(rows,role,n,weights)
    weights=rows.map(({x,target})=>{
      const estimate=coefficients.map(c=>c.reduce((t,v,i)=>t+v*x[i],0))
      const gap=distance(estimate,target[role])
      return n===1?1/Math.max(.000001,gap):.015/Math.max(.015,gap)
    })
  }
  return coefficients.map(c=>c.map(w=>Number(w.toFixed(6))))
}

export function fit(rows,n=12) {
  const side=dark=>{
    const subset=rows.filter(row=>row.dark===dark)
    assert.ok(subset.length>0)
    return roles.map((_,i)=>roleFit(subset,i,n))
  }
  return {light:side(false),dark:side(true)}
}
