import assert from 'node:assert/strict'
import test from 'node:test'
import {registerHooks} from 'node:module'
import type {AnalysisResult} from '../src/planning/model'

registerHooks({load(url,ctx,next){
  return /\.(webp|css)$/.test(url)?{shortCircuit:true,format:'module',source:'export default ""'}:next(url,ctx)
}})
const {localPlan,resolve,mergeAnalysis,draftName,isPlanning}=await import('../src/planning/model')
const {makeProject}=await import('../src/data')
const {startDesign}=await import('../src/project/model')
const {buildPlanned}=await import('../src/planning/generate')

const result:AnalysisResult={
  model:'local-fixture',summary:'일정을 기록하고 싶어요.',
  questions:[
    {topic:'auth',prompt:'로그인이 필요한가요?',options:['예','아니요'],tip:'로그인을 확인해요.'},
    {topic:'feature',prompt:'첫 화면에서 어디로 이동할까요?',options:['일정 확인','새 기록 작성'],tip:'일정의 흐름을 봐요.'},
    {topic:'environment',prompt:'주로 어디서 쓰나요?',options:['실내','야외'],tip:'밝기를 맞출 수 있어요.'}
  ],
  findings:[{kind:'feature',text:'저장 내역',evidence:''}]
}

test('입력과 첨부 문서에 이미 답이 있으면 AI가 같은 질문을 제안해도 숨긴다',()=>{
  const typed='운동 일지를 기록하고 싶어요.'
  const file='고객이 일정을 관리하며 야외에서 한 손으로 사용해요.\n로그인 없이\n첫 화면에서 달력을 먼저 확인해요.'
  const p={...makeProject(typed+'\n\n'+file),typedIdea:typed,attachments:[{name:'기획.md',text:file}]}
  const original=localPlan(p)
  const plan=mergeAnalysis(p,original,result)
  assert.equal(draftName(p),'운동 일지')
  assert.equal(plan.auth,'guest')
  assert.equal(plan.questions?.length,0)
  assert.ok(plan.items.some(i=>i.source==='file'))
  assert.equal(plan.items.find(i=>i.source==='ai')?.status,'pending')
  assert.equal(mergeAnalysis(p,plan,result).items.length,plan.items.length)
  assert.equal(original.model,undefined)
  assert.ok(isPlanning(plan))
  assert.equal(isPlanning({...plan,questions:[{topic:'unknown'}]}),false)
})

test('답변과 보류를 분리하고 고친 답변은 이전 값을 남긴다',()=>{
  const p=makeProject('대관 예약 앱')
  const plan=resolve(resolve(localPlan(p),'approval','즉시 확정'),'auth')
  const changed=resolve(plan,'approval','관리자 승인')
  assert.deepEqual(changed.deferred,['auth'])
  assert.equal(changed.role,'both')
  assert.ok(changed.items.find(i=>i.text.includes('관리자 승인'))?.history.some(v=>v.includes('즉시 확정')))
  assert.equal(changed.answers?.approval,'관리자 승인')
  assert.equal(plan.answers?.approval,'즉시 확정')
  const merged=mergeAnalysis(p,changed,result)
  assert.equal(merged.questions?.some(q=>q.topic==='auth'&&q.prompt==='로그인이 필요한가요?'),false)
  assert.ok(merged.questions?.some(q=>q.fromAI&&q.topic==='feature'))
})

test('로그인 생략 조건을 사용자가 바꾸면 선택을 우선하고 앱과 웹에 반영한다',()=>{
  const p=startDesign(makeProject('스터디 모집 서비스. 로그인 없이 신청해요.'),'both')
  const plan=resolve(localPlan(p),'auth','로그인 필수')
  const changed=buildPlanned(p,plan)
  assert.ok(changed.web?.pages.some(page=>page.id.endsWith('-login')))
  assert.ok(changed.screens.some(s=>s.id.endsWith('-login')))
  assert.ok(changed.planning?.items.some(i=>i.kind==='exclude'&&i.status==='excluded'))
})
