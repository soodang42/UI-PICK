export type Category='mind'|'move'|'life'
export type Mission={id:number;name:string;category:Category;xp:number;done:boolean}
export type Badge='leaf'|'star'|'crown'
export type QuestSession={
  missions:Mission[]; decoration:Badge
  feedback?:{id:number;xp:number;levelUp:boolean;turn:number}
}

export const sample:QuestSession={
  decoration:'leaf',
  missions:[
    {id:1,name:'책 10쪽 읽기',category:'mind',xp:20,done:false},
    {id:2,name:'동네 한 바퀴 걷기',category:'move',xp:30,done:false},
    {id:3,name:'물 한 잔 마시기',category:'life',xp:10,done:true},
  ]
}

// This is the in-memory preview, not project content. Revisiting the project
// keeps the same progress until the preview tab is closed or reloaded.
const sessions=new Map<string,QuestSession>()
const listeners=new Set<()=>void>()
export function subscribe(changed:()=>void){
  listeners.add(changed)
  return ()=>{listeners.delete(changed)}
}
export const current=(id:string)=>sessions.get(id)??sample
function update(id:string,state:QuestSession){
  sessions.set(id,state)
  for(const changed of listeners)changed()
}
export function progress(s:QuestSession){
  const done=s.missions.filter(m=>m.done)
  const earned=done.reduce((sum,m)=>sum+m.xp,0)
  // The sample starts with 370 prior XP. Derive rewards from completions so
  // unchecking and checking a mission never duplicates experience.
  const total=370+earned
  const level=1+Math.floor(total/100)
  const unlocked:Badge[]=['leaf']
  if(level>=5)unlocked.push('star')
  if(done.length>=3)unlocked.push('crown')
  return {earned,level,total,done,remaining:100-total%100,unlocked}
}
export function toggle(id:string,key:number){
  const previous=current(id)
  const mission=previous.missions.find(m=>m.id===key)
  if(!mission)return
  const missions=previous.missions.map(m=>m===mission?{...m,done:!m.done}:m)
  const next={...previous,missions}
  const {level,unlocked}=progress(next)
  update(id,{...next,decoration:unlocked.includes(next.decoration)?next.decoration:'leaf',
    feedback:{id:key,xp:mission.done?-mission.xp:mission.xp,levelUp:progress(previous).level<level,turn:(previous.feedback?.turn||0)+1}})
}
export function addMission(id:string,name:string,category:Category,xp:number){
  const prev=current(id)
  const text=name.trim()
  if(!text||prev.missions.some(m=>m.name===text)||![10,20,30].includes(xp))return false
  update(id,{...prev,missions:[{id:prev.missions.length+1,name:text,xp,category,done:false},...prev.missions],feedback:undefined})
  return true
}
export function wear(id:string,decoration:Badge){
  const state=current(id)
  if(progress(state).unlocked.includes(decoration))update(id,{...state,decoration,feedback:undefined})
}
