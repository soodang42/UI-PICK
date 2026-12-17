import type {Actor,El,Project,Role,Screen,WebPage,WebSection} from '../types'
import {normalizeProject,newWeb} from '../project/model'
import type {Planning,PlanItem} from './types'
import {enrichTasks,supportedBlueprint,type Task} from './generic'
import {isQuestPlan,withQuest} from '../quest/generate'
import {composeTasks} from '../open/compose'
import {tagFor} from '../open/design'

type Side='a'|'admin'
type Rule=[string,RegExp,string,string,string[]]
// Match capabilities, not industries. Each pattern has a live renderer on both surfaces.
const features:Rule[]=[
  ['intro',/스플래시|시작 화면|온보딩/,'시작 안내','주요 기능과 사용 방법을 먼저 살펴보세요.',['onboarding-tour']],
  ['signup',/회원\s*가입|계정 만들/,'회원가입','이용에 필요한 정보를 확인하세요.',['step-form']],
  ['map',/지도|위치|길찾기|주변/,'지도 탐색','찾는 장소를 지도와 목록에서 비교하세요.',['pro-map-list']],
  ['search',/검색|찾기|조회|탐색/,'검색','원하는 항목을 검색해 보세요.',['search-bar']],
  ['filter',/필터|조건 선택|분류/,'조건 선택','원하는 조건을 여러 개 고를 수 있어요.',['pro-chips']],
  ['gallery',/갤러리|사진|앨범|포트폴리오|이미지/,'사진 모아보기','사진을 선택하면 더 크게 볼 수 있어요.',['pro-gallery']],
  ['products',/상품|메뉴판|메뉴 목록|카탈로그/,'상품 둘러보기','항목을 선택하고 자세한 내용을 확인하세요.',['pro-products']],
  ['detail',/상세|세부 정보/,'상세 정보','내용을 펼쳐 세부 정보를 확인하세요.',['accordion']],
  ['compare',/비교/,'항목 비교','선택한 항목의 차이를 한눈에 살펴보세요.',['pro-compare-table']],
  ['exchange',/교환|거래/,'교환 제안','두 항목을 비교하고 원하는 제안을 선택하세요.',['pro-comparison']],
  ['share',/공유|초대/,'공유하기','함께 볼 사람을 선택하세요.',['share-sheet']],
  ['saved',/즐겨찾기|관심 목록|찜|북마크/,'관심 목록','마음에 드는 항목의 하트를 눌러 보관하세요.',['pro-love']],
  ['cart',/장바구니|수량 조절/,'장바구니','수량을 변경해 합계를 확인하세요.',['pro-quantity']],
  ['date',/달력|날짜|일정|캘린더|시간표/,'일정','원하는 날짜를 선택하세요.',['pro-month']],
  ['request',/예약|신청|접수|대여|주문|신청서/,'신청','필요한 조건을 고른 뒤 제출하세요.',['pro-dates','pro-slots']],
  ['pay',/결제|구매/,'결제 확인','금액을 검토하는 화면이에요. 실제 결제는 이루어지지 않아요.',['pro-checkout']],
  ['cancel',/취소|철회/,'신청 취소','현재 상태를 확인한 후 취소할 수 있어요.',[]],
  ['history',/내역|진행 상태|현황|배송|추적/,'진행 현황','진행 단계와 처리 상태를 확인하세요.',['pro-steps']],
  ['note',/기록|일지|체크리스트|일기|작성|글쓰기|등록|입력/,'새 기록','내용을 입력하고 잘못된 부분을 확인하세요.',['text-field']],
  ['upload',/업로드|파일 첨부|첨부파일/,'파일 첨부','추가할 파일을 선택하세요.',['file-upload']],
  ['stats',/통계|리포트|분석|달성률|매출|보고서/,'통계','전체 진행률과 변화를 살펴보세요.',['progress-bar']],
  ['messages',/메시지|메세지|문의|대화|채팅|상담|쪽지/,'메시지','메시지를 입력하고 대화 내역을 확인하세요.',['chat-bubbles']],
  ['community',/게시판|피드|댓글|커뮤니티/,'커뮤니티','게시물의 의견을 읽고 댓글을 남겨 보세요.',['comment-thread']],
  ['review',/후기|평가|리뷰|평점/,'리뷰','경험을 별점으로 남겨 주세요.',['pro-rating']],
  ['alerts',/알림|리마인더/,'알림','필요한 알림을 켜고 시간을 정하세요.',['pro-bell']],
  ['profile',/프로필|마이페이지|내 정보/,'내 정보','프로필의 세부 내용을 확인하세요.',['pro-profile']],
  ['settings',/설정|환경설정/,'설정','이용 환경에 맞게 설정을 바꿔 보세요.',['toggle-switch']],
  ['admin',/승인|거절|반려 처리|검수|심사|신고 관리/,'승인 관리','처리할 요청을 확인하고 결과를 결정하세요.',['batch-inbox']],
  ['manage',/관리(?!자)|운영(?!자)|재고|정산|배정/,'운영 관리','처리할 항목을 선택하고 한 번에 정리하세요.',['batch-inbox']],
  ['offline',/오프라인|인터넷|연결 끊김/,'연결 안내','연결 상태를 확인하고 다시 시도하세요.',['offline-state']],
  ['empty',/빈 화면|결과 없|없을 때/,'빈 결과','조건을 바꿔 다시 찾아보세요.',['empty-state']],
  ['error',/오류|실패|재시도/,'오류 복구','문제를 확인한 뒤 다시 시도하세요.',['error-state']]
]
const clean=(text:string)=>text.trim().replace(/^첫 화면 · /,'').replace(/^(고객|사용자|이용자|관리자|운영자)(?:용|는|은|가)?[\s:：-]+/,'').replace(/\s*(?:기능|화면|페이지)\s*$/,'').trim()
const clauses=(text:string)=>text.split(/[,，;\n]|\s+(?=(?:관리자|고객|운영자|사용자)(?:는|가|은|용)\s)/)
const noLogin=/(?:회원\s*가입|로그인|계정|인증)\s*(?:은|이|을)?\s*(?:없이|없고|제외|빼고|불필요)/g
const outdoor=/야외|강한 햇빛|고대비|높은 대비/
const oneHand=/한\s*손|엄지|이동 중/
const negative=/제외|없는|없이|없음|없고|빼고|금지|안 쓰|불필요|하지 않|생략/
const staff=/관리자|운영자|운영진|판매자|담당자|어드민|승인 관리|검수|재고 관리|정산|승인 처리/
const client=/고객용|사용자용|일반 이용자|구매자|신청자|내 예약/
const tasksFor=(planning:Planning,side:Side,projectName:string)=>{
  const admin=side==='admin'
  const confirmed=planning.items.filter(i=>i.status==='confirmed'&&i.kind!=='exclude')
  const banned=planning.items.filter(i=>i.status==='excluded'&&i.kind!=='exclude'||i.kind==='exclude'&&i.status==='confirmed')
  const forbidden=(key:string,re:RegExp)=>banned.some(i=>{
    const rest=i.text.replace(noLogin,'')
    if(rest!==i.text&&!negative.test(rest))return false
    return clauses(rest).some(c=>re.test(c)&&(negative.test(c)||!negative.test(rest)))
  })||
    (key==='signup'&&planning.auth!=='required')
  const direct=confirmed.filter(i=>i.kind==='feature'||i.kind==='screen'||i.kind==='exception')
  const input=[...direct,...confirmed.filter(i=>i.kind==='purpose')]
  const tasks=new Map<string,Task>()
  const put=(task:Task)=>{
    const prior=tasks.get(task.key)
    if(prior)prior.items.push(...task.items)
    else tasks.set(task.key,task)
  }
  for(const item of input)for(const clause of clauses(item.text)){
    if(/^로그인 · |^신청 처리 · /.test(item.text))continue
    const name=clean(clause.replace(noLogin,''))
    if(item.kind==='purpose'&&negative.test(name))continue
    if(!name||/^(홈|메인|로그인|로그아웃|비회원|인증|대시보드)(\s*(필수|선택|필요|제외|없음))?$/.test(name))continue
    const onlyStaff=staff.test(clause)&&!/고객과|함께|모두/.test(clause)||/^(승인|거절|검토|승인과 거절)/.test(name)
    if(admin?client.test(clause):onlyStaff)continue
    let matches=features.filter(([,re])=>re.test(name))
    if(matches.some(([key])=>['cancel','history','admin','manage'].includes(key))&&!/예약.{0,8}하고|신청.{0,8}하고/.test(name))matches=matches.filter(([key])=>key!=='request')
    if(item.kind==='exception')matches=matches.filter(([key])=>['error','empty','offline'].includes(key))
    if(!matches.length&&item.kind!=='purpose'&&!banned.some(i=>clean(i.text)===name)){
      put({key:'custom-'+item.id,name:name.slice(0,30),help:item.text,ui:item.kind==='exception'?['error-state']:admin?['batch-inbox']:['text-field'],items:[item]})
    }
    for(const [key,re,title,help,ui] of matches){
      if(forbidden(key,re))continue
      if(!admin&&['admin','manage'].includes(key))continue
      if(admin&&['request','cancel','pay','signup','cart','saved','review'].includes(key))continue
      if(admin&&planning.role==='both'&&!onlyStaff&&!['admin','manage','stats','messages','history','search','filter','settings','alerts','error','offline'].includes(key))continue
      if(key==='admin'&&planning.answers?.approval==='즉시 확정')continue
      const action=key==='request'?'request':key==='cancel'?'cancel':key==='admin'?'approve':undefined
      const subject=name.match(/예약|신청|주문|대여|접수/)?.[0]
      const label=key==='admin'?'승인 관리':matches.length===1&&item.kind!=='purpose'&&name.length<=22&&!/해요|합니다|서비스/.test(name)?name:
        key==='request'&&subject?subject:key==='cancel'&&subject?subject+' 취소':title
      const controls=key==='request'&&!/예약|일정|방문|대여/.test(name)?['text-field']:ui
      put({key,name:label,help,ui:controls,items:[item],action})
    }
  }
  if(admin&&planning.answers?.approval==='관리자 승인'&&!banned.some(i=>/승인/.test(i.text))){
    put({key:'admin',name:'승인 관리',help:'접수한 요청을 확인하고 결과를 결정하세요.',ui:['batch-inbox'],action:'approve',items:confirmed.filter(i=>/승인/.test(i.text))})
  }
  if(admin&&!tasks.size&&planning.role==='both'&&!banned.some(i=>/관리/.test(i.text))){
    put({key:'manage',name:'처리할 업무',help:'처리할 항목을 선택하고 한 번에 정리하세요.',ui:['batch-inbox'],items:confirmed.filter(i=>i.kind==='role')})
  }
  const original=[...tasks.values()]
  if(!admin&&isQuestPlan(planning)){
    // The dedicated planner already owns its mission form, growth and week.
    // Keep independent requests like messages or a separate diary.
    return original.filter(task=>{
      if(task.key.startsWith('custom-'))return !/미션|퀘스트|게임|레벨|캐릭터|보상|습관|할\s*일|경험치/.test(task.name)
      if(!['note','stats','history','date'].includes(task.key))return true
      return task.items.some(i=>!/미션|퀘스트|습관|할\s*일|경험치|성장|달성률|주간 기록|활동 기록|체크리스트/.test(i.text)||
        /일기|식단|독서|운동|메모|업무|약속|시험/.test(i.text))
    })
  }
  if(!admin&&planning.composition&&!planning.blueprint)return composeTasks(planning,original)
  return enrichTasks(planning,admin,original,features,forbidden,projectName)
}

