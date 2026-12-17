import type {Action, Actor, Project, Scenario, Step} from '../types'
import { canAct, customers, findElement, initial, perform, startScreen, vocabulary, who, transactional } from './engine'
import type { Event, State, TestStep } from './engine'

export type Flow = Scenario & { hint:string }

const actionId=(p:Project, actor:Actor, action: Action) => {
  const candidates=p.screens.filter(s=>s.roles.includes(actor)).flatMap(s=>s.elements).filter(el=>el.action===action)
  return candidates.find(el=>el.id===action)?.id ?? candidates[0]?.id ?? action
}
type Move=[actor:Actor,action:Action,subject?:Actor,condition?:Step['condition']]
const expected:Record<Action,string>={
  request:'한 사용자에게 요청을 한 건만 발급',approve:'승인 직전 최신 정원과 중복 확인',reject:'확정 수량을 바꾸지 않고 거절 사유 전달',
  cancel:'확정 건에 한해 한 번만 복구',navigate:'허용된 대상 화면으로 이동',demo:'지정된 요소 실행',notify:'안내 표시',none:'상태 유지'
}
const conditionText={
  normal:'',offline:'상태 보존 및 재시도 안내',missing:'누락 안내 후 진행 중지',slow:'지연된 응답을 한 번만 반영',retry:'실패 요청만 재처리'
}

function pathTo(p:Project,actor:Actor,source:string,destination:string):Step[] {
  if(source===destination) return []
  const queue:{id:string; via:Step[]}[]=[{id:source,via:[]}],seen=new Set([source])
  while(queue.length) {
    const node=queue.shift()!
    const from=p.screens.find(s=>s.id===node.id)
    if(!from) continue
    for(const el of from.elements) {
      const target=el.target && p.screens.find(s=>s.id===el.target && s.roles.includes(actor))
      if(el.action!=='navigate'||!target||seen.has(target.id)) continue
      const via=[...node.via,{actor,elementId:el.id,expected:target.name+' 열기'}]
      if(target.id===destination) return via
      seen.add(target.id)
      queue.push({id:target.id,via})
    }
  }
  return []
}

function compile(p:Project,moves:Move[]) {
  const steps:TestStep[]=[]
  let state=initial(p)
  const push=(step:TestStep)=>{
    steps.push(step)
    state=perform(p,state,step)
  }
  for(const [actor,action,subject,condition='normal'] of moves){
    const elementId=actionId(p,actor,action)
    const destination=findElement(p,elementId)?.screen
    if(destination) pathTo(p,actor,state.members[actor].screenId,destination.id).forEach(push)
    const check=conditionText[condition] || expected[action]
    push({actor,elementId,subject,condition,expected:check,requiredAction:action})
  }
  return steps
}

