import type {El,Project} from '../types'
import {describePattern} from '../library/registry'
import {generated} from '../composed/schema'

export const properties={size:'글자 크기',color:'글자색',bg:'배경색',x:'가로 위치',y:'세로 위치'} as const
export type Property=keyof typeof properties
export type Target={alias:string;id:string;owner:string;name:string;kind:string;locked:boolean;surface:'app'|'web';allowed:Property[];style:El['style']}
export type Edit={target_id:string;property:Property;value:string}
const aliases:Record<string,string>={hero:'pro-cover',button:'primary-button',link:'primary-button',field:'text-field',times:'time-picker'}
export function targets(p:Project,surface:'app'|'web',owner:string):Target[]{
 const rows=surface==='app'?(p.screens.find(s=>s.id===owner)?.elements??[]).map(el=>({el,locked:!!el.locked})):
  (p.web?.pages.find(s=>s.id===owner)?.sections??[]).flatMap(s=>s.pattern?[{el:s.pattern,locked:!!s.locked||!!s.pattern.locked}]:[])
 return rows.slice(0,20).map(({el,locked},i)=>({alias:'target-'+i,id:el.id,owner,name:el.label||el.type,
  kind:describePattern(el.type)?el.type:aliases[el.type]||'card',locked,surface,style:el.style,
  allowed:surface==='app'?['size','color','bg','x','y']:generated(el)?['size','color','bg']:['color']}))
}
export const stamp=(p:Project)=>JSON.stringify([p.id,p.revision,p.design,p.taste,p.rules,p.screens,p.web,p.roles])
export function validEdits(value:unknown,scope:Target[],allowed:Property[],text:string):value is Edit[]{
 if(!Array.isArray(value)||value.length<1||value.length>10)return false
 const seen=new Set<string>()
 return value.every(e=>{
  if(!e||typeof e!=='object'||typeof e.target_id!=='string'||typeof e.value!=='string'||!Object.hasOwn(properties,e.property))return false
  const target=scope.find(t=>t.alias===e.target_id)
  const key=e.target_id+'/'+e.property
  if(!target||target.locked||!allowed.includes(e.property)||!target.allowed.includes(e.property)||seen.has(key))return false
  seen.add(key)
  if(e.property==='color'||e.property==='bg'){
   const label=e.property==='color'?'(?:글자|폰트|텍스트|문구)\\s*색':'배경\\s*색?'
   return /^#[a-f\d]{6}$/i.test(e.value)&&new RegExp(label+'[^#\\n]{0,16}'+e.value+'(?![a-f\\d])','i').test(text)
  }
  const labels={size:'글자|폰트|텍스트',x:'가로|x좌표',y:'세로|y좌표'}
  const n=Number(e.value),low=e.property==='size'?8:-130,high=e.property==='size'?120:130
  return /^-?\d{1,4}$/.test(e.value)&&n>=low&&n<=high&&new RegExp('(?:'+labels[e.property as keyof typeof labels]+')[^\\d\\n#-]{0,14}'+e.value+'\\s*(?:px|픽셀)','i').test(text)
 })
}
export function applyEdits(p:Project,snapshot:string,scope:Target[],allowed:Property[],text:string,edits:Edit[]):Project|undefined{
 if(stamp(p)!==snapshot||!validEdits(edits,scope,allowed,text))return
 // Resolve every identity and lock again against the current document.
 if(scope.some(t=>{const current=targets(p,t.surface,t.owner).find(e=>e.id===t.id);return !current||current.locked}))return
 const patch=(el:El,surface:Target['surface'],owner:string)=>{
  const target=scope.find(t=>t.id===el.id&&t.owner===owner&&t.surface===surface)
  const changes=edits.filter(e=>e.target_id===target?.alias)
  return changes.length?{...el,style:{...el.style,...Object.fromEntries(changes.map(e=>[e.property,['color','bg'].includes(e.property)?e.value:Number(e.value)]))}}:el
 }
 return {...p,screens:p.screens.map(s=>({...s,elements:s.elements.map(e=>patch(e,'app',s.id))})),
  web:p.web&&{...p.web,pages:p.web.pages.map(s=>({...s,sections:s.sections.map(section=>section.pattern?{...section,pattern:patch(section.pattern,'web',s.id)}:section)}))}}
}
export function copyEdited(p:Project):Project{
 const next=structuredClone(p)
 next.id=crypto.randomUUID();next.name=p.name+' · 수정본';next.plan.name=next.name;next.history=[];next.revision=1;next.updated=Date.now();next.report=undefined
 return next
}
