import test from 'node:test'
import assert from 'node:assert/strict'
import {inspect,grades,csv,reviewers} from './audit.mjs'
import {inputs,panel,root,run,tally} from './check.mjs'
import {baseline,train,evaluate,prepare} from './ranking.mjs'
import fs,{readFileSync} from 'node:fs'
import {syncBuiltinESMExports} from 'node:module'
import {join} from 'node:path'

const catalog=JSON.parse(readFileSync(join(root,'data/ui-catalog.json'),'utf8'))
const ids=['primary-button','floating-action-button','loading-button','split-button','speed-dial']
const tech={family:'button',baseId:ids[0]}
const parts={version:1,items:[1,2,3].map(n=>({...tech,id:'sh-button-0'+n,name:'시범',easyName:'시험',use:'한 번',pro:'간편',con:'손 이동',caution:'점검',structure:'구조 '+n,interaction:'이동',devices:['Android','iOS'],tags:[]}))}
const manifest={version:1,apps:[{key:'trial',title:'앱',prompt:'요청 시험',variants:['sj-trial-01']}],
  screens:[{id:'sj-trial-01',appId:'trial',title:'방향',action:'누르기',layout:'가로',nav:'상단',theme:{},steps:['첫 단계']}],
  slots:[{screenId:'sj-trial-01',slotId:'one',...tech,partId:parts.items[0].id}]}
