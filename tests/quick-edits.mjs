import assert from 'node:assert/strict'
import {build} from 'esbuild'
const result=await build({entryPoints:['src/studio/quickEdits.ts'],bundle:true,write:false,outfile:'quick.cjs',format:'cjs',platform:'node',loader:{'.woff2':'dataurl','.webp':'dataurl'}})
const exports={}
new Function('module','require',result.outputFiles.find(f=>f.text.includes('quickEdits')).text)(exports,()=>{})
const {quickEdits,planTurn}=exports.exports
const list={id:'a',kind:'titles',label:'모든 노래',items:['달|재즈 · 달빛 · 3:21','해|재즈 · 아침 · 2:20'],options:['item1','item2','label','rows','append']}
const search={id:'b',kind:'find',label:'노래 검색',items:[],options:['radius','bg','pad']}
const run=(text,prev)=>quickEdits([list,search],text,prev)
assert.equal(run('모든 노래에서 첫 번째 곡 제목만 별빛으로 바꿔줘')[0].value,'별빛|재즈 · 달빛 · 3:21')
assert.equal(run('모든 노래에서 두 번째 곡 이름을 저녁으로 수정해 줘')[0].field,'item2')
assert.equal(run('검색창 모서리 8로 해주고 배경도 남색으로 해줘')[1].value,'#172554')
assert.equal(run('여백도 12px로 해줘','b')[0].value,'12')
assert.equal(run('한 화면에 5개 보여줘')[1].value.split('\n').length,3)
assert.equal(typeof quickEdits([search,search],'검색창 모서리 4px'),'string')
for(const q of ['모든 노래 제목 크게 해줘','검색창 배경 바꾸지 말고','검색창 모서리 8로 해주고 나머지는 알아서 해줘','모든 노래 제목만 빨간색으로 해줘','모르는 요소 여백 10px','검색창 너비 50px'])assert.equal(run(q),undefined,q)
console.log('quick edits OK')

const scene=[list,{...search,state:'radius=16 pad=8'},...['확인','취소'].map(label=>({id:label,kind:'button',label,state:'pad=12',options:['pad','bg','radius']}))]
const plan=q=>planTurn(scene,q)
const mixed=plan('검색창 배경은 그대로 두고 모서리를 4px 줄여줘, 모든 노래에서 두 번째 곡 제목을 달빛으로 바꾸고 한 화면에 5개 보여줘')
assert.equal(mixed.remaining,'')
assert.deepEqual(mixed.fixed.map(o=>o.value).slice(0,3),['12','달빛|재즈 · 아침 · 2:20','5'])
assert.equal(mixed.fixed[3].value.split('\n').length,3)
assert.deepEqual(plan('모든 버튼 여백을 4px 줄여줘').fixed.map(o=>o.value),['8','8'])
assert.equal(plan('전체 버튼 배경을 남색으로 해줘').fixed.length,2)
const partial=plan('검색창 배경은 그대로 두고 모서리는 8로 해주고 나머지는 깔끔하게 해줘')
assert.equal(partial.remaining,'나머지는 깔끔하게 해줘')
assert.deepEqual(partial.layers[1].options,['pad'])
assert.ok(plan('검색창 모서리는 그대로 두고 검색창 모서리는 12로 해줘').question)
assert.ok(plan('검색창 모서리 8, 검색창 모서리 16').question)
console.log('multi OK')

const flow=planTurn([{...search,options:['page']}],'연습 기록 화면을 만들어줘. 곡 이름 입력칸과 반복 횟수 카운터, 준비와 연주와 복습 체크리스트를 넣어줘')
assert.equal(flow.fixed[0].value,'연습 기록|field:곡 이름|counter:반복 횟수|checklist:체크리스트:준비:연주:복습')

assert.equal(run('한 화면에 다섯 곡씩 보여주세요')[0].value,'5')
assert.equal(typeof run('한 화면에 10곡 보여줘'),'string')
assert.equal(typeof quickEdits([list,list],'한 화면에 세 곡 보여줘'),'string')
assert.equal(planTurn([{...list,options:['addButton','size']}],'크기가 너무 커').layers[0].options.includes('addButton'),false)
const batch=plan('취소 버튼은 빼고 모든 버튼 배경은 남색으로 해주고 모서리는 12로 해줘')
assert.equal(batch.remaining,'')
assert.deepEqual(batch.fixed.map(o=>[o.index,o.field]),[[2,'bg'],[2,'radius']])
assert.equal(plan('모든 버튼 여백 10, 모서리 12').fixed.length,4)
