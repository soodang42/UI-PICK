import {generated,layoutTarget,type Block,type MenuTab,type Page} from './schema'
import type {Screen} from '../types'

function destinations(block:Block){
 if(block.kind==='button')return block.items.slice(0,1)
 if(block.kind==='layout')return block.items.filter(s=>s.split('|')[1]==='button').map(layoutTarget).filter(Boolean)
 return []
}

// Batches are authored separately. Once the project is complete, bridge only
// disconnected branches. Never expose every work step in the primary menu.
export function connectPages(pages:Page[],tabs?:MenuTab[]){
 if(!tabs?.length||!pages.some(p=>p.name==='홈')||pages.length<2)return pages
 const byName=new Map(pages.map(p=>[p.name,p]))
 const reached=new Set<string>()
 function visit(name:string){
  const todo=[name]
  while(todo.length){
   const key=todo.pop()!,page=byName.get(key)
   if(!page||reached.has(key)||key==='시작 화면')continue
   reached.add(key)
   for(const b of page.blocks)todo.push(...destinations(b))
  }
 }
 visit('홈')
 for(const t of tabs)visit(t.target)
 const extra=new Map<string,Block[]>()
 const incoming=new Set<string>()
 for(const page of pages){
  if(page.name==='시작 화면')continue
  for(const target of page.blocks.flatMap(destinations))if(target!==page.name)incoming.add(target)
 }
 function bridge(page:Page,index:number){
  if(reached.has(page.name)||page.name==='시작 화면')return
  // Follow the planned sequence for a detail step. Standalone tools belong
  // on the home page. Place links after authored content, never over it.
  const prev=pages[index-1]?.name
  const child=/상세|결과|안내|완료|확인|편집|수정|결제|단계|detail|result|checkout/i.test(page.name)
  const source=child&&reached.has(prev)?prev:'홈'
  const links=extra.get(source)||[]
  links.push({kind:'button',span:'full',label:page.name,items:[page.name],look:'print'})
  extra.set(source,links)
  visit(page.name)
 }
 pages.forEach((p,i)=>{if(!incoming.has(p.name))bridge(p,i)})
 // A disconnected cycle can have no node without incoming edges.
 pages.forEach(bridge)
 return pages.map(p=>extra.has(p.name)?{...p,blocks:[...p.blocks,...extra.get(p.name)!]}:p)
}

export function layoutLinks(screen:Screen){
 return screen.elements.flatMap(e=>{
  const b=generated(e)
  return b?.kind==='layout'?destinations(b):[]
 })
}
