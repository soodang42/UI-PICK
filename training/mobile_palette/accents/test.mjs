import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,existsSync} from 'node:fs'
import {blend} from '../../../src/composed/colors.ts'
import {extract,readRows} from './source.mjs'
import {balanced,holdOut} from './fit.mjs'
import {mix,guard} from './candidate.ts'
import {contrast,lab} from '../runtime.ts'

const theme={bg:'#ffffff',surface:'#fafafa',ink:'#12233a',accent:'#214abb',muted:'#536470',line:'#d3d9df'}
const frame={x:0,y:0,w:120,h:64}
const panel={kind:'card',backgroundColor:'rgb(216, 232, 252)',visible:frame,visibleRatio:1,opacity:1}
const content={kind:'text',visible:{x:9,y:8,w:80,h:28}}
function sample(regions,colors=theme) {
  const rgb=Buffer.alloc(120*64*3)
  rgb.fill(Buffer.from([216,232,252]))
  return extract({regions,width:120},rgb,colors)
}
test('visible flat paint must agree with the rendered content and differ from existing theme roles',()=>{
  assert.equal(sample([panel,content])[0].color,'#d8e8fc')
  assert.deepEqual(sample([panel]),[])
  for(const patch of [{visibleRatio:.4},{opacity:.25},{gradient:true},{image:true},
      {kind:'icon'},{backgroundColor:'rgb(0, 255, 0)'}]) {
    assert.deepEqual(sample([{...panel,...patch},content]),[])
  }
  assert.deepEqual(sample([panel,content,{kind:'nav',visible:frame}]),[])
  for(const name of ['bg','ink','accent','muted','surface','line']) {
    assert.deepEqual(sample([panel,content],{...theme,[name]:'#d8e8fc'}),[])
  }
})

test('the frozen baseline reproduces the editor sRGB mixture',()=>{
  for(const bg of ['#FEFEFE','#171342','#FAF2E9']) {
    for(const accent of ['#2014D6','#72253b','#00ffff','#000000','#FFFFFF']) {
      assert.equal(mix(bg,accent),blend(bg,accent,.115))
    }
  }
})

test('app weighting and contrast guards',()=>{
  assert.equal(balanced([{app:0,n:2},{app:0,n:4},{app:1,n:7}],r=>r.n),5)
  assert.equal(guard('#ddff00','#fafafa','#ddd'),null)
  const safe=guard('#ddff00','#f6f6ff','#101010')
  assert.ok(contrast(safe,'#101010')>=4.5)
  assert.ok(Math.hypot(...lab(safe).slice(1))<=.07)
})

test('held-app predictions never use targets from that app',()=>{
  const synthetic=Array.from({length:15},(_,j)=>({...theme,app:j%5,style:'s',target:mix(theme.bg,theme.accent,.06+j/200)}))
  const altered=synthetic.map(row=>row.app===2?{...row,target:'#123456'}:row)
  const first=holdOut(synthetic,2), second=holdOut(altered,2)
  assert.equal(first.test.length,3)
  assert.notDeepEqual(first.test,second.test)
  assert.deepEqual(first.weights,second.weights)
  assert.equal(first.tuned,second.tuned)
})

test('recompute the gallery fingerprint and check the publication gate',async()=>{
  const results=JSON.parse(readFileSync(new URL('./results.json',import.meta.url),'utf8'))
  const {stamp,rows,candidates}=await readRows()
  assert.equal(stamp,results.stamp)
  assert.equal(results.retained,rows.length)
  assert.equal(results.candidates,candidates)
  const shouldPublish=['dark','light'].some(k=>results[k].eligible)
  assert.equal(existsSync(new URL('./weights.json',import.meta.url)),shouldPublish)
})
