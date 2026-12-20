import type {Project} from '../types'
import {readProject,linkWarnings} from './model'
import {guardProject} from '../edits/locks'

export function coverageLines(p:Project){
 const pages=[...(p.surface==='web'?[]:p.screens),...(p.web?.pages||[])]
 return (p.requirements||[]).map(r=>{
  const ids=r.screenIds||[]
  const matched=pages.filter(s=>ids.includes(s.id)&&!p.planning?.inactive?.includes(s.id))
  const actions=(p.graph||[]).filter(e=>matched.some(s=>s.id===e.owner)&&e.action!=='none'&&e.roles.length&&
   (e.action!=='navigate'||matched.some(s=>s.id===e.owner&&pages.some(t=>t.id===e.target&&!p.planning?.inactive?.includes(t.id)))))
  const state=r.status==='excluded'?'제외':r.status==='pending'?'미결정':!ids.length?'미연결 · 확인 필요':
   !matched.length?'누락':matched.length<ids.length||matched.some(s=>!actions.some(e=>e.owner===s.id))?'일부 반영':'연결 반영 · 기능 확인 필요'
  return '['+state+'] '+r.text+(matched.length?' — '+matched.map(s=>s.name).join(', '):'')+
   (actions.length?' ('+actions.map(e=>e.element+' '+e.action+(e.target?' → '+e.target:'')).join(', ')+')':'')
 })
}

const same=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b)
export function changes(now:Project,old:Project){
 if(now.id!==old.id)return []
 const rows:{label:string;restore:()=>Project}[]=[]
 function add(label:string,build:()=>Project){
  rows.push({label,restore(){
   const result=guardProject(now,build())
   if(result.blocked.length)throw Error(result.blocked.join(', '))
   const next=readProject(result.project)
   const warnings=linkWarnings(next).filter(w=>!linkWarnings(now).includes(w))
   if(next.web?.pages.some(p=>p.sections.some(s=>s.target&&!next.web?.pages.some(t=>t.id===s.target))))
    warnings.push('웹 링크의 도착 페이지를 먼저 연결하세요.')
   if(warnings.length)throw Error(warnings.join(' '))
   return next
  }})
 }
 function compare<T extends {id:string;name:string},U extends {id:string}>(current:T[],previous:T[],items:(s:T)=>U[],replace:(s:T,u:U[])=>T,update:(pages:T[])=>Project){
  for(const s of previous){
   const live=current.find(x=>x.id===s.id)
   if(same(live,s))continue
   const patch=(value:T)=>update(live?current.map(x=>x===live?value:x):[...current,value])
   add(s.name+' · '+(live?'화면 전체':'삭제된 화면'),()=>patch(s))
   if(!live)continue
   for(const u of items(s)){
    const before=items(live).find(x=>x.id===u.id)
    if(same(before,u))continue
    const fields=Object.keys({...before,...u}).filter(k=>!same(Reflect.get(before||{},k),Reflect.get(u,k)))
    const title=Reflect.get(u,'label')||Reflect.get(u,'title')||u.id
    add(s.name+' / '+title+' · '+(before?fields.join(', '):'삭제된 항목'),()=>patch(replace(live,before?items(live).map(x=>x===before?u:x):[...items(live),u])))
   }
  }
 }
 if(now.surface!=='web')compare(now.screens,old.screens,s=>s.elements,(s,elements)=>({...s,elements}),screens=>({...now,screens}))
 if(now.web&&old.web)compare(now.web.pages,old.web.pages,s=>s.sections,(s,sections)=>({...s,sections}),pages=>({...now,web:{...now.web!,pages}}))
 return rows
}
