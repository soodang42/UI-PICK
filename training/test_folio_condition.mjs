// node --import tsx training/test_folio_condition.mjs
// Pure numeric regression checks. No captures, browser, camera or network.
import assert from 'node:assert/strict'
import {viewfinder} from '../src/composed/CanvasFit.ts'

const plain={x:0,y:0,w:300,h:300,size:0,color:'#ffffff',fill:'none',end:'none',
  stroke:'none',icon:'',align:'c',paths:[]}
const plane=[
  {...plain,photo:'sea1'},
  {...plain,x:50,y:50,w:200,h:160,paths:['none|#ffffff|2|M1 20V1H20 M180 1H199V20 M1 140V159H20 M180 159H199V140']},
  {...plain,x:10,y:240,w:280,h:28,size:16},
]
const fixture=()=>{
  const blocks=plane.map((p,i)=>({plane:structuredClone(p),kind:'text',label:'layer-'+i,items:[]}))
  const elements=blocks.map((b,i)=>({id:'co-a-0-'+i,block:structuredClone(b),label:b.label}))
  const screen={name:'home',elements}
  return {screens:[screen],composed:{index:0,design:{variants:[{pages:[{name:'home',blocks}]}]}}}
}
let checks=0
function check(edit,expected=[undefined,undefined,undefined]){
  const project=fixture()
  const els=project.screens[0].elements
  edit(els,project)
  const frozen=structuredClone(project)
  assert.deepEqual(els.map(e=>viewfinder(project,e)),expected)
  assert.deepEqual(project,frozen)
  checks++
}
check(()=>{},[undefined,'focus','caption'])
for(const i of [0,1,2]){
  for(const manual of [
    {locked:true},{frozen:{}},{locks:{action:true}},{locks:{color:true}},{locks:{position:true}},
    {platformStyle:{iOS:{x:2}}},{style:{x:0}},{style:{weight:600}},{style:{color:'#ffffff'}},
    {style:{bg:'#002341'}},{label:'edited'},
  ])check(els=>Object.assign(els[i],manual))
  check(els=>els[i].block.plane.w--)
  check(els=>els[i].block.items=['different'])
}
check(els=>{els[0].block.plane.manualShade=true})
check(els=>{els[1].block.plane.paths[0]=els[1].block.plane.paths[0].replace('#ffffff','#fefefe')})
function original(i,patch,expected){
  check((els,p)=>{
    Object.assign(els[i].block.plane,patch)
    Object.assign(p.composed.design.variants[0].pages[0].blocks[i].plane,patch)
  },expected)
}
const labelOnly=[undefined,undefined,'annotation']
original(0,{photo:undefined})
original(0,{photo:'art4'}) // Unresolved artwork is not a backdrop.
// No eligible white reticle. The independent small label can still receive
// highlight protection unless a foreground rectangle overlaps it.
original(1,{paths:['none|#ffffff|2|M10 10H30V50H100']},labelOnly)
original(1,{paths:[]},labelOnly)
original(1,{paths:['none|#000000|2|M1 1H2 M4 4H5 M7 7H8 M9 9H10']},labelOnly)
original(1,{y:212})
original(2,{align:'l'})
original(2,{fill:'#ff8800'})
original(2,{color:'#101215'})
original(2,{size:26})
original(2,{y:309})
check((els,p)=>{p.composed=undefined})
check(els=>els.forEach(e=>{e.id=e.id.replace('co-a','co-w')}))

function annotation(edit,expected){
  check((els,p)=>{
    const source=p.composed.design.variants[0].pages[0].blocks
    for(const a of [els.map(e=>e.block),source]){
      a[1].plane.paths=[]
      Object.assign(a[2].plane,{align:'l',w:180,h:24,size:13})
    }
    edit(els,source)
  },expected)
}
annotation(()=>{},labelOnly)
for(const i of [0,2]){
  for(const manual of [{locked:true},{locks:{font:true}},{locks:{action:true}},{frozen:{}},
                        {platformStyle:{iOS:{width:100}}},{style:{scale:100}},{style:{color:'#ffffff'}}])
    annotation(els=>Object.assign(els[i],manual))
  annotation(els=>{els[i].block.plane.x+=1})
}
annotation(els=>{els[0].block.plane.manualShade=true})
annotation(els=>{els[2].label='new text'})
annotation(els=>{els.reverse()})
for(const changes of [{size:39},{icon:'sun'},{fill:'#eeeeee'},{color:'#112233'},{h:110},{y:293}]){
  annotation((els,source)=>{
    Object.assign(els[2].block.plane,changes)
    Object.assign(source[2].plane,changes)
  })
}
annotation((els,source)=>{
  for(const b of [els[1].block,source[1]])Object.assign(b.plane,{fill:'#ddccdd',y:165,h:115})
})
annotation((els,source)=>{
  delete els[0].block.plane.photo
  delete source[0].plane.photo
})
console.log('Viewfinder guard checks passed:',checks)
