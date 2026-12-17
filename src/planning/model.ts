import type {Project,Surface} from '../types'
import {categories,type Category,type PlanItem,type Planning,type PlanQuestion,type Topic} from './types'
import {briefName,originalText} from '../intake/model'
import {uid} from '../data'
import {supportedBlueprint} from './generic'
import {isComposition,isAction,layouts} from '../open/design'
import type {Blueprint} from './types'

export const label:Record<Topic,string>={role:'사용 권한',auth:'로그인',audience:'주 이용자',environment:'사용 환경',feature:'첫 화면',approval:'신청 처리'}
export const roleNames={customer:'고객용',admin:'관리자용',both:'고객과 관리자 모두'}
export const authNames={guest:'로그인 없이',required:'로그인 필수',later:'나중에 결정'}
export function item(kind:Category,text:string,source:PlanItem['source'],status:PlanItem['status']='confirmed'):PlanItem{
  return {kind,text,source,id:uid(),status,screenIds:[],history:[]}
}
const question=(topic:Topic,prompt:string,options:string[],tip:string)=>({topic,prompt,options,tip})
const known:Record<Topic,PlanQuestion>={
  role:question('role','누가 이 서비스를 쓰나요?',Object.values(roleNames),'이용자 화면부터 만들면 핵심 기능을 먼저 확인하기 쉬워요.'),
  auth:question('auth','처음 열면 바로 이용할 수 있나요?',['로그인 없이','로그인 필수'],'바로 둘러볼 수 있으면 처음 방문한 사람이 더 쉽게 시작해요.'),
  audience:question('audience','주로 누가 사용할까요?',['누구나','대학생','직장인'],'폭넓은 이용자가 이해할 수 있도록 쉬운 용어를 써요.'),
  environment:question('environment','어떤 환경에서 쓰는 일이 많나요?',['이동 중 한 손으로','책상에서 여러 정보를 비교','밝은 야외에서 큰 글자로'],'짧은 동작과 손에 닿기 쉬운 주요 버튼을 먼저 배치해요.'),
  approval:question('approval','신청하면 언제 확정되나요?',['즉시 확정','관리자 승인'],'바로 확정하면 대기 과정이 짧아져요.'),
  feature:question('feature','첫 화면에서 무엇을 먼저 하고 싶나요?',['정보 검색','일정 확인','새 기록 작성'],'자료가 많아져도 원하는 내용을 빨리 찾을 수 있어요.')
}
const featureWords=/배달|배민|쿠팡이츠|요기요|뜨개|관찰|재고|플래너|할\s*일|미션|퀘스트|습관|루틴|목표|일기|예약|신청|일정|달력|문의|장바구니|구매|거래|주문|배송|공유|검색|즐겨찾기|채팅|쪽지|저장|사진|기록|지도|위치|알림|통계|결제|후기|게시판|수강|통화|판매|대여|재생|비교|조회|등록|교환|확인|모집|회원|수정/
const aud=/어린이|부모|직장인|대학생|학생|고령|성인|장애인|어르신|시니어|어린이|누구나|가족|[1-9]0대|환자|층|교사|선생님|고객|회원|운전자|여행객|직원|입주민|초보자/
const staff=/관리자|운영자|점장|사장님|판매자|직원|담당자|교사|강사/
const visitor=/고객|손님|회원|이용자|구매자|소비자|방문자|학생|환자|신청자|학부모|주문자/
const neg=/제외|없[이음고]|빼[고줘]|금지|하지 않|불필요|필요 없|안 쓰/
const style=/캐릭터|마스코트|아바타|미니멀|심플|글꼴|폰트|글[자씨]|색상|톤|여백|모서리|둥글|차분|부드럽|깔끔|애니메이션|모션|파랑|블루/
const env=/야외|한\s*손|이동 중|현장|실내|키오스크|책상|어두운|시끄러운|지하철|매장에서|큰 글|접근성|고대비/
const authExcluded=/(?:회원\s*가입|로그인|가입|계정|인증)\s*(?:은|을|이|도)?\s*(?:필요\s*없|없|생략|제외|금지|빼|불필요|하지\s*않)|비회원|게스트|바로\s*이용/
export function draftName(p:Project){
  const title=briefName(p.idea)
  if(title)return title
  const first=p.idea.trim().split(/[\n.?!。]/)[0].replace(/^#+\s*|^(나는|저는|난|제가)\s*/g,'')
    .replace(/\s*(앱|웹사이트|서비스|어플)(?:을|를|이야|에요|입니다|인데|으로)?.*$/,'').trim()
    .replace(/(?:을|를)\s*(?:기록하고|관리하고|만들고|제작하고|개발하고)\s*싶.*$/,'').trim()
  return first&&first.length<=12&&!/같|처럼|비슷|유사|만들|하고|싶|해 주|하려고|해요|하는|니다$|플래너|(?:을|를|으로|은|는|에)$/.test(first)?first:p.name
}
export function localPlan(p:Project):Planning{
  if(p.planning)return structuredClone(p.planning)
  const items:PlanItem[]=[]
  const full=p.idea
  const read=(original:string,src:'typed'|'file')=>{
    const seen=new Set(items.map(i=>i.text))
    let purpose=items.some(i=>i.kind==='purpose')
    const parts=original.replace(/^#{1,6}[ \t]+.*$/gm,head=>featureWords.test(head)?head:'')
      .replace(/((?:하고|하며|하고요|보며|보고|두고|싶고|한 뒤|하는데|고 싶어|지만|하는 앱|해주세요)\s+)(?=[가-힣a-zA-Z]{2,12}(?:\s*기능)?[는은을를도]?\s*(?:없이|빼줘|빼고|제외|원하지 않|금지|하지 않|불필요|필요 없))/g,'$1;')
      .replace(/(로그인|회원\s*가입|가입|인증)\s*(?:은|을)?\s*(없이|생략|제외|불필요|필요\s*없[고음]?)/g,'$1 $2,')
      .replace(/(?<!빠짐|관계|상관|부담|문제|제한)(없이|제외하고|빼고|불필요|없고|금지하고)\s+(?=\S)/g,'$1,')
      .split(/[\n。!?;]+|(?<!\d)\.(?!\d)|,\s*(?=(?:고객|관리자|운영자|사용자|일반|로그인|가입|결제|채팅|알림|[^,\n]{1,18}(?:없이|빼줘|빼고|제외|불필요|금지)))|(?<=없이|제외하고|금지하고|빼고|제외|불필요|생략|없고|없음),\s*/)
    for(const block of parts){
      const line=block.replace(/^[#>*\- )\t]+|^\d+\)\s*/g,'').replace(/,$/,'').trim()
      if(!line||seen.has(line)||/^(?:기획서|주요 기능|필수 기능|이용 대상|요구 사항|요구사항|사용자|서비스 소개|(?:바로 )?(?:사용|이용)(?:해요|합니다|할 수 있[게어].*))[:：]?$/.test(line))continue
      seen.add(line)
      const negative=neg.test(line.replace(/(?:빠짐|관계|상관|부담|문제|제한)없이/g,''))&&!/결과\s*없|기록이 없|없을 때|실패/.test(line)
      if(!negative&&!purpose){items.push(item('purpose',line,src));purpose=true;continue}
      const kind:Category=negative?'exclude':/예외|실패|정원|네트워크|오류|마감|없을 때|결과\s*없/.test(line)?'exception':
        /화면|페이지|섹션/.test(line)?'screen':featureWords.test(line)?'feature':env.test(line)?'environment':
        style.test(line)?'preference':staff.test(line)?'role':aud.test(line)?'audience':'feature'
      items.push(item(kind,line,src))
    }
  }
  read(originalText(p),'typed')
  for(const file of p.attachments||[])read(file.text,'file')
  // Receiving a reminder alone does not imply a second editor or admin app.
  const roleText=full.replace(/(?:담당자|직원|선생님|교사|강사)(?:에게|한테|께)(?=.{0,12}(?:알림|통지|연락|공유))/g,'')
  const role=/관리자\s*(없이|제외|불필요)/.test(full)?'customer':staff.test(roleText)?
    /관리자(만|용| 전용)/.test(full)||!visitor.test(full)&&!/승인|고객과|둘 다/.test(full)?'admin':'both':'customer'
  const auth=authExcluded.test(full)?'guest':/로그인|가입|인증|계정|회원만/.test(full)?'required':'later'
  const answers:Planning['answers']={}
  if(/자동\s*확정|승인\s*없|바로\s*확정|즉시/.test(full))answers.approval='즉시 확정'
  else if(/승인|허가/.test(full))answers.approval='관리자 승인'
  const missing:Topic[]=[]
  if(!featureWords.test(full)&&!/게임|타이머|계산기|뉴스|메모|일기|날씨|커뮤니티|게시판|대시보드|투표/.test(full))missing.push('feature')
  if(!staff.test(full)&&!visitor.test(full)&&!aud.test(full))missing.push('role')
  if(/예약|신청|대여|모집/.test(full)&&!answers.approval&&!/예약\s*없/.test(full))missing.push('approval')
  if(auth==='later'&&/신청|저장|채팅|예약|주문|결제|거래|기록|개인/.test(full))missing.push('auth')
  if(!env.test(full)&&missing.length<2)missing.push('environment')
  return {items,role,auth,answers,deferred:[],questions:missing.slice(0,3).map(t=>known[t])}
}

const keyFor:Record<Topic,Category>={role:'role',auth:'screen',feature:'feature',approval:'feature',audience:'audience',environment:'environment'}
export function resolve(plan:Planning,topic:Topic,choice?:string):Planning{
  const next={...plan,answers:{...plan.answers},deferred:(plan.deferred||[]).filter(t=>t!==topic)}
  const previous=next.answers[topic]
  const items=plan.items.filter(i=>!(previous&&i.source==='answer'&&i.text===label[topic]+' · '+previous))
  if(!choice){
    next.deferred.push(topic)
    delete next.answers[topic]
  }else{
    next.answers[topic]=choice
    const old=plan.items.find(i=>i.source==='answer'&&i.text===label[topic]+' · '+previous)
    const field=item(keyFor[topic],label[topic]+' · '+choice,'answer')
    if(old){field.history=[...old.history,old.text];field.id=old.id}
    items.push(field)
  }
  if(topic==='role')next.role=choice&&/모두|둘 다|두 역할|함께|고객.*관리/.test(choice)?'both':choice&&staff.test(choice)?'admin':'customer'
  if(topic==='auth'){
    next.auth=!choice?'later':authExcluded.test(choice)?'guest':'required'
    if(next.auth==='required')for(const [i,entry] of items.entries()){
      if(entry.kind==='exclude'&&entry.status==='confirmed'&&authExcluded.test(entry.text))
        items[i]={...entry,status:'excluded',history:[...entry.history,entry.text]}
    }
  }
  if(topic==='approval'&&choice?.includes('승인')&&next.role==='customer'&&!next.answers.role)next.role='both'
  return {...next,items}
}
export type AnalysisResult={
  model:string;summary:string;findings:{kind:Category;text:string;evidence:string}[];questions:PlanQuestion[]
  blueprint?:Blueprint
}
export function mergeAnalysis(p:Project,plan:Planning,data:AnalysisResult):Planning{
  const items=plan.items.slice()
  const full=p.idea
  const questions=(plan.questions||[]).slice()
  const handled=new Set<Topic>()
  for(const q of data.questions){
    if(!Object.hasOwn(known,q.topic)||handled.has(q.topic)||plan.answers?.[q.topic]||plan.deferred?.includes(q.topic))continue
    const index=questions.findIndex(k=>k.topic===q.topic)
    if(q.topic==='audience'&&aud.test(full)||q.topic==='environment'&&env.test(full))continue
    if(q.topic==='feature'&&/첫\s*화면|가장\s*먼저|최우선/.test(full)&&/첫\s*화면|먼저|최우선/.test(q.prompt))continue
    if(index<0&&q.topic!=='audience'&&q.topic!=='feature')continue
    if(/로그인|가입|계정/.test(q.prompt)&&plan.auth!=='later')continue
    if(/승인|확정/.test(q.prompt)&&plan.answers?.approval)continue
    // The selected option for each permission must map to a supported local state.
    const limited=q.topic==='role'||q.topic==='auth'||q.topic==='approval'
    const next=limited?{...known[q.topic],prompt:q.prompt}:{...q,fromAI:true}
    if(index>=0)questions[index]=next
    else if(questions.filter(x=>!plan.answers?.[x.topic]&&!plan.deferred?.includes(x.topic)).length<3)questions.push(next)
    handled.add(q.topic)
  }
  for(const f of data.findings){
    if(!Object.hasOwn(categories,f.kind)||items.some(i=>i.text===f.text||i.text===f.evidence&&i.kind===f.kind||i.history.includes(f.text)))continue
    // The original stays authoritative. Even a quote only grounds a suggestion.
    items.push(item(f.kind,f.text,'ai','pending'))
  }
  return {...plan,items,questions,model:data.model,summary:data.summary,
    blueprint:supportedBlueprint(data.blueprint)}
}
export const targets:Record<Surface,string>={app:'앱',web:'웹사이트',both:'앱 + 웹'}
export function isPlanning(input:unknown):input is Planning{
  const p=input as Planning
  const strings=(a:unknown)=>Array.isArray(a)&&a.every(t=>typeof t==='string')
  const topic=(t:string)=>Object.hasOwn(known,t)
  return !!p&&Object.hasOwn(roleNames,p.role)&&Object.hasOwn(authNames,p.auth)&&
    Array.isArray(p.items)&&new Set(p.items.map(i=>i?.id)).size===p.items.length&&p.items.every(i=>i&&
      typeof i.id==='string'&&typeof i.text==='string'&&Object.hasOwn(categories,i.kind)&&
      ['typed','file','answer','rule','ai'].includes(i.source)&&['confirmed','pending','excluded'].includes(i.status)&&
      strings(i.history)&&strings(i.screenIds))&&(!p.inactive||strings(p.inactive))&&
    (!p.questions||Array.isArray(p.questions)&&p.questions.every(q=>q&&topic(q.topic)&&typeof q.prompt==='string'&&
      strings(q.options)&&typeof q.tip==='string'))&&(!p.deferred||Array.isArray(p.deferred)&&p.deferred.every(topic))&&
    (!p.answers||Object.entries(p.answers).every(([k,v])=>topic(k)&&typeof v==='string'))&&
    (!p.summary||typeof p.summary==='string')&&(!p.model||typeof p.model==='string')&&
    (p.blueprint===undefined||!!supportedBlueprint(p.blueprint))&&(p.intent===undefined||typeof p.intent==='string')&&
    (p.manualIntent===undefined||typeof p.manualIntent==='string')&&
    (p.composition===undefined||isComposition(p.composition))&&
    (p.customTopic===undefined||typeof p.customTopic==='string'&&p.customTopic.length<=32)&&
    (p.customActions===undefined||Array.isArray(p.customActions)&&p.customActions.every(isAction)&&new Set(p.customActions).size===p.customActions.length)&&
    (p.layoutChoice===undefined||typeof p.layoutChoice==='string'&&Object.hasOwn(layouts,p.layoutChoice))
}
