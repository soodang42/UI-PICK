import {strict as assert} from 'node:assert'
import {registerHooks} from 'node:module'
import test from 'node:test'
registerHooks({load(url,context,next){
 return /\.(webp|css)$/.test(url)?{shortCircuit:true,format:'module',source:'export default ""'}:next(url,context)
}})
const {makeProject}=await import('../src/data')
const {startDesign,readProject}=await import('../src/project/model')
const {changes,coverageLines}=await import('../src/project/versions')
test('app and web restore independently after JSON round trip',()=>{
 const old=readProject(JSON.parse(JSON.stringify(startDesign(makeProject('예약하기'),'both'))))
 const edited=structuredClone(old)
 const reordered=JSON.parse(JSON.stringify(old,(_,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.entries(v).reverse()):v))
 assert.deepEqual(changes(edited,reordered),[])
 const section=edited.web!.pages[0].sections[0]
 section.title='새 이름'
 const screen=edited.screens.find(s=>s.elements.length)!
 screen.elements[0].label='새 문구'
 const rows=changes(edited,old)
 const app=rows.find(r=>r.label.endsWith('· label'))!.restore()
 assert.equal(app.web!.pages[0].sections[0].title,'새 이름')
 assert.deepEqual(app.screens,old.screens)
 assert.deepEqual(rows.find(r=>r.label.endsWith('· title'))!.restore().screens,edited.screens)
 screen.elements[0].locked=true
 assert.throws(()=>changes(edited,old).find(r=>r.label.includes('label'))!.restore(),/잠금/)
 assert.equal(changes({...edited,id:'other'},old).length,0)
})
test('missing and deferred requirements remain distinct',()=>{
 const p=startDesign(makeProject('예약'),'app')
 p.requirements=[{id:'a',text:'예약',screenIds:['missing']},{id:'b',text:'알림',status:'pending'}]
 const lines=coverageLines(p)
 assert.match(lines[0],/누락/)
 assert.match(lines[1],/미결정/)
})
