import assert from 'node:assert/strict'
import {registerHooks} from 'node:module'
import test from 'node:test'
import {sourceFields} from '../src/intake/model'
import type {Surface} from '../src/types'
import type {Planning} from '../src/planning/types'

registerHooks({load(url,context,next){
  return /\.(webp|css)$/.test(url)?{shortCircuit:true,format:'module',source:'export default ""'}:next(url,context)
}})
const {makeProject}=await import('../src/data')
const {startDesign,readBackup,normalizeProject}=await import('../src/project/model')
const {item}=await import('../src/planning/model')
const {buildPlanned}=await import('../src/planning/generate')
const {applyTaste,starterStyles}=await import('../src/preference/model')
const {makePrompt,serializePrompt}=await import('../src/export/prompt')
const {forSharing,projectJSON}=await import('../src/export/privacy')

const typed='회원용    기획 typed-721'
const files=[{name:'exclude-947.md',text:'프로젝트 이름: PRIVATE-733\n- hidden-721 기능\n- hidden-722 기능'},
  {name:'keep-903.txt',text:'선택한 공개 내용 public-430'}]
function fixture(surface:Surface){
  const fields=sourceFields(typed,files)
  const base=startDesign({...makeProject(fields.idea),...fields},surface)
  const planning:Planning={
    role:'both',auth:'required',summary:'AI 요약 ai-231',model:'model-438',
    questions:[{topic:'audience',prompt:'질문 quote-424',tip:'인용 tip-918',options:['option-726'],fromAI:true}],
    answers:{feature:'answer-942'},deferred:['role'],
    items:[
      item('purpose',typed,'typed'),
      {...item('feature','hidden-721 기능','file'),history:['이전 값 history-322']},
      {...item('feature',files[1].text,'file'),history:['이전 값 history-421']},
      item('feature','첫 화면 · answer-942','answer'),
      item('feature','ai-generated-906 기능','ai'),
      item('exception','ai-pending-781','ai','pending'),
      item('screen','제외한 내용 ai-excluded-982','ai','excluded')
    ]
  }
  const p=applyTaste(buildPlanned(base,planning),starterStyles(true)[1].taste)
  p.history=['직접 작성한 변경 기록 edit-981']
  const part={'poster.title':{text:'이전 값 history-322'}}
  if(surface!=='web')p.screens[0].elements[0].parts=part
  const pattern=p.web?.pages.flatMap(page=>page.sections).find(section=>section.pattern)?.pattern
  if(pattern)pattern.parts=part
  return normalizeProject(p)
}
for(const surface of ['app','web','both'] as const){
  test('4일차 · '+surface+' 전체 백업은 질문·답변·취향·이력과 경로를 복구한다',()=>{
    const p=fixture(surface)
    const raw=projectJSON(forSharing(p,true,new Set([0,1])))
    assert.deepEqual(JSON.parse(raw).project,JSON.parse(JSON.stringify(p)))
    const restored=readBackup(raw)
    for(const key of ['planning','taste','history','routeSettings','requirements','graph'] as const)
      assert.deepEqual(restored[key],p[key],key)
  })
  test('4일차 · '+surface+' 원문 일부 제외 시 기획 파생본과 이력을 다시 노출하지 않는다',()=>{
    const p=fixture(surface)
    const before=JSON.stringify(p)
    for(const keepTyped of [false,true]){
      for(const indexes of [[],[1]]){
        const reviewed=forSharing(p,keepTyped,new Set(indexes))
        const raw=projectJSON(reviewed)
        const prompt=makePrompt(reviewed,'React','','Codex')
        for(const output of [raw,serializePrompt(prompt,false),serializePrompt(prompt,true)]){
          assert.doesNotMatch(output,/hidden-|PRIVATE-|exclude-|history-|quote-|ai-|tip-|edit-|option-|answer-|model-/)
          assert.equal(output.includes('typed-721'),keepTyped)
          assert.equal(output.includes('public-430'),!!indexes.length)
        }
        const restored=readBackup(raw)
        assert.deepEqual(restored.graph,p.graph)
        assert.deepEqual(restored.routeSettings,p.routeSettings)
        assert.deepEqual(restored.taste,p.taste)
        assert.deepEqual(restored.history,[])
        assert.equal(restored.planning?.summary,undefined)
        assert.equal(restored.planning?.questions,undefined)
        assert.equal(restored.planning?.answers,undefined)
        assert.equal(restored.requirements?.length,Number(keepTyped)+indexes.length)
        assert.ok(restored.requirements?.every(i=>i.history?.length===0))
        assert.equal(JSON.stringify(p),before)
      }
    }
    const onlyFiles=projectJSON(forSharing(p,false,new Set([0,1])))
    assert.doesNotMatch(onlyFiles,/typed-721|history-|quote-|ai-|tip-|edit-|option-|answer-|model-/)
    assert.deepEqual(readBackup(onlyFiles).attachments,files)
  })
}
