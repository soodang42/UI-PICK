import {strict as assert} from 'node:assert'
import test from 'node:test'
import {registerHooks} from 'node:module'
import type {Actor,Project,Step} from '../src/types'
import {initial,perform,focusScreen} from '../src/sim/engine'
import {flowsFor,replay,report,transactional} from '../src/sim/flows'

// The scenario runner does not render the artwork imported by the project factory.
registerHooks({load(url,context,next){
  return url.endsWith('.webp')?{shortCircuit:true,format:'module',source:'export default ""'}:next(url,context)
}})
const {makeProject,ideas}=await import('../src/data')
const pet=makeProject(ideas.pet,true),safe=makeProject(ideas.pet,false)
const get=(p:Project,id:string)=>flowsFor(p).find(item=>item.id===id)!
const flow=get(pet,'compete')
const step=(actor:Actor,elementId:string,subject?:Actor,condition?:Step['condition']):Step=>({actor,elementId,subject,condition,expected:'규칙 확인'})
const issueCount=(p:Project,id:string)=>replay(p,get(p,id).steps).logs.filter(e=>e.issue).length

test('시연 샘플만 마지막 한 자리를 초과한다',()=>{
  const request=replay(pet,flow.steps.slice(0,2))
  assert.equal(request.members.a.status,'pending')
  assert.equal(request.members.b.status,'pending')
  assert.equal(request.remaining,1)
  assert.equal(request.confirmed,0)
  const broken=replay(pet,flow.steps)
  assert.equal(broken.remaining,-1)
  assert.equal(broken.confirmed,2)
  assert.equal(broken.logs[3].issue,'capacity')
  assert.equal(broken.logs[3].screenId,'manage')
  assert.equal(broken.logs[3].step.elementId,'approve')
  assert.equal(issueCount(safe,'compete'),0)
  assert.equal(issueCount({...safe,rules:{...safe.rules,safe:false}},'compete'),0)
})
test('동일한 순서로 재검증하면 한 팀만 확정되고 다른 신청자는 마감 사유를 받는다',()=>{
  const patched={...pet,rules:{...pet.rules,safe:true}}
  const before=replay(pet,flow.steps),after=replay(patched,flow.steps)
  assert.deepEqual(before.logs.map(e=>e.step),after.logs.map(e=>e.step))
  assert.equal(after.members.a.status,'confirmed')
  assert.equal(after.members.b.status,'rejected')
  assert.match(after.members.b.message,/마감/)
  assert.equal(after.remaining,0)
  assert.equal(after.confirmed,1)
  assert.equal(after.logs[3].blocked,true)
  assert.equal(after.logs.some(e=>e.issue),false)
  assert.match(report(patched,flow,after,before).lines[1],/수정 전 실패 1건, 수정 후 실패 0건/)
})
test('정원이 2팀이면 2팀의 승인이 정상이다',()=>{
  for(const p of [pet,safe]){
    const next={...p,rules:{...p.rules,capacity:2}}
    const result=replay(next,flow.steps)
    assert.equal(result.confirmed,2)
    assert.equal(result.remaining,0)
    assert.equal(result.logs.some(e=>e.issue),false)
  }
})
test('취소, 지연, 재전송에서 한 자리만 복구하며 원래 상태는 불변이다',()=>{
  for(const id of ['cancel','slow']){
    const scenario=get(safe,id),after=replay(safe,scenario.steps)
    assert.equal(after.members.a.status,'cancelled')
    assert.equal(after.remaining,1)
    assert.equal(after.confirmed,0)
    assert.equal(after.logs.filter(e=>e.action==='cancel'&&!e.blocked).length,1)
    assert.equal(after.logs.some(e=>e.issue),false)
  }
  const before=initial(safe)
  const next=perform(safe,before,step('a','request'))
  assert.deepEqual(before,initial(safe))
  assert.notEqual(before.members.a,next.members.a)
  const merged=replay(safe,[...flow.steps,step('a','records'),step('a','cancel'),step('b','request'),step('admin','approve','b')])
  assert.equal(merged.members.b.status,'confirmed')
  assert.equal(merged.confirmed,1)
  assert.equal(merged.remaining,0)
})
test('권한 위반과 잘못된 경로는 거래 상태를 바꾸지 않는다',()=>{
  const first=replay(pet,[step('a','request')])
  const invalid=perform(pet,first,step('a','approve','a'))
  assert.equal(invalid.logs.at(-1)?.issue,'permission')
  assert.equal(invalid.confirmed,0)
  const missing=perform(safe,first,step('a','removed'))
  assert.equal(missing.logs.at(-1)?.issue,'missing')
  const wrong=perform(safe,first,step('a','cancel'))
  assert.equal(wrong.logs.at(-1)?.issue,'link')
  assert.equal(focusScreen(pet,first,'a','manage'),first)
  const deny=perform(pet,focusScreen(pet,first,'b','records'),step('b','cancel','a'))
  assert.equal(deny.logs.at(-1)?.issue,'permission')
  assert.equal(deny.members.a.status,'pending')
})
test('즉시 확정에서는 승인 단계 없이 요청 시점의 정원을 검사한다',()=>{
  const p=makeProject(ideas.pet+' 즉시 확정',true)
  const seq=get(p,'compete').steps
  assert.equal(seq.length,2)
  const end=replay(p,seq)
  assert.equal(end.confirmed,1)
  assert.equal(end.members.b.status,'rejected')
  assert.equal(end.logs.some(e=>e.issue),false)
})
test('전송 실패와 필수값 누락은 중단되며 보완 후 재시도가 가능하다',()=>{
  for(const id of ['offline','missing']){
    const seq=get(safe,id).steps
    const end=replay(safe,seq)
    assert.equal(end.logs[0].blocked,true)
    assert.equal(end.logs[0].before,end.logs[0].after)
    assert.equal(end.logs[1].blocked,false)
    assert.equal(end.confirmed,1)
    assert.equal(end.members.a.offline,false)
  }
})
test('중고 전공책 중복 구매와 판매 후 재요청을 차단한다',()=>{
  const book=makeProject(ideas.book,true)
  const result=replay(book,get(book,'sold').steps)
  assert.equal(result.confirmed,1)
  assert.equal(result.logs.filter(e=>e.blocked).length,2)
  assert.equal(result.remaining,0)
})
test('스터디 거절과 재신청, 대기 명단, 취소 후 다음 순번을 처리한다',()=>{
  const study=makeProject(ideas.study,true)
  const result=replay(study,get(study,'queue').steps)
  assert.equal(result.confirmed,1)
  assert.equal(result.members.b.status,'confirmed')
  assert.ok(result.logs.some(e=>e.after.includes('대기 명단')))
  assert.ok(result.logs.some(e=>e.after.includes('거절됨')))
  assert.equal(result.remaining,0)
})
test('편집한 요소의 식별자와 이름, 이동 대상이 실제 기록에 반영된다',()=>{
  const edited=structuredClone(safe)
  const request=edited.screens[0].elements.find(e=>e.id==='request')!
  request.id='request-edited'
  request.label='신청 접수'
  const result=replay(edited,get(edited,'intro').steps)
  assert.equal(result.logs[0].step.elementId,'request-edited')
  assert.equal(result.logs[0].label,'신청 접수')
  edited.screens[0].elements.find(e=>e.id==='records')!.target='removed'
  assert.ok(issueCount(edited,'cancel')>0)
})
test('기본 샘플과 일반 입력의 모든 정상 시나리오에서 상태 불변식이 유지된다',()=>{
  for(const idea of Object.values(ideas)){
    const p=makeProject(idea)
    for(const item of flowsFor(p)){
      const result=replay(p,item.steps)
      for(const e of result.logs){
        assert.equal(e.issue,undefined,p.kind+' '+item.id+' '+e.reason)
        assert.ok(e.remaining>=0)
        assert.equal(e.remaining+e.confirmed,p.rules.capacity)
      }
    }
  }
})
test('예약 없는 미용 포트폴리오는 갤러리와 비교, 확대의 연결만 확인한다',()=>{
  const portfolio=makeProject('예약 없이 사진을 구경하는 미용 포트폴리오')
  assert.equal(transactional(portfolio),false)
  const plans=flowsFor(portfolio)
  assert.equal(plans.length,1)
  const checked=replay(portfolio,plans[0].steps)
  assert.deepEqual(checked.logs.map(e=>e.step.elementId),['gallery','look','zoom'])
  assert.ok(checked.logs.every(e=>!e.issue))
  assert.doesNotMatch(JSON.stringify(report(portfolio,plans[0],checked)),/예약|승인|잔여|확정/)
})
