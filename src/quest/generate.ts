import type {Planning} from '../planning/types'
import type {El,Project,Screen,WebPage,WebSection} from '../types'
import {briefName} from '../intake/model'
import {nameIdeas} from '../intake/names'

const game=/게임\s*(?:형|식|처럼|같|방식|요소|화|플래너)|미션|퀘스트|경험치|레벨\s*업|성장형|보상|gamif|rpg|quest/i
const routine=/플래너|습관|루틴|할\s*일|투\s*두|체크리스트|일정|계획|목표|일과|과제|하루|매일|공부|미션.*(?:완료|클리어)|todo|planner|habit/i
export function isQuestPlan(plan:Planning){
 if(plan.role==='admin')return false
 const input=plan.items.filter(i=>i.status==='confirmed'&&['feature','purpose','screen'].includes(i.kind)).map(i=>i.text).join(' ')
 const blocked=plan.items.some(i=>(i.status==='confirmed'&&i.kind==='exclude'||i.status==='excluded'&&i.kind!=='exclude')&&game.test(i.text))
 if(plan.manualIntent)return !blocked&&plan.manualIntent==='quest'
 return !blocked&&(game.test(input)&&routine.test(input)||plan.intent==='quest'&&/게임|성장|미션|핀치|finch|키우|레벨|보상/i.test(input))
}
const blocks={
 hero:['progress-bar','오늘의 모험','quest-growth'],
 list:['list','오늘의 미션','quest-create'],
 create:['text-field','새 미션','home'],
 growth:['progress-bar','나의 성장'],
 week:['pro-month','활동 기록'],
 nav:['bottom-navigation','모험 메뉴']
} as const
type Block=keyof typeof blocks
const views:{key:string;title:string;parts:Block[]}[]=[
 {key:'home',title:'오늘',parts:['hero','list','nav']},
 {key:'quest-create',title:'미션 추가',parts:['create','nav']},
 {key:'quest-growth',title:'나의 성장',parts:['growth','nav']},
 {key:'quest-week',title:'활동 기록',parts:['week','nav']}
]
export function isQuestBlock(el?:El){
 const part=el?.tag?.slice(6) as Block
 return !!el?.tag?.startsWith('quest-')&&Object.hasOwn(blocks,part)&&blocks[part][0]===el.type
}
function widget(prefix:string,key:string,part:Block):El{
 const [type,label,to]=blocks[part]
 const id=prefix+'quest-'+part+(part==='nav'?'-'+key.replace('quest-',''):'')
 return {id,type,label,tag:'quest-'+part,action:to?'navigate':'demo',...(to?{target:prefix+to}:{})}
}
// On edits, retain original block ids, locks, positions and user-added controls.
function insertViews<T extends {id:string}>(existing:T[],built:T[],home:string,keep:boolean){
 const replace=new Map(built.map(x=>[x.id,x]))
 const ordered=existing.map(x=>replace.get(x.id)??x)
 const missing=built.filter(x=>!existing.some(a=>a.id===x.id))
 ordered.splice(keep?ordered.length:ordered.findIndex(x=>x.id===home)+1,0,...missing)
 return ordered
}
const distinct=(a:string[])=>[...new Set(a)]
export function withQuest(result:Project,base:Project,regenerate=false):Project{
 const plan=result.planning
 if(!plan||!isQuestPlan(plan))return result
 const a='plan-app-a-',w='plan-web-a-'
 const app=result.surface!=='web',web=result.web
 const auth=new Set(result.routeSettings?.auth),live=new Set<string>()
 const name=regenerate?base.name:briefName(base.idea)|| (plan.blueprint?base.name:nameIdeas('미션 플래너')[0])
 const brand={name,journeyName:name}
 const ids=(prefix:string,key:string)=>{
   const id=prefix+key
   live.add(id)
   if(auth.has(prefix+'home'))auth.add(id)
   return id
 }
 let screens=result.screens
 if(app){
   const home=screens.find(s=>s.id===a+'home')!
   const fresh=views.map(({key,title,parts}):Screen=>{
     const id=ids(a,key),current=screens.find(s=>s.id===id)
     const prior=regenerate&&base.screens.find(s=>s.id===id)
     if(prior&&current&&prior.elements.some(isQuestBlock)){
       const elements=current.elements.filter(el=>prior.elements.some(x=>x.id===el.id)||el.target)
       return {...current,elements}
     }
     const extra=(current?.elements||[]).filter(el=>prior||!['title','detail'].includes(el.type))
     const elements=parts.map(part=>widget(a,key,part))
     elements.splice(-1,0,...extra)
     return {id,name:prior?prior.name:title,roles:home.roles,elements}
   })
   screens=insertViews(screens,fresh,home.id,regenerate)
 }
 let pages=web?.pages||[]
 if(web){
   const home=pages.find(s=>s.id===w+'home')!
   const fresh=views.map(({key,title,parts}):WebPage=>{
     const id=ids(w,key),current=pages.find(s=>s.id===id)
     const prior=regenerate&&base.web?.pages.find(s=>s.id===id)
     if(prior&&current&&prior.sections.some(s=>isQuestBlock(s.pattern))){
       return {...current,sections:current.sections.filter(s=>prior.sections.some(x=>x.id===s.id)||s.target)}
     }
     const sections=parts.map((part):WebSection=>{
       const {target,...el}=widget(w,key,part)
       return {id:el.id+'-section',title:'',body:'',pattern:{...el,action:'demo'},target,kind:'pattern'}
     })
     const extra=(current?.sections||[]).filter(s=>prior||s.target||s.kind==='pattern').map(s=>
       !prior&&s.kind==='hero'?{...s,kind:'cta' as const,title:s.button||'',body:'',button:'열기'}:s)
     sections.splice(-1,0,...extra)
     return {id,name:prior?prior.name:title,roles:home.roles,sections}
   })
   pages=insertViews(pages,fresh,home.id,regenerate)
 }
 const inactive=(plan.inactive||[]).filter(id=>!live.has(id))
 const journey=app?(regenerate?distinct([...(result.journey||[]),...live].filter(id=>screens.some(s=>s.id===id))):
   screens.map(s=>s.id)):undefined
 const names=distinct((app?screens:pages).filter(s=>!inactive.includes(s.id)).map(s=>s.name))
 const config=result.routeSettings
 return {...result,...brand,screens,journey,web:web&&{...web,pages},
   design:!base.taste&&!regenerate&&!/색상|야외|파랑|블루|고대비/.test(base.idea)?
      {...result.design,accent:'#087963',canvas:'#f5faf7',dark:false,shape:'Minimal'}:result.design,
   planning:{...plan,inactive,items:plan.items.map(i=>i.status==='confirmed'&&i.kind!=='exclude'&&(game.test(i.text)||routine.test(i.text))?
     {...i,screenIds:distinct([...i.screenIds,...live])}:i)},
   routeSettings:{auth:[...auth],ends:(config?.ends||[]).filter(id=>!live.has(id)),external:config?.external||[]},
   plan:{...result.plan,name,flow:names,screens:names,
     features:distinct(['미션 추가 및 완료','경험치와 레벨','성장 보상','주간 기록',...result.plan.features]),
     ui:distinct([...Object.values(blocks).map(([type])=>type),...result.plan.ui])}}
}
