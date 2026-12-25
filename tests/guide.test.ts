import {strict as assert} from 'node:assert'
import {test} from 'node:test'
import {localComposition} from '../src/composed/local'
import {validComposition} from '../src/composed/schema'
import {carry,devicePlan,finish,isPlan,isReview,matches,mixDesign,parseMix,snapshot,type StudioPlan,type Tool} from '../src/composed/guide'

// Human-authored plans isolate the engine from provider accuracy and cost.
import {cases} from './fixtures/guide'
function plan([purpose,subject,required,excluded]:typeof cases[number]):StudioPlan{
 return {purpose,subject,required,excluded,style:'파란색 고딕',audience:'대학생',examples:['가','나','다'],details:[],unsupported:[]}
}
test('two-tool plans vary the home without losing the second action',()=>{
 for(const text of ['운동 목표 진행률을 보여줘','독서 앱 만들고 싶어','사진과 메모를 남기는 일기장']){
  const p=devicePlan(text)
  const design=localComposition(text,'app',9,p)
  assert.equal(finish(text,p,design).count,0)
  assert.ok(validComposition({origin:'local',design,index:0}))
  for(const n of [3,6] as const)
   assert.deepEqual(localComposition(text,'app',n,p).variants,design.variants.slice(0,n))
  const homes=design.variants.map(v=>v.pages[0].blocks)
  assert.ok(new Set(homes.map(h=>h.map(b=>b.kind).join('/'))).size>=7,text)
  assert.ok(homes.some(h=>!h.some(b=>b.kind==='button')))
  for(const v of design.variants){
   const home=snapshot(v,0).home
   if(home.length===2)continue
   const route=v.pages[0].blocks.find(b=>b.kind==='button')?.items[0]
   const destination=v.pages.slice(1).find(page=>page.name===route)
   assert.ok(destination?.blocks.some(b=>b.kind===p.required.find(k=>!home.includes(k))),text)
  }
 }
})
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
test('requested details reach the rows of every draft',()=>{
 const d=(name:string,values:string[],badge=false)=>({name,values,badge})
 const base={style:'',audience:'일반 사용자',excluded:[],unsupported:[]}
 const plans:StudioPlan[]=[
  {...base,purpose:'노트북 비교',subject:'노트북',required:['cards','list'],examples:['울트라 14','라이트 15','프로 16'],details:[d('가격',['129만 원','99만 원','210만 원']),d('무게',['1.2kg','1.5kg','1.9kg'])]},
  {...base,purpose:'회비 납부 확인',subject:'회비',required:['list','choice'],examples:['김다은','이우진','박지윤'],details:[d('납부 여부',['납부','미납','납부'],true)]},
  {...base,purpose:'좌석과 요금 확인',subject:'스터디 카페',required:['seats','list'],examples:['1시간권','3시간권','종일권'],details:[d('요금',['2,000원','5,000원','12,000원'])]},
  {...base,purpose:'업무 확인',subject:'업무',required:['calendar','search'],examples:['기획안','견적서','회의록'],details:[d('담당자',['담당 지윤','담당 우진','담당 다은']),d('마감일',['내일 마감','3일 뒤 마감','다음 주 마감']),d('상태',['진행 중','대기','완료'],true)]}
 ]
 for(const p of plans){
  assert.ok(isPlan(p),p.subject)
  const design=localComposition(p.purpose,'app',9,p)
  const out=finish(p.purpose,p,design)
  assert.equal(out.count,0,p.subject)
  assert.ok(validComposition({origin:'local',design:out.design,index:0}))
  assert.equal(new Set(out.design.variants.map(v=>v.title)).size,9)
  // Parts alone are not enough: a list without the details is rejected.
  const bare=structuredClone(out.design.variants[0])
  for(const page of bare.pages)for(const b of page.blocks)b.items=b.items.map(s=>s.split('|')[0])
  assert.ok(!matches(bare,p),p.subject)
 }
 assert.ok(!isPlan({...plans[0],required:['chart']}))
 assert.ok(!isPlan({...plans[0],details:[...plans[0].details,d('무게',['1','2','3'])]}))
 assert.ok(!isPlan({...plans[3],details:plans[3].details.map(x=>({...x,badge:true}))}))
 assert.deepEqual(carry({...plans[0],required:['chart']}).required,['chart','list'])
})
test('the device plan names the details it read',()=>{
 const dues=devicePlan('동아리 회비를 누가 냈는지 보고 싶어.')
 assert.deepEqual(dues.details.map(d=>[d.name,d.badge]),[['납부 여부',true]])
 const room=devicePlan('회의실이 비었는지, 몇 분 뒤에 끝나는지 보고 싶어.')
 assert.deepEqual(room.details.map(d=>d.name),['남은 시간','사용 여부'])
 for(const p of [dues,room]){assert.ok(isPlan(p));assert.equal(finish(p.purpose,p,localComposition(p.purpose,'app',9,p)).design.variants.length,9)}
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
