import type {El} from '../types'
export function duplicateSelection(elements:El[],selected:string[],id:()=>string):El[]{
 const groups=new Map<string,string>()
 const copies=elements.filter(el=>selected.includes(el.id)&&!el.locked).map(el=>{
  if(el.group&&!groups.has(el.group))groups.set(el.group,id())
  return {...structuredClone(el),id:id(),group:el.group?groups.get(el.group):undefined}
 })
 return [...elements,...copies]
}