const title=(label:string)=>({type:'title',label,action:'none' as const})
const note=(label:string)=>({type:'detail',label,action:'none' as const})
const jump=(label:string,target:string,primary=false)=>({type:primary?'button':'link',label,target,action:'navigate' as const})
const block=(type:string,label:string,id:string):El=>({id,type,label,action:'demo'})
const suffix=(index:number,target?:string,tag?:string)=>target?'to-'+target:tag?.startsWith('preview:')?'quick':
  tag?.startsWith('blueprint:')?'extra-'+tag.slice(10):index
const space=(value:string)=>value.replace(/\s+/g,' ').trim()
const distinct=<T,>(items:T[])=>Array.from(new Set(items))
function keepOrder<T extends {id:string}>(current:T[],generated:T[]){
  const ids=new Set(current.map(item=>item.id))
  return [...current,...generated.filter(item=>!ids.has(item.id))]
}

export function buildPlanned(base:Project,plan:Planning,regenerate=false):Project{
  const items=plan.items.map(item=>({...item,screenIds:[] as string[]}))
  const planning={...plan,items}
  if(!supportedBlueprint(plan.blueprint))delete planning.blueprint
  const active=items.filter(item=>item.status==='confirmed'&&item.kind!=='exclude')
  const purpose=space(active.find(i=>i.kind==='purpose')?.text||base.name).slice(0,150)
  const conditions=active.map(i=>i.text).join(' ')
  const large=!!base.taste?.large||/큰\s*(?:글|버튼|폰트)|글[자씨].{0,4}크게|저시력/.test(conditions)
  const reachable=oneHand.test(conditions)
  const highContrast=outdoor.test(conditions)
  const still=/동작 줄이기|모션 최소|애니메이션 없|깜빡임/.test(conditions)
  const sides:Side[]=plan.role==='both'?['a','admin']:[plan.role==='admin'?'admin':'a']
  const roles:Role[]=[]
  const app=base.surface!=='web',web=base.surface!=='app'&&!!base.surface
  const screens:Screen[]=[],pages:WebPage[]=[]
  const auth:string[]=[],ends:string[]=[]
  const featureNames:string[]=[]
  const assign=(sources:PlanItem[],...ids:string[])=>sources.forEach(i=>i.screenIds.push(...ids))
  let approval=false
  for(const side of sides){
    const admin=side==='admin'
    const group:Actor[]=admin?['admin']:base.roles.some(r=>r.id==='b')?['a','b']:['a']
    roles.push(...group.map(id=>({id,name:admin?'관리자':group.length>1?'고객 '+id.toUpperCase():'고객'})))
    const tasks=tasksFor(planning,side,base.name)
    const home=admin?'관리자 홈':'홈'
    const signIn=plan.auth==='required'&&!items.some(i=>i.kind==='exclude'&&i.status==='confirmed'&&/로그인/.test(i.text))
    const prefix='plan-app-'+side+'-',site='plan-web-'+side+'-'
    const homeId=prefix+'home',homePage=site+'home'
    const first=tasks[0]
    const add=(key:string,name:string,content:Omit<El,'id'>[],sections:Omit<WebSection,'id'>[],sources:PlanItem[])=>{
      const ids:string[]=[]
      if(app){
        const id=prefix+key
        const elements=content.map((el,n):El=>{
          const control=['button','link','field'].includes(el.type)
          const style:El['style']={...el.style}
          if(large){style.size=el.type==='title'?26:18;if(control)style.height=52}
          if(reachable&&control)style.height=52
          if(still)style.motion='없음'
          return {...el,id:id+'-'+suffix(n,el.target,el.tag),...(Object.keys(style).length?{style}:{}),
            ...(reachable&&el.type==='button'&&el.action!=='approve'?{zone:'bottom'}:{})}
        })
        screens.push({id,name,roles:group,elements})
        ids.push(id)
      }
      if(web){
        const id=site+key
        pages.push({id,name,roles:group,sections:sections.map((s,n)=>({...s,id:id+'-'+suffix(n,s.target,s.pattern?.tag)}))})
        ids.push(id)
      }
      if(key!=='login'&&signIn)auth.push(...ids)
      if(key==='home'&&!tasks.length)ends.push(...ids)
      assign(sources,...ids)
    }
    const roleName=admin?'관리자':'고객'
    const proceed=admin?'관리자로 계속하기':'고객으로 계속하기'
    if(signIn)add('login',roleName+' 로그인',[
      title(base.name),note('로그인 흐름을 체험해 보세요. 실제 계정은 사용하지 않아요.'),
      jump(proceed,homeId,true)
    ],[{kind:'hero',title:roleName+' 로그인',body:'계정 입력 없이 로그인 흐름을 확인할 수 있어요.',button:proceed,target:homePage}],
      active.filter(i=>/로그인|인증/.test(i.text)))
    const controlsFor=(task:Task,owner:string)=>{
      return task.ui.flatMap((pattern,n):El[]=>{
        if(task.action==='approve'&&pattern==='batch-inbox')return []
        const type=pattern==='pro-month'&&reachable?'pro-dates':pattern
        if(type!==pattern&&task.ui.includes(type))return []
        const extra=task.extras?.includes(pattern)
        const el=block(type,task.labels?.[n]||task.name,site+owner+'-pattern-'+(extra?pattern:n))
        if(extra)el.tag='blueprint:'+pattern
        if(task.tool)el.tag=tagFor(task.tool)
        if(large||still||reachable)el.style={...(large?{scale:125}:reachable?{scale:110}:{}),...(still?{motion:'없음'}:{})}
        return [el]
      })
    }
    const quick=first?.quick?controlsFor(first,'home').slice(0,1).map(el=>({...el,label:first.intent?first.name:el.label,
      tag:'preview:'+first.key+(first.tool?'|'+el.type:first.intent?'|'+first.intent+'|'+el.type:'')})):[]
    const intro=first?.tool?tasks.slice(0,3).map(t=>t.name).join('  ·  '):
      admin&&!quick.length?'처리할 업무를 선택해 현황을 확인하세요.':first?.help||purpose
    const homeSources=active.filter(i=>['purpose','role','audience','preference','environment','device'].includes(i.kind)||/^(홈|메인|대시보드)$/.test(clean(i.text))||/^로그인 · /.test(i.text)&&!signIn)
    add('home',home,[
      title(base.name),note(intro),...quick,
      ...tasks.map((task,i)=>jump(task.button||task.name,prefix+task.key,i===0))
    ],[
      {kind:'hero',title:admin?base.name+' 관리':base.name,body:intro,...first?{button:first.button||first.name,target:site+first.key}:{}},
      ...quick.map(pattern=>({kind:'pattern' as const,title:'',body:'',pattern})),
      ...tasks.slice(1).map(task=>({kind:'text' as const,title:task.name,body:task.help,button:task.button||'바로가기',target:site+task.key})),
      {kind:'footer',title:base.name,body:roleName+'용'}
    ],quick.length?[...homeSources,...(first.quickItems||first.items)]:homeSources)
    for(const [index,task] of tasks.entries()){
      const next=tasks[index+1]
      if(task.action==='approve')approval=true
      featureNames.push(task.name)
      const controls=controlsFor(task,task.key)
      const actions:Omit<El,'id'>[]=task.action?[{type:'status',label:task.name,action:'none'},
        {type:'button',action:task.action,label:task.action==='approve'?'승인하기':task.action==='cancel'?'취소하기':task.name+' 제출'}]:[]
      if(task.action==='approve')actions.push({type:'link',action:'reject',label:'거절하기'})
      const webActions=actions.filter(a=>a.action!=='none').map(a=>({
        kind:'pattern' as const,title:'',body:'',
        pattern:{...block(a.action==='reject'?'secondary-button':'primary-button',a.label,site+task.key+'-'+a.action),tag:'plan-'+a.action}
      }))
      add(task.key,task.name,[
        title(task.name),note(task.help),...controls,...actions,
        ...(next?[jump(next.button||next.name,prefix+next.key)]:[]),jump(home+'으로',homeId)
      ],[
        {kind:'text',title:task.name,body:task.help},
        ...controls.map(pattern=>({kind:'pattern' as const,title:'',body:'',pattern})),
        ...webActions,
        {kind:'cta',title:next?.name||home,body:'',button:next?next.button||'다음으로':home+'으로',target:next?site+next.key:homePage},
        ...(next?[{kind:'footer' as const,title:base.name,body:'',button:home+'으로',target:homePage}]:[])
      ],task.key==='request'?[...task.items,...active.filter(i=>/^신청 처리 · /.test(i.text))]:task.items)
    }
  }
  const live=new Set([...screens,...pages].map(s=>s.id))
  const blocked=(s:Screen|WebPage)=>!live.has(s.id)&&(/^plan-(app|web)-(a|admin)-/.test(s.id)
    ||!!s.roles&&!s.roles.some(id=>roles.some(r=>r.id===id)))
  const inactive=regenerate?[...base.screens,...base.web?.pages||[]].filter(blocked).map(s=>s.id):[]
  const ids=new Set(inactive)
  // Retire only the generated preview of a removed screen. User-added
  // controls, locked previews and previews of reordered screens stay put.
  const keepControl=(id:string,parent:string,fresh:{id:string}[],el?:El,locked=false)=>{
    if(!el||locked||el.locked||typeof el.tag!=='string')return true
    if(el.tag.startsWith('blueprint:')&&id===parent+'-extra-'+el.tag.slice(10))return fresh.some(e=>e.id===id)
    return id!==parent+'-quick'||!parent.endsWith('-home')||!el.tag.startsWith('preview:')||
      !ids.has(parent.slice(0,-4)+el.tag.slice(8).split('|')[0])
  }
  const restore=<T extends {id:string}>(old:T[],fresh:T[])=>regenerate?keepOrder(old,fresh):fresh
  const existing=regenerate?base.screens:[]
  const placed=app?restore(existing,screens).map(s=>{
    const fresh=screens.find(f=>f.id===s.id)
    return fresh&&fresh!==s?{...s,elements:keepOrder(s.elements.filter(e=>keepControl(e.id,s.id,fresh.elements,e)),fresh.elements)}:s
  }):[{id:'home',name:'홈',roles:roles.map(r=>r.id),elements:[]}]
  const prior=base.web??newWeb(base)
  const sites=web?restore(prior.pages,pages).map(page=>{
    const fresh=pages.find(f=>f.id===page.id)
    return fresh&&fresh!==page?{...page,sections:keepOrder(page.sections.filter(s=>keepControl(s.id,page.id,fresh.sections,s.pattern,s.locked)),fresh.sections)}:page
  }):[]
  const journey=distinct([...(regenerate?base.journey||[]:[]),...placed.map(s=>s.id)]).filter(id=>!ids.has(id)&&placed.some(s=>s.id===id))
  const names=distinct((app?placed:sites).filter(s=>!ids.has(s.id)).map(s=>s.name))
  const selected=(old:string|undefined,initial:string)=>regenerate&&old&&!ids.has(old)?old:initial
  const settings=base.routeSettings
  const routes=(values:string[],previous?:string[],changed=false)=>distinct([...values,...regenerate?(previous||[]).filter(id=>(!changed||!id.startsWith('plan-'))&&!ids.has(id)):[]])
  const result:Project={...base,roles,screens:placed,planning:{...planning,inactive,items:items.map(i=>({...i,screenIds:distinct(i.screenIds)}))},
    journey:app?journey:undefined,journeyName:app?base.name:undefined,selectedScreen:selected(base.selectedScreen,journey[0]),
    web:web?{...prior,pages:sites,selectedPage:selected(prior.selectedPage,pages[0].id)}:undefined,
    design:highContrast&&!regenerate&&!base.taste?{...base.design,accent:'#103776',canvas:'#ffffff',dark:false}:base.design,
    routeSettings:{auth:routes(auth,settings?.auth,plan.auth!==base.planning?.auth),ends:routes(ends,settings?.ends),external:regenerate?settings?.external||[]:[]},
    rules:{...base.rules,approval,safe:true,shipping:featureNames.some(name=>/배송|택배/.test(name))},
    plan:{...base.plan,purpose,features:distinct(featureNames),roles:roles.map(r=>r.name),screens:names,flow:names,approval,
      exceptions:active.filter(i=>i.kind==='exception').map(i=>i.text),optional:[],question:'',
      ui:distinct([...screens.flatMap(s=>s.elements.filter(e=>e.action==='demo').map(e=>e.type)),...pages.flatMap(p=>p.sections.flatMap(s=>s.pattern?[s.pattern.type]:[]))]),
      cautions:inactive.length?['제외된 화면은 편집용으로 보존하고 실행에서 숨겼어요.']:[]}}
  return normalizeProject(withQuest(result,base,regenerate))
}
