import {composeFlow} from './composeFlow'
import {uid} from '../data'
import {guardProject,propertyLocked} from '../edits/locks'
import {writeElement,deviceElement} from '../edits/platform'
import {measureLayer,renderedLayer} from '../studio-metrics'
import {pattern,validBlock} from '../composed/schema'
import {renameText} from './InlineText'
import type {El,Project,Screen} from '../types'

type Style=NonNullable<El['style']>
const ranges={size:[10,60],weight:[100,900],pad:[0,48],radius:[0,60],width:[20,100],scale:[45,150],
 boxH:[32,800],x:[-120,120],y:[-120,120],rows:[2,6],order:[1,100]}
const additions={addText:'text',addField:'field',addSearch:'search',addButton:'button'} as const
const itemFields=['item1','item2','item3','item4','item5','item6'] as const
const titles={page:'화면 추가',section:'구성 추가',item1:'첫째 항목',item2:'둘째 항목',item3:'셋째 항목',item4:'넷째 항목',item5:'다섯째 항목',item6:'여섯째 항목',size:'글자 크기',weight:'글자 굵기',pad:'여백',radius:'모서리',width:'너비',scale:'배율',boxH:'높이',x:'가로 위치',y:'세로 위치',rows:'표시할 행',order:'순서',bg:'배경색',color:'글자색',align:'정렬',shadow:'그림자',label:'문구',append:'예시 추가',addText:'문구 추가',addField:'입력칸 추가',addSearch:'검색창 추가',addButton:'버튼 추가'}
type Field=keyof typeof titles
export type Operation={index:number;field:Field;value:string}
const own=(o:object,k:string)=>Object.prototype.hasOwnProperty.call(o,k)
const numeric=(field:string):field is keyof typeof ranges=>own(ranges,field)
const adding=(field:string):field is keyof typeof additions=>own(additions,field)
const styleFields=['size','weight','pad','radius','width','scale','boxH','x','y','bg','color','align','shadow'] as const
const editableList=(e:El)=>e.block&&['list','cards','people','checklist','stats','choice'].includes(e.block.kind)&&!e.block.plane&&!e.block.shop&&!e.block.panel&&!e.block.part?.fields
const safeText=(s:string)=>s.trim()&&!/[<>\x00-\x08\x0b-\x1f{}]|https?:|javascript:|data:/i.test(s)

export function describeScreen(p:Project,screen:Screen,target?:string){
 const free=screen.elements.some(e=>e.block?.plane)
 const layers=screen.elements.flatMap((e,i)=>{
  if(e.locked||e.navigationOnly)return []
  const unlocked=!Object.values(e.locks||{}).some(Boolean)
  const options:Field[]=styleFields.filter(f=>!propertyLocked(e,f))
  if(unlocked){
   options.push('label')
   if(!free&&!e.group&&!e.zone){
    options.push('page','section','addText','addButton','addSearch','addField')
    if(!screen.elements.some(t=>t.locked||t.group||t.zone||t.locks?.position))options.push('order')
   }
   if(editableList(e))options.push(...itemFields.slice(0,e.block!.items.length))
   if(editableList(e)&&e.block!.items.length<6)options.push('append')
   if(e.block?.part?.view==='titles'&&!e.block.part.fields)options.push('rows')
  }
  if(!options.length)return []
  const style={scale:100,width:100,...measureLayer(e,p),...deviceElement(e,p.device).style}
  const node=renderedLayer(e.id)
  const state=['order='+(i+1),...styleFields.flatMap(f=>style[f]!=null?[f+'='+style[f]]:[])]
  if(node)state.push('rendered='+node.offsetWidth+'x'+node.offsetHeight)
  if(e.block?.part?.visibleRows)state.push('rows='+e.block.part.visibleRows)
  return [{id:e.id,label:(e.label||e.type).slice(0,100),kind:e.block?.part?.view||e.block?.kind||e.type,
   selected:e.id===target,state:state.join(' '),options,items:editableList(e)?e.block!.items.slice(0,6):[]}]
 })
 if(layers.length>32&&layers.slice(32).some(t=>t.selected))layers[31]=layers.find(t=>t.selected)!
 return layers.slice(0,32)
}
type Layers=ReturnType<typeof describeScreen>

