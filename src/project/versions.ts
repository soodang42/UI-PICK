import type {Project} from '../types'
import {readProject,linkWarnings} from './model'
import {guardProject} from '../edits/locks'

export function coverageLines(p:Project){
 const pages=[...(p.surface==='web'?[]:p.screens),...(p.web?.pages||[])]
 return (p.requirements||[]).map(r=>{
  const ids=[...new Set((r.screenIds||[]).flatMap(id=>{
   if(!p.composed||!p.web||id.startsWith('co-web-'))return [id]
   const web=id==='home'?p.composed.design.variants[p.composed.index].pages.findIndex(s=>s.name==='홈'):Number(id.match(/^co-view-(\d+)$/)?.[1])
   const webId='co-web-'+(web===-1?0:web)
   if(!Number.isInteger(web))return [id]
   return p.surface==='web'?[webId]:[id,webId]
  }))]
  const matched=pages.filter(s=>ids.includes(s.id)&&!p.planning?.inactive?.includes(s.id))
  const actions=(p.graph||[]).filter(e=>{
   const page=matched.find(s=>s.id===e.owner)
   if(!page||e.action==='none'||!e.roles.length)return false
   if(p.composed){
    const label='elements' in page?page.elements.find(x=>x.id===e.element)?.label:
     page.sections.find(x=>x.id===e.element||x.pattern?.id===e.element)?.pattern?.label
    if(label!==r.text)return false
   }
   return e.action!=='navigate'||pages.some(t=>t.id===e.target&&!p.planning?.inactive?.includes(t.id))
  })
  const excluded=r.status==='excluded'||p.planning?.items.some(i=>i.id===r.id&&i.kind==='exclude'&&i.status==='confirmed')
  const source=r.source?({typed:'직접 입력',file:'첨부',answer:'답변',ai:'AI 제안',rule:'기획 규칙'})[r.source]:''
  const state=excluded?'제외':r.status==='pending'?'미결정':!ids.length?'미연결 · 확인 필요':
   !matched.length?'누락':matched.length<ids.length||matched.some(s=>!actions.some(e=>e.owner===s.id))?'일부 반영':'연결 반영 · 기능 확인 필요'
  const title='['+state+'] '+(source?source+' · ':'')+r.text
  if(excluded||r.status==='pending')return title
  return title+(matched.length?' — '+matched.map(s=>('elements' in s?'앱 ':'웹 ')+s.name).join(', '):'')+
   (actions.length?' ('+actions.map(e=>e.element+' '+e.action+(e.target?' → '+(pages.find(t=>t.id===e.target)?.name||e.target):'')).join(', ')+')':'')
 })
}

// JSONB reorders object keys. Preserve array order, including layers and page sections.
const stable=(value:unknown)=>JSON.stringify(value,(_,v)=>v&&typeof v==='object'&&!Array.isArray(v)
 ?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v)
const same=(a:unknown,b:unknown)=>stable(a)===stable(b)
export function changes(now:Project,old:Project){
 if(now.id!==old.id)return []
 const rows:{label:string;restore:()=>Project}[]=[]
 function add(label:string,build:()=>Project){
  rows.push({label,restore(){
   const result=guardProject(now,build())
   if(result.blocked.length)throw Error(result.blocked.join(', '))
   const next=readProject(result.project)
   const warnings=linkWarnings(next).filter(w=>!linkWarnings(now).includes(w))
   const broken=(p:Project)=>p.web?.pages.flatMap(page=>page.sections.filter(s=>s.target&&!p.web?.pages.some(t=>t.id===s.target)).map(s=>s.id+'→'+s.target))||[]
   if(broken(next).some(id=>!broken(now).includes(id)))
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
