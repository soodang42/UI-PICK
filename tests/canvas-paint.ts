import test from 'node:test'
import assert from 'node:assert/strict'
import {keepFlat,litPaint,materialResponse} from '../src/composed/CanvasPaint'
import type {Plane} from '../src/composed/CanvasModel'

const curve='M10 12 Q40 0 95 37 L79 102 Q10 90 10 12 Z'
const base:Plane={
 x:0,y:0,w:120,h:125,fill:'none',stroke:'none',color:'#121212',end:'none',
 radius:0,edge:0,size:0,weight:400,align:'l',icon:'',
 paths:[curve,curve,curve,curve].map(d=>'#187ab7|none|0|'+d)
}
const color='#187ab7'
test('material lighting is stable and respects explicit gradient stops',()=>{
 const response=materialResponse(base,curve,color,1)
 assert(response?.curved)
 assert.deepEqual(response,materialResponse(base,curve,color,1))
 assert.match(litPaint(base,color,response),/^#[0-9a-f]{6}:#[0-9a-f]{6}$/i)
 const pair=color+':#3c8ad2'
 assert.equal(litPaint(base,pair,response),pair)
})
test('no surface pass over photographs, type, icons, strokes, rules and tiny contours',()=>{
 for(const opts of [{photo:'p1'},{size:13},{icon:'camera'},{w:36,h:44}]){
  assert.equal(materialResponse({...base,...opts},curve,color,0),undefined)
 }
 for(const path of ['M0 0 L110 4 L20 3 Z','M0 20 L35 58 Q74 60 110 63','M9 9 L20 8 L11 13 Z','M0 0L120 0L120 125L0 125Z']){
  assert.equal(materialResponse(base,path,color,0),undefined)
 }
 for(const ink of ['#eeeeee','none'])assert.equal(materialResponse(base,curve,ink,2),undefined)
})
test('clients can request a completely flat finish',()=>{
 for(const prompt of ['그림자 없이','무광','선화 스타일','flat design','no gradient','no shadows','라인아트']){
  assert.equal(keepFlat(prompt),true)
 }
 assert.equal(keepFlat('모임 모집 앱'),false)
})
