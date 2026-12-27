import type {El,LockProperty,Project} from '../types'

export const lockNames:Record<LockProperty,string>={position:'위치',size:'크기',color:'색상',font:'글꼴',spacing:'여백',action:'동작',motion:'애니메이션'}
export const lockFields:Record<LockProperty,(keyof NonNullable<El['style']>)[]>={position:['x','y','align'],size:['width','height','boxH','scale','size'],color:['color','bg','radius','shadow','icon'],font:['font','size','weight','tracking'],spacing:['pad'],action:[],motion:['motion','speed','entrySpeed','pressEffect','pressSpeed','exitEffect','exitSpeed']}
export function propertyLocked(el:El,key:string){
 return !!el.locked||Object.entries(lockFields).some(([group,fields])=>el.locks?.[group as LockProperty]&&(fields as string[]).includes(key))||key==='action'&&(!!el.locks?.action||!!el.overlay&&!!el.locks?.motion)
}
// A single boundary for direct edits, group transforms, replacement and AI.
// Only the dedicated lock controls may change lock metadata.
export function guardProject(before:Project,proposed:Project,unlock=false):{project:Project;blocked:string[]}{
 const blocked:string[]=[]
 const same=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b)
 function element(old:El,next:El):El{
  const locks=unlock?next.locks:old.locks,locked=unlock?next.locked:old.locked
  if(!old.locked&&!locked&&!Object.values(locks??{}).some(Boolean)&&!Object.values(old.locks??{}).some(Boolean))return !unlock&&(next.locks!==old.locks||next.locked!==old.locked)?{...next,locks:old.locks,locked:old.locked,frozen:old.frozen}:next
  if(old.locked&&!(unlock&&!next.locked)){
   if(!same(old,next))blocked.push(old.label+' · 요소 전체 잠금')
   return unlock?{...old,locks,locked}:old
  }
  let result={...next,locks,locked,style:{...next.style}}
  for(const key of Object.keys(lockNames) as LockProperty[]){
   if(!old.locks?.[key])continue
   for(const field of lockFields[key]){
    if(!same(old.style?.[field],next.style?.[field]))blocked.push(old.label+' · '+lockNames[key]+' 잠금')
    delete result.style[field]
    if(old.style?.[field]!==undefined)Object.assign(result.style,{[field]:old.style[field]})
   }
   if(result.platformStyle||old.platformStyle)for(const os of ['iOS','Android'] as const){
    const value:NonNullable<El['style']>={...result.platformStyle?.[os]}
    for(const field of lockFields[key]){delete value[field];if(old.platformStyle?.[os]?.[field]!==undefined)Object.assign(value,{[field]:old.platformStyle[os]![field]})}
    result.platformStyle={...result.platformStyle,[os]:value}
   }
   if(key==='position'){result.zone=old.zone;result.placement=old.placement}
   const overlayFields:Partial<Record<LockProperty,(keyof NonNullable<El['overlay']>)[]>>={position:['placement'],color:['variant','radius','shade'],motion:['motion','direction','duration','easing','exitDirection','exitDuration','exitEasing']}
   if(overlayFields[key]&&old.overlay){
    result.overlay={...result.overlay,type:old.overlay.type}
    for(const field of overlayFields[key]!){delete result.overlay[field];if(old.overlay[field]!==undefined)Object.assign(result.overlay,{[field]:old.overlay[field]})}
   }
   // Replacing a component or its children can bypass any visual/behavior lock.
   for(const field of ['type','variant','block','parts'] as const){
    if(!same(old[field],next[field]))blocked.push(old.label+' · 잠금과 충돌하는 구조 교체')
    Object.assign(result,{[field]:old[field]})
   }
   if(key==='action')Object.assign(result,{action:old.action,target:old.target,navigationOnly:old.navigationOnly,overlay:old.overlay,tag:old.tag})
  }
  if(locked||locks&&Object.values(locks).some(Boolean))result.frozen=old.frozen??{design:structuredClone(before.design),taste:before.taste&&structuredClone(before.taste)}
  else delete result.frozen
  return result
 }
 function elements(old:El[],next:El[]){
  let rows=next.map(e=>{const source=old.find(x=>x.id===e.id);return source?element(source,e):e})
  const fixedGroups=new Set(old.filter(e=>e.group&&(e.locked||e.locks?.position)).map(e=>e.group))
  rows=rows.map(e=>{
   const source=old.find(x=>x.id===e.id)
   if(!source?.group||!fixedGroups.has(source.group)||same([source.style?.x,source.style?.y],[e.style?.x,e.style?.y]))return e
   blocked.push(source.label+' · 그룹 안에 위치 잠금이 있어 이동 보류')
   return {...e,style:{...e.style,x:source.style?.x,y:source.style?.y}}
  })
  for(const [i,e] of old.entries())if(e.locked||Object.values(e.locks??{}).some(Boolean)){
   if(!rows.some(x=>x.id===e.id)){rows.splice(i,0,e);blocked.push(e.label+' · 잠긴 요소 삭제 차단')}
   if(e.locked||e.locks?.position){const current=rows.find(x=>x.id===e.id)!;rows=rows.filter(x=>x.id!==e.id);rows.splice(i,0,current)}
  }
  return rows
 }
 const screens=proposed.screens.map(s=>{const old=before.screens.find(x=>x.id===s.id);return old?{...s,elements:elements(old.elements,s.elements)}:s})
 for(const s of before.screens)if(!screens.some(x=>x.id===s.id)&&s.elements.some(e=>e.locked||Object.values(e.locks??{}).some(Boolean))){screens.push(s);blocked.push(s.name+' · 잠긴 요소가 있는 화면 삭제 차단')}
 const web=proposed.web&&{...proposed.web,pages:proposed.web.pages.map(page=>{
  const old=before.web?.pages.find(x=>x.id===page.id)
  if(!old)return page
  let sections=page.sections.map(s=>{
   const source=old.sections.find(x=>x.id===s.id)
   if(!source)return s
   if(source.locked&&!(unlock&&!s.locked))return {...source,locked:unlock?s.locked:source.locked}
   const pattern=source.pattern&&s.pattern?element(source.pattern,s.pattern):source.pattern&&(source.pattern.locked||Object.values(source.pattern.locks??{}).some(Boolean))?source.pattern:s.pattern
   const locked=unlock?s.locked:source.locked
   return {...s,...(source.locked!==undefined||s.locked!==undefined?{locked,frozen:locked?source.frozen??{design:structuredClone(before.design),taste:before.taste&&structuredClone(before.taste)}:undefined}:{}),...(pattern!==undefined?{pattern}:{}),...(source.pattern?.locks?.action?{target:source.target,button:source.button}:{})}
  })
  for(const [i,s] of old.sections.entries())if(s.locked||s.pattern?.locked||Object.values(s.pattern?.locks??{}).some(Boolean)){
   if(!sections.some(x=>x.id===s.id)){sections.splice(i,0,s);blocked.push(s.title+' · 잠긴 섹션 삭제 차단')}
   if(s.locked||s.pattern?.locks?.position){const row=sections.find(x=>x.id===s.id)!;sections=sections.filter(x=>x.id!==s.id);sections.splice(i,0,row)}
  }
  return {...page,sections}
 })}
 if(web)for(const page of before.web?.pages??[])if(!web.pages.some(x=>x.id===page.id)&&page.sections.some(s=>s.locked||s.pattern?.locked||Object.values(s.pattern?.locks??{}).some(Boolean))){web.pages.push(page);blocked.push(page.name+' · 잠긴 페이지 삭제 차단')}
 const lockedCancel=before.screens.some(s=>s.elements.some(e=>e.action==='cancel'&&(e.locked||e.locks?.action)))
 if(lockedCancel&&before.ux!==proposed.ux)blocked.push('취소 동작 잠금 · 확인 방식 변경 보류')
 return {project:{...proposed,screens,web,ux:lockedCancel?before.ux:proposed.ux},blocked:[...new Set(blocked)]}
}
// Freeze inherited values as well as explicit overrides when a global theme changes.
export function elementProject(p:Project,e:El):Project{
 if(!e.frozen)return p
 if(e.locked)return {...p,design:e.frozen.design,taste:e.frozen.taste}
 if(!e.locks)return p
 const design={...p.design},taste=p.taste&&{...p.taste},old=e.frozen
 if(e.locks.color){for(const key of ['accent','canvas','dark','palette','radius','shape'] as const)Object.assign(design,{[key]:old.design[key]});if(taste&&old.taste){taste.color=old.taste.color;taste.radius=old.taste.radius}}
 if(e.locks.font){design.font=old.design.font;if(taste&&old.taste){taste.font=old.taste.font;taste.large=old.taste.large}}
 if(e.locks.spacing&&taste&&old.taste)taste.spacing=old.taste.spacing
 if(e.locks.motion&&taste&&old.taste)taste.motion=old.taste.motion
 return {...p,design,taste}
}
