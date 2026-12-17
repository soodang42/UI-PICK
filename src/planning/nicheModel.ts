import type {El} from '../types'

export const tools={
  collection:{title:'나의 보관함',unit:'점',accent:'#9c4a15',wash:'#ffdfa2',value:2,goal:3},
  observation:{title:'현장 관찰',unit:'회',accent:'#126540',wash:'#bce8a8',value:0,goal:0},
  practice:{title:'메트로놈',unit:'BPM',accent:'#553db3',wash:'#dcd6fe',value:96,goal:4},
  maintenance:{title:'기기 점검',unit:'건',accent:'#035e87',wash:'#b7e6fc',value:0,goal:3},
  care:{title:'오늘의 돌봄',unit:'개',accent:'#a13551',wash:'#fed2d8',value:0,goal:3},
  inventory:{title:'재고 현황',unit:'개',accent:'#145386',wash:'#c3dbff',value:18,goal:5},
  craft:{title:'단수 카운터',unit:'단',accent:'#853156',wash:'#f9cde7',value:23,goal:64},
  reading:{title:'독서 진도',unit:'쪽',accent:'#085c65',wash:'#b2eddf',value:47,goal:240}
}
export type Kind=keyof typeof tools
export function nicheOf(el?:El):Kind|undefined{
  if(el?.action!=='demo'||typeof el.tag!=='string'||!el.tag.startsWith('preview:'))return
  const [,kind,original]=el.tag.split('|')
  if(original===el.type&&Object.hasOwn(tools,kind))return kind as Kind
}
export type RecordEntry={day:string;time:string;message:string}
export type Session={kind:Kind;day:string;value:number;goal:number;name:string;entries:string[];checked:number[];due:string;logs:RecordEntry[]}
export type Event={type:'step';by:number}|{type:'numbers';value:number;goal:number}|
  {type:'toggle';index:number}|{type:'entry'|'due'|'name';text:string}|{type:'observe';text:string}|
  {type:'played';seconds:number}|{type:'newDay'}
const pad=(n:number)=>String(n).padStart(2,'0')
export const localDay=(now:Date)=>[now.getFullYear(),pad(now.getMonth()+1),pad(now.getDate())].join('-')
export function start(kind:Kind,now=new Date()):Session{
  const {value,goal}=tools[kind]
  const entries=kind==='collection'?['첫 번째 소장품','한정판 소장품','다음에 모을 물건']:
    kind==='care'?['식사 챙기기','물 갈아 주기','컨디션 살피기']:kind==='maintenance'?['외관 확인','동작 확인','소모품 점검']:[]
  const due=new Date(now)
  due.setDate(due.getDate()+30)
  return {kind,value,goal,entries,day:localDay(now),name:'',checked:kind==='collection'?[0,1]:[],due:localDay(due),logs:[]}
}
export function change(current:Session,event:Event,now=new Date()):Session{
  const day=localDay(now),time=pad(now.getHours())+':'+pad(now.getMinutes())
  const {kind}=current
  const s=current.day===day?current:{...current,day,...(kind==='care'||kind==='observation'?{checked:[],value:0}:{})}
  const record=(message:string,patch:Partial<Session>):Session=>({...s,...patch,logs:[{day,time,message},...s.logs].slice(0,24)})
  const {unit}=tools[kind]
  const max=kind==='practice'?208:kind==='inventory'?99999:s.goal
  const min=kind==='practice'?40:0
  switch(event.type){
    case 'newDay':return s
    case 'step':{
      const value=s.value+event.by
      if(!Number.isInteger(value)||value<min||value>max||value===s.value)return s
      return record((event.by>0?'+':'')+event.by+unit+' · '+value+unit,{value})
    }
    case 'numbers':{
      const {value,goal}=event
      if(!Number.isInteger(value)||!Number.isInteger(goal)||value<min||goal<1||goal>99999||value>99999)return s
      if(kind==='practice'&&(![3,4,6].includes(goal)||value>208))return s
      if((kind==='craft'||kind==='reading')&&value>goal)return s
      if(value===s.value&&goal===s.goal)return s
      return record(kind==='practice'?value+' BPM · '+goal+'박':kind==='inventory'?value+'개 · 최소 '+goal+'개':value+' / '+goal+unit,{value,goal})
    }
    case 'toggle':{
      const text=s.entries[event.index]
      if(!text)return s
      const done=s.checked.includes(event.index)
      const checked=done?s.checked.filter(i=>i!==event.index):[...s.checked,event.index]
      return record(text+(done?' 취소':kind==='collection'?' 소장':' 완료'),{checked,value:checked.length})
    }
    case 'entry':{
      const name=event.text.trim().slice(0,36)
      if(!name||s.entries.length>=40||s.entries.includes(name))return s
      const entries=[...s.entries,name]
      return record(name+' 추가',{entries,goal:entries.length})
    }
    case 'due':{
      if(!/^\d{4}-\d{2}-\d{2}$/.test(event.text)||event.text<day||event.text===s.due)return s
      return record('다음 점검일 '+event.text,{due:event.text})
    }
    case 'observe':{
      const name=event.text.trim().slice(0,36)||'관찰'
      return record(name+' · '+(s.value+1)+'회',{value:s.value+1,name})
    }
    case 'name':return {...s,name:event.text.trim().slice(0,36)}
    case 'played':return !Number.isFinite(event.seconds)||event.seconds<1?s:
      record(Math.floor(event.seconds)+'초 연습 · '+s.value+' BPM',{})
  }
}

// These examples live only as long as this preview tab. The editor and
// exported project never receive typed observations or practice history.
const data=new Map<string,Session>()
const listeners=new Set<()=>void>()
export function exampleSession(kind:Kind,idea:string){
  const s=start(kind)
  if(kind==='care'&&/화분|식물|분갈이|planta|플란타/i.test(idea))s.entries=['흙 상태 살피기','잎과 줄기 살피기','채광 확인하기']
  if(kind==='maintenance'&&/자전거|바이크|probikegarage/i.test(idea))s.entries=['체인 상태','브레이크 점검','타이어 공기압']
  if(kind==='collection'){
    if(/게임|backloggd/i.test(idea))s.entries=['퍼즐 모험','별빛 정원','다음에 할 게임']
    if(/책|서가|librarything/i.test(idea))s.entries=['여름의 편지','나무와 숲','다음에 살 책']
  }
  return s
}
export function read(id:string,kind:Kind,idea=''){
  const key=id+'|'+kind
  if(!data.has(key))data.set(key,exampleSession(kind,idea))
  return data.get(key)!
}
export function subscribe(fn:()=>void){
  listeners.add(fn)
  return ()=>{listeners.delete(fn)}
}
export function dispatch(id:string,kind:Kind,event:Event){
  const s=read(id,kind),next=change(s,event)
  if(s===next)return
  data.set(id+'|'+kind,next)
  listeners.forEach(fn=>fn())
}
