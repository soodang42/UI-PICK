import {uid} from '../data'
import type {El,Screen} from '../types'
import {pattern,validBlock} from '../composed/schema'

const kinds=['text','hero','field','search','counter','timer','choice','checklist','list','cards','chat','vote','progress','stats','chart','calendar'] as const
const collections=['choice','checklist','list','cards','vote','progress','stats','chart']
function link(label:string,target:string):El{
 return {id:uid(),type:pattern.button,action:'navigate',target,navigationOnly:true,label,block:{kind:'button',span:'full',label,items:[]}}
}

// Every generated component goes through the same schema as a manually built block.
export function composeFlow(source:Screen,screens:Screen[],page:boolean,value:string){
 const parts=value.split('|').map(s=>s.trim())
 const name=page?parts.shift()!:''
 if(!parts.length||parts.length>8||value.length>550||/[\n\r]/.test(value))throw Error('structure')
 const elements=parts.map((part):El=>{
  const [kind,label,...items]=part.split(':').map(s=>s.trim())
  const type=kinds.find(k=>k===kind)
  if(!type||!label||items.some(s=>!s)||collections.includes(type)&&!items.length)throw Error('component')
  const block={kind:type,label,items,span:'full'} as const
  if(!validBlock(block))throw Error('block')
  return {id:uid(),type:pattern[type],label,action:'none',block}
 })
 if(!page)return {insert:elements,summary:elements.map(e=>e.label).join(', ')}
 if(!name||name.length>28||!source.roles.length||screens.some(s=>s.name.trim()===name))throw Error('page')
 const next:Screen={id:uid(),name,roles:[...source.roles],elements:[...elements,link('돌아가기',source.id)]}
 return {insert:[link(name,next.id)],page:next,summary:name+' 화면과 이동 버튼 · '+elements.map(e=>e.label).join(', ')}
}

// Some model responses put the first enumerated item in the heading slot.
export function preserveChecklist(value:string,request:string){
 const compact=request.replace(/\s/g,'')
 return value.split('|').map(part=>{
  const [kind,...cells]=part.split(':')
  if(kind!=='checklist'||cells.length<2||cells.length>6)return part
  const items=cells.map(c=>c.replace(/\s/g,''))
  if(items.some(c=>!c||!(/^[가-힣a-zA-Z0-9]+$/).test(c)))return part
  if(!new RegExp(items.join('[와과,]')+'체크리스트').test(compact))return part
  return 'checklist:체크리스트:'+cells.join(':')
 }).join('|')
}
