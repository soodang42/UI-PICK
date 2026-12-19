import assert from 'node:assert/strict'
import test from 'node:test'
import {prepareArt} from '../src/composed/ArtLayers'
import {editions} from '../src/composed/IllustrationStyles'

const base='M18 20 Q50 7 90 22 L80 82 L21 68 Z'
const panel=['#569FA7|none|0|'+base,
 '#B3EBDC|none|0|M40 30 L63 43 L51 61 Z',
 '#075675|none|0|M26 29 L44 41 L30 58 Z',
 '#FFFFFF|#283437|2|'+base]

test('nine art modes reuse original geometry and keep the explicit contour of an exact white duplicate',()=>{
 const original=panel.slice()
 assert.deepEqual(prepareArt(panel,'clear'),prepareArt(panel,'clear',false,false,0))
 assert.equal(new Set(editions).size,9)
 for(let i=0;i<9;i++){
  const painted=prepareArt(panel,'clear',false,false,i)
  assert.equal(painted.edition,i)
  assert.deepEqual(painted.layers.map(l=>l.d),panel.map(l=>l.split('|')[3]))
  assert.equal(painted.layers[3].fill,'none')
  assert.equal(painted.layers[3].stroke,'#283437')
  assert.equal(painted.layers[0].fill,'#569FA7')
 }
 assert.deepEqual(original,panel)
})

test('moving drawings, fixed materials, ineffectual or out-of-range editions and line-only drawings stay unstyled',()=>{
 for(const m of ['metal','flat'] as const){
  assert.deepEqual(prepareArt(panel,m,false,false,2),prepareArt(panel,m))
 }
 for(const i of [-1,NaN,5.5,9])assert.equal(prepareArt(panel,'clear',false,false,i).edition,0)
 assert.equal(prepareArt(panel,'satin',false,true,1).edition,0)
 assert.equal(prepareArt(['none|#205154|3|'+base],'satin',false,false,5).edition,0)
 assert.equal(prepareArt(['#205154|none|0|M1 1 L4 5 L1 7 Z'],'satin',false,false,5).edition,0)
 assert.equal(prepareArt(panel,'satin',false,false,4).layers[3].fill,'#FFFFFF')
 assert.equal(prepareArt([...panel.slice(0,3),panel[3].replace('18 20','19 20')],'clear',false,false,6).layers[3].fill,'#FFFFFF')
})
