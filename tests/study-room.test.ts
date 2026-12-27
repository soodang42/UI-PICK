import test from 'node:test'
import assert from 'node:assert/strict'
import {localComposition} from '../src/composed/local'
import {devicePlan,finish} from '../src/composed/guide'
import {luminance,toHsl} from '../src/composed/colors'
const long='친구들이랑 함께 공부하는 열품타같은 앱을 만들고 싶어 영상통화는 안 하고 공부하면 타이머로 재어서 누가 제일 공부 열심히하는지 볼 수 있는 앱이였으면 좋겠어. 나는 파란색을 좋아해서 파란색이나 하늘색을 많이 사용했으면 좋겠고 너무 쨍하지 않고 파스텔톤을 사용했으면 좋겠고, 앱이 얌전했으면 좋겠어'
const make=(text:string)=>{const plan=devicePlan(text);return finish(text,plan,localComposition(text,'app',3,plan)).design.variants}
const home=(v:ReturnType<typeof make>[number])=>v.pages[0].blocks.flatMap(b=>b.part?[b.part.view]:[])
test('studying with friends blends the liked homes, however long the request',()=>{
 const from:Record<string,true>={orbit:true,total:true,streak:true,today:true,week:true},beside:Record<string,true>={faces:true,shares:true,voices:true}
 for(const text of [long,'친구들이랑 함께 공부하는 앱']){
  const drafts=make(text).map(home)
  for(const [main,side] of drafts)assert.ok(from[main]&&beside[side],text+' '+main+'+'+side)
  assert.equal(new Set(drafts.map(d=>d[0])).size,3);assert.equal(new Set(drafts.map(d=>d[1])).size,3)
 }
 assert.ok(!make('공부 타이머 앱').some(v=>home(v).some(p=>beside[p])),'nobody else is in a timer for one')
})
test('asking who studies hardest is asking for figures, and no camera is added',()=>{
 assert.ok(devicePlan(long).required.includes('stats'));assert.ok(!make(long).some(v=>v.pages.some(p=>p.blocks.some(b=>b.kind==='camera'))))
})
test('a pastel blue is soft, stays blue and differs between the drafts',()=>{
 const drafts=make(long);assert.equal(new Set(drafts.map(v=>v.bg)).size,3);assert.equal(new Set(drafts.map(v=>v.accent)).size,3)
 for(const v of drafts){const [h,s]=toHsl(v.accent!);assert.ok(h>190&&h<225&&s<.55,v.accent);assert.ok(luminance(v.accent!)<.184,'white text can be read on '+v.accent)}
})
test('an order nobody wants is not shown',()=>{
 assert.ok(!make('친구들과 함께 공부하는 타이머 앱. 순위는 빼고').some(v=>v.pages.some(p=>p.blocks.some(b=>/^(?:shares|voices)$/.test(b.part?.view||'')||/순위/.test(b.label)))))
})
