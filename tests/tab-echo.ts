import assert from 'node:assert/strict'
import test from 'node:test'
import {withoutTabEcho} from '../src/composed/tabEcho'
import type {Block,Plane,Page} from '../src/composed/schema'

const tabs=[{label:'지도',target:'도시',icon:'map'},{label:'찜',target:'저장',icon:'heart'},{label:'내 기록',target:'일지',icon:'book'}]
function layer(label:string,overrides:Partial<Plane>,items:string[]=[]):Block{
 const plane:Plane={x:15,y:0,w:330,h:44,fill:'none',end:'none',edge:0,stroke:'none',radius:0,
  color:'#123123',size:14,weight:500,align:'l',icon:'',paths:[],...overrides}
 return {kind:items.length?'button':'text',label,span:'full',items,plane}
}
const title=layer('이번 여정',{size:30})
const row=tabs.map((t,i)=>layer(t.label,{x:12+112*i,w:100,y:510,icon:t.icon}))
const page=(...blocks:Block[]):Page=>({name:'도시',blocks})

test('fixed menu replaces a full echo, never a partial row or unrelated action',()=>{
 const full=page(title,...row)
 assert.deepEqual(withoutTabEcho(full,tabs,580),page(title))
 assert.equal(full.blocks.length,4)
 const partial=page(title,row[1],row[2])
 assert.equal(withoutTabEcho(partial,tabs,580),partial)
 const action=page(title,{...row[0],items:['상세 보기']},...row.slice(1))
 assert.equal(withoutTabEcho(action,tabs,580),action)
 assert.equal(withoutTabEcho(full,[],580),full)
})

test('interrupted duplicate over the heading removes its empty outline only',()=>{
 const stub=layer('지도',{y:12,w:80,icon:'map'})
 const frame=layer('틀',{size:0,edge:1,stroke:'#334455',h:52})
 const backdrop=layer('바탕',{size:0,fill:'#ededed',h:48})
 const full=page(backdrop,title,frame,stub)
 assert.deepEqual(withoutTabEcho(full,tabs,600),page(backdrop,title))
 const unblocked=page(frame,stub,layer('본문',{y:130}))
 assert.equal(withoutTabEcho(unblocked,tabs,600),unblocked)
})
