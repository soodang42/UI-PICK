import test from 'node:test'
import assert from 'node:assert/strict'
import {registerHooks} from 'node:module'
import type {Project,Screen} from '../src/types'
registerHooks({load(url,context,next){
 return /\.(webp|css)$/.test(url)?{shortCircuit:true,format:'module',source:'export default ""'}:next(url,context)
}})
const {routeMap,toggleRoute,retarget}=await import('../src/routes/model')
const {makeProject}=await import('../src/data')
const {startDesign,normalizeProject}=await import('../src/project/model')
const {buildPlanned}=await import('../src/planning/generate')
const {item}=await import('../src/planning/model')
const {blankPage,changeOrder,duplicatePage,generateFlow,removePage,removalPlan}=await import('../src/screens/flow')
const make=()=>startDesign(makeProject('반려동물 미용실 예약 앱'),'both')
const screen=(id:string,...destinations:string[]):Screen=>({id,name:id,roles:['a'],elements:
 destinations.map((target,i)=>({type:'button',id:id+i,action:'navigate',label:'이동',target}))})
const sample=():Project=>({...make(),screens:[screen('start','two','missing'),screen('two','three'),
 screen('three','two'),screen('orphan','start'),{...screen('admin'),roles:['admin']}]})

test('role, login, disconnected edges, unreachable islands, loops and explicit exits',()=>{
 const p=sample()
 const map=routeMap(p,'app','a',true)
 assert.equal(map.start,'start')
 assert.deepEqual(map.issues.map(i=>[i.owner,i.kind]),[
  ['start','미연결'],['two','복귀 불가'],['three','복귀 불가'],['orphan','접근 불가']
 ])
 const admin=routeMap(p,'app','admin',true)
 assert.equal(admin.start,'admin')
 assert.equal(admin.nodes.length,1)
 const external=toggleRoute(p,'external','start1')
 const normal=toggleRoute(external,'ends','three')
 assert.deepEqual(routeMap(normal,'app','a',true).issues.map(i=>i.kind),['접근 불가'])
 const protectedPage=toggleRoute(normal,'auth','two')
 const guest=routeMap(protectedPage,'app','a',false)
 assert(!guest.nodes.some(n=>n.id==='two'))
 assert.equal(guest.nodes[0].edges[0].blocked,'로그인 필요')
 assert(!guest.issues.some(i=>i.kind==='미연결'))
 assert.equal(routeMap(protectedPage,'app','a',true).nodes.length,4)
})

test('rewire only the chosen button, preserve locks and rebuild project graph',()=>{
 const p=sample(),edge=routeMap(p,'app','a',true).nodes[0].edges[1]
 assert.equal(retarget(p,'app',edge,'admin'),p)
 assert.equal(retarget(p,'app',edge,'missing'),p)
 const next=normalizeProject(retarget(toggleRoute(p,'external',edge.id),'app',edge,'orphan'))
 assert.equal(next.graph?.find(r=>r.element===edge.id)?.target,'orphan')
 assert.deepEqual(next.routeSettings?.external,[])
 assert.equal(next.screens[0].elements[1].tag,'custom-route')
 assert.equal(routeMap(next,'app','a',true).issues.length,2)
 assert.equal(p.screens[0].elements[1].target,'missing')
 p.screens[0].elements[1].locked=true
 assert.equal(retarget(p,'app',edge,'orphan'),p)
})

test('web roles, navigation menu, inactive areas and CTA replacement',()=>{
 const p=make(),pages=p.web!.pages
 pages.push({name:'신청',roles:['a'],id:'apply',sections:[]})
 const map=routeMap(p,'web','a',true)
 assert.equal(map.issues.length,0)
 assert.equal(routeMap(p,'web','admin',true).nodes.length,2)
 const edge=map.nodes[0].edges[0]
 const next=retarget(p,'web',edge,'apply')
 assert.equal(next.web?.pages[0].sections[0].target,'apply')
 assert.notEqual(next.web?.pages[0].sections[2].target,'apply')
 assert.equal(next.screens,p.screens)
 const inactive={...next,planning:{inactive:['apply']}} as Project
 assert(!routeMap(inactive,'web','a',true).nodes.some(n=>n.edges.some(e=>e.target==='apply')))
})

test('planned login and home are separate entry points on each surface for both audiences',()=>{
 const p=buildPlanned(make(),{role:'both',auth:'required',items:[
  item('purpose','예약 관리','typed'),item('feature','검색과 예약 신청','typed')
 ]})
 for(const area of ['app','web'] as const)for(const actor of ['a','admin'] as const){
  const before=routeMap(p,area,actor,false)
  const after=routeMap(p,area,actor,true)
  assert.equal(before.start,'plan-'+area+'-'+actor+'-login')
  assert.equal(before.nodes.length,1)
  assert.equal(before.nodes[0].edges[0].blocked,'로그인 후 이동')
  assert.equal(after.start,'plan-'+area+'-'+actor+'-home')
  assert(after.nodes.every(n=>n.page.roles?.includes(actor)))
  assert.deepEqual(after.issues,[])
 }
})

test('recommending again preserves custom pages, ordering, duplicate state and locked links',()=>{
 const original=generateFlow(make())
 const custom=blankPage(original,'내 작업',2)
 const id=custom.selectedScreen
 const manual=changeOrder(custom,[...custom.journey].reverse())
 assert.deepEqual(generateFlow(manual).journey,manual.journey)
 const page=custom.screens.find(s=>s.id===id)!
 const copy=duplicatePage(toggleRoute(custom,'auth',id),page)
 assert.equal(copy.journey[3],copy.selectedScreen)
 assert(copy.routeSettings!.auth.includes(copy.selectedScreen))
 assert.notEqual(copy.screens.at(-1)!.elements[0].id,page.elements[0].id)
 const {affected,suggested}=removalPlan(custom,id)
 assert(affected.length>0)
 const next=removePage(custom,id,suggested?.id)
 assert.deepEqual(next.journey,original.journey)
 assert(next.screens.some(s=>s.id===id))
 assert.equal(next.screens.find(s=>s.id===affected[0].screen.id)?.elements.find(e=>e.id===affected[0].element.id)?.target,suggested?.id)
 affected[0].element.locked=true
 const locked=removePage(custom,id,suggested?.id)
 assert.equal(locked.screens.find(s=>s.id===affected[0].screen.id)?.elements.find(e=>e.id===affected[0].element.id)?.target,id)
})