function decode(op:Operation){
 const {value,field}=op
 if(typeof value!=='string'||!safeText(value))throw Error('value')
 if(numeric(field)){
  const [lo,hi]=ranges[field]
  if(!/^-?\d{1,3}$/.test(value)||+value<lo||+value>hi)throw Error('range')
  return +value
 }
 if(field==='bg'||field==='color'){
  if(!/^#[a-f0-9]{6}$/i.test(value))throw Error('color')
 }else if(field==='align'){
  if(!['left','center','right'].includes(value))throw Error('align')
 }else if(field==='shadow'){
  if(!['true','false'].includes(value))throw Error('shadow')
  return value==='true'
 }else if(field!=='page'&&field!=='section'&&field!=='append'&&(value.length>(field.startsWith('item')?90:64)||value.includes('\n')))throw Error('label')
 return value
}

// Resolve indices against the snapshot, never against an already reordered array.
export function executeDesign(p:Project,screen:Screen,layers:Layers,ops:Operation[]){
 if(!Array.isArray(ops)||!ops.length||ops.length>16)throw Error('count')
 let elements=screen.elements.slice()
 const screens=p.screens.slice()
 const seen=new Set<string>(),summary:string[]=[]
 for(const op of ops){
  const {index,field,value}=op,layer=layers[index],key=index+'/'+field
  if(!Number.isInteger(index)||!layer?.options.includes(field)||seen.has(key))throw Error('scope')
  seen.add(key)
  const pos=elements.findIndex(e=>e.id===layer.id),e=elements[pos],v=decode(op)
  if(!e||e.locked||propertyLocked(e,field))throw Error('locked')
  const current=p.layoutScope==='device'?deviceElement(e,p.device):e
  if(field==='label'&&e.label===value||field==='order'&&pos===+value-1||
   (styleFields as readonly string[]).includes(field)&&current.style?.[field as keyof Style]===v)continue
  if(field==='page'||field==='section'){
   const built=composeFlow(screen,screens,field==='page',value)
   elements.splice(pos+1,0,...built.insert)
   if(built.page)screens.push(built.page)
   summary.push(built.summary+' 추가')
   continue
  }
  if(field.startsWith('item')){
   if(!editableList(e))throw Error('items')
   const block=e.block!,items=block.items.slice(),i=Number(field.slice(4))-1
   // A title-only reply must not erase the remaining columns of the row.
   const parts=items[i].split('|'),replacement=value.split('|')
   const updated=[...replacement,...parts.slice(replacement.length)].join('|')
   if(items[i]===updated)continue
   items[i]=updated
   if(!validBlock({...block,items}))throw Error('items')
   elements[pos]={...e,block:{...block,items}}
  }else if(adding(field)){
   const kind=additions[field]
   elements.splice(pos+1,0,{id:uid(),type:pattern[kind],label:value,action:'none',block:{kind,label:value,items:[],span:'full'}})
  }else if(field==='order'){
   if(+value>elements.length)throw Error('order')
   elements.splice(pos,1);elements.splice(+value-1,0,e)
  }else if(field==='label')elements[pos]=renameText(e,undefined,value)
  else if(field==='append'){
   if(!editableList(e))throw Error('items')
   const block=e.block!,items=[...block.items,...value.split('\n').map(x=>x.trim())]
   if(items.length>6||new Set(items).size!==items.length||!validBlock({...block,items}))throw Error('items')
   elements[pos]={...e,block:{...block,items}}
  }else if(field==='rows'){
   const block=e.block
   if(block?.part?.view!=='titles')throw Error('list')
   if(block.part.visibleRows===+value&&!block.part.big&&!block.part.page&&!current.style?.boxH)continue
   const part={...block.part,visibleRows:+value,big:false,page:undefined}
   elements[pos]=writeElement(e,{...e,block:{...block,part},style:{...current.style,boxH:undefined}},p.device,p.layoutScope==='device')
  }else{
   const style:Style={...current.style,[field]:v}
   elements[pos]=writeElement(e,{...e,style},p.device,p.layoutScope==='device')
  }
  summary.push(layer.label+' · '+titles[field]+' '+(field==='append'?value.split('\n').length+'개':value))
 }
 for(const e of elements){
  if(!screen.elements.includes(e)&&e.block?.part?.visibleRows&&e.block.items.length<e.block.part.visibleRows)throw Error('missing samples')
 }
 const result=guardProject(p,{...p,screens:screens.map(s=>s.id===screen.id?{...s,elements}:s)})
 if(result.blocked.length)throw Error('lock')
 return {project:result.project,answer:summary.join(' / ')}
}
