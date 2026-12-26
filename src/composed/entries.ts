import {useSyncExternalStore} from 'react'
import {clockOf,dueOf} from './plans'
// What a person writes down while trying a draft. It shows on every page of
// that app and is gone after a reload.
export type Entry={id:number;name:string;detail:string;state:string;day:number;task?:boolean;done?:boolean;past?:boolean;latest?:boolean;
 // Something done with an existing row adds to that row; a quiet entry only counts.
 into?:string;quiet?:boolean}
const store=new Map<string,Entry[]>(),listeners=new Set<()=>void>(),none:Entry[]=[]
let count=0
const save=(session:string,list:Entry[])=>{store.set(session,list);listeners.forEach(f=>f())}
export function useEntries(session:string){
 return useSyncExternalStore(f=>{listeners.add(f);return ()=>{listeners.delete(f)}},()=>store.get(session)||none,()=>none)
}
export const addEntry=(session:string,e:Omit<Entry,'id'>)=>{save(session,[{...e,id:++count},...(store.get(session)||none)].slice(0,20));return count}
export const dropEntry=(session:string,id:number)=>save(session,(store.get(session)||none).filter(e=>e.id!==id))
export const tickEntry=(session:string,id:number)=>save(session,(store.get(session)||none).map(e=>e.id===id?{...e,done:!e.done}:e))

