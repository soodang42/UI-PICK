import test from 'node:test'
import assert from 'node:assert/strict'
import model from '../src/composed/mobile-appeal.json'
import {mobileAppeal,mobileFeatures} from '../src/composed/mobileAppeal'

function phone(scale:number){
 const box=(l:number,r:number,t:number,b:number)=>({left:13+l*scale,right:13+r*scale,
  top:17+t*scale,bottom:17+b*scale,width:(r-l)*scale,height:(b-t)*scale})
 const widget=(tag:string,rect:ReturnType<typeof box>)=>({
  matches:(selector:string)=>selector.split(',').includes(tag),closest:()=>null,
  getBoundingClientRect:()=>rect,childNodes:tag==='span'?[{nodeType:3,rect}]:[]
 })
 const widgets=['button','img','li','input','span','svg'].map((tag,i)=>
  widget(tag,box(20+i*10,930-i*60,60+i*110,140+i*110)))
 widgets[5]=widget('svg',box(70,130,610,690))
 widgets.push(widget('svg',box(20,55,62,92)),widget('button',box(20,930,60,140)),widget('img',box(20,55,62,92)))
 return {
  querySelector:()=>null,querySelectorAll:()=>widgets,getBoundingClientRect:()=>box(0,999,0,999),
  ownerDocument:{createRange:()=>{let rect:DOMRect
   return {selectNodeContents:(n:{rect:DOMRect})=>{rect=n.rect},getBoundingClientRect:()=>rect}}}
 } as unknown as HTMLElement
}

test('geometry features are scale invariant and match the Python reference',()=>{
 const x=mobileFeatures(phone(1))
 assert.deepEqual(mobileFeatures(phone(.31)),x)
 assert.equal(x.length,model.names.length)
 assert.ok(x.every(v=>Number.isFinite(v)&&v>=0&&v<=1))
 const reference=[0.49814294, 0.31447864, 0.07294582, 0.56413556, 0.07293007, 0.91091091, 0.08008008, 0.32353782, 0.33276133, 0.16604765, 0.07294582, 0.07294582, 0.91091091, 0.08008008, 0.91091091, 0.08008008, 0.47547548, 0.1001001, 0.16604765, 0.0673346, 0.0673346, 0.84084084, 0.08008008, 0.84084084, 0.08008008, 0.45045045, 0.21021021, 0.16604765, 0.06172339, 0.06172339, 0.77077077, 0.08008008, 0.77077077, 0.08008008, 0.42542543, 0.32032032, 0.16604765, 0.05611217, 0.05611217, 0.7007007, 0.08008008, 0.7007007, 0.08008008, 0.4004004, 0.43043043, 0.16604765, 0.05050095, 0.05050095, 0.63063063, 0.08008008, 0.63063063, 0.08008008, 0.37537538, 0.54054054, 0.26317929, 0.00586172, 0.00480961, 0.04754755, 0.05505506, 0.06006006, 0.08008008, 0.06881882, 0.36386386, 0.57142857, 0.0, 0.0, 0.71428571, 0.415, 0.74, 0.0, 0.17]
 assert.deepEqual(x.map(v=>+v.toFixed(8)),reference)
 const raw=x.reduce((acc,v,i)=>acc+model.weights[i]*Math.max(-4,Math.min(4,(v-model.center[i])/model.scale[i])),model.bias)
 assert.ok(Math.abs((raw-model.mean)/model.sd-(-0.20994809))<1e-7)
})

test('weak mobile geometry model abstains and unmeasurable frames contain no data',()=>{
 assert.deepEqual(mobileFeatures(phone(0)),Array(model.names.length).fill(0))
 assert.equal(mobileAppeal(phone(0)),null)
 assert.deepEqual([model.metrics.train,model.metrics.valid.n,model.metrics.test.n],[335,41,67])
 assert.equal(model.enabled,false)
 assert.equal(mobileAppeal(phone(1)),null)
})
