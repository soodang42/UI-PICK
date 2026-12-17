import type { Action, Actor, El, Project, Screen, Step } from '../types'

export type Status = 'idle' | 'pending' | 'confirmed' | 'rejected' | 'cancelled' | 'waiting'
export type Member = {
  screenId: string
  status: Status
  message: string
  offline: boolean
  ticket: number
}
export type Issue = 'capacity' | 'permission' | 'missing' | 'link' | 'inactive' | 'restore' | 'duplicate' | 'mismatch'
export type TestStep = Step & {requiredAction?: Action; expectedCount?: number}
export type Event = {
  id: string
  at: number
  step: Step
  screenId: string
  to: string
  label: string
  action?: Action
  before: string
  after: string
  remaining: number
  confirmed: number
  reason: string
  blocked: boolean
  issue?: Issue
}

export type State = {
  remaining: number
  confirmed: number
  members: Record<Actor, Member>
  logs: Event[]
}

export const statusText: Record<Status,string> = {
  idle: '신청 전', pending: '승인 대기', confirmed: '확정', rejected: '거절됨', cancelled: '취소 완료', waiting: '대기 명단'
}
export const conditions = {normal:'일반',offline:'연결 끊김', missing:'정보 누락',slow:'응답 지연',retry:'재시도'}
export const customers = (p:Project) => p.roles.filter(r => r.id !== 'admin')
export const transactional=(p:Project)=>p.screens.some(screen=>screen.elements.some(el=>el.action==='request'))||
  (p.roles.some(role=>role.id==='admin')&&p.screens.some(screen=>screen.id==='manage'))
export const who = (p:Project, actor:Actor) => p.roles.find(r=>r.id===actor)?.name || actor
export function vocabulary(p: Project) {
  if(p.kind==='book') return {unit:'권',object:'거래',limit:'재고',full:'판매 완료',pending:'거래 요청',request:'구매',confirmed:'판매',resource:'책'}
  if(p.kind==='study') return {unit:'명',object:'참가',limit:'정원',full:'모집 마감',pending:'가입 신청',request:'참가',confirmed:'참가',resource:'자리'}
  if(p.kind==='pet') return {unit:'팀',object:'예약',limit:'정원',full:'예약 마감',pending:'예약 요청',request:'예약',confirmed:'확정',resource:'자리'}
  return {unit:'건',object:'신청',limit:'한도',full:'마감',pending:'신청',request:'신청',confirmed:'확정',resource:'자리'}
}

export function startScreen(p:Project, actor:Actor) {
  const screens = p.screens.filter(s=>s.roles.includes(actor))
  return screens.find(s=>s.id===(actor==='admin'?'manage':'home')) ?? screens[0]
}

export function initial(p: Project): State {
  const makeMember=(actor:Actor):Member=>({
    screenId: startScreen(p,actor)?.id ?? '',
    status:'idle', message:'',offline:false,ticket:0
  })
  return {
    remaining: p.rules.capacity, confirmed:0, logs:[],
    members:{a:makeMember('a'),b:makeMember('b'),admin:makeMember('admin')}
  }
}

export function focusScreen(p:Project,s:State,actor:Actor,screenId:string) {
  const screen=p.screens.find(page=>page.id === screenId && page.roles.includes(actor))
  if(!screen) return s
  return {...s,members:{...s.members,[actor]:{...s.members[actor],screenId}}}
}

export function describe(p: Project,s: State,actor: Actor) {
  const m=s.members[actor],v=vocabulary(p)
  if(m.message) return m.message
  if(!transactional(p)) return p.screens.find(screen=>screen.id===m.screenId)?.name||'화면 연결 없음'
  if(actor==='admin') return '확정 '+s.confirmed+' / '+p.rules.capacity+v.unit
  if(!s.remaining && m.status==='idle') return v.full
  return m.status==='idle' ? '남은 '+v.resource+' '+s.remaining+v.unit : statusText[m.status]
}
export function snapshot(p:Project,s:State) {
  if(!transactional(p)) return p.roles.map(r=>r.name+' · '+(p.screens.find(sc=>sc.id===s.members[r.id].screenId)?.name||'연결 없음')).join(', ')
  const v=vocabulary(p)
  return v.confirmed+' '+s.confirmed+' · 잔여 '+s.remaining+v.unit+' / '+
    customers(p).map(r=>r.name+' '+statusText[s.members[r.id].status]).join(', ')
}

