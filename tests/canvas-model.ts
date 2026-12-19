import test from 'node:test'
import assert from 'node:assert/strict'
import {validDesign,validPlane,type Plane,type Block} from '../src/composed/schema'
import {validLayerPath} from '../src/composed/CanvasModel'

const layer:Plane={x:0,y:10,w:360,h:120,radius:0,fill:'none',end:'none',stroke:'none',edge:0,
 color:'#000000',size:0,weight:600,align:'c',icon:'',
 paths:['#123456:#789ABC|#123456|.5|M100 23Q22 90 15 66Z']}
const nav={height:45,top:false,inset:0,bottom:2,radius:12,fill:'none',stroke:'none',active:'#123456',
 ink:'#000000',selected:'#ffffff',size:13,icon:22,gap:3,weight:500,positions:[0,170],widths:[160,190],
 lifts:[0,4],corners:[3,6],icons:[true,false],labels:[false,true],inline:[false,false]}
const block:Block={kind:'text',span:'full',label:'레이어',items:[]}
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
