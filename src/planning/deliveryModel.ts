import type {Planning} from './types'

const delivery=/배달|배민|요기요|쿠팡\s*이츠|음식\s*주문|포장\s*주문|푸드\s*딜리버리|food\s*delivery/i
export const deliveryText=(text:string)=>delivery.test(text)
export function isDeliveryPlan(plan?:Planning){
  if(plan?.manualIntent&&plan.manualIntent!=='delivery')return false
  return !!plan&&(plan.intent==='delivery'||plan.items.some(i=>i.status==='confirmed'&&['purpose','feature','screen'].includes(i.kind)&&delivery.test(i.text)))&&
    !plan.items.some(i=>i.status==='confirmed'&&i.kind==='exclude'&&/배달\s*(?:은|을)?\s*(?:제외|없이|금지|빼)/.test(i.text))
}

export const menu=[
  {name:'연어 포케',store:'초록 식탁',group:'가볍게',price:11900,time:21,score:'4.9',art:'poke'},
  {name:'더블 치즈버거',store:'그릴 하우스',group:'든든하게',price:9300,time:26,score:'4.8',art:'burger'},
  {name:'토마토 피자',store:'노을 화덕',group:'같이 먹기',price:17900,time:32,score:'4.9',art:'pizza'},
  {name:'닭가슴살 샐러드',store:'초록 식탁',group:'가볍게',price:8900,time:18,score:'4.7',art:'poke'},
  {name:'머시룸 버거',store:'그릴 하우스',group:'든든하게',price:8500,time:23,score:'4.8',art:'burger'},
  {name:'페퍼로니 피자',store:'노을 화덕',group:'같이 먹기',price:18900,time:33,score:'4.9',art:'pizza'}
]
export const categories=['전체',...new Set(menu.map(d=>d.group))]
export const stages=['주문 대기','주문 접수','조리 중','배달 중','배달 완료']
export type Basket={query:string;category:string;dish:number;count:number;stage:number;likes:number[];fast:boolean}
export const initial:Basket={query:'',category:categories[0],dish:0,count:1,stage:0,likes:[],fast:false}
export const won=(n:number)=>n.toLocaleString('ko-KR')+'원'
export function summary(s:Basket){
  const dish=menu[s.dish],subtotal=dish.price*s.count
  const fee=!s.count||subtotal>=20000?0:2000
  return {dish,subtotal,fee,total:subtotal+fee}
}
export function results(s:Basket){
  const query=s.query.replace(/\s/g,'').toLowerCase()
  return menu.map((m,i)=>({...m,i})).filter(m=>
    (s.category===categories[0]||m.group===s.category)&&(!s.fast||m.time<=25)&&
    (m.name+m.store).replace(/\s/g,'').toLowerCase().includes(query))
}
type Choice={type:'query';text:string}|{type:'category';category:string}|{type:'choose';index:number}|
  {type:'count';change:-1|1}|{type:'place'|'advance'|'again'|'clear'|'like'|'fast'}
export function update(s:Basket,choice:Choice):Basket{
  switch(choice.type){
    case 'query':return {...s,query:choice.text}
    case 'category':return categories.includes(choice.category)?{...s,category:choice.category}:s
    case 'clear':return {...s,query:'',category:categories[0],fast:false}
    case 'fast':return {...s,fast:!s.fast}
    case 'like':return {...s,likes:s.likes.includes(s.dish)?s.likes.filter(i=>i!==s.dish):[...s.likes,s.dish]}
    case 'choose':return !menu[choice.index]||s.stage>0?s:{...s,dish:choice.index,count:1}
    case 'count':return s.stage?s:{...s,count:Math.min(9,Math.max(0,s.count+choice.change))}
    case 'place':return s.stage||!s.count?s:{...s,stage:1}
    case 'advance':return !s.stage||s.stage>=stages.length-1?s:{...s,stage:s.stage+1}
    case 'again':return {...initial,likes:s.likes}
  }
}

// App and web previews share one in-memory order per project. This is
// deliberately separate from the production-style bookings state machine.
const sessions=new Map<string,Basket>()
const listeners=new Set<()=>void>()
export const current=(id:string)=>sessions.get(id)||initial
export function subscribe(notify:()=>void){
  listeners.add(notify)
  return ()=>{listeners.delete(notify)}
}
export function dispatch(id:string,choice:Choice){
  const state=current(id),next=update(state,choice)
  if(next===state)return
  sessions.set(id,next)
  listeners.forEach(f=>f())
}