export {transactional}
export function flowsFor(p:Project):Flow[] {
  const list:Flow[]=[]
  const v=vocabulary(p)
  const first=customers(p)[0]?.id??'a'
  const two=customers(p).length>1
  const needsApproval=p.rules.approval
  const approve=(id:Actor,condition?:Step['condition']):Move[]=>needsApproval?[['admin','approve',id,condition]]:[]
  const firstRequest:Move=[first,'request']
  const firstAccept:Move[]=[firstRequest,...approve(first)]
  const simultaneous:Move[]=[firstRequest,['b','request'],...approve(first),...approve('b')]
  const add=(id:string,title:string,hint:string,moves:Move[],checks:string[])=>{
    const steps=compile(p,moves)
    const expectedCount=['cancel','withdraw','slow'].includes(id)?0:id==='compete'?2:1
    const last=steps.at(-1)
    if(last){
      last.expectedCount=expectedCount
      last.expected+=' · 최종 확정 '+Math.min(p.rules.capacity,expectedCount)+v.unit
    }
    list.push({id,title,hint,
      initial:v.limit+' '+p.rules.capacity+v.unit+' · 확정 0 · 대기 0',
      steps,checks
    })
  }
  if(!transactional(p)) {
    for(const role of p.roles){
      const start=startScreen(p,role.id)
      if(!start) continue
      const reachable=new Set<string>()
      const steps:Step[]=[]
      let current=start
      while(!reachable.has(current.id)) {
        reachable.add(current.id)
        for(const el of current.elements.filter(e=>e.action!=='navigate'&&e.action!=='none'&&canAct(role.id,e.action))){
          steps.push({actor:role.id,elementId:el.id,expected:el.action==='demo'?'현재 화면에 요소가 있고 이 역할이 사용할 수 있음':expected[el.action]})
        }
        const nav=current.elements.find(e=>e.action==='navigate'&&!reachable.has(e.target??''))
        if(!nav) break
        steps.push({actor:role.id,elementId:nav.id,expected:expected.navigate})
        const target=p.screens.find(s=>s.id===nav.target)
        if(!target) break
        current=target
      }
      if(steps.length) list.push({id:'intro-'+role.id,title:role.name+'의 첫 이용',hint:'요소 연결과 화면 접근 권한을 확인해요. 세부 동작은 스마트폰 안에서 직접 체험하세요.',initial:start.name,steps,checks:['화면 접근 권한','표시된 요소 연결']})
    }
    return list.length?list:[{id:'empty',title:'화면 연결 확인',hint:'편집기에서 버튼에 클릭 동작을 추가하면 테스트할 수 있어요.',initial:'시작 화면',steps:[],checks:[]}]
  }
  if(two) {
    const title=p.kind==='study'?'동시 신청과 잔여 정원':p.rules.capacity===1?'마지막 한 자리 동시 예약':'정원 '+p.rules.capacity+v.unit+' 동시 예약'
    const hint=needsApproval?'두 요청을 먼저 접수하고 차례로 승인해요. 최종 확정 수가 '+p.rules.capacity+v.unit+'을 넘는지 확인해요.':'두 사용자가 차례로 요청해요. 확정 수가 '+p.rules.capacity+v.unit+'을 넘지 않아야 해요.'
    add('compete',title,hint,simultaneous,['확정 수 ≤ '+p.rules.capacity,'잔여 수 ≥ 0','각 사용자당 최대 한 건'])
  }
  if(p.kind==='book') add('sold','구매 연타와 판매 완료','먼저 구매 버튼을 두 번 누르고 판매가 끝난 뒤 한 번 더 요청해요.',[firstRequest,firstRequest,...approve(first),firstRequest],['한 상품은 한 번만 판매','판매 완료 후 추가 요청 차단'])
  if(p.kind==='study'&&two&&needsApproval){
    add('queue','거절과 대기자 처리','먼저 들어온 신청이 거절된 뒤 재신청하고, 한 명이 취소했을 때 다음 차례를 확인해요.',
      [firstRequest,['admin','reject',first],...simultaneous,[first,'cancel'],...approve('b')],['거절 사유 전달','빈자리 복구 후 대기 순서 반영'])
  }
  add('intro','처음 이용하는 사용자','첫 요청부터 확정까지 따라가며 역할별 권한과 상태 변화를 확인해요.',firstAccept,['신청과 확정 단계 구분','설정한 승인 정책 반영'])
  add('repeat','연속으로 누른 사용자','같은 요청을 두 번 보내도 한 건만 반영되는지 확인해요.',[firstRequest,firstRequest,...approve(first),...approve(first)],['중복 요청과 승인 차단'])
  add('cancel',v.object+' 취소와 복구','확정한 뒤 취소를 두 번 시도해요. 지연된 원래 요청이 도착해도 한 번만 복구해야 해요.',[...firstAccept,[first,'cancel'],[first,'cancel',undefined,'retry'],[first,'request',undefined,'retry']],['정확히 한 번 복구','기존 요청의 재전송 차단'])
  if(needsApproval) add('withdraw','도중에 취소한 사용자','신청을 철회한 뒤 이전 승인 시도가 차단되는지 확인해요.',[firstRequest,[first,'cancel'],...approve(first)],['철회한 신청의 승인 차단','잔여 수량 유지'])
  add('offline','연결 끊김과 재시도','첫 요청은 전송에 실패해요. 연결 복구 후 같은 요청을 다시 전송해요.',[[first,'request',undefined,'offline'],[first,'request',undefined,'retry'],...approve(first)],['실패 시 상태 유지','재시도 성공'])
  add('missing','필수 정보 누락','정보가 부족하면 진행을 막고, 모두 채운 뒤에만 요청을 접수해요.',[[first,'request',undefined,'missing'],...firstAccept],['누락 요청 차단','보완 후 재신청 허용'])
  add('slow','응답이 늦은 사용자','응답 도착이 늦어 재전송한 요청과 취소를 한 번씩만 반영해요.',[[first,'request',undefined,'slow'],[first,'request',undefined,'retry'],...approve(first,'slow'),...approve(first,'retry'),[first,'cancel',undefined,'slow'],[first,'cancel',undefined,'retry']],['한 번만 확정','지연된 취소도 한 번만 처리'])
  return list
}
export function replay(p:Project,steps:Step[]) {
  return steps.reduce((s,step)=>perform(p,s,step),initial(p))
}
export function summary(p:Project,flow:Flow,s:State) {
  const v=vocabulary(p),failed=s.logs.filter(e=>e.issue).length
  if(!transactional(p))return flow.title+' · '+s.logs.length+'단계 · '+(failed?'연결 확인 실패 '+failed+'건':'요소 연결과 접근 권한 확인')
  return flow.title+' · '+s.logs.length+'단계 · '+v.confirmed+' '+s.confirmed+' / '+p.rules.capacity+v.unit+' · '+(failed?'검증 실패 '+failed+'건':'실행한 조건 통과')
}
export function report(p:Project,flow:Flow,s:State,prior?:State) {
  const lines=[flow.initial+' · '+flow.checks.join(' / ')]
  if(prior) lines.push('같은 순서로 다시 실행 · 수정 전 실패 '+prior.logs.filter(e=>e.issue).length+'건, 수정 후 실패 '+s.logs.filter(e=>e.issue).length+'건')
  for(const e of s.logs) lines.push(who(p,e.step.actor)+' · '+e.label+' ['+e.screenId+'/'+e.step.elementId+'] · '+e.before+' → '+e.after+' · '+e.reason+(e.issue?' (검증 실패)':''))
  return {summary:summary(p,flow,s),lines}
}

