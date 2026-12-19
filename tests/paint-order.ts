import assert from 'node:assert/strict'
import test from 'node:test'
import {clearOutline,hiddenFacets} from '../src/composed/paintOrder'

const rect=(x:number,y:number,w:number,h:number)=>'M'+x+' '+y+' L'+(x+w)+' '+y+' L'+(x+w)+' '+(y+h)+' L'+x+' '+(y+h)+' Z'
const tiles=['#79B8AC','#A7D3C8','#72B8AE','#B87743'].map((c,i)=>c+'|none|0|'+rect(23+i%2*40,23+Math.floor(i/2)*40,34,34))
const white='#F3F8F6|none|0|'
const grid='#F8F8F8|#397674|2|'+rect(20,20,80,80)+' M60 20 L60 100 M20 60 L100 60'
const mosaic=white+[0,1,2,3].map(i=>rect(20+i%2*40,20+Math.floor(i/2)*40,40,40)).join(' ')

test('recognise only the opaque compound fill covering fitted facets',()=>{
 const input=['#102030|none|0|'+rect(0,0,200,140),...tiles,mosaic,'none|#FFFFFF|2|M30 31 Q40 25 47 26']
 const copy=input.slice()
 assert.deepEqual([...hiddenFacets(input)],[5])
 assert.deepEqual(input,copy)
})

test('stroked frame over distinct coloured panes can still show the dividers',()=>{
 const input=[...tiles.slice().reverse(),grid,white+rect(30,31,21,3),white+rect(75,31,20,3)]
 assert.deepEqual([...hiddenFacets(input)],[4])
 assert.deepEqual([...hiddenFacets([...tiles,grid.replace('60 100','60 62')])],[])
})

test('leave labels, white mats, eyes, intentional foreground shapes and small glints alone',()=>{
 for(const layer of [white+rect(20,20,80,80), white+rect(0,0,200,140),
  white+'M25 22 Q18 45 25 60 Q48 45 25 22 Z M55 22 Q48 45 55 60 Q78 45 55 22 Z',
  white+rect(22,22,3,20)+' '+rect(28,22,6,12)+' '+rect(38,22,3,21),
  mosaic.replace('#F3F8F6','#9EDEDD'),mosaic.replace('M60 20','M115 20')]){
  assert.equal(hiddenFacets([...tiles,layer]).size,0)
 }
 assert.equal(hiddenFacets([...tiles.map(s=>s.replace(/^#.{6}/,'#334433')),mosaic]).size,0)
 assert.equal(hiddenFacets([mosaic,...tiles]).size,0)
 assert.equal(hiddenFacets([...tiles,mosaic,'#157296|none|0|'+rect(2,2,130,99)]).size,0)
})

test('malformed or oversized art cannot activate the guard',()=>{
 for(const art of [[],[...tiles,'#fff'],[...tiles,mosaic.repeat(8)],Array(20).fill(mosaic)]){
  assert.equal(hiddenFacets(art).size,0)
 }
})

test('clear material detects a late dark repeat of its outer edge without guessing from size',()=>{
 const frame=rect(20,20,80,80)
 const art=['#CFE0D2|none|0|'+frame,...tiles,'#171F24|none|0|'+frame+' M60 20 L60 100']
 assert.equal(clearOutline(art),5)
 for(const other of ['#171F24|none|0|'+rect(20,22,80,80),'#171F24|none|0|M20 20 L100 20 L20 100 Z',
   '#171F24|#FFFF33|3|'+frame,'#DCDDDF|none|2|'+frame]){
   assert.equal(clearOutline([...art.slice(0,5),other]),-1)
 }
 assert.equal(clearOutline([art[0],...tiles.map(t=>t.replace(/^#.{6}/,'#00ff22')),art[5]]),-1)
})

test('chromatic rim with a repeated curved silhouette keeps the interior visible',()=>{
 const edge='M10 10 Q12 4 110 10 L110 110 L10 110 Z'
 const rim='#E4C882|none|0|'+edge
 const first='#124033|none|0|'+edge
 assert.equal(clearOutline([first,...tiles,rim]),5)
 assert.equal(clearOutline([first,...tiles.map(t=>t.split('|')[0]+'|none|0|'+rect(5,6,6,8)),rim]),-1)
})
