import {strict as assert} from 'node:assert'
import {test} from 'node:test'
import {localComposition} from '../src/composed/local'
import {validComposition} from '../src/composed/schema'
import {devicePlan,finish,isPlan,isReview,matches,mixDesign,parseMix,snapshot,type StudioPlan,type Tool} from '../src/composed/guide'

// Human-authored plans isolate the engine from provider accuracy and cost.
import {cases} from './fixtures/guide'
function plan([purpose,subject,required,excluded]:typeof cases[number]):StudioPlan{
 return {purpose,subject,required,excluded,style:'파란색 고딕',audience:'대학생',examples:['가','나','다'],unsupported:[]}
}
test('ten approved plans, nine drafts each',()=>{
 let hits=0
 for(const [n,row] of cases.entries()){
  const p=plan(row),text=p.purpose
  const raw=localComposition(text,'app',9)
  if(raw.variants.every(v=>{
   const card=snapshot(v,0)
   return p.required.every(k=>card.tools.includes(k))&&p.excluded.every(k=>!card.tools.includes(k))&&(p.required[0]!=='seats'||card.home[0]==='seats')
  }))hits++
  if(n<3)assert.equal(new Set(raw.variants.map(v=>v.title)).size,9)
  if(n<3)for(const v of raw.variants){
   assert.equal(snapshot(v,0).home[0],'seats')
   assert.ok(!snapshot(v,0).tools.includes('timer'))
  }
  assert.ok(isPlan(devicePlan(text)),text)
  assert.ok(isPlan(p))
  const d=localComposition(text,'app',9,p)
  assert.equal(finish(text,p,d).count,0)
  assert.ok(validComposition({origin:'local',design:d,index:0}))
  for(const v of d.variants){
   assert.ok(matches(v,p))
   assert.equal(v.font,'sans')
   assert.ok(['#285fca','#8ab5ff'].includes(v.accent))
  }
 }
 assert.equal(hits,cases.length)
 console.log('Required/excluded checks, device',hits,'/10, human plans 10/10')
})
test('negative clauses stay in their sentence and explicit limits survive',()=>{
 for(const text of ['운동 횟수와 진행률만 표시해. 시간은 재지 마','횟수와 진행률만 보여줘! 타이머는 생략해']){
  const p=devicePlan(text)
  assert.deepEqual(p.required,['counter','progress'])
  assert.ok(p.excluded.includes('timer'))
  for(const v of localComposition(text,'app',9).variants)assert.deepEqual(snapshot(v,0).tools.sort(),['counter','progress'])
 }
 const p=devicePlan('지도를 검색하고 목록에 저장해 줘. 광고는 빼 줘')
 assert.ok(p.required.includes('list'))
 for(const font of ['serif','sans','mono']){
  const text='책 목록을 기록해. 서체는 '+font+'로 해 줘'
  const p=devicePlan(text)
  for(const v of localComposition(text,'app',9,p).variants)assert.equal(v.font,font)
 }
 const team=localComposition('회원 명단과 참석률을 보여 줘. 초대는 제외해','app',9)
 for(const v of team.variants){
  const blocks=v.pages.flatMap(page=>page.blocks)
  assert.ok(blocks.some(b=>b.kind==='stats'&&b.label==='참석률'&&b.items.some(s=>s.includes('%'))))
  assert.ok(blocks.some(b=>b.kind==='people'))
  assert.ok(!blocks.some(b=>b.kind==='invite'))
 }
})
test('replace only a failed draft, never add an excluded tool',()=>{
 const p=plan(cases[3]),text=p.purpose
 const d=localComposition(text,'app',9,p)
 d.variants[3].pages[0].blocks.push({kind:'chat',span:'full',label:'대화',items:[]})
 const out=finish(text,p,d)
 assert.equal(out.count,1)
 assert.ok(out.design.variants.every(v=>matches(v,p)))
 assert.equal(out.design.variants[0],d.variants[0])
 const notes=d.variants.map((_,i)=>({slot:i+1,reason:'투표로 일정을 결정해요.',promote:'keep' as const}))
 assert.ok(!isReview({best:2,notes:[{...notes[0],promote:'chat'},...notes.slice(1)]},p))
 const reviewed=finish(text,p,out.design,{best:2,notes:[{...notes[0],promote:'vote'},...notes.slice(1)]})
 assert.equal(reviewed.count,1)
 assert.equal(snapshot(reviewed.design.variants[0],0).home[0],'vote')
 assert.equal(reviewed.best,1)
})
test('2+5+7 keeps base actions and original drafts',()=>{
 const d=localComposition(cases[1][0],'app',9,plan(cases[1]))
 const parsed=parseMix('2번 시안의 좌석 배치도는 유지하고, 5번 시안의 하단 메뉴랑 7번 시안의 색상을 적용해 줘.',9)
 assert.deepEqual(parsed,{base:1,menu:4,palette:6})
 const mixed=mixDesign(d,{base:1,menu:4,palette:6})
 assert.equal(d.variants.length,9)
 assert.ok(validComposition({origin:'local',design:mixed,index:9}))
 const v=mixed.variants[9]
 assert.equal(v.pages,d.variants[1].pages)
 assert.equal(v.accent,d.variants[6].accent)
 assert.equal(v.suggestedDock,d.variants[4].suggestedDock)
})