export function findElement(p: Project, elementId:string):{screen:Screen;el:El}|undefined {
  for(const screen of p.screens) {
    const el=screen.elements.find(e=>e.id===elementId)
    if(el) return {screen,el}
  }
}

export function canAct(actor:Actor,action:Action) {
  if(action==='approve'||action==='reject') return actor==='admin'
  if(action==='request'||action==='cancel') return actor!=='admin'
  return true
}

// Only the deliberately vulnerable sample skips the final capacity guard.
export const flawed = (p:Project) => p.kind==='pet' && p.sample && p.rules.approval && !p.rules.safe

// One synchronous transition: the queue, allocation and notification changes become
// visible together. No counter is decremented on its own and no AI code executes.
export function perform(p: Project, state: State, step: TestStep): State {
  const {actor,elementId,condition='normal'} = step
  const found = findElement(p,elementId), el=found?.el, v=vocabulary(p)
  const members = {a:{...state.members.a}, b:{...state.members.b}, admin:{...state.members.admin}}
  const m=members[actor]
  const action = el?.action
  const subject=step.subject ?? (actor==='admin' && (action==='approve'||action==='reject') ? 'a' : actor)
  const client=members[subject]
  const users=customers(p)
  const count=()=>users.filter(r=>members[r.id].status==='confirmed').length
  const left=()=>p.rules.capacity-count()
  const screenId=found?.screen.id ?? m.screenId
  const log=(reason:string,blocked=false,issue?:Issue): State => {
    const next:State={members,confirmed:count(),remaining:left(),logs:state.logs}
    if(next.remaining<0 && state.remaining>=0) {
      issue='capacity'
      reason='승인 직전에 '+v.limit+'을 다시 확인하지 않아 '+p.rules.capacity+v.unit+'을 초과했어요.'
    }
    if(action==='cancel' && !blocked && !issue) {
      const restored=state.members[subject].status==='confirmed'?1:0
      if(next.remaining!==state.remaining+restored) issue='restore'
    }
    if(condition==='slow' && !blocked) reason='응답이 늦어졌지만 한 번만 처리했어요. '+reason
    const expected=step.expectedCount===undefined?undefined:Math.min(p.rules.capacity,step.expectedCount)
    if(!issue&&expected!==undefined&&expected!==next.confirmed) {
      issue='mismatch'
      reason='예상한 확정 수는 '+expected+v.unit+'이지만 실제로는 '+next.confirmed+v.unit+'이에요.'
    }
    if(m && (action!=='navigate'||issue)) m.message=reason
    const item:Event={
      id:'event-'+(state.logs.length+1),at:Date.now(),step:{...step},
      screenId,to:m?.screenId??'',action,label:el?.label || elementId,
      before:snapshot(p,state),after:snapshot(p,next),confirmed:next.confirmed,
      remaining:next.remaining,reason,blocked,issue
    }
    return {...next,logs:[...state.logs,item]}
  }
  if(!m || !p.roles.some(r=>r.id===actor)) return log('존재하지 않는 역할이에요.',true,'permission')
  if(!found||!el) return log('연결된 요소가 삭제되었거나 동작을 찾지 못했어요.',true,'missing')
  if(step.requiredAction&&step.requiredAction!==action) return log('버튼에 다른 동작이 연결되어 시나리오를 실행할 수 없어요.',true,'inactive')
  if(!found.screen.roles.includes(actor)||!canAct(actor,el.action)) return log('이 역할에는 해당 작업 권한이 없어요.',true,'permission')
  if(m.screenId !== screenId) return log('현재 화면에서 이 요소로 이동할 경로가 없어요.',true,'link')
  if(action==='none') return log('이 요소에 클릭 동작이 연결되어 있지 않아요.',true,'inactive')
  if(action==='navigate') {
    const target=p.screens.find(s=>s.id===el.target)
    if(!target) return log('이동할 화면이 없어요.',true,'link')
    if(!target.roles.includes(actor)) return log('대상 화면을 열 권한이 없어요.',true,'permission')
    m.screenId=target.id
    return log(target.name+' 화면으로 이동했어요.')
  }
  if(action==='demo') return log(el.label+' 요소와 이용 권한을 확인했어요.')
  if(action==='notify') return log(el.label+' 동작을 실행했어요.')
  if(!client || !users.some(u=>u.id===subject) || (actor!=='admin' && actor!==subject)) {
    return log('다른 사용자의 요청을 변경할 수 없어요.',true,'permission')
  }
  if(condition==='offline') {
    m.offline=true
    return log('연결이 끊겼어요. 상태는 유지돼요. 연결 후 다시 시도하세요.',true)
  }
  m.offline=false
  if(condition==='missing') return log('필수 정보를 채운 뒤 다시 시도하세요.',true)
  const name=who(p,subject)
  if(condition==='retry' && state.logs.some(e=>e.action===action && e.step.actor===actor &&
    (e.step.subject??actor)===subject && !e.blocked)) return log('이미 처리한 요청이에요. 중복 반영을 막았어요.',true)
  const waitOrDecline=(member:Member)=>{
    member.status=p.kind==='study'?'waiting':'rejected'
    member.message=p.kind==='study'?'정원이 차서 대기 명단에 등록됐어요.':v.full+' · 남은 '+v.resource+'가 없어 '+v.object+'할 수 없어요.'
  }
  const confirm=()=>{
    client.status='confirmed'
    client.message=v.object+(p.kind==='pet'||v.object==='신청'?'이':'가')+' 확정됐어요.'
    if(!flawed(p) && left()===0) {
      for(const r of users) {
        const other=members[r.id]
        if(other.status==='pending') waitOrDecline(other)
        if(other.status==='idle') other.message=v.full
      }
    }
  }
  if(action==='request') {
    if(['pending','confirmed','waiting'].includes(client.status)) return log('이미 접수한 요청이에요. 중복 처리를 막았어요.',true)
    client.ticket=state.logs.length+1
    if(left()<=0) {
      waitOrDecline(client)
      return log(client.message,true)
    }
    if(p.rules.approval) {
      client.status='pending'
      members.admin.message=name+'의 '+v.pending+'이 도착했어요.'
      return log(v.pending+'을 보냈어요. 아직 확정 전이에요.')
    }
    confirm()
    members.admin.message=name+' · '+v.object+' 확정'
    return log(client.message)
  }
  if(action==='cancel') {
    const was=client.status
    if(!['confirmed','pending','waiting'].includes(was)) return log('취소할 요청이 없어 잔여 수량을 유지했어요.',true)
    client.status='cancelled'
    members.admin.message=name+' · 취소 완료'
    if(was==='confirmed' && left()>0) {
      for(const r of users) {
        const other=members[r.id]
        if(other.status==='rejected'||other.status==='idle') other.message=v.object+' 가능 · 남은 '+v.resource+' '+left()+v.unit
      }
      const first=users.map(r=>members[r.id]).filter(c=>c.status==='waiting').sort((a,b)=>a.ticket-b.ticket)[0]
      if(first) {
        first.status=p.rules.approval?'pending':'idle'
        first.message=p.rules.approval?'자리가 나서 승인 대기로 전환됐어요.':'자리가 났어요. 다시 신청할 수 있어요.'
      }
    }
    return log(was==='confirmed' ? v.object+' 취소 · 잔여 수량이 1'+v.unit+' 늘었어요.' : '신청을 철회했어요. 확정 수량은 그대로예요.')
  }
  if(!p.rules.approval) return log('즉시 확정 방식에는 승인 단계가 없어요.',true,'inactive')
  if(client.status!=='pending') {
    const reason=client.status==='waiting'||client.status==='rejected'?
      client.message:'승인 대기 중인 요청이 없어요.'
    return log(name+' · '+reason,true)
  }
  if(action==='reject') {
    client.status='rejected'
    client.message='관리자가 '+v.pending+'을 거절했어요.'
    return log(name+'의 요청을 거절했어요.')
  }
  if(action==='approve') {
    if(left()<=0 && !flawed(p)) {
      waitOrDecline(client)
      return log(name+' · '+client.message,true)
    }
    confirm()
    return log(name+' · '+v.object+' 확정 완료')
  }
  return log('지원하지 않는 동작이에요.',true,'inactive')
}
