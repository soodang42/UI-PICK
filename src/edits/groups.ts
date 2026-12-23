import type {El} from '../types'
import {independentOffset} from '../screens/social/menuLayers'
export function duplicateSelection(elements:El[],selected:string[],id:()=>string):El[]{
 const groups=new Map<string,string>()
 const chosen=elements.filter(el=>selected.includes(el.id)&&!el.locked)
 const copies=chosen.map(el=>{
  if(el.group&&!groups.has(el.group)&&chosen.some(s=>s!==el&&s.group===el.group))groups.set(el.group,id())
  return {...structuredClone(el),id:id(),group:el.group?groups.get(el.group):undefined}
 })
 return [...elements,...copies]
}

// In a vertical stack y is margin-top, so shifting the top member already
// moves the following members. Use the same offsets for preview and commit.
export function shiftedGroup(elements:El[],target:El,dx:number,dy:number,stacked:boolean){
 const members=elements.filter(e=>e.group===target.group)
 if(members.some(e=>e.locked||e.locks?.position))return null
 const flow=stacked&&members.every(e=>(!e.zone||e.zone==='body')&&!independentOffset(e))
 if(flow&&members[0]===elements[0])dy=Math.max(dy,-(members[0].style?.y??0))
 return new Map(members.map((el,i)=>{
  const offsets:{x?:number;y?:number}={}
  if(dx)offsets.x=(el.style?.x??0)+dx
  if(dy&&(!flow||!i))offsets.y=(el.style?.y??0)+dy
  return [el.id,offsets]
 }))
}
