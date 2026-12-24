import {deviceIntent,featureCues} from './local'
import {carriers,isDetail,isPlan,tools,toolKeys,type StudioPlan,type Tool} from './guide'
import {presets,type Detail} from './records'

// Answers offered while a short request is being filled in. They only list what
// the drafts can really show, whoever wrote them.
export type Options={audiences:string[];features:{tool:Tool;label:string}[];details:Detail[]}
export type Refinement={plan:StudioPlan;options:Options}
export const anyone='일반 사용자'

// A plain name and what it looks like, for people planning their first app.
const wording:Record<Tool,[string,string]>={
 seats:['빈자리 보기','어느 자리가 비었는지 그림으로 보여요'],camera:['얼굴 보며 함께하기','서로의 화면이 나란히 보여요'],
 timer:['시간 재기','시작을 누르면 시간이 흘러요'],people:['함께하는 사람 보기','누가 있는지 이름이 보여요'],
 invite:['친구 초대하기','버튼을 눌러 친구를 불러요'],list:['한 줄씩 모아 보기','항목이 위아래로 나열돼요'],
 cards:['여러 개 비교하기','카드를 나란히 놓고 골라요'],stats:['숫자로 요약 보기','합계나 횟수가 크게 보여요'],
 chart:['변화 보기','늘고 줄어든 모습이 그래프로 보여요'],checklist:['할 일 체크하기','끝낸 일을 눌러 표시해요'],
 field:['기록 남기기','짧은 글을 적고 저장해요'],choice:['조건 고르기','원하는 조건을 눌러 골라요'],
 chat:['대화하기','메시지를 주고받아요'],map:['지도에서 찾기','가까운 곳이 지도에 표시돼요'],
 calendar:['달력에서 보기','날짜를 눌러 일정을 봐요'],search:['검색하기','이름을 입력해 바로 찾아요'],
 counter:['개수 세기','+와 -를 눌러 수를 바꿔요'],photo:['사진 올리기','찍은 사진을 넣어요'],
 audio:['소리 듣기','재생 버튼을 눌러 들어요'],vote:['투표하기','여러 의견 중 하나를 골라요'],
 progress:['목표까지 얼마나 왔는지 보기','채운 만큼 막대가 길어져요']
}
type Topic=[RegExp,string[],Tool[],string[]]
const topics:Topic[]=[
 [/스터디\s*카페|독서실|빈자리|좌석|열람실/,['청소년','대학생','직장인','중장년'],['seats','list','map','search','calendar','timer'],['가격','남은 수량','사용 여부']],
 [/예약|미용|병원|진료|상담|클래스|수업/,['청년','직장인','중장년','어르신'],['calendar','list','choice','map','chat','search'],['가격','시간','소요 시간','담당자','별점']],
 [/중고|거래|장터|쇼핑|판매|상품/,['대학생','직장인','주부','중장년'],['search','cards','list','photo','chat','map'],['가격','거리','배송 상태','남은 수량']],
 [/운동|헬스|러닝|요가|필라테스|홈트/,['청소년','직장인','중장년','어르신'],['field','timer','calendar','progress','chart','checklist'],['소요 시간','난이도','날짜','무게']],
 [/공부|시험|학습|단어|독서|(?<!산)책/,['청소년','대학생','직장인','중장년'],['field','progress','list','timer','calendar','checklist'],['날짜','진행 상태','난이도','소요 시간']],
 [/가계부|지출|용돈|정산|회비|돈(?!까스|가스)/,['대학생','직장인','주부','중장년'],['field','list','stats','chart','calendar','people'],['가격','날짜','납부 여부','담당자']],
 [/레시피|요리법|집밥|반찬/,['청년','주부','가족','중장년'],['search','list','photo','checklist','timer','field'],['소요 시간','난이도','별점']],
 [/카페|맛집|식당|음식|요리|메뉴/,['대학생','직장인','가족','중장년'],['search','list','map','cards','photo','field'],['별점','거리','가격','소요 시간','난이도']],
 [/여행|나들이|관광|캠핑/,['청년','가족','중장년','어르신'],['calendar','map','list','checklist','photo','search'],['장소','시간','가격','거리']],
 [/모임|동아리|팀|친구|스터디/,['청소년','대학생','직장인','중장년'],['people','calendar','chat','vote','checklist','list'],['날짜','장소','담당자','출석 상태']],
 [/할\s*일|업무|프로젝트|일정|습관|목표/,['청소년','대학생','직장인','중장년'],['checklist','calendar','progress','list','stats','people'],['마감일','담당자','진행 상태','중요도']],
 [/반려|강아지|고양이|식물|아이|육아/,['청년','부모님','중장년','어르신'],['photo','field','calendar','checklist','list','chart'],['날짜','시간','담당자']]
]
const general:Topic=[/(?:)/,['청소년','청년','중장년','어르신'],['list','search','field','calendar','photo','stats'],['날짜','진행 상태','장소','별점']]
const unique=<T,>(list:T[])=>[...new Set(list)]

export function deviceOptions(text:string,plan:StudioPlan):Options{
 const [,audiences,features,names]=topics.find(([cue])=>cue.test(text))||general
 const {topic}=deviceIntent(text)
 const offered=unique([...plan.required,...features,...topic.support.filter((k):k is Tool=>k in tools)]).filter(k=>!plan.excluded.includes(k))
 return completeOptions({audiences,features:offered.slice(0,Math.max(6,plan.required.length)).map(tool=>({tool,label:wording[tool][0]})),
  details:presets.filter(d=>names.includes(d.name)).sort((a,b)=>names.indexOf(a.name)-names.indexOf(b.name))},plan)
}
// Audience answers share one line, also on a phone.
function oneLine(names:string[]){
 let room=18
 return unique(names).filter(s=>[...s].length<=8&&(room-=Math.max(3,[...s].length))>=0).slice(0,4)
}
// Whatever is already in the plan must be among the answers.
export function completeOptions(o:Options,plan:StudioPlan):Options{
 const priced=plan.details.some(d=>d.values.every(v=>/원$/.test(v)))
 const others=o.details.filter(d=>!plan.details.some(x=>x.name===d.name)&&!(priced&&d.values.every(v=>/원$/.test(v))))
 return {audiences:oneLine([...(plan.audience===anyone?[]:[plan.audience]),...o.audiences]),
  features:[...plan.required.filter(k=>!o.features.some(f=>f.tool===k)).map(tool=>({tool,label:wording[tool][0]})),...o.features],
  details:[...plan.details,...others].slice(0,5)}
}
export function isRefinement(v:any):v is Refinement{
 const o=v?.options,short=(s:unknown,n:number)=>typeof s==='string'&&!!s.trim()&&[...s].length<=n&&!s.includes('|')
 return isPlan(v?.plan)&&Array.isArray(o?.audiences)&&o.audiences.length<=4&&o.audiences.every((s:unknown)=>short(s,32))&&
  Array.isArray(o.features)&&o.features.length<=8&&o.features.every((f:any)=>toolKeys.includes(f?.tool)&&short(f.label,24)&&!v.plan.excluded.includes(f.tool))&&
  new Set(o.features.map((f:any)=>f.tool)).size===o.features.length&&Array.isArray(o.details)&&o.details.length<=6&&o.details.every(isDetail)
}
export const featureLabel=(o:Options,k:Tool)=>o.features.find(f=>f.tool===k)?.label||wording[k][0]
export const featureHint=(k:Tool)=>wording[k][1]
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
