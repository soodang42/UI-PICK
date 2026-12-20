import {test} from 'node:test'
import assert from 'node:assert/strict'
import {ribbonLayout,ribbonPositions,validRibbon,type Ribbon} from '../src/composed/RibbonModel'

const n:Ribbon={
 height:60,inset:12,bottom:2,radius:30,top:false,
 fill:'#101C39',stroke:'none',active:'#FFC200',ink:'#DDF3FF',selected:'#151821',
 size:13,icon:21,gap:5,weight:600,
 positions:[20,120,218,288],widths:[92,80,64,60],lifts:[0,14,0,0],corners:[20,15,4,0],
 labels:[true,true,false,true],icons:[true,true,true,false],inline:[true,false,true,false]
}

test('ribbon grammar accepts bounded numeric controls and rejects malformed data',()=>{
 assert.ok(validRibbon(n))
 assert.ok(validRibbon({...n,glyphs:['M1 2L3 4Z','','M3 4h8v12z','M2 6C1 1 4 5 9 3']}))
 for(const v of [null,'',{},[n],{...n,top:1},{...n,positions:[21,45]},
  {...n,glyphs:['','','','url(https://example.org)']},{...n,glyphs:['M1 3','']},
  {...n,glyphs:['','','','M1 3'+('L2 3'.repeat(80))]},
  {...n,icons:[true,false,'0',false]},{...n,icon:NaN},{...n,ink:'none'},
  {...n,fill:'url(#target)'},{...n,stroke:'#ADF'},{...n,weight:Infinity},
  {...n,active:'red'},{...n,lifts:[0,-5,0,0]},{...n,lifts:[0,27,0,0]}])assert.ok(!validRibbon(v))
})

test('inconsistent display choices resolve to a shared rhythm with readable captions',()=>{
 const labels=['홈','오늘 일정','보관함','내 정보']
 const recipe={...n,labels:[true,true,false,true],icons:[true,true,true,false]}
 for(const width of [230,260,306,360,414]){
  const x=ribbonLayout(recipe,labels,width,false)
  assert.equal(x.format,'stack')
  assert.ok(x.size>=10&&x.icon>=19&&x.height>=44)
  let edge=x.inset
  for(const slot of x.slots){
   assert.ok(slot.width>=43.99&&Math.abs(slot.left-edge)<.01)
   edge+=slot.width
  }
  assert.ok(Math.abs(width-edge-x.inset)<.01)
 }
})

test('intentional graphical and textual modes survive, ambiguous signs retain their captions',()=>{
 const words=['홈','지도','저장','설정']
 const off=words.map(()=>false),on=words.map(()=>true)
 const recipe={...n,icons:on,labels:off,inline:off}
 assert.equal(ribbonLayout(recipe,words,306,true).format,'symbol')
 assert.equal(ribbonLayout(recipe,words,306,false).format,'stack')
 assert.equal(ribbonLayout({...n,icons:off,labels:on},words,306,false).format,'text')
 assert.equal(ribbonLayout({...n,icons:on,labels:on,inline:on},words,306,false).format,'inline')
 assert.equal(ribbonLayout({...n,icons:off,labels:on},words,306,false,true).format,'stack')
})

test('ribbon preserves valid positions and follows visual order with stable tab IDs',()=>{
 const fixed=ribbonPositions(n,4,360)
 assert.deepEqual(fixed.map(x=>x.left),n.positions)
 assert.deepEqual(fixed.map(x=>x.width),n.widths)
 assert.deepEqual(ribbonPositions({...n,positions:[120,20,218,288]},4,360).map(x=>x.index),[1,0,2,3])
})

test('ribbon keeps variable touch targets disjoint after a resize, collision or tab deletion',()=>{
 for(const viewport of [260,306,360,414]){
  for(const count of [2,3,4,5]){
   for(const recipe of [n,{...n,inset:40,positions:[250,210,172,103],widths:[5,320,260,360]},
     {...n,widths:[0,0,1,4],positions:[37,38,90,300]}]){
    const slots=ribbonPositions(recipe,count,viewport)
    assert.equal(slots.length,count)
    for(const [i,slot] of slots.entries()){
     assert.ok(slot.left>=0&&slot.width>=44&&slot.left+slot.width<=viewport+.001)
     if(i)assert.ok(slot.left+.001>=slots[i-1].left+slots[i-1].width)
    }
   }
  }
 }
})
