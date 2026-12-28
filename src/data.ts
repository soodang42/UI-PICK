import {validBlock,validComposition} from './composed/schema'
import {validComparisons} from './recommendation/schema'
import {briefName,introduction} from './intake/model'
import {nameIdeas} from './intake/names'
import type { Kind,Actor,Role,Project,El,Screen,Action,Plan } from './types'
import {setLook} from './visual'
export const uid=()=>crypto.randomUUID()
export const samples:Kind[]=['pet','book','study']
export const ideas:Record<Kind,string>={
 pet:'반려동물 미용실 예약 앱을 만들고 싶어. 같은 시간에는 한 팀만 받을 수 있고 관리자가 승인해야 해.',
 book:'대학생을 위한 중고 전공책 거래 앱. 직거래와 택배 거래를 모두 지원하고 싶어.',
 study:'함께 공부하는 스터디 모집 앱. 모집자가 신청을 승인하고 정원이 차면 대기할 수 있게 해줘.',
 cafe:'동네 카페를 추천하는 서비스',other:'나만의 모바일 앱'
}
export const content={
 pet:{name:'몽글살롱',title:'반려동물 미용 예약',desc:'예약 신청 · 승인 · 취소',item:'포근한 전체 미용',info:'12월 18일 (금) · 오후 2:00',price:'45,000원',primary:'예약',admin:'미용실 관리자',user:'고객',detail:'소형견 전용 · 약 90분',field:'반려동물 이름'},
 book:{name:'북마켓',title:'중고 전공책 거래',desc:'구매 요청 · 판매 · 거래 취소',item:'디자인의 이해',info:'학생회관 앞 · 직거래 가능',price:'12,000원',primary:'구매',admin:'판매자',user:'구매자',detail:'최상급 · 필기 없음',field:'구매자 닉네임'},
 study:{name:'모여스터디',title:'스터디 모집',desc:'참가 신청 · 승인 · 대기',item:'아침 영어 스터디',info:'매주 토요일 · 오전 9:00',price:'참가비 무료',primary:'참가',admin:'모집자',user:'신청자',detail:'온라인 · 회화 연습 60분',field:'간단한 자기소개'},
 cafe:{name:'카페산책',title:'동네 카페 추천',desc:'탐색 · 저장',item:'오늘의 동네 카페',info:'도보 5분 · 연남동',price:'4.8 ★',primary:'저장',admin:'에디터',user:'방문자',detail:'조용한 테라스와 핸드드립',field:'동네 또는 카페 검색'},
 other:{name:'새 아이디어',title:'맞춤 프로젝트',desc:'둘러보기 · 상세',item:'오늘의 추천',info:'지금 바로 둘러보세요',price:'추천',primary:'저장',admin:'운영자',user:'사용자',detail:'한곳에서 쉽게 확인하기',field:'찾는 내용 입력'}
}
export const starter=(k:Kind)=>samples.includes(k)
export function detect(text:string):Kind{
 if(/포토\s*카드|포카|photocard/i.test(text))return 'other'
 if(/전공책|중고|거래|교재|책방|판매|마켓|도서|서점/.test(text))return 'book'
 if(/스터디|공부|모집|동호회|모임/.test(text))return 'study'
 if(/반려|강아지|고양이|펫|미용|애견/.test(text))return 'pet'
 if(/카페|커피/.test(text))return 'cafe'
 return 'other'
}
export function element(id:string,type:string,label:string,action:Action='none',target?:string,tag?:string):El{
 return {id,type,label,action,target,tag}
}
export function makeProject(idea:string, sample=false, device='iOS'):Project{
 const kind=detect(idea),d=content[kind],transaction=starter(kind)
 const approval=transaction&&!/즉시|자동|바로 확정|승인 없/.test(idea)
 const shipping=kind==='book'&&!/직거래만|택배 없|배송 없/.test(idea)
 const amount=idea.match(/(?:^|\D)(\d+)\s*(팀|명|권|자리)/)
 const capacity=amount?Math.max(1,Math.min(99,Number(amount[1]))):1
 const intro=introduction(idea)
 const name=briefName(idea)||(kind==='other'?nameIdeas(idea)[0]:d.name)
 const actors:Actor[]=kind==='book'||!transaction?['a']:['a','b']
 const roles:Role[]=actors.map(id=>({id,name:d.user+(actors.length>1?' '+id.toUpperCase():'')}))
 if(transaction)roles.push({id:'admin',name:d.admin})
 const home:Screen={id:'home',name:transaction?d.primary+' 상세':'둘러보기',roles:actors,elements:[
  element('hero','hero',kind==='other'?name:d.item),element('detail','detail',kind==='other'?intro.slice(0,65):d.detail),
  ...kind==='pet'?[element('times','times','방문 시간')]:[],
  ...shipping?[element('ship','button','택배 거래 선택','navigate','shipping','shipping')]:[],
  ...transaction?[element('request','button',d.primary+(approval?(kind==='book'?' 요청하기':' 신청하기'):' 확정하기'),'request')]:[element('search','field',d.field),element('save','button','관심 목록에 저장','notify')],
  element('records','link',transaction?'내 '+d.primary+' 내역':'저장한 목록','navigate','records')
 ]}
 const screens:Screen[]=[home,{id:'records',name:transaction?'내 '+d.primary+' 내역':'관심 목록',roles:actors,elements:[
  element('recTitle','title',transaction?'나의 '+d.primary:'저장한 항목'),element('status','status',d.info),
  ...transaction?[element('cancel','button',d.primary+' 취소','cancel')]:[],
  element('return','link','처음으로','navigate','home')
 ]}]
 if(transaction)screens.push({id:'manage',name:approval?'승인 관리':'확정 현황',roles:['admin'],elements:[
  element('manageTitle','title',d.primary+' 현황'),element('queue','status',d.info),
  ...approval?[element('approve','button',d.primary+' 승인','approve'),element('reject','link','거절하기','reject')]:[]
 ]})
 if(shipping)screens.push({id:'shipping',name:'택배 거래',roles:actors,elements:[
  element('shipTitle','title','택배 거래','none',undefined,'shipping'),element('address','field','배송지 입력','none',undefined,'shipping'),
  element('tracking','detail','발송 후 운송장 번호를 알려드려요.','none',undefined,'shipping'),
  element('shipNotice','button','배송 알림 받기','notify',undefined,'shipping'),element('shipBack','link','거래로 돌아가기','navigate','home','shipping')
 ]})
 const features=transaction?[d.primary+' 신청',approval?'관리자 승인':'즉시 확정',d.primary+' 취소',...(shipping?['택배 거래']:[]),...kind==='study'?['대기자 관리']:[]]:[kind==='cafe'?'카페 검색':name+' 탐색','관심 목록 저장']
 const plan:Plan={name,kind,purpose:transaction?d.user+(kind==='pet'?'과 ':'와 ')+d.admin+'가 '+d.title+' 과정을 함께 확인할 수 있는 앱':kind==='cafe'?'주변 카페를 찾고 마음에 드는 장소를 저장하는 앱':idea.length>240?intro.slice(0,160):idea,
  roles:roles.map(r=>r.name),features,screens:screens.map(s=>s.name),optional:transaction?['일정 알림','즐겨찾기','후기 작성']:['알림 설정','공유하기'],
  flow:transaction?[home.name,features[0],features[1],screens[1].name]:['검색','상세 확인','목록에 저장'],
  ui:[kind==='pet'?'Time Picker':'Card','Primary Button','Bottom Sheet','Toast'],
  exceptions:transaction?['중복 '+d.primary,'마감 후 요청','통신 오류와 재시도','취소 후 수량 복구']:['검색 결과 없음','중복 저장'],
  cautions:transaction?['신청과 확정을 구분해 표시','실패 시 기존 정보 유지']:['빈 목록에서 다음 행동 안내'],
  approval,capacity,question:transaction?d.primary+(kind==='pet'?'을':'를')+' 어떻게 확정할까요?':'첫 화면에서 어떤 내용을 강조할까요?'}
 if(kind==='pet'&&/포트폴리오|예약\s*(없이|없고|제외|안)|사진\s*(구경|둘러)/.test(idea)){
   home.name='미용 포트폴리오';home.elements=[element('gallery','pro-gallery','스타일 모아보기','demo'),element('look','pro-comparison','미용 전후 비교','demo'),element('zoom','pro-zoom','자세히 보기','demo')]
   screens.splice(1);roles.splice(1);plan.purpose='미용 사진을 둘러보고 스타일을 비교하는 포트폴리오';plan.features=['사진 갤러리','전후 비교','확대 보기'];plan.flow=[...plan.features];plan.ui=['Gallery','Image Zoom'];plan.roles=[roles[0].name];plan.screens=[home.name];plan.approval=false;plan.exceptions=['사진 불러오기 실패'];plan.cautions=['이미지 설명 제공'];plan.optional=['즐겨찾기']
 }
 const p:Project={id:uid(),idea,name,kind,sample,source:sample?'시연 샘플':'로컬 기획',plan,roles,screens,rules:{approval:plan.approval,capacity,safe:!(kind==='pet'&&sample&&approval),reversible:!/복구 불가|되돌릴 수 없/.test(idea),shipping},
 design:{shape:'Minimal',palette:'Minimal',accent:'#315eff',dark:false},ux:'modal',history:[],updated:Date.now(),device}
 if(kind==='pet'&&!sample&&/날짜|달력|시간을/.test(idea))home.elements=home.elements.filter(e=>e.type!=='times')
 return sample?setLook(p,kind==='study'?'Illustration':kind==='book'?'Bento Grid':'Minimal'):p
}
export function mergeDraft(original:Project,draft:Project,keep=true){
 let screens=draft.screens
 if(keep){
  screens=draft.screens.map(s=>{
    const old=original.screens.find(x=>x.id===s.id)
    if(!old)return s
    const fromOriginal=old.elements.filter(e=>!(e.tag==='shipping'&&!draft.rules.shipping)&&!(!draft.rules.approval&&['approve','reject'].includes(e.action))).map(e=>
     e.id==='request'&&draft.rules.approval!==original.rules.approval?{...e,label:s.elements.find(x=>x.id==='request')?.label||e.label}:e)
    if(!original.rules.approval&&draft.rules.approval&&s.id==='manage')fromOriginal.push(...s.elements.filter(e=>['approve','reject'].includes(e.action)))
    return {...s,elements:fromOriginal}
  })
  screens.push(...original.screens.filter(s=>!screens.some(d=>d.id===s.id)&&s.id!=='shipping'))
 }
 const plan={...draft.plan,screens:screens.map(s=>s.name),roles:draft.roles.map(r=>r.name),approval:draft.rules.approval,capacity:draft.rules.capacity}
 return {...original,...draft,plan,screens,design:original.design,ux:original.ux,id:original.id,history:original.history,report:undefined}
}
export function summarize(p:Project){
 return {...p,plan:{...p.plan,name:p.name,roles:p.roles.map(r=>r.name),screens:p.screens.map(s=>s.name),capacity:p.rules.capacity,approval:p.rules.approval}}
}
export function validProject(data:any):data is Project{
 const record=(a:any)=>!!a&&typeof a==='object'&&!Array.isArray(a)
 const text=(a:any)=>typeof a==='string'
 const strings=(a:any,keys:string[])=>record(a)&&keys.every(k=>text(a[k]))
 const optional=(a:any,keys:string[])=>keys.every(k=>a[k]===undefined||text(a[k]))
 const look=(v:any)=>strings(v,['shape','palette','accent'])&&/^#[0-9a-f]{6}$/i.test(v.accent)&&optional(v,['font','canvas'])&&(!v.canvas||/^#[0-9a-f]{6}$/i.test(v.canvas))
 const list=(a:any)=>Array.isArray(a)&&a.length<=5000&&a.every(text)
 const nodes=(a:any)=>Array.isArray(a)&&a.length<=5000&&a.every(v=>record(v)&&text(v.id)&&v.id.length>0)&&new Set(a.map(v=>v.id)).size===a.length
 const flat=(a:any)=>record(a)&&Object.values(a).every(v=>text(v)||typeof v==='boolean'||Number.isFinite(v))
 const validPart=(part:any)=>record(part)&&Object.keys(part).every(k=>['x','y','scale','text','color'].includes(k))&&
  ['x','y'].every(k=>part[k]===undefined||Number.isFinite(part[k]))&&
  (part.scale===undefined||Number.isFinite(part.scale)&&part.scale>=30&&part.scale<=300)&&
  optional(part,['text','color'])&&(part.color===undefined||/^#[0-9a-f]{6}$/i.test(part.color))
 const validParts=(parts:any)=>record(parts)&&Object.entries(parts).every(([key,value])=>
  /^(poster|stack|grid|carousel|ticket|film)\.[a-zA-Z0-9][a-zA-Z0-9_.-]*$/.test(key)&&validPart(value))
 const isEl=(e:any)=>strings(e,['type','label','action'])&&optional(e,['target','variant','tag','zone','placement','group'])&&
  (e.inboxLabels===undefined||record(e.inboxLabels)&&optional(e.inboxLabels,['unread','pinned']))&&
  (e.platformStyle===undefined||record(e.platformStyle)&&Object.entries(e.platformStyle).every(([os,value]:[string,any])=>['iOS','Android'].includes(os)&&record(value)&&Object.entries(value).every(([k,v])=>['x','y','width','height','boxH','scale','pad'].includes(k)&&Number.isFinite(v)||k==='align'&&['left','center','right'].includes(v as string))))&&
  (e.locks===undefined||record(e.locks)&&Object.entries(e.locks).every(([k,v])=>['position','size','color','font','spacing','action','motion'].includes(k)&&typeof v==='boolean'))&&
  (e.frozen===undefined||record(e.frozen)&&look(e.frozen.design)&&typeof e.frozen.design.dark==='boolean'&&(e.frozen.taste===undefined||record(e.frozen.taste)&&['color','font','structure','motion'].every(k=>text(e.frozen.taste[k]))&&['radius','spacing'].every(k=>Number.isFinite(e.frozen.taste[k]))&&typeof e.frozen.taste.large==='boolean'))&&
  (e.parts===undefined||validParts(e.parts))&&(e.block===undefined||validBlock(e.block))&&
  ['request','approve','reject','cancel','navigate','none','demo','notify'].includes(e.action)&&
  (!e.overlay||flat(e.overlay)&&text(e.overlay.type)&&optional(e.overlay,['variant','layout','placement','easing','motion','direction']))&&
  (!e.style||flat(e.style)&&optional(e.style,['bg','color','font','align','icon','motion','pressEffect','exitEffect'])&&['bg','color'].every(k=>!e.style[k]||/^#[0-9a-f]{6}$/i.test(e.style[k])))
 return strings(data,['id','name','idea','kind','source'])&&Object.hasOwn(content,data.kind)&&Number.isFinite(data.updated)&&
 (data.comparisons===undefined||validComparisons(data.comparisons))&&
 (data.styleExceptions===undefined||record(data.styleExceptions)&&Object.entries(data.styleExceptions).every(([k,v])=>k.length<400&&text(v)&&v.length<=160))&&
 (data.layoutScope===undefined||['common','device'].includes(data.layoutScope))&&
 (data.targets===undefined||list(data.targets)&&data.targets.length>0&&data.targets.every((v:string)=>v==='iOS'||v==='Android')&&new Set(data.targets).size===data.targets.length)&&
 (data.attachments===undefined||Array.isArray(data.attachments)&&data.attachments.every((f:any)=>strings(f,['name','text'])))&&optional(data,['typedIdea','look'])&&
 (!data.journey||list(data.journey))&&optional(data,['journeyName','device','mode','notes','stage','selectedScreen'])&&(!data.launch||record(data.launch)&&Object.values(data.launch).every(text))&&
 (!data.booking||strings(data.booking,['date','time']))&&(!data.report||strings(data.report,['summary'])&&list(data.report.lines))&&
 look(data.design)&&(data.composed===undefined||validComposition(data.composed))&&(data.concept===undefined||['folio','grid','pulse','story'].includes(data.concept))&&
 (data.originalLook===undefined||look(data.originalLook)&&typeof data.originalLook.dark==='boolean'&&(data.originalLook.radius===undefined||Number.isFinite(data.originalLook.radius)))&&['modal','sheet','toast','page'].includes(data.ux)&&
 record(data.rules)&&Number.isInteger(data.rules.capacity)&&data.rules.capacity>0&&['approval','safe','reversible','shipping'].every(k=>typeof data.rules[k]==='boolean')&&
 strings(data.plan,['purpose','name','question'])&&['features','optional','ui','roles','flow','screens','cautions','exceptions'].every(k=>list(data.plan[k]))&&list(data.history)&&
 nodes(data.roles)&&data.roles.length>0&&data.roles.every((r:any)=>['a','b','admin'].includes(r.id)&&text(r.name))&&
 nodes(data.screens)&&data.screens.length>0&&data.screens.every((s:any)=>text(s.name)&&list(s.roles)&&s.roles.length>0&&s.roles.every((id:string)=>['a','b','admin'].includes(id))&&nodes(s.elements)&&s.elements.every(isEl))
}
