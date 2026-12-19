import type {Entry} from './LayoutLog'
type Field={type:string;title:string;attrs:Map<string,string>;children:Field[]}
const norm=(s:string)=>s.replace(/\s/g,'').toLowerCase()
const dates=new Map([['createdAt','등록일시'],['receivedAt','접수일시'],['updatedAt','수정일시']])
export function localDate(){
 const now=new Date()
 return new Date(now.getTime()-now.getTimezoneOffset()*60000).toISOString().slice(0,10)
}
export function recordBindings(shared:Field[],local:Field[]){
 const pairs=new Map<Field,{log:string;slot:number}>()
 const choices=new Map<string,Map<string,string>>()
 const logs=new Map<string,Set<string>>()
 const updateOnly=new Map<string,Set<string>>()
 const createKeys=new Map<string,Set<string>>()
 const creates=new Set<string>(),updates=new Set<string>(),inputs=new Set<string>()
 const searches=new Set<string>(),lists=new Set<string>()
 function visit(n:Field,here:boolean){
  const k=n.attrs.get('key')
  if(k){
   if(n.type==='pick'){
    if(!choices.has(k))choices.set(k,new Map())
    choices.get(k)!.set(n.attrs.get('value')||n.title,n.title)
   }
   if(n.type==='save'||n.type==='log'){
    if(!logs.has(k))logs.set(k,new Set())
    for(const field of (n.attrs.get('fields')||'').split(','))if(field)logs.get(k)!.add(field.trim())
    if(n.type==='save')(n.attrs.get('mode')==='update'?updates:creates).add(k)
    if(here&&n.type==='log')lists.add(k)
   }
   if(n.type==='input'){
    inputs.add(k)
    if(here&&(/query|search/i.test(k)||/검색|찾기/.test(n.title)||n.attrs.get('role')==='search'))searches.add(k)
   }
  }
  if(here&&['row','grid'].includes(n.type)){
   const columns=n.children.filter(c=>c.type==='col')
   const keys=columns.map(c=>c.children.filter(r=>r.type==='read').map(r=>r.attrs.get('key')))
   const sources=new Set(columns.flatMap(c=>c.children.filter(r=>r.type==='read'&&r.attrs.has('log')).map(r=>r.attrs.get('log')!)))
   if(columns.length===2&&sources.size===1&&keys[0].length&&keys[0].join(',')===keys[1].join(',')){
    const [log]=sources
    columns.forEach((column,slot)=>column.children.forEach(c=>pairs.set(c,{log,slot})))
   }
  }
  for(const save of n.children.filter(c=>c.type==='save')){
   const log=save.attrs.get('key')
   if(!log)continue
   const map=save.attrs.get('mode')==='update'?updateOnly:createKeys
   if(!map.has(log))map.set(log,new Set())
   for(const c of n.children)if(c.type==='pick'&&c.attrs.has('key'))map.get(log)!.add(c.attrs.get('key')!)
  }
  n.children.forEach(c=>visit(c,here))
 }
 shared.forEach(n=>visit(n,false))
 local.forEach(n=>visit(n,true))
 function count(n:Field,siblings:Field[],key:string,entries:Entry[]){
  const filter=n.attrs.get('filter')||''
  let field='',expected=''
  if(filter.includes(':')){
   field=filter.slice(0,filter.indexOf(':'))
   expected=filter.slice(filter.indexOf(':')+1)
  }else{
   if(/^(?:전체|모두|합계|총)/.test(n.title))return entries.length
   const group=siblings.filter(s=>s.type==='read'&&s.attrs.get('key')===key)
   if(group.length<2)return entries.length
   const fields=[...logs.get(key)||[]].filter(k=>choices.has(k))
   const exact=fields.flatMap(f=>[...choices.get(f)!].filter(([v,t])=>norm(v)===norm(n.title)||norm(t)===norm(n.title)).map(([v])=>[f,v]))
   if(exact.length===1)[field,expected]=exact[0]
   else if(fields.length===1){
    // Only infer the last missing label when all other buckets map one-to-one.
    const options=[...choices.get(fields[0])!]
    const matches=options.filter(([v,t])=>group.some(s=>[norm(v),norm(t)].includes(norm(s.title))))
    const rest=options.filter(o=>!matches.includes(o))
    if(group.length===options.length&&rest.length===1&&!group.some(s=>/^(?:전체|모두|합계|총)/.test(s.title))){
     field=fields[0];expected=rest[0][0]
    }
   }
  }
  return field?entries.filter(e=>e.values.some(([f,v])=>f===field&&norm(v)===norm(expected))).length:entries.length
 }
 function pickText(n:Field,k:string,value:string){
  const set=choices.get(k)
  return set&&[...set.values()].filter(t=>t===n.title).length>1?value:n.title||value
 }
 function searchKey(n:Field){
  const key=n.attrs.get('search')
  if(key&&inputs.has(key))return key
  if(searches.size===1&&lists.size===1)return [...searches][0]
 }
 const createDefault=(log:string,key:string)=>updateOnly.get(log)?.has(key)&&!createKeys.get(log)?.has(key)
 return {choices,pairs,count,pickText,searchKey,dates,creates,updates,searches,createDefault,logs}
}
