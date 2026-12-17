import type {Project} from '../types'
import type {Planning} from './types'
import {isQuestPlan} from '../quest/generate'
import {applyName,proposedName} from '../intake/names'
import {localPlan} from './model'
import {buildPlanned} from './generate'
import {wantsAvatar,parseAvatar,placeAvatar} from '../character/model'
import {classify,niche,profile} from './profiles'
import {briefName} from '../intake/model'
import {compose} from '../open/compose'
import {brandNames,specs} from '../open/design'

function resolveDesign(source:Planning){
 const {plan,selected,learned}=classify(source)
 const text=plan.items.find(i=>i.kind==='purpose'&&i.status==='confirmed')?.text||''
 const ref=text.match(/^(.{2,40}?)(?:\s*(?:와|과|이랑|랑|하고)?\s*(?:같은|같이|처럼|비슷한|스타일의))/)?.[1]
 const composition=isQuestPlan(plan)?undefined:compose(plan,selected,ref,learned)
 return {plan:{...plan,composition,intent:composition?undefined:selected},selected,learned}
}

// Re-evaluate the requested actions after planning edits. The generator
// merges by stable key so selections, locks and user-edited widgets survive.
export function replan(p:Project,source:Planning){
 const next=source.composition?resolveDesign(source).plan:source
 return buildPlanned(p,next,true)
}

export function newPlan(p:Project,source:Planning){
 const {plan,selected,learned}=resolveDesign(source)
 const open=plan.composition
 const theme=profile(selected)
 const title=briefName(p.idea)||(open?brandNames(open)[0]:!plan.blueprint&&theme&&!isQuestPlan(plan)?theme.names[0]:proposedName(p,plan))
 const prepared=applyName(p,title)
 const built=buildPlanned(prepared,plan)
 const accent=plan.blueprint?.accent||(open?'#'+specs[open.actions[0]][6]:theme?.accent)
 const result={...built,source:plan.blueprint?'AI 기획'+(plan.model?' · '+plan.model:''):
   open?(open.origin==='suggestion'?'기본 제안 · 기획에서 용도를 알려 주세요':(open.origin==='catalog'?'참고 앱 분야':open.origin==='inferred'?'분야 추정':'기능 조합')+' · '+open.topic):
   plan.manualIntent&&theme?'직접 선택 · '+theme.label:learned&&theme?'자체 학습 · '+theme.label:'로컬 기획',
   design:accent&&!p.taste&&!/고대비|야외/.test(p.idea)?{...built.design,accent}:built.design}
 const text=plan.items.filter(i=>i.status==='confirmed').map(i=>i.text).join(' ')
 return wantsAvatar(text)?placeAvatar(result,plan.blueprint?.avatar||parseAvatar(text,p.avatar)):result
}
export function quickDesign(p:Project){
 if(p.mode==='blank'||p.sample)return p
 const plan=localPlan(p)
 const {selected,learned,plan:resolved}=resolveDesign(plan)
 // Prefer the working industry flows. A made-up search flow doesn't help when
 // the user has described a different task.
 const dedicated=/포토\s*카드|포카|photocard|중고\s*거래|미용\s*(?:실|예약)|예약|신청|스터디\s*모임|포트폴리오/i.test(p.idea)
 const reference=/(?:같은|같이|처럼|비슷한|스타일의)\s*(?:앱|웹|어플|서비스|플랫폼|사이트)/.test(p.idea)||/^[a-z0-9 ]{2,36}$/i.test(p.idea)
 const open=resolved.composition
 // A named, bulleted web brief for a simple information site already has
 // editable feature cards, intro, footer, and detail page in the web builder.
 const landing=p.surface!=='app'&&briefName(p.idea)&&/^\s*[-*] /m.test(p.idea)&&
   open?.actions.every(k=>['record','save','search','compare'].includes(k))
 const keep=landing||/카페.*(?:추천|찾|공유)|맛집.*추천|커뮤니티|소개팅|블로그|포트폴리오/.test(p.idea)
 if(keep&&open)return wantsAvatar(p.idea)?placeAvatar(p,parseAvatar(p.idea)):p
 if(open&&!keep&&(p.kind==='other'||open.actions.length>1&&open.origin!=='suggestion')||
   isQuestPlan(plan)||selected&&niche.has(selected)&&!dedicated||
   (p.surface==='web'||p.surface==='both')&&!!selected&&!dedicated&&(reference||learned&&!briefName(p.idea)&&!p.attachments?.length)||
   p.journeyName==='탐색과 저장'&&p.surface==='app'||
   selected&&['finance','garden','sleep','health','recipe','meal'].includes(selected)&&!/(?:예약|배달|미용|맛집|스터디|주문|포트폴리오)/.test(p.idea)||
   selected==='delivery'&&p.surface!=='app'||!dedicated&&/감정\s*일기|식물|어휘|퀴즈|단어장/.test(p.idea)){
   return newPlan(p,plan)
 }
 return wantsAvatar(p.idea)?placeAvatar(p,parseAvatar(p.idea)):p
}
export function upgradeKind(p:Project){
 if(p.sample||p.mode==='blank'||!p.idea.trim())return
 const plan=p.planning
 if(p.screens.some(s=>s.id==='plan-app-a-quest-create')||p.web?.pages.some(s=>s.id==='plan-web-a-quest-create'))return
 const appHome=p.screens.find(s=>s.id==='plan-app-a-home')
 const webHome=p.web?.pages.find(s=>s.id==='plan-web-a-home')
 const sparse=!!plan&&((appHome&&appHome.elements.every(e=>['title','detail'].includes(e.type)))||
   (webHome&&webHome.sections.every(s=>!s.target&&!s.pattern)))
 if(!sparse&&!/미션|퀘스트|게임|레벨\s*업|경험치|성장형|보상|gamif|quest/i.test(p.idea))return
 if(isQuestPlan(plan??localPlan(p)))return 'quest'
 if(sparse)return 'plan'
}