export function explanation(p:Project,event:Event) {
  const v=vocabulary(p)
  const blocked={
    mismatch:['기대 수량과 달라요','완료 안내와 실제 확정 수가 일치하지 않아요.','마지막으로 요청이 처리된 단계와 역할별 승인 동작을 확인하세요.'],
    permission:['권한이 맞지 않아요','이 역할로 다음 절차에 진입할 수 없어요.','역할별로 접근할 수 있는 화면과 작업을 다시 연결하세요.'],
    missing:['실행할 요소가 없어요','다음 단계가 중단돼요.','편집기에서 해당 기능을 가진 요소를 추가하세요.'],
    link:['화면 연결이 끊겼어요','원하는 화면까지 이동할 수 없어요.','출발 버튼의 이동 대상을 확인하고 도착 화면에 이 역할을 허용하세요.'],
    inactive:['동작이 빠져 있어요','사용자가 다음 단계로 넘어갈 수 없어요.','버튼에 필요한 동작을 연결하거나 승인 방식을 변경하세요.'],
    duplicate:['같은 요청이 두 번 반영됐어요','중복 처리로 수량이 달라져요.','이미 처리한 요청인지 확인하는 규칙을 추가하세요.'],
    restore:['취소 수량이 맞지 않아요','잔여 수량이 실제와 다르게 표시돼요.','확정된 항목에만 한 번씩 복구를 허용하세요.'],
    capacity:['중복 '+v.object+'을 발견했어요',p.rules.capacity+v.unit+'만 받을 수 있는데 '+event.confirmed+v.unit+'에게 확정 안내가 전달됐어요.','승인 직전에 최신 잔여 수량과 중복을 다시 확인하고, 확정과 차감을 한 번에 처리해요.']
  }
  return blocked[event.issue??'missing']
}
