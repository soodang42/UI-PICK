import assert from 'node:assert/strict'
import test from 'node:test'
import {shadeColor} from '../src/composed/pigment.ts'
import model from '../src/composed/pigment.json' with {type:'json'}
import {materialFor,prepareArt} from '../src/composed/ArtLayers.tsx'

test('Pigment improves held-out endpoint RMSE and keeps neutral colours neutral',()=>{
 assert.ok(model.enabled && model.testIcons>=65 && model.heldout>=300)
 assert.ok(model.interval[0]>0 && model.rmse<.97*model.baseline)
 assert.equal(shadeColor('#53bca7',1),'#388a91')
 assert.equal(shadeColor('#dc4455',1),'#bc253f')
 for(let i=0;i<256;i++){
  const hex='#'+i.toString(16).padStart(2,'0').repeat(3)
  assert.match(shadeColor(hex,.75),/^#(..)\1\1$/)
 }
})
test('shading is bounded and skips unsupported or missing paint',()=>{
 for(const color of ['none','transparent','#abc','orange','#fffbbb1'])assert.equal(shadeColor(color,1),color)
 const base='#ad7eb5'
 for(const amount of [0,-1,NaN,Infinity])assert.equal(shadeColor(base,amount),base)
 assert.equal(shadeColor(base,10),shadeColor(base,1))
})
test('an explicit surface request can be overridden by a different local subject',()=>{
 assert.equal(materialFor('보석 거래 플랫폼','원석 진열장'),'clear')
 assert.equal(materialFor('크리스탈 기록','고양이 마스코트'),'satin')
 assert.equal(materialFor('금속 공예','은반지'),'metal')
 assert.equal(materialFor('glassmorphism','map'),'satin')
 assert.equal(materialFor('이용자에게 유리한 조건','완료'),'satin')
 assert.equal(materialFor('단색 선화','유리'),'flat')
})
test('non-browser fallback preserves the path set and moving objects keep a stable view',()=>{
 const art=['#F7A13B|none|0|M60 24 L110 12 L124 165 Z','none|#102C3D|2|M60 24 L110 12']
 const still=prepareArt(art,'clear',true)
 assert.equal(still.optical,'')
 assert.notEqual(still.view,'0 0 200 140')
 assert.equal(still.layers[1].prob,0)
 assert.equal(prepareArt(art,'clear',true,true).view,'0 0 200 140')
 assert.deepEqual(prepareArt(art,'flat').layers.map(l=>l.prob),[0,0])
})
