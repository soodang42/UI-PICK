import test from 'node:test'
import assert from 'node:assert/strict'
import type {Block,Variant} from '../src/composed/schema'
import {spaceDistance,similarSpaces} from '../src/composed/spaceDistance'
import {overlap} from '../src/composed/distinct'

const shape=(role:'title'|'image'|'button'|'icon',x:number,y:number,w:number,h:number):Block=>({
 kind:role==='button'?'button':'text',label:'첫 시안',items:role==='button'?['관리']:[],span:'full',
 plane:{x,y,w,h,fill:'#ffffff',end:'none',radius:10,stroke:'none',edge:0,color:'#343434',
  size:role==='title'||role==='button'?18:0,weight:600,align:'l',icon:role==='icon'?'bell':'',
  paths:role==='image'?['#123456|none|0|M5 5L10 10Z']:[]}
})
function frame(blocks:Block[]):Variant{
 return {title:'첫 시안',reason:'홈 배치',bg:'#ffffff',ink:'#123456',accent:'#FC1234',round:15,font:'sans',nav:'tabs',
  canvas:{height:900,nav:{height:54,inset:10,bottom:3,radius:8,top:false,fill:'#ffffff',stroke:'none',
    active:'#123456',ink:'#123456',selected:'#ffffff',size:12,icon:20,weight:500,gap:3,
    positions:[10,180],widths:[170,170],lifts:[0,0],corners:[4,4],labels:[true,true],icons:[true,true],inline:[false,false]}},
  pages:[{name:'홈',blocks}]}
}
const layers=[shape('title',24,24,312,36),shape('image',24,76,312,244),shape('button',24,336,312,60),
 shape('title',24,430,196,36),shape('icon',288,430,44,44)]
const home=frame(layers)

test('문구·색·장식·요소 순서만 변경해도 같은 구도가 유지된다',()=>{
 const changed=frame(layers.map(b=>({...b,label:'프로젝트 변경',plane:{...b.plane!,fill:'#112233',radius:0}})).reverse())
 changed.canvas!.nav.top=true
 changed.pages[0].blocks.push(shape('icon',12,610,56,56), shape('title',0,0,360,1))
 assert.ok(spaceDistance(home,changed)<1e-10)
 assert.ok(similarSpaces(home,changed))
})
test('앱의 연속적인 좌표 변화를 학습 코드와 같은 거리로 측정한다',()=>{
 const shifted=frame(layers.map(b=>({...b,plane:{...b.plane!,x:b.plane!.x+2,y:b.plane!.y+2}})))
 const split=frame([layers[0],shape('image',24,76,136,244),shape('button',180,76,156,244),
  shape('title',24,368,196,36),shape('icon',288,362,44,44)])
 // Independent Python features() and distance() with the above synthetic shapes.
 assert.ok(Math.abs(spaceDistance(home,shifted)-.017471022075227553)<1e-10)
 assert.ok(Math.abs(spaceDistance(home,split)-.612647792734589)<1e-10)
 assert.equal(spaceDistance(home,split),spaceDistance(split,home))
 assert.ok(similarSpaces(home,shifted))
 assert.ok(!similarSpaces(home,split))
 assert.ok(overlap(home,shifted))
 assert.ok(!overlap(home,split))
})
test('비교할 요소가 부족한 경우와 이전 생성 방식은 중복으로 판정하지 않는다',()=>{
 assert.equal(spaceDistance(home,frame([])),1)
 assert.equal(similarSpaces({...home,canvas:undefined},home),false)
 assert.equal(similarSpaces(frame(layers.slice(0,2)),home),false)
 assert.ok(similarSpaces(home,{...home,pages:[{name:'시작 화면',blocks:[]},...home.pages]}))
})
