import test from 'node:test'
import assert from 'node:assert/strict'
import {registerHooks} from 'node:module'
import type {Planning,Blueprint} from '../src/planning/types'

registerHooks({load(url,context,next){
  return /\.(webp|css)$/.test(url)?{shortCircuit:true,format:'module',source:'export default ""'}:next(url,context)
}})
const {makeProject}=await import('../src/data')
const {startDesign,readProject}=await import('../src/project/model')
const {localPlan,item}=await import('../src/planning/model')
const {buildPlanned}=await import('../src/planning/generate')
const {describePattern}=await import('../src/library/registry')
const {routeMap}=await import('../src/routes/model')
const {supportedBlueprint}=await import('../src/planning/generic')
const {update,initial,summary,results}=await import('../src/planning/deliveryModel')
const {isDeliveryBlock}=await import('../src/planning/Delivery')

for(const [idea,control,name] of [
  ['매일 할 일을 관리하는 습관 앱','progress-bar','실천 달력'],
  ['이번 주에 먹을 식단을 짜고 싶어','floating-label','다음 끼니'],
  ['혼자 영어 단어를 공부하는 앱','floating-label','복습 진도'],
  ['용돈과 수입 지출을 관리하고 싶어요','floating-label','월별 예산'],
  ['수면 시간 추적 앱','time-picker','기록 시점'],
  ['하루의 감정을 담는 일기장','floating-label','마음 돌아보기'],
  ['수경재배 화분 돌보기','floating-label','돌봄 시간'],
  ['오로라 관측소','floating-label','관찰 시점'],
  ['새 프로젝트','floating-label','일정 계획']
]){
  test('앱과 웹에서 바로 조작할 수 있는 홈 및 맞춤 화면 · '+idea,()=>{
    const base=startDesign(makeProject(idea),'both')
    const p=buildPlanned(base,localPlan(base))
    assert.ok(p.screens.length>=4)
    assert.equal(p.screens[0].elements[0].label,base.name)
    assert.ok(p.screens[0].elements.some(e=>e.action==='demo'&&e.type===control))
    assert.ok(p.web!.pages[0].sections.some(e=>e.pattern?.type===control))
    assert.ok(p.screens.some(s=>s.name===name))
    assert.deepEqual(p.web!.pages.map(page=>page.name),p.screens.map(s=>s.name))
    assert.ok(p.plan.ui.every(id=>describePattern(id)?.devices.includes('desktop')))
    assert.ok(!p.plan.ui.some(id=>['pro-products','pro-quantity','batch-inbox','pro-checkout'].includes(id)))
    for(const area of ['app','web'] as const)assert.deepEqual(routeMap(p,area,'a',true).issues,[])
    assert.doesNotThrow(()=>readProject(JSON.parse(JSON.stringify(p))))
  })
}

