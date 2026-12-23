import type {El,Project,Screen} from '../types'
import {parseBrief} from '../brief/parse'
import {describePattern} from '../library/registry'
import {isButton} from '../triggers'
import type {Pattern} from '../library/catalog'
import {pattern as generatedPattern} from '../composed/schema'
import {guardProject} from '../edits/locks'

export const categories={layout:'배치',density:'정보량',emphasis:'강조',taste:'취향',constraints:'제약'} as const
export type Category=keyof typeof categories
export type Keep='color'|'font'|'radius'|'layout'|'motion'
export const keepNames:Record<Keep,string>={color:'색',font:'글꼴',radius:'모서리',layout:'배치',motion:'움직임'}
export type Feedback={id:string;category:Category;text:string;candidate?:string}
export type Observation={id:string;name:string;events:string[];occlusion:number}
export type Evidence={screen:string;selected:string;feedback:Feedback[];keep:Keep[];trials:Observation[];sources:{element:string;candidate:string}[];order:string[];types?:string[]}
export type Draft={id:string;name:string;reason:string;project:Project}
export function structuralKey(project:Project,sid?:string){
 const screens=sid?project.screens.filter(s=>s.id===sid):project.screens
 return JSON.stringify([project.composed?.design.variants[project.composed.index]?.nav,screens.map(s=>s.elements.map(e=>[e.type,e.variant,e.block?.kind,e.block?.span,e.zone,
  e.block?.kind==='layout'?e.block.items.map(line=>{
   const [depth,type,,attrs]=line.split('|')
   return [depth,type,attrs?.match(/(?:^| )(?:shape|cols|finish)=\w+/)?.[0]?.trim()]
  }):undefined,
  ...['x','y','pad','width','height','boxH','scale','align'].map(k=>e.style?.[k as keyof NonNullable<El['style']>])
 ]))])
}
export function evidenceFor(p:Project,sid:string|undefined){return sid&&p.comparisons&&Object.hasOwn(p.comparisons,sid)?p.comparisons[sid]:undefined}
const copy=<T,>(v:T):T=>structuredClone(v)

