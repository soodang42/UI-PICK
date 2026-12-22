import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {boundary,harmonize} from './index.ts'
import {lab} from './runtime.ts'
import {readThemes,fit} from './fit.mjs'

// Exercise the JSON-backed public API with an independent hex/contrast calculation.
function brightness(color) {
  const h=color.length===4?Array.from(color.slice(1),ch=>ch+ch).join(''):color.slice(1)
  assert.match(h,/^[0-9a-f]{6}$/i)
  const value=Number.parseInt(h,16)
  const chan=n=>n<=10?n/(255*12.92):Math.pow((n/255+.055)/1.055,2.4)
  return .05+.2126*chan(value>>>16)+.7152*chan(value>>>8&255)+.0722*chan(value&255)
}
function ratio(a,b) {
  const pair=[brightness(a),brightness(b)]
  return Math.max(...pair)/Math.min(...pair)
}

function verify(accent,dark,style) {
  const p=harmonize(accent,dark,style)
  assert.equal(p.accent,accent)
  assert.ok(ratio(p.onAccent,accent)>=4.5)
  const outline=boundary(p)
  for(const bg of [p.bg,p.surface]) {
    assert.equal(brightness(bg)<.23,dark)
    assert.ok(ratio(p.ink,bg)>=7)
    assert.ok(ratio(p.muted,bg)>=4.5)
    assert.ok(ratio(p.line,bg)>=1.15)
    assert.ok(ratio(outline,bg)>=3)
  }
}

test('sRGB D65 reference values',()=>{
  for(const [code,expected] of [['#000',[0,0,0]],['#FFFFFF',[1,0,0]],
    ['#F00',[.627955,.224863,.125846]],['#0000FF',[.452014,-.032457,-.311528]]]) {
    lab(code).forEach((v,i)=>assert.ok(Math.abs(v-expected[i])<1e-6))
  }
})

test('anchor preservation, foreground contrast and valid surfaces over 10 modes and styles',()=>{
  for(const dark of [true,false]) for(const style of 'esbdc') {
    for(let v=0;v<256;v++) verify('#'+v.toString(16).padStart(2,'0').repeat(3),dark,style)
    for(let v=0;v<4096;v++) verify('#'+v.toString(16).padStart(3,'0').toUpperCase(),dark,style)
  }
})

test('invalid hex, opacity, mode and style fail before prediction',()=>{
  for(const bad of ['fff','#FFF0','#123456AA','rgb(255 0 0)','transparent','url(x)',null,42]) {
    assert.throws(()=>harmonize(bad,false,'b'))
  }
  assert.throws(()=>harmonize('#333','light','e'))
  assert.throws(()=>harmonize('#333',false,'q'))
})

test('deployed numeric weights reproduce the fitted model, with no training rows',()=>{
  const expected=JSON.parse(readFileSync(new URL('weights.json',import.meta.url),'utf8'))
  assert.deepEqual(fit(readThemes()),expected)
  for(const name of ['dark','light']) {
    assert.equal(expected[name].flat(2).length,5*3*12)
    assert.ok(expected[name].flat(2).every(Number.isFinite))
  }
})

test('stored result passes the predefined deployment checks',()=>{
  const scores=JSON.parse(readFileSync(new URL('results.json',import.meta.url),'utf8'))
  assert.equal(scores.eligible,true)
  for(const name of ['dark','light']) {
    const m=scores[name]
    assert.ok(m.anchor<Math.min(m.neutral,m.median))
  }
  for(const name of ['neutral','median']) assert.ok(scores.improvement[name].lo95>0)
  assert.ok(scores.total.anchor<scores.total.style)
})