const base=startDesign(makeProject('별자리 관측 도구'),'both')
const blueprint:Blueprint={name:'별이 뜨면',screens:[
  {title:'관측할 별',description:'찾고 싶은 별의 이름을 입력하세요.',action:'별 찾기',pattern:'search-bar',role:'customer'},
  {title:'관측 가능일',description:'구름이 적은 날짜를 골라 보세요.',action:'날짜 고르기',pattern:'pro-month',role:'both'},
  {title:'관측 알림',description:'다음 관측을 잊지 않도록 알림을 켜세요.',action:'알림 켜기',pattern:'pro-bell',role:'both'},
  {title:'참여자 관리',description:'새로운 관측 참여자를 확인하세요.',action:'참여자 보기',pattern:'batch-inbox',role:'admin'}
]}
const plan:Planning={...localPlan(base),blueprint,role:'both',auth:'guest',items:[
  item('purpose','별자리 관측 도구','typed'),item('feature','별 이름 검색','typed'),item('feature','채팅','typed'),item('exclude','알림 제외','typed')
]}
test('설계안 순서, 요청한 추가 화면, 역할별 접근과 제외 조건을 모두 적용함',()=>{
  const p=buildPlanned(base,plan)
  assert.deepEqual(p.screens.filter(s=>s.roles.includes('a')).map(s=>s.name),['홈','관측할 별','관측 가능일','채팅'])
  assert.ok(p.screens[0].elements.some(e=>e.label==='별 찾기'&&e.target===p.screens[1].id))
  assert.equal(p.web!.pages[0].sections[0].button,'별 찾기')
  assert.equal(p.web!.pages[0].sections[0].target,p.web!.pages[1].id)
  assert.ok(!p.screens.some(s=>s.name.includes('알림')))
  assert.ok(p.screens.find(s=>s.name==='참여자 관리')?.roles.join()==='admin')
  assert.ok(p.planning!.items[1].screenIds.includes(p.screens[1].id))
  for(const area of ['app','web'] as const)for(const role of ['a','admin'] as const)
    assert.deepEqual(routeMap(p,area,role,true).issues,[])
  assert.doesNotThrow(()=>readProject(JSON.parse(JSON.stringify(p))))
})
test('설계안에 없는 조작 권한이나 미지원 패턴을 임의로 추가하지 않음',()=>{
  const injected=structuredClone(plan)
  injected.blueprint!.screens[0].pattern='unknown-widget'
  const safe=buildPlanned(base,injected)
  assert.equal(safe.planning!.blueprint,undefined)
  assert.ok(!safe.plan.ui.includes('unknown-widget'))
  assert.doesNotThrow(()=>readProject(JSON.parse(JSON.stringify(safe))))
  const badRole=structuredClone(plan)
  badRole.blueprint!.screens[3].role='both'
  const p=buildPlanned(base,badRole)
  assert.ok(!p.screens.some(s=>s.roles.includes('a')&&s.elements.some(e=>e.type==='batch-inbox'||e.action==='approve')))
})
test('설계안 순서가 바뀌어도 사용자 편집과 잠금 및 화면 연결을 보존함',()=>{
  const p=buildPlanned(base,plan)
  p.screens[1].elements[0]={...p.screens[1].elements[0],label:'북극성',locked:true}
  p.web!.pages[1].sections[0].title='나의 관측 계획'
  const reordered=structuredClone(plan)
  reordered.blueprint!.screens.reverse()
  const edited=buildPlanned(p,reordered,true)
  assert.equal(edited.screens[1].elements[0].label,'북극성')
  assert.equal(edited.screens[1].elements[0].locked,true)
  assert.equal(edited.web!.pages[1].sections[0].title,'나의 관측 계획')
  assert.deepEqual(edited.journey,p.journey)
  assert.doesNotThrow(()=>readProject(JSON.parse(JSON.stringify(edited))))
})
test('신청과 승인 조작은 실제로 확정한 역할별 기능에만 한 번씩 연결함',()=>{
  const project=startDesign(makeProject('고객은 관측을 예약해요. 관리자가 승인해요.'),'both')
  const idea:Planning={...localPlan(project),role:'both',answers:{approval:'관리자 승인'},blueprint:{
    name:'별자리 예약',screens:[
      {title:'관측 예약',description:'날짜와 시간을 정하세요.',action:'관측 예약하기',pattern:'pro-month',role:'customer'},
      {title:'관측 주의 사항',description:'관측 시 유의할 점을 확인하세요.',action:'안내 보기',pattern:'accordion',role:'both'},
      {title:'예약 승인 관리',description:'대기 중인 요청을 확인하세요.',action:'승인 처리',pattern:'batch-inbox',role:'admin'}
    ]
  }}
  const p=buildPlanned(project,idea)
  for(const [type,id] of [['request','plan-app-a-request'],['approve','plan-app-admin-admin']]){
    assert.deepEqual(p.screens.filter(s=>s.elements.some(e=>e.action===type)).map(s=>s.id),[id])
    assert.equal(p.web!.pages.filter(page=>page.sections.some(s=>s.pattern?.tag==='plan-'+type)).length,1)
  }
  assert.equal(p.screens.find(s=>s.id.endsWith('-request'))?.name,'관측 예약')
  assert.ok(!p.screens.some(s=>s.name==='예약'))
  assert.doesNotThrow(()=>readProject(JSON.parse(JSON.stringify(p))))
})
test('기획에서 제외한 첫 기능이 재구성 후에도 홈에서 실행되지 않음',()=>{
  const first=buildPlanned(base,plan)
  const second=buildPlanned(first,{...plan,items:[...plan.items,item('exclude','검색 제외','typed')]},true)
  assert.ok(!second.screens[0].elements.some(e=>e.type==='search-bar'))
  assert.ok(!second.web!.pages[0].sections.some(s=>s.pattern?.type==='search-bar'))
  assert.ok(second.planning!.inactive!.includes(first.screens[1].id))
  assert.ok(second.screens[0].elements.some(e=>e.type==='pro-month'))
  assert.doesNotThrow(()=>readProject(JSON.parse(JSON.stringify(second))))
})
test('게임형 습관 프로젝트는 전용 화면을 한 번만 만들고 추가로 요청한 채팅은 유지함',()=>{
  const game=startDesign(makeProject('게임처럼 습관 미션을 기록하고 주간 달성률을 보는 플래너. 채팅 추가.'),'both')
  const p=buildPlanned(game,{...localPlan(game),blueprint})
  assert.equal(p.screens.length,5)
  assert.equal(p.web!.pages.length,5)
  assert.ok(p.screens.some(s=>s.id.endsWith('-messages')))
  assert.equal(p.screens[0].elements.filter(e=>e.tag==='quest-hero').length,1)
  assert.ok(!p.screens[0].elements.some(e=>e.tag?.startsWith('preview:')))
  assert.doesNotThrow(()=>readProject(JSON.parse(JSON.stringify(p))))
})
test('추가 UI는 실제로 포함한 화면에만 연결하고, 제외와 권한을 개별 항목에 적용함',()=>{
  const idea=structuredClone(plan)
  idea.blueprint!.screens[0].components=[{pattern:'chat-bubbles',label:'별 관측 채팅'},{pattern:'pro-bell',label:'관측 알림'}]
  idea.blueprint!.screens[1].components=[{pattern:'batch-inbox',label:'신청 검수'},{pattern:'file-upload',label:'관측 사진 첨부'}]
  const p=buildPlanned(base,idea)
  const first=p.screens[1],second=p.screens[2]
  assert.deepEqual(first.elements.filter(e=>e.action==='demo').map(e=>e.type),['search-bar','chat-bubbles'])
  assert.equal(first.elements.find(e=>e.type==='chat-bubbles')!.label,'별 관측 채팅')
  assert.equal(p.web!.pages[1].sections.find(s=>s.pattern?.type==='chat-bubbles')!.pattern!.label,'별 관측 채팅')
  assert.deepEqual(p.planning!.items.find(i=>i.text==='채팅')!.screenIds.filter(id=>id.includes('-a-')),[first.id,p.web!.pages[1].id])
  assert.ok(!p.screens.some(s=>s.name==='채팅'&&s.roles.includes('a')))
  assert.ok(!second.elements.some(e=>e.type==='batch-inbox'))
  assert.ok(second.elements.some(e=>e.type==='file-upload'))
  assert.ok(p.screens.some(s=>s.name==='관측 가능일'&&s.roles.includes('admin')&&s.elements.some(e=>e.type==='batch-inbox')))
  const next=buildPlanned(p,{...idea,items:[...idea.items,item('exclude','채팅 제외','typed')]},true)
  assert.ok(!next.screens[1].elements.some(e=>e.type==='chat-bubbles'))
  assert.ok(!next.web!.pages[1].sections.some(s=>s.pattern?.type==='chat-bubbles'))
  assert.doesNotThrow(()=>readProject(JSON.parse(JSON.stringify(next))))
})
test('추가 컴포넌트, 브랜드 색상, 아바타의 범위와 기존 형식을 확인함',()=>{
  assert.equal(supportedBlueprint(blueprint),blueprint)
  const enriched:Blueprint={...structuredClone(blueprint),accent:'#aC9876',avatar:{
    kind:'cat',accent:'#ff9900',color:'#123456',body:'round',accessory:'leaf',mood:'wink'
  }}
  enriched.screens[0].components=[{pattern:'pro-love',label:'즐겨찾기'},{pattern:'pro-chips',label:'하늘 상태'}]
  assert.ok(supportedBlueprint(enriched))
  assert.ok(supportedBlueprint({...enriched,avatar:null}))
  assert.equal(supportedBlueprint({...enriched,accent:'honeydew'}),undefined)
  assert.equal(supportedBlueprint({...enriched,avatar:{...enriched.avatar,body:'invalid'}}),undefined)
  for(const bad of [null,[{pattern:'unknown-id',label:'목록'}],[{pattern:'search-bar',label:'중복 검색'}],
    [{pattern:'list',label:'길'.repeat(27)}],[{pattern:'list',label:'  '}],[{pattern:'list',label:'목록'},{pattern:'list',label:'목록 2'}],
    [...enriched.screens[0].components,{pattern:'file-upload',label:'업로드'}]]){
    assert.equal(supportedBlueprint({...enriched,screens:[{...enriched.screens[0],components:bad},...enriched.screens.slice(1)]}),undefined)
  }
})
test('주제 분류 20종의 화면 흐름 및 AI 설계안과 명확한 직접 요청 우선순위',()=>{
  const neutral=startDesign(makeProject('나만의 기록 서비스'),'both')
  const local=localPlan(neutral)
  const first:Record<string,string>={
    collection:'소장품 등록',observation:'현장 관찰 일지',practice:'오늘 연습할 곡',maintenance:'기기 등록',care:'돌봄 일지',
    inventory:'재고 품목',craft:'제작 중인 작품',reading:'읽고 있는 책',finance:'입출금 기록',meal:'오늘의 식사',
    routine:'오늘의 실천',study:'오늘의 학습',exercise:'운동 일지',diary:'오늘의 일기',garden:'돌봄 일지',
    travel:'여행지 정하기',sleep:'수면 기록',health:'측정 기록',note:'새 메모',delivery:'메뉴 검색'
  }
  for(const [intent,expected] of Object.entries(first)){
    const p=buildPlanned(neutral,{...local,intent})
    assert.equal(p.screens[1].name,expected,intent)
    assert.equal(p.web!.pages[1].name,expected,intent)
    assert.ok(p.screens.length>=4,intent)
    assert.ok(p.screens[0].elements.some(e=>e.action==='demo'),intent)
    assert.doesNotThrow(()=>readProject(JSON.parse(JSON.stringify(p))))
  }
  const explicit=startDesign(makeProject('뜨개질 대바늘 작품 관리'),'both')
  assert.equal(buildPlanned(explicit,{...localPlan(explicit),intent:'note'}).screens[1].name,'제작 중인 작품')
  assert.equal(buildPlanned(explicit,{...localPlan(explicit),intent:'craft',blueprint}).screens[1].name,'관측할 별')
})
test('배달 서비스에 직접 메뉴 검색과 주문 확인, 배달 추적을 연결하고 예약이나 일기는 제외함',()=>{
  for(const idea of ['배달의민족같은 앱을 만들고 싶어','배민처럼 식당에서 음식을 주문하고 배달 상태를 확인하고 싶어요.']){
    const project=startDesign(makeProject(idea),'both')
    const p=buildPlanned(project,localPlan(project))
    assert.deepEqual(p.screens.map(s=>s.name),['홈','메뉴 검색','동네 맛집','장바구니','주문 확인','배달 현황'])
    assert.ok(p.screens.every(s=>s.elements.some(e=>isDeliveryBlock(p,e))))
    assert.ok(p.web!.pages.every(page=>page.sections.some(s=>isDeliveryBlock(p,s.pattern))))
    for(const area of ['app','web'] as const)assert.deepEqual(routeMap(p,area,'a',true).issues,[])
    assert.ok(!p.screens.some(s=>s.elements.some(e=>e.action==='request')))
    assert.doesNotThrow(()=>readProject(JSON.parse(JSON.stringify(p))))
  }
})
test('음식 검색, 메뉴 변경, 무료 배달 기준, 중복 주문 방지와 배송 단계를 시연함',()=>{
  let s=update(initial,{type:'query',text:'치즈 버거'})
  assert.equal(results(s).length,1)
  s=update(s,{type:'choose',index:results(s)[0].i})
  assert.equal(summary(s).dish.name,'더블 치즈버거')
  s=update(s,{type:'count',change:-1})
  assert.equal(summary(s).total,0)
  assert.equal(update(s,{type:'place'}).stage,0)
  for(let i=0;i<3;i++)s=update(s,{type:'count',change:1})
  assert.equal(summary(s).total,27900)
  assert.equal(summary(s).fee,0)
  s=update(s,{type:'place'})
  assert.equal(update(s,{type:'place'}),s)
  assert.equal(update(s,{type:'count',change:1}),s)
  assert.equal(update(s,{type:'choose',index:0}),s)
  for(let i=0;i<5;i++)s=update(s,{type:'advance'})
  assert.equal(s.stage,4)
  assert.equal(update(s,{type:'again'}).stage,0)
})