type Size={n:number;unit:string;clock:boolean}
// "7시간 20분", "1,250ml" and "62.4kg"; hours are counted in minutes.
export function sizeOf(s:string):Size|undefined{
 const time=/^(?:(\d+)시간)?\s*(?:(\d+)분)?$/.exec(s.trim())
 if(s.trim()&&time)return {n:+(time[1]||0)*60+ +(time[2]||0),unit:'분',clock:!!time[1]}
 const m=/^([\d,]+(?:\.\d+)?)\s*([^\d\s/][^\d/]{0,6}|)$/.exec(s.trim())
 return m?{n:Number(m[1].replaceAll(',','')),unit:m[2],clock:false}:undefined
}
export function sayOf(n:number,unit:string,clock:boolean){
 if(clock){const m=Math.round(n);return [m>=60&&Math.floor(m/60)+'시간',(m%60||m<60)&&m%60+'분'].filter(Boolean).join(' ')}
 return (Math.round(n*10)/10).toLocaleString('ko-KR')+unit
}
export type Field={name:string;kind:'clock'|'due'|'size'|'pick'|'text';values:string[]}
// The form asks for what the app's own rows show, in the same order.
export function fieldsOf(items:string[],names:string[]=[]):Field[]{
 const rows=items.map(s=>s.split('|')),parts=rows.map(r=>(r[1]||'').split(' · ').filter(Boolean)),wide=Math.max(0,...parts.map(p=>p.length))
 const columns=Array.from({length:wide},(_,k)=>parts.map(p=>p[k]||'').filter(Boolean))
 const states=rows.map(r=>r[2]||'').filter(Boolean);if(states.length)columns.push(states)
 return columns.map((all,k)=>{
  const values=[...new Set(all)],sizes=values.map(sizeOf),every=(f:(s:string)=>unknown)=>values.every(f)
  const kind:Field['kind']=every(clockOf)?'clock':every(v=>dueOf(v)!=null)?'due':sizes.every(s=>s&&s.unit&&s.unit===sizes[0]!.unit)?'size':every(v=>/^\d+\/\d+$/.test(v))||names[k]==='뜻'?'text':'pick'
  return {name:names[k]||({clock:'시간',due:'언제까지',size:'얼마나',text:'값',pick:k===columns.length-1&&states.length?'구분':'내용'})[kind],kind,values}
 })
}
export const dueText=(n:number,sample:string)=>/마감/.test(sample)?n===0?'오늘 마감':n===1?'내일 마감':n+'일 뒤 마감':n===0?'오늘':n+'일 남음'
export const lineOf=(e:Entry)=>[e.name,e.detail,e.state].join('|').replace(/\|+$/,'')
// A new entry counts towards today's number: money adds up, a weight replaces.
// Averages and goals stay, and what is left of a budget goes down.
export function grow(items:string[],made:Entry[],series=false):string[]{
 const out=items.slice(),own=made.filter(e=>e.past&&!e.day)
 for(const e of own.slice().reverse()){
  const written=e.detail.split(' · ')[0],out0=written.startsWith('-'),first=written.replace(/^[-+]/,''),pair=/^(\d+)\/\d+$/.exec(first),add=sizeOf(first)
  const at=series?out.length-1:0,[name='',now='']=(out[at]||'').split('|'),old=sizeOf(now)
  if(pair){if(!series&&/^\d+\/\d+$/.test(now))out[at]=name+'|'+first;else if(series&&old?.unit==='mmHg')out[at]=name+'|'+pair[1]+'mmHg';continue}
  if(!add||!old||add.unit!==old.unit)continue
  // Money in and out of an account.
  if(/^[-+]/.test(written)){
   if(series){if(out0||e.into)out[at]=name+'|'+sayOf(old.n+add.n,old.unit,old.clock)}
   else out.forEach((s,i)=>{const [label,v='']=s.split('|'),had=sizeOf(v);if(had?.unit===add.unit&&(!i||(e.into?/이번|오늘/:out0?/쓴|나간|보낸/:/들어온/).test(label)))out[i]=label+'|'+sayOf(i||!out0?had.n+add.n:Math.max(0,had.n-add.n),had.unit,had.clock)})
   continue
  }
  out[at]=name+'|'+sayOf(e.latest?add.n:old.n+add.n,old.unit,old.clock)
  if(!series&&!e.latest)out.forEach((s,i)=>{const [label,v='']=s.split('|'),left=sizeOf(v);if(i&&/남은/.test(label)&&left?.unit===add.unit)out[i]=label+'|'+sayOf(Math.max(0,left.n-add.n),left.unit,left.clock)})
 }
 return out
}
export function growRows(items:string[],made:Entry[]):string[]{
 const own=made.filter(e=>e.into);if(!own.length)return items
 return items.map(line=>{
  const [name,detail='',...rest]=line.split('|'),[first,...more]=detail.split(' · ');let size=sizeOf(first)
  for(const e of own)if(e.into===name){const add=sizeOf(e.detail.split(' · ')[0].replace(/^[-+]/,''));if(size&&add?.unit===size.unit)size={...size,n:size.n+add.n}}
  return [name,[size?sayOf(size.n,size.unit,size.clock):first,...more].join(' · '),...rest].join('|')
 })
}
// How far a row is: "8강 · 모두 12강", "1,200,000원 · 목표 2,000,000원".
export function shareOf(detail:string){
 const [a,b='']=detail.split(' · '),now=sizeOf(a),goal=sizeOf(b.replace(/^[^\d]+/,''))
 return now&&goal&&goal.n>0&&now.unit===goal.unit?{now:now.n,goal:goal.n,unit:now.unit,share:Math.min(1,now.n/goal.n)}:undefined
}
const minutesOf=(detail:string)=>{
 const m=/(오전|오후|저녁|낮|밤|아침|새벽)?\s*(\d{1,2})(?::(\d\d)|시)/.exec(clockOf(detail)||'');if(!m)return 0
 const h=+m[2]%12+(/오후|저녁|밤/.test(m[1]||'')||m[1]==='낮'&&+m[2]<12&&+m[2]<6||m[1]==='낮'&&+m[2]===12?12:0);return h*60+ +(m[3]||0)
}
export type Dated={line:string;day:number;made?:Entry}
// Everything ahead in order, the samples on the days they are shown on.
export function ahead(items:string[],made:Entry[],start:(detail:string,i:number)=>number):Dated[]{
 const list:Dated[]=[...items.map((line,i)=>({line,day:start(line.split('|')[1]||'',i)})),...made.map(e=>({line:lineOf(e),day:e.day,made:e}))]
 return made.length?list.sort((a,b)=>a.day-b.day||minutesOf(a.line)-minutesOf(b.line)):list
}
// Entries of one day. Today holds every timed sample; the days after it show
// the same samples spread out, so a week never looks empty.
export function onDay(items:string[],made:Entry[],at:number):Dated[]{
 const timed=items.some(s=>clockOf(s.split('|')[1]||''))
 const old=items.flatMap((line,i)=>{
  const due=timed?undefined:dueOf(line.split('|')[1]||'')
  return (timed?!at||(i+at)%3===0||at%3===2&&(i+at)%3===1:due!=null?due===at:!at)?[{line,day:at}]:[]
 })
 return ahead(old.map(o=>o.line),made.filter(e=>e.day===at),()=>at)
}
