import test from 'node:test'
import {legibility} from '../src/composed/CanvasFit'
import assert from 'node:assert/strict'
import {validDesign,validPlane,type Plane,type Block} from '../src/composed/schema'
import {validLayerPath,drawingOrigin} from '../src/composed/CanvasModel'

const layer:Plane={x:0,y:10,w:360,h:120,radius:0,fill:'none',end:'none',stroke:'none',edge:0,
 color:'#000000',size:0,weight:600,align:'c',icon:'',
 paths:['#123456:#789ABC|#123456|.5|M100 23Q22 90 15 66Z']}
const nav={height:45,top:false,inset:0,bottom:2,radius:12,fill:'none',stroke:'none',active:'#123456',
 ink:'#000000',selected:'#ffffff',size:13,icon:22,gap:3,weight:500,positions:[0,170],widths:[160,190],
 lifts:[0,4],corners:[3,6],icons:[true,false],labels:[false,true],inline:[false,false]}
const block:Block={kind:'text',span:'full',label:'레이어',items:[]}
test('strong photo shading targets light captions only, never overrides manual edits',()=>{
 const image={...layer,photo:'art1',shade:[85,90] as [number,number],artwork:'local',paths:[]}
 const art={id:'a',label:'a',type:'card',action:'demo' as const,block:{...block,plane:image}}
 const label={...art,id:'t',label:'제목',block:{...block,plane:{...layer,size:22,paths:[],color:'#ffffff'}}}
 const guides=(p:Plane)=>legibility([{...art,block:{...block,plane:p}},label],'#222222').get('a')
 assert(Object.hasOwn(guides(image)!,'--photo-guides'))
 assert.equal(guides({...image,manualShade:true}),undefined)
 assert.equal(guides({...image,shade:[0,0]}),undefined)
 assert.equal(guides({...image,y:350}),undefined)
 assert(!validPlane({...layer,manualShade:true}))
 assert(validPlane({...layer,photo:'daily1',manualShade:true}))
 assert(!validPlane({...layer,photo:'daily1',manualShade:'yes'}))
})
test('sparkline cards keep separate space for the plotted line and multiple captions',()=>{
 const item=(id:string,y:number,h:number,chart=false)=>({
  id,label:id,type:'card',action:'demo' as const,block:{...block,plane:{...layer,
   x:chart?20:36,y,h,w:chart?320:285,size:chart?16:15,align:'l' as const,
   icon:chart?'chart':'',fill:chart?'#fafafa':'none',
   paths:chart?['none|#13aacf|2|M12 32 C40 50 110 48 200 34 L290 12']:[]}}})
 const plot=item('통계 열기',100,88,true)
 const head=item('주간 추이',108,44),detail=item('변화량 확인',139,40)
 const rows=[plot,head,detail],before=JSON.stringify(rows)
 const hints=legibility(rows,'#ffffff')
 const vars=(id:string)=>Object.fromEntries(Object.entries(hints.get(id)!))
 const x=parseFloat(vars(plot.id)['--chart-x'])
 assert(x>30&&x<75)
 assert(Math.abs(x+parseFloat(vars(plot.id)['--chart-width'])-100)<.01)
 assert(parseFloat(vars(head.id)['--layer-below'])>0)
 assert(parseFloat(vars(detail.id)['--layer-above'])>0)
 assert.equal(JSON.stringify(rows),before)
 const manual=legibility([plot,{...head,style:{y:2}},detail],'#ffffff')
 assert(!Object.hasOwn(manual.get(plot.id)!,'--chart-x'))
})
test('offscreen page-space art is translated per axis without moving local or bleed paths',()=>{
 const origin=(path:string)=>drawingOrigin({...layer,x:75,y:228,w:120,h:114,paths:['#123456|none|0|'+path]})
 assert.deepEqual(origin('M12 235 L100 240 V325 H10 Z'),{x:0,y:228})
 assert.deepEqual(origin('M90 239 Q90 245 185 245 L185 331 L90 331 Z'),{x:75,y:228})
 assert.deepEqual(origin('M-5 45 L110 24 L136 115 Z'),{x:0,y:0})
 assert.deepEqual(origin('M0 0 l50 50 h70 z'),{x:0,y:0})
})
function design(n:number,flow=false){
 return {name:'시험',variants:[{title:'표면',reason:'검증',bg:'#ffffff',ink:'#000000',accent:'#123456',round:7,
  font:'sans',nav:'bar',canvas:{height:600,nav},pages:[{name:'홈',blocks:Array.from({length:n},()=>flow?block:{...block,plane:layer})}]}]}
}

test('authored layers allow strict path paint, geometry and alignment',()=>{
 assert(validPlane(layer))
 for(const rejected of [{y:-1},{x:1},{y:1681},{w:0},{size:1},{icon:'__proto__'},{color:'red'},
  {end:'url(test)'},{align:'top'},{weight:NaN},{stroke:'currentColor'},{paths:Array(37).fill(layer.paths[0])}]){
  assert(!validPlane({...layer,...rejected}))
 }
 for(const line of ['#111111|url(javascript:alert(1))|0|M0 0','none|#ffffff|11|M0 0','none|none|.5|M1 -90000','none|none|0|M2 3<script>']){
  assert(!validLayerPath(line))
 }
})

test('extended layer count is restricted to valid generated canvas pages',()=>{
 assert(validDesign(design(64),undefined,1))
 assert(!validDesign(design(65),undefined,1))
 assert(!validDesign(design(9,true),undefined,1))
 const bad=design(2)
 bad.variants[0].canvas.nav={...nav,ink:'red'}
 assert(!validDesign(bad,undefined,1))
 const missing=design(2)
 Reflect.deleteProperty(missing.variants[0],'canvas')
 assert(!validDesign(missing,undefined,1))
})

test('type inside a partly covered layer fits without moving the tap target',()=>{
 const el=(id:string,patch:Partial<Plane>)=>({id,label:id,type:'card',action:'demo' as const,block:{...block,plane:{...layer,paths:[],...patch}}})
 const info=el('안내',{y:16,h:24,fill:'#ffffff',size:12})
 const next=el('동작',{y:34,h:60,size:20,fill:'#111111'})
 const rows=[info,next]
 const before=JSON.stringify(rows)
 const hints=legibility(rows,'#ffffff')
 assert(Object.hasOwn(hints.get('안내')!,'--layer-below'))
 assert(Object.hasOwn(hints.get('동작')!,'--layer-ink'))
 assert.equal(JSON.stringify(rows),before)
 assert.equal(legibility([{...info,style:{x:33}},next],'#ffffff').has('안내'),false)
})

test('a blocked badge moves to a free spot without displacing nearby labels or changing its saved position',()=>{
 const badge=(id:string,x:number,y:number,w:number,h:number,size=14)=>({
  id,label:id,type:'card',action:'demo' as const,block:{...block,plane:{...layer,x,y,w,h,size,paths:[],fill:'#ffffff'}}})
 const rows=[badge('진행',16,15,110,30),badge('현재',240,10,95,38),badge('그림',10,8,160,350,0)]
 const data=JSON.stringify(rows)
 const hints=legibility(rows,'#ffffff')
 const delta=Object.fromEntries(Object.entries(hints.get('진행')!))
 const left=16+parseFloat(delta['--layer-move-x'])*3.6,top=15+parseFloat(delta['--layer-move-y'])*3.6
 assert(left>=170&&left+110<=360)
 assert(top>=48)
 assert(!Object.hasOwn(hints.get('현재')!,'--layer-move-x'))
 assert.equal(JSON.stringify(rows),data)
})
