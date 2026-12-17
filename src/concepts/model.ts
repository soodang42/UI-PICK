import {conceptOrder,type Concept} from '../learned/concepts'
import {predictActions} from '../learned/actions'
import type {Project} from '../types'

export const concepts={
 folio:{name:'매거진',tag:'표지와 목차',why:'큰 그림과 제목을 앞에 두고 주요 내용을 차례로 읽을 수 있어요.',color:'#bc4526',bg:'#fcf6e9',shape:'Editorial',radius:4},
 grid:{name:'포켓 보드',tag:'기능별 타일',why:'작은 카드에 기능을 나눠 담아 원하는 도구를 빠르게 찾아요.',color:'#6446dd',bg:'#f2f0fe',shape:'Bento Grid',radius:19},
 pulse:{name:'미드나잇',tag:'집중형 대시보드',why:'어두운 배경 위에 가장 중요한 동작을 밝게 강조해요.',color:'#56f4be',bg:'#0a131d',shape:'Modern Dark',radius:13},
 story:{name:'산책길',tag:'그림과 순서',why:'친근한 그림과 번호를 따라 처음 쓰는 기능도 하나씩 살펴봐요.',color:'#e84939',bg:'#fffaf1',shape:'Pastel',radius:22}
} as const
export function conceptHome(p:Project){
 const ids=['plan-app-a-home','plan-app-admin-home','app-feed','home']
 return ids.map(id=>p.screens.find(s=>s.id===id)).find(Boolean)??p.screens[0]
}
export function directions(p:Project){
 const actions=p.planning?.composition?.actions??predictActions(p.typedIdea||p.idea)
 if(!actions.length){
  const related:Record<string,string>={quest:'checklist',date:'schedule',note:'record',stats:'track',
   calendar:'schedule',routine:'checklist',schedule:'schedule',menu:'order',cart:'order',track:'track',
   search:'search',map:'map',saved:'save',cards:'search',collection:'save',chat:'discuss',review:'review',alerts:'alert'}
  const ids=p.surface==='web'?p.web?.pages.map(s=>s.id):p.journey||p.screens.map(s=>s.id)
  const inferred=(ids??[]).map(id=>id.replace(/^(?:plan-(?:app|web)-(?:admin|a)|app)-/,'').split('-')[0])
  return rank([...new Set(inferred.filter(id=>Object.hasOwn(related,id)&&id!=='alerts').map(id=>related[id]))])
 }
 return rank(actions)
}
function rank(actions:string[]){
 return {order:conceptOrder(actions),actions}
}
// Only move the generated quick tool within a pristine block of generated
// controls. Do not re-order custom elements, fixed positions or locked layers.
function arrange(p:Project,key?:Concept){
 if(!p.planning||p.surface==='web')return p.screens
 return p.screens.map(s=>{
  if(!/^plan-app-(a|admin)-home$/.test(s.id))return s
  const quick=s.elements.find(e=>e.tag?.startsWith('preview:'))
  if(!quick||s.elements.some(e=>e.locked||e.group||e.zone||e.style?.x||e.style?.y||!e.id.startsWith(s.id+'-')))return s
  const other=s.elements.filter(e=>e!==quick)
  const first=other.findIndex(e=>e.action==='navigate')
  if(first<0||!other.slice(first).every(e=>e.action==='navigate'))return s
  const at=(k?:Concept)=>k==='folio'||k==='story'?other.length:k==='pulse'?first+1:first
  if(s.elements.indexOf(quick)!==at(p.concept))return s
  other.splice(at(key),0,quick)
  return {...s,elements:other}
 })
}
export function withConcept(p:Project,key?:Concept):Project{
 if(p.concept===key)return p
 if(!key){
  const {concept,originalLook,...rest}=p
  return {...rest,screens:arrange(p),design:originalLook??p.design}
 }
 const theme=concepts[key],originalLook=p.originalLook??p.design
 return {...p,screens:arrange(p,key),concept:key,originalLook,design:{...originalLook,shape:theme.shape,palette:theme.shape,
   canvas:theme.bg,radius:theme.radius,dark:key==='pulse',accent:theme.color}}
}
