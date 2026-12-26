import type {El,Project} from '../types'
import {generated} from './schema'
// A blended app shows the same rows on several pages: the services on the home
// are the ones on the booking page. Editing them in one place edits them all.
const lists=(el:El)=>{const b=generated(el);return b&&['list','cards','search'].includes(b.kind)&&b.items.length?b:undefined}
export function shareRows(before:Project,after:Project):Project{
 if(before.screens===after.screens||before.composed?.index!==after.composed?.index||before.id!==after.id)return after
 const old=new Map(before.screens.flatMap(s=>s.elements).map(e=>[e.id,e])),moves=new Map<string,{items:string[];part:boolean}>()
 for(const el of after.screens.flatMap(s=>s.elements)){
  const was=old.get(el.id),a=was&&lists(was),b=lists(el)
  if(a&&b&&a!==b&&a.kind===b.kind&&a.items.join('\n')!==b.items.join('\n'))moves.set(a.items.join('\n'),{items:b.items,part:!!b.part})
 }
 if(!moves.size)return after
 return {...after,screens:after.screens.map(s=>({...s,elements:s.elements.map(el=>{
  const b=lists(el),was=old.get(el.id),move=b&&moves.get(b.items.join('\n'))
  // Only rows that were the same and were left alone follow; locked ones stay.
  return b&&was&&move&&(move.part||b.part)&&!el.locked&&!Object.values(el.locks||{}).some(Boolean)?{...el,block:{...b,items:move.items}}:el
 })}))}
}
