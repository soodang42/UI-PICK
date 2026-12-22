import {validEdit,type Edit} from './Frame'

export const names={'gpt-6-luna':'Luna','gpt-6.1-terra':'Terra'} as const
export type Model=keyof typeof names
export type Effort='low'|'medium'
export type Sample={id:string;model:Model;effort:Effort;html:string;edits:Edit[]}
export type Work={id:string;text:string;desktop:boolean;date:number;items:Sample[];chosen:string}
export function isModel(m:unknown):m is Model{return m==='gpt-6-luna'||m==='gpt-6.1-terra'}
export const uuid=()=>crypto.randomUUID()
export const heading=(text:string)=>text.trim().split('\n')[0].trim().slice(0,100)
function valid(w:Work){
 return w&&typeof w.id==='string'&&typeof w.text==='string'&&typeof w.chosen==='string'&&
  typeof w.desktop==='boolean'&&Number.isFinite(w.date)&&Array.isArray(w.items)&&w.items.length&&
  w.items.every(v=>v&&typeof v.id==='string'&&isModel(v.model)&&(v.effort==='low'||v.effort==='medium')&&typeof v.html==='string'
   &&v.html.length<300000&&Array.isArray(v.edits)&&v.edits.length<=128&&v.edits.every(validEdit))
}
// Direct results are local-only and kept separate from synced editor projects.
let connection:Promise<IDBDatabase>|undefined
async function db(){
 if(!connection)connection=new Promise<IDBDatabase>((resolve,reject)=>{
  const req=indexedDB.open('ui-pick-free-design',1)
  req.onupgradeneeded=()=>req.result.createObjectStore('drafts',{keyPath:'id'})
  req.onsuccess=()=>resolve(req.result)
  req.onerror=req.onblocked=()=>reject(new Error('storage'))
 })
 return connection
}
async function transact<T>(mode:IDBTransactionMode,op:(store:IDBObjectStore)=>IDBRequest<T>){
 const conn=await db()
 return new Promise<T>((ok,fail)=>{
  const tx=conn.transaction('drafts',mode)
  const req=op(tx.objectStore('drafts'))
  tx.oncomplete=()=>ok(req.result)
  tx.onabort=tx.onerror=()=>fail(new Error('storage'))
 })
}
export const readWorks=async()=>((await transact('readonly',s=>s.getAll())) as Work[])
 .filter(valid).sort((a,b)=>b.date-a.date)
export const writeWork=(w:Work)=>transact('readwrite',s=>s.put(w))
export const forgetWork=(id:string)=>transact('readwrite',s=>s.delete(id))
