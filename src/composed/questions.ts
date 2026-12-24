import {deviceIntent,featureCues} from './local'
import {carriers,isDetail,isPlan,tools,toolKeys,type StudioPlan,type Tool} from './guide'
import {presets,type Detail} from './records'

// Answers offered while a short request is being filled in. They only list what
// the drafts can really show, whoever wrote them.
export type Options={audiences:string[];features:{tool:Tool;label:string}[];details:Detail[]}
export type Refinement={plan:StudioPlan;options:Options}
export const anyone='일반 사용자'

const wording:Record<Tool,string>={
 seats:'빈자리 한눈에 보기',camera:'얼굴 보며 함께하기',timer:'시간 재기',people:'함께하는 사람 보기',invite:'친구 초대하기',
 list:'목록으로 모아 보기',cards:'카드로 비교하기',stats:'숫자로 요약 보기',chart:'변화를 그래프로 보기',checklist:'할 일 체크하기',
 field:'글로 기록 남기기',choice:'조건 고르기',chat:'채팅하기',map:'지도에서 찾기',calendar:'달력에서 날짜 보기',search:'검색하기',
 counter:'수량 세기',photo:'사진 올리기',audio:'소리 듣기',vote:'투표하기',progress:'목표 달성률 보기'
}
type Topic=[RegExp,string[],Tool[],string[]]
const topics:Topic[]=[
 [/스터디\s*카페|독서실|빈자리|좌석|열람실/,['대학생','취업 준비생','직장인'],['seats','list','map','search','calendar','timer'],['가격','거리','별점','소요 시간']],
 [/예약|미용|병원|진료|상담|클래스|수업/,['처음 이용하는 손님','단골손님','보호자'],['calendar','list','choice','map','chat','search'],['가격','시간','소요 시간','담당자','별점']],
 [/중고|거래|장터|쇼핑|판매|상품/,['사는 사람','파는 사람','대학생'],['search','cards','list','photo','chat','map'],['가격','거리','배송 상태','남은 수량']],
 [/운동|헬스|러닝|요가|필라테스|홈트/,['운동 초보','직장인','꾸준히 운동하는 사람'],['field','timer','calendar','progress','chart','checklist'],['소요 시간','난이도','날짜','무게']],
 [/공부|시험|학습|단어|독서|책/,['대학생','중고등학생','직장인'],['field','progress','list','timer','calendar','checklist'],['날짜','진행 상태','난이도','소요 시간']],
 [/가계부|지출|용돈|정산|회비|돈/,['사회 초년생','대학생','모임 총무'],['field','list','stats','chart','calendar','people'],['가격','날짜','납부 여부','담당자']],
 [/카페|맛집|식당|음식|레시피|요리|메뉴/,['혼자 먹는 사람','커플','가족'],['search','list','map','cards','photo','field'],['별점','거리','가격','소요 시간','난이도']],
 [/여행|나들이|관광|캠핑/,['혼자 여행하는 사람','가족','친구 모임'],['calendar','map','list','checklist','photo','search'],['장소','시간','가격','거리']],
 [/모임|동아리|팀|친구|스터디/,['모임장','모임원','대학생'],['people','calendar','chat','vote','checklist','list'],['날짜','장소','담당자','출석 상태']],
 [/할\s*일|업무|프로젝트|일정|습관|목표/,['직장인','대학생','프리랜서'],['checklist','calendar','progress','list','stats','people'],['마감일','담당자','진행 상태','중요도']],
 [/반려|강아지|고양이|식물|아이|육아/,['처음 키우는 사람','가족','보호자'],['photo','field','calendar','checklist','list','chart'],['날짜','시간','담당자']]
]
const general:Topic=[/(?:)/,['대학생','직장인','가족'],['list','search','field','calendar','photo','stats'],['날짜','진행 상태','장소','별점']]
const unique=<T,>(list:T[])=>[...new Set(list)]

export function deviceOptions(text:string,plan:StudioPlan):Options{
 const [,audiences,features,names]=topics.find(([cue])=>cue.test(text))||general
 const {topic}=deviceIntent(text)
 const offered=unique([...plan.required,...features,...topic.support.filter((k):k is Tool=>k in tools)]).filter(k=>!plan.excluded.includes(k))
 return completeOptions({audiences,features:offered.slice(0,Math.max(7,plan.required.length)).map(tool=>({tool,label:wording[tool]})),
  details:presets.filter(d=>names.includes(d.name)).sort((a,b)=>names.indexOf(a.name)-names.indexOf(b.name))},plan)
}
// Whatever is already in the plan must be among the answers.
export function completeOptions(o:Options,plan:StudioPlan):Options{
 const priced=plan.details.some(d=>d.values.every(v=>/원$/.test(v)))
 const others=o.details.filter(d=>!plan.details.some(x=>x.name===d.name)&&!(priced&&d.values.every(v=>/원$/.test(v))))
 return {audiences:unique([...(plan.audience===anyone?[]:[plan.audience]),...o.audiences]).slice(0,5),
  features:[...plan.required.filter(k=>!o.features.some(f=>f.tool===k)).map(tool=>({tool,label:wording[tool]})),...o.features],
  details:[...plan.details,...others].slice(0,7)}
}
export function isRefinement(v:any):v is Refinement{
 const o=v?.options,short=(s:unknown,n:number)=>typeof s==='string'&&!!s.trim()&&[...s].length<=n&&!s.includes('|')
 return isPlan(v?.plan)&&Array.isArray(o?.audiences)&&o.audiences.length<=4&&o.audiences.every((s:unknown)=>short(s,32))&&
  Array.isArray(o.features)&&o.features.length<=8&&o.features.every((f:any)=>toolKeys.includes(f?.tool)&&short(f.label,24)&&!v.plan.excluded.includes(f.tool))&&
  new Set(o.features.map((f:any)=>f.tool)).size===o.features.length&&Array.isArray(o.details)&&o.details.length<=6&&o.details.every(isDetail)
}
export const featureLabel=(o:Options,k:Tool)=>o.features.find(f=>f.tool===k)?.label||wording[k]
// Typed features count only when a draft can show them.
export const readFeatures=(text:string,plan:StudioPlan)=>toolKeys.filter(k=>!plan.excluded.includes(k)&&featureCues[k]?.test(text))

export function toggleFeature(p:StudioPlan,k:Tool):StudioPlan{
 if(!p.required.includes(k))return p.required.length>=12?p:{...p,required:[...p.required,k]}
 const required=p.required.filter(x=>x!==k)
 return {...p,required,details:required.some(x=>carriers.includes(x))?p.details:[]}
}
export function toggleDetail(p:StudioPlan,d:Detail):StudioPlan{
 if(p.details.some(x=>x.name===d.name))return {...p,details:p.details.filter(x=>x.name!==d.name)}
 if(p.details.length>=3)return p
 const required=p.required.some(x=>carriers.includes(x))||p.required.length>=12?p.required:[...p.required,'list' as Tool]
 return {...p,required,details:[...p.details,{...d,values:d.values.slice(),badge:d.badge&&!p.details.some(x=>x.badge)}]}
}
export const canShowRows=(p:StudioPlan)=>p.required.some(k=>carriers.includes(k))||!p.excluded.includes('list')