export function interpret(text:string):Category[]{
 const tests:Record<Category,RegExp>={layout:/배치|위치|순서|위쪽|아래|가로|세로|목록|격자/,density:/정보량|복잡|빽빽|여백|간격|간결|촘촘/,emphasis:/강조|눈에|주요|버튼.*크|대비/,taste:/색|폰트|글꼴|모서리|둥글|각지|차분|취향|다크/,constraints:/제약|복구|되돌|실수|한 손|안드로이드|Android|iOS|필수|권한/}
 return (Object.keys(tests) as Category[]).filter(k=>tests[k].test(text))
}
export function requestedKeep(text:string):Keep[]{
 const words:Record<Keep,string>={color:'색|컬러|브랜드',font:'글꼴|폰트|서체',radius:'모서리|둥글기',layout:'배치|위치|순서',motion:'움직임|모션|애니메이션'}
 return (Object.keys(words) as Keep[]).filter(k=>new RegExp('(?:'+words[k]+')[^,.\\n]{0,15}(?:유지|그대로|보존)').test(text))
}
export function preserve(base:Project,draft:Project,sid:string,keep:Keep[]=[]):Project{
 const original=base.screens.find(s=>s.id===sid)!
 const proposed=draft.screens.find(s=>s.id===sid)??original
 const safe=(e:El):El=>{
  const old=original.elements.find(x=>x.id===e.id)
  if(!old)return e
  if(old.locked)return copy(old)
  // Screen variants can share an ID while changing what its button does.
  const next={...e,label:old.label,action:old.action,target:old.target,tag:old.tag,locked:old.locked,group:old.group,zone:old.zone,
   block:old.block?{...old.block,...e.block,items:old.block.items,label:old.block.label}:e.block}
  next.style={...e.style}
  for(const key of keep){
   const fields:Record<Keep,(keyof NonNullable<El['style']>)[]>={color:['bg','color'],font:['font','size','weight'],radius:['radius'],layout:['x','y','pad','width','height','boxH','align'],motion:['motion','speed','entrySpeed','pressEffect','pressSpeed','exitEffect','exitSpeed']}
   for(const field of fields[key]){delete next.style[field];if(old.style?.[field]!==undefined)Object.assign(next.style,{[field]:old.style[field]})}
  }
  if(keep.includes('layout')){next.type=old.type;next.variant=old.variant;next.parts=copy(old.parts)}
  return next
 }
 let elements=proposed.elements.map(safe)
 // Required controls and locked elements cannot disappear in a generated draft.
 for(const old of original.elements)if(!elements.some(e=>e.id===old.id))elements.push(copy(old))
 if(keep.includes('layout'))elements=original.elements.map(old=>elements.find(e=>e.id===old.id)!)
 // A locked element keeps both its properties and its position in the sequence.
 for(const [i,old] of original.elements.entries())if(old.locked){elements=elements.filter(e=>e.id!==old.id);elements.splice(i,0,copy(old))}
 const design={...draft.design}
 if(keep.includes('color'))Object.assign(design,{accent:base.design.accent,canvas:base.design.canvas,dark:base.design.dark,palette:base.design.palette})
 if(keep.includes('font'))design.font=base.design.font
 if(keep.includes('radius'))design.radius=base.design.radius
 const taste=draft.taste?{...draft.taste}:base.taste
 if(taste&&base.taste){
  if(keep.includes('color'))taste.color=base.taste.color
  if(keep.includes('font')){taste.font=base.taste.font;taste.large=base.taste.large}
  if(keep.includes('radius'))taste.radius=base.taste.radius
  if(keep.includes('layout')){taste.structure=base.taste.structure;taste.spacing=base.taste.spacing}
  if(keep.includes('motion'))taste.motion=base.taste.motion
 }
 return guardProject(base,{...base,design,taste,screens:base.screens.map(s=>s.id===sid?{...s,elements}:s)}).project
}
export function refine(base:Project,draft:Project,sid:string,feedback:Feedback[],keep:Keep[]):Project{
 if(!feedback.length&&base===draft)return base
 // Each comparison shares a potentially large generated design. Only the
 // changed screen, styles and taste are rebuilt below.
 const next={...draft}
 const text=feedback.map(f=>f.text).join(' '),brief=parseBrief(text)
 const has=(c:Category)=>feedback.some(f=>f.category===c)
 if(has('taste'))next.design={...next.design,...(brief.color?{accent:brief.color}:{}),...(brief.font?{font:brief.font}:{}),...(brief.radius!==undefined?{radius:brief.radius}:{}),...(brief.dark!==undefined?{dark:brief.dark}:{})}
 next.screens=next.screens.map(s=>{
  if(s.id!==sid)return s
  let elements=s.elements.map(e=>{
   if(e.locked)return e
   const style={...e.style}
   if(has('density'))style.pad=/촘촘|정보.*많|밀도.*높/.test(text)?6:18
   if(has('emphasis')&&isButton(e)){style.pad=20;style.weight=750;style.bg=next.design.accent}
   if(has('constraints')&&/움직임|모션/.test(text))style.motion='없음'
   return {...e,style}
  })
  if(has('layout')&&!keep.includes('layout')){
   const movable=elements.filter(e=>!e.locked)
   if(/버튼|아래|하단/.test(text))movable.sort((a,b)=>Number(isButton(a))-Number(isButton(b)))
   else movable.reverse()
   let index=0
   elements=elements.map(e=>e.locked?e:movable[index++])
  }
  return {...s,elements}
 })
 if(base.taste){
  next.taste={...base.taste,...(has('density')?{spacing:/촘촘|정보.*많/.test(text)?6:22}:{}),
   ...(!keep.includes('color')&&brief.color?{color:brief.color}:{}),...(!keep.includes('radius')&&brief.radius!==undefined?{radius:brief.radius}:{}),
   ...(!keep.includes('font')&&brief.font?{font:brief.font}:{})}
 }
 return preserve(base,next,sid,keep)
}
export function issues(base:Project,next:Project,sid:string):string[]{
 const screen=next.screens.find(s=>s.id===sid)
 if(!screen)return ['대상 화면이 없어요.']
 const result:string[]=[],seen=new Set<string>()
 for(const el of screen.elements){
  if(seen.has(el.id))result.push(el.label+' · 중복 요소를 선택해 해소해 주세요.')
  seen.add(el.id)
  if(el.action==='navigate'&&el.target&&!next.screens.some(s=>s.id===el.target))result.push(el.label+' · 이동 대상이 없어요.')
  if(!base.rules.reversible&&(el.type==='snackbar'||el.overlay?.type==='snackbar'))result.push(el.label+' · 복구할 수 없어 실행 취소 안내를 적용할 수 없어요.')
  const old=base.screens.find(s=>s.id===sid)?.elements.find(e=>e.id===el.id)
  if(old?.block&&(el.block?.kind!==old.block.kind||el.type!==generatedPattern[old.block.kind]))result.push(el.label+' · 입력·상태 종류가 달라요. 원래 기능을 선택해 주세요.')
 }
 return [...new Set(result)]
}
export function rankDrafts(drafts:Draft[],feedback:Feedback[],trials:Observation[],previous?:Evidence){
 const rejects=new Map<string,number>(),usage=new Map(trials.map(t=>[t.id,t.events.length]))
 for(const f of feedback)if(f.candidate)rejects.set(f.candidate,(rejects.get(f.candidate)??0)+1)
 return drafts.map((draft,index)=>{
  const rejected=rejects.get(draft.id)??0
  const executed=usage.get(draft.id)??0
  const past=previous?.selected===draft.id?1:0
  const score=-rejected*10+Math.min(executed,5)*.1+past
  return {...draft,index,score,explanation:[draft.reason,rejected?'이 시안에 대한 거절 '+rejected+'건 반영':'',executed?'직접 조작 '+executed+'회 확인':'',past?'이 화면에서 이전에 선택한 시안':''].filter(Boolean).join(' · ')}
 }).sort((a,b)=>b.score-a.score||a.index-b.index)
}
export function rankPatterns(p:Project,screen:Pick<Screen,'id'>|undefined,rows:Pattern[]){
 const previous=evidenceFor(p,screen?.id)
 return rows.filter(it=>(p.rules.reversible||it.id!=='snackbar')&&!!describePattern(it.id)).map((it,index)=>{
  const selected=previous?.types?.includes(it.id)?2:0
  const rejected=previous?.feedback.filter(f=>f.candidate===it.id||f.candidate?.startsWith('related-'+it.id+'-')).length??0
  const executed=Math.min(previous?.trials.find(t=>t.id===it.id)?.events.length??0,5)/10
  return {it,index,score:selected-rejected*10+executed}
 }).sort((a,b)=>b.score-a.score||a.index-b.index).map(v=>v.it)
}
export function recommendationContext(p:Project,sid:string|undefined){
 const previous=evidenceFor(p,sid)
 const constraints=['기기 '+(p.targets?.join('·')||p.device||'미지정'),'복구 '+(p.rules.reversible?'가능':'불가'),'정원 '+p.rules.capacity,
  p.rules.approval?'승인 필수':'즉시 처리']
 if(!previous)return constraints.join(' · ')
 return [...constraints,'이 화면의 이전 선택: '+previous.selected,
  '유지: '+previous.keep.map(k=>keepNames[k]).join('·'),
  ...previous.feedback.map(f=>categories[f.category]+': '+f.text),
  ...previous.trials.filter(t=>t.events.length).map(t=>'체험 '+t.id+': 조작 '+t.events.length+'회')].join('\n')
}
export function mix(base:Project,sid:string,drafts:Draft[],chosen:Record<string,string>,theme:string):Project{
 const primary=drafts.find(d=>d.id===theme)?.project??base
 const original=base.screens.find(s=>s.id===sid)!
 const order=primary.screens.find(s=>s.id===sid)?.elements??original.elements
 const elements=order.map(el=>{
  const old=original.elements.find(e=>e.id===el.id)
  if(old?.locked)return old
  const source=drafts.find(d=>d.id===chosen[el.id])?.project.screens.find(s=>s.id===sid)?.elements.find(e=>e.id===el.id)
  return {...(source??el),style:{...(source??el).style,pad:primary.taste?.spacing??12}}
 })
 return preserve(base,{...primary,screens:base.screens.map(s=>s.id===sid?{...s,elements}:s)},sid)
}
export type Recipe={name:string;elements:{type:string;variant?:string;style?:El['style'];action:El['action']}[]}
export function validRecipe(value:unknown):value is Recipe{
 if(!value||typeof value!=='object')return false
 const {name,elements}=value as Recipe
 const numbers=new Set('x y speed scale boxH tracking width height size weight pad radius'.split(' '))
 const strings=new Set('color bg font icon align motion'.split(' '))
 return typeof name==='string'&&name.length<=100&&Array.isArray(elements)&&elements.length<=500&&elements.every(e=>
  e&&typeof e.type==='string'&&e.type.length<=100&&['request','approve','reject','cancel','navigate','none','demo','notify'].includes(e.action)&&
  (e.variant===undefined||typeof e.variant==='string'&&e.variant.length<=100)&&
  (e.style===undefined||e.style&&typeof e.style==='object'&&!Array.isArray(e.style)&&Object.entries(e.style).every(([k,v])=>
   v===undefined||numbers.has(k)&&typeof v==='number'&&Number.isFinite(v)&&Math.abs(v)<=2000||strings.has(k)&&typeof v==='string'&&v.length<=100&&(!['color','bg'].includes(k)||/^#[0-9a-f]{6}$/i.test(v))||k==='shadow'&&typeof v==='boolean')))
}
export function recipe(p:Project,sid:string):Recipe{return {name:p.name,elements:p.screens.find(s=>s.id===sid)!.elements.map(({type,variant,style,action})=>({type,variant,style,action}))}}
export function reuse(base:Project,sid:string,saved:Recipe):Project{
 if(!validRecipe(saved))return base
 const original=base.screens.find(s=>s.id===sid)!
 const used=new Set<number>()
 const elements=original.elements.map(e=>{
  if(e.locked)return e
  const index=saved.elements.findIndex((r,i)=>!used.has(i)&&r.action===e.action&&(r.type===e.type||!e.block&&describePattern(e.type)?.alternatives.includes(r.type)))
  if(index<0)return e
  used.add(index)
  const r=saved.elements[index]
  return {...e,type:r.type,variant:r.variant,style:copy(r.style)}
 })
 return {...base,screens:base.screens.map(s=>s.id===sid?{...s,elements}:s)}
}
export type Rect={x:number;y:number;width:number;height:number}
export function overlap(a:Rect,b:Rect){return Math.max(0,Math.min(a.x+a.width,b.x+b.width)-Math.max(a.x,b.x))*Math.max(0,Math.min(a.y+a.height,b.y+b.height)-Math.max(a.y,b.y))}
// Union of clipped overlay rectangles: overlapping dialogs must not count twice.
export function occlusion(frame:Rect,panels:Rect[]):number{
 const clipped=panels.map(p=>({x:Math.max(frame.x,p.x),y:Math.max(frame.y,p.y),width:Math.max(0,Math.min(frame.x+frame.width,p.x+p.width)-Math.max(frame.x,p.x)),height:Math.max(0,Math.min(frame.y+frame.height,p.y+p.height)-Math.max(frame.y,p.y))})).filter(p=>p.width&&p.height)
 const xs=[...new Set(clipped.flatMap(p=>[p.x,p.x+p.width]))].sort((a,b)=>a-b)
 let area=0
 for(let i=1;i<xs.length;i++){
  const intervals=clipped.filter(p=>p.x<xs[i]&&p.x+p.width>xs[i-1]).map(p=>[p.y,p.y+p.height]).sort((a,b)=>a[0]-b[0])
  let end=-Infinity
  for(const [lo,hi] of intervals){area+=(xs[i]-xs[i-1])*Math.max(0,hi-Math.max(lo,end));end=Math.max(end,hi)}
 }
 return frame.width*frame.height?Math.round(area/(frame.width*frame.height)*100):0
}