const link={project_id:'test-1',group_id:'t1'}
const requests={
  requests:[{project_id:link.project_id,text:'기다리는 동안 중복 입력을 막아줘',task:'recommend',role:'customer',surface:'app',answered:[],elements:[],allowed_targets:[],candidate_ids:ids}],
  intent:[{...link,action:'버튼 실행',audience:'고객',context:'주문',required:[],preferences:[],avoid:[],keep:[],source:'synthetic'}],
  split:[{...link,split:'train'}],bridge:[{...tech,project_id:link.project_id,targetAction:'버튼 실행'}]
}
const input={catalog,manifest,requests,parts}
test('기본 조립은 요청 원본을 열지 않고 이전 학습·평가 명령은 입력 전에 중단',async t=>{
  const original=fs.readFileSync,exists=fs.existsSync
  const privatePath=path=>/(?:[\\/]requests|[\\/]review[\\/](?:local|ratings))(?:[\\/]|$)/.test(String(path))
  try{
    // Pretend the sealed directory exists even when the team has not delivered it.
    t.mock.method(fs,'existsSync',path=>privatePath(path)||exists(path))
    t.mock.method(fs,'readFileSync',(path,...args)=>{
      assert(!privatePath(path),'비공개 경로 읽기 차단')
      return original(path,...args)
    })
    syncBuiltinESMExports()
    assert.equal(inputs(true).requests,null)
    assert.equal(inputs().requests,null)
    for(const mode of ['--fit','--evaluate'])await assert.rejects(run(mode),/day11\/study.py/)
  }finally{t.mock.restoreAll();syncBuiltinESMExports()}
})
test('공유 HTML에 비공개 요청과 후보 메타데이터를 싣지 않음',()=>{
  const state=inspect(input)
  assert.equal(state.bridges.length,1)
  const out=panel(state,()=> 'screen',true)
  assert(!out.html.includes(requests.requests[0].text))
  assert(!out.html.includes(parts.items[0].id))
  assert(out.html.includes(parts.items[0].easyName))
})
for(const options of [{},{parts},{requests},{parts,requests}]){
  test('모의 입력 · '+(Object.keys(options).join(', ')||'단독'),()=>{
    const s=inspect({manifest,catalog,...options})
    assert.equal(s.rows.length,options.requests?1:0)
    assert.equal(s.sh.size,options.parts?3:0)
    assert.equal(s.bridges.flatMap(b=>b.options).length,options.requests&&options.parts?3:0)
  })
}
test('팀 부품이 있으면 잘못된 연결을 임시 부품으로 대체하지 않음',()=>{
  const bad=structuredClone(manifest)
  bad.slots[0].partId='sh-button-99'
  assert.throws(()=>inspect({...input,manifest:bad}),/실제 부품 누락/)
})
test('같은 요청 그룹의 분할 중복 차단',()=>{
  const bad=structuredClone(requests)
  for(const key of ['requests','intent','split'])bad[key].push({...bad[key][0],project_id:'test-2'})
  bad.split[1].split='check'
  assert.throws(()=>inspect({...input,requests:bad}),/그룹 중복/)
})
test('후보에는 실험 ID, 기능이 다른 후보, 같은 구조를 사용하지 않음',()=>{
  for(const other of ['sh-button-01','alert-dialog','secondary-button']){
    const bad=structuredClone(requests)
    bad.requests[0].candidate_ids[4]=other
    assert.throws(()=>inspect({...input,requests:bad}))
  }
})
const header='project_id,group_id,candidate_id,reviewer,grade,reason\r\n'
function demo(who){
  return header+ids.map((id,i)=>['test-1','t1',id,who,i===0&&who==='r2'?1:i%3,'"쉼표,\n줄바꿈""시험"""'].join(',')).join('\r\n')
}
const files=Object.fromEntries(reviewers.map(who=>[who,demo(who)]))
const rows=inspect(input).rows
const consensus=[{project_id:'test-1',grades:Object.fromEntries(ids.map((id,i)=>[id,i%3])),reason:'단위 시험용'}]
test('CSV 큰따옴표와 쉼표, 줄바꿈, BOM',()=>{
  assert.equal(csv('\ufeff'+files.r1)[0].reason,'쉼표,\n줄바꿈"시험"')
  assert.throws(()=>csv(header+'a,b,c,d,2,"닫히지 않음'))
})
test('세 명 독립 채점과 합의가 모두 있을 때만 학습 대상',()=>{
  assert.equal(grades(rows,{},consensus).missing,15)
  assert.equal(grades(rows,{r1:files.r1},consensus).ready.length,0)
  assert.equal(grades(rows,files).ready.length,0)
  const g=grades(rows,files,consensus)
  assert.equal(g.ready.length,1)
  assert.equal(g.issues.differences.length,1)
  const flat=structuredClone(consensus)
  flat[0].grades=Object.fromEntries(ids.map(id=>[id,0]))
  assert.equal(grades(rows,files,flat).ready.length,0)
})
test('알 수 없는 후보·중복·잘못된 등급을 분리',()=>{
  const f={...files,r1:files.r1+'\ntest-1,t1,speed-dial,r1,2,중복\ntest-1,t1,who,r1,0,알수없음',r3:files.r3.replace(',r3,0,',',r3,6,')}
  const g=grades(rows,f,consensus)
  assert.equal(g.clean,false)
  assert.deepEqual([g.issues.unknown.length,g.issues.duplicates.length,g.issues.invalid.length],[1,1,1])
  assert.equal(g.ready.length,0)
})
test('홈별 투표 처리와 새 캡처 분리',()=>{
  const a=panel(inspect(input),()=> 'first',true)
  const b=panel(inspect(input),()=> 'second',true)
  const id=[...a.pairs.keys()][0]
  const votes=Object.fromEntries(reviewers.map(who=>[who,{version:1,kind:'home',reviewer:who,votes:{[id]:{grade:who==='r1'?0:2,known:false,reason:'시험'}}}]))
  assert.equal(tally(a.pairs,votes).pass,1)
  assert.equal(tally(a.pairs,{r1:votes.r1}).done,0)
  assert.equal(tally(b.pairs,votes).done,0)
  assert.equal(tally(b.pairs,votes).other.length,3)
})
test('프롬프트의 HTML 코드가 리뷰 본문에 삽입되지 않음',()=>{
  const dangerous=structuredClone(manifest)
  dangerous.apps[0].prompt='</script><script>malicious'
  const a=panel(inspect({...input,manifest:dangerous}),()=> 'first',true)
  assert(!a.html.includes(dangerous.apps[0].prompt))
})
test('실제 도감 순위 함수와 그룹 수 미달 중단',async()=>{
  const b=await baseline(root)
  const set=prepare(grades(rows,files,consensus).ready,b.predict)
  assert.equal(set[0].prior.ids.length,5)
  assert.throws(()=>train(set,'demo'),/16개/)
  assert.throws(()=>evaluate(set,{folds:[]}),/8개/)
})
test('격리한 단위 시험 · 그룹 분리와 결정론, 가중치 저장 없음',()=>{
  const mock=Array.from({length:24},(_,n)=>({id:n,group:'mock-'+n,
    opts:ids.map((id,i)=>({id,grade:i%3,x:[i%3,0,1]})),prior:{ids,applied:true}}))
  const a=train(mock.slice(0,16),'unit')
  assert.deepEqual(a,train(mock.slice(0,16),'unit'))
  assert.equal(new Set(a.folds.flat()).size,16)
  assert.throws(()=>evaluate(mock,a),/중복/)
  assert.equal(evaluate(mock.slice(16),a).challenger.total,8)
})
