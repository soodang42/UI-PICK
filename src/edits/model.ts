import type {El,Project} from '../types'
import {describePattern} from '../library/registry'
import {generated} from '../composed/schema'
import {propertyLocked,guardProject} from './locks'
import {canAct} from '../sim/engine'
import {isButton} from '../triggers'
import {deviceElement,writeElement} from './platform'

export const properties={size:'글자 크기',color:'글자색',bg:'배경색',x:'가로 위치',y:'세로 위치',font:'글꼴',pad:'여백',radius:'모서리',motion:'애니메이션',action:'클릭 동작'} as const
export type Property=keyof typeof properties
export type Target={alias:string;id:string;owner:string;name:string;kind:string;locked:boolean;surface:'app'|'web';allowed:Property[];style:El['style'];action?:El['action'];target?:string}
export type Edit={target_id:string;property:Property;value:string}
const aliases:Record<string,string>={hero:'pro-cover',button:'primary-button',link:'primary-button',field:'text-field',times:'time-picker'}
export function targets(p:Project,surface:'app'|'web',owner:string):Target[]{
 const rows=surface==='app'?(p.screens.find(s=>s.id===owner)?.elements??[]).map(el=>({el,locked:!!el.locked})):
  (p.web?.pages.find(s=>s.id===owner)?.sections??[]).flatMap(s=>s.pattern?[{el:s.pattern,locked:!!s.locked||!!s.pattern.locked}]:[])
 return rows.slice(0,20).map(({el,locked},i)=>({alias:'target-'+i,id:el.id,owner,name:el.label||el.type,
  kind:describePattern(el.type)?el.type:aliases[el.type]||'card',locked,surface,style:surface==='app'&&p.layoutScope==='device'?deviceElement(el,p.device).style:el.style,action:el.action,target:el.target,
  allowed:((surface==='app'?['size','color','bg','x','y','font','pad','radius','motion',...(isButton(el)||generated(el)?.kind==='button'?['action']:[])]:generated(el)?['size','color','bg','font','pad','radius','motion']:['color','font','pad','radius','motion']) as Property[]).filter(k=>!propertyLocked(el,k))}))
}
export const stamp=(p:Project)=>JSON.stringify([p.id,p.revision,p.design,p.taste,p.rules,p.screens,p.web,p.roles,p.device,p.targets,p.layoutScope,p.requirements,p.planning])
export function relatedOwners(p:Project,surface:'app'|'web',owner:string){
 const rows=surface==='app'?p.screens:p.web?.pages??[]
 const root=rows.find(s=>s.id===owner),roles=root?.roles??p.roles.map(r=>r.id)
 const requirements=p.requirements?.filter(r=>r.screenIds?.includes(owner))??[]
 const connected=new Set([owner,...requirements.flatMap(r=>r.screenIds??[])])
 for(let changed=true;changed;){changed=false;for(const edge of p.graph??[])if(edge.target&&(connected.has(edge.owner)||connected.has(edge.target))){for(const id of [edge.owner,edge.target])if(!connected.has(id)){connected.add(id);changed=true}}}
 return rows.map(s=>({id:s.id,name:s.name,permitted:roles.every(r=>(s.roles??p.roles.map(r=>r.id)).includes(r)),reason:s.id===owner?'현재 화면':requirements.some(r=>r.screenIds?.includes(s.id))?'같은 요구사항에 연결':connected.has(s.id)?'입력·동작 경로에 연결':'별도 화면'}))
}
export function scopedTargets(p:Project,surface:'app'|'web',owners:string[]):Target[]{
 return owners.flatMap(owner=>targets(p,surface,owner)).map((t,i)=>({...t,alias:'target-'+i}))
}
export function validEdits(value:unknown,scope:Target[],allowed:Property[],text:string):value is Edit[]{
 if(!Array.isArray(value)||value.length<1||value.length>10)return false
 const seen=new Set<string>()
 return value.every(e=>{
  if(!e||typeof e!=='object'||Object.keys(e).sort().join(',')!=='property,target_id,value'||typeof e.target_id!=='string'||typeof e.value!=='string'||!Object.hasOwn(properties,e.property))return false
  const target=scope.find(t=>t.alias===e.target_id)
  const key=e.target_id+'/'+e.property
  if(!target||target.locked||!allowed.includes(e.property)||!target.allowed.includes(e.property)||seen.has(key))return false
  seen.add(key)
  if(e.property==='font')return ['Pretendard','Arial','Georgia','monospace','Malgun Gothic','Batang','Gungsuh'].includes(e.value)&&new RegExp('(?:글꼴|폰트|서체)[^,\n]{0,12}'+e.value+'(?![A-Za-z])','i').test(text)
  if(e.property==='motion')return ['없음','페이드','슬라이드','확대','바운스'].includes(e.value)&&new RegExp('(?:애니메이션|모션|움직임)[^,\n]{0,12}'+e.value).test(text)
  if(e.property==='action')return ['none','navigate','notify','request','cancel','approve','reject'].includes(e.value)&&new RegExp('(?:동작|action)\\s*(?:을|를|:)?\\s*'+e.value+'(?![a-z])','i').test(text)
  if(e.property==='color'||e.property==='bg'){
   const label=e.property==='color'?'(?:글자|폰트|텍스트|문구)\\s*색':'배경\\s*색?'
   return /^#[a-f\d]{6}$/i.test(e.value)&&new RegExp(label+'[^#\\n]{0,16}'+e.value+'(?![a-f\\d])','i').test(text)
  }
  const labels={size:'글자|폰트|텍스트',x:'가로|x좌표',y:'세로|y좌표',pad:'여백|간격',radius:'모서리|둥글기'}
  const n=Number(e.value),low=e.property==='size'?8:['pad','radius'].includes(e.property)?0:-130,high=e.property==='size'?120:['pad','radius'].includes(e.property)?100:130
  return /^-?\d{1,4}$/.test(e.value)&&n>=low&&n<=high&&new RegExp('(?:'+labels[e.property as keyof typeof labels]+')[^\\d\\n#-]{0,14}'+e.value+'\\s*(?:px|픽셀)','i').test(text)
 })
}
export function applyEdits(p:Project,snapshot:string,scope:Target[],allowed:Property[],text:string,edits:Edit[]):Project|undefined{
 if(stamp(p)!==snapshot||!validEdits(edits,scope,allowed,text))return
 // Resolve every identity and lock again against the current document.
 if(scope.some(t=>{const current=targets(p,t.surface,t.owner).find(e=>e.id===t.id);return !current||current.locked||edits.some(e=>e.target_id===t.alias&&!current.allowed.includes(e.property))}))return
 for(const edit of edits)if(edit.property==='action'){
  const t=scope.find(t=>t.alias===edit.target_id)!,screen=p.screens.find(s=>s.id===t.owner)
  if(t.surface!=='app'||!screen?.roles.every(r=>canAct(r,edit.value as El['action'])))return
  if(edit.value==='navigate'&&(!t.target||!p.screens.some(s=>s.id===t.target&&screen.roles.every(r=>s.roles.includes(r)))))return
 }
 const patch=(el:El,surface:Target['surface'],owner:string)=>{
  const target=scope.find(t=>t.id===el.id&&t.owner===owner&&t.surface===surface)
  const changes=edits.filter(e=>e.target_id===target?.alias)
  const action=changes.find(e=>e.property==='action')
  const styles=changes.filter(e=>e.property!=='action')
  if(!changes.length)return el
  const previous=surface==='app'&&p.layoutScope==='device'?deviceElement(el,p.device):el
  const next={...el,...(action?{action:action.value as El['action'],overlay:['none','navigate'].includes(action.value)?undefined:el.overlay}:{}),style:{...previous.style,...Object.fromEntries(styles.map(e=>[e.property,['color','bg','font','motion'].includes(e.property)?e.value:Number(e.value)]))}}
  return writeElement(el,next,p.device,surface==='app'&&p.layoutScope==='device')
 }
 return guardProject(p,{...p,screens:p.screens.map(s=>({...s,elements:s.elements.map(e=>patch(e,'app',s.id))})),
  web:p.web&&{...p.web,pages:p.web.pages.map(s=>({...s,sections:s.sections.map(section=>section.pattern?{...section,pattern:patch(section.pattern,'web',s.id)}:section)}))}}).project
}
export function copyEdited(p:Project):Project{
 const next=structuredClone(p)
 next.id=crypto.randomUUID();next.name=p.name+' · 수정본';next.plan.name=next.name;next.history=[];next.revision=1;next.updated=Date.now();next.report=undefined
 return next
}
