import type {Evidence} from './model'
export function validComparisons(value:unknown):value is Record<string,Evidence>{
 const record=(v:any)=>v&&typeof v==='object'&&!Array.isArray(v)
 const text=(v:any)=>typeof v==='string'&&v.length<=1000
 const array=(v:any,test:(x:any)=>boolean)=>Array.isArray(v)&&v.length<=5000&&v.every(test)
 return record(value)&&Object.entries(value as Record<string,any>).length<=5000&&Object.entries(value as Record<string,any>).every(([key,v])=>
  record(v)&&v.screen===key&&text(v.selected)&&array(v.keep,k=>['color','font','radius','layout','motion'].includes(k))&&
  array(v.feedback,f=>record(f)&&text(f.id)&&['layout','density','emphasis','taste','constraints'].includes(f.category)&&typeof f.text==='string'&&(f.candidate===undefined||text(f.candidate)))&&
  array(v.trials,t=>record(t)&&text(t.id)&&text(t.name)&&array(t.events,text)&&Number.isFinite(t.occlusion)&&t.occlusion>=0&&t.occlusion<=100)&&
  array(v.sources,s=>record(s)&&text(s.element)&&text(s.candidate))&&array(v.order,text)&&(v.types===undefined||array(v.types,text)))
}
