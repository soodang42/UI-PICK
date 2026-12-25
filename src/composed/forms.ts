import type {El} from '../types'
import {generated,type Variant} from './schema'

// Different ways to do one task. Only the control changes: the label, style,
// links and whatever the user already chose stay with the element.
export type Form={id:string;name:string;summary:string;good:string;care:string;tile:string}
const calendars:Form[]=[
 {id:'strip',name:'가로 날짜 선택',summary:'한 주씩 넘기며 가까운 날을 바로 골라요.',tile:'pro-dates',
  good:'시간까지 한 화면에 보여서 며칠 안의 예약이 빨라요.',care:'다음 달처럼 먼 날짜는 여러 번 넘겨야 해요.'},
 {id:'month',name:'월간 달력',summary:'한 달을 펼쳐 보고 날짜를 골라요.',tile:'pro-month',
  good:'요일과 먼 날짜를 한눈에 비교할 수 있어요.',care:'자리를 많이 차지해서 시간은 아래에 나와요.'}
]
export function formsFor(el?:El):Form[]{
 return generated(el)?.kind==='calendar'?calendars:[]
}
export function formOf(el:El){
 return generated(el)?.month?'month':'strip'
}
export function withForm(el:El,id:string):El{
 const block=generated(el)
 if(!block||!formsFor(el).some(f=>f.id===id)||formOf(el)===id)return el
 const {month,...rest}=block
 return {...el,block:id==='month'?{...rest,month:true}:rest}
}
// The same choice made on a draft in the gallery, before a project exists.
export function draftWithForm(v:Variant,id?:string):Variant{
 if(!id||!v.pages.some(p=>p.blocks.some(b=>b.kind==='calendar')))return v
 return {...v,pages:v.pages.map(p=>({...p,blocks:p.blocks.map(b=>{
  if(b.kind!=='calendar')return b
  const {month,...rest}=b
  return id==='month'?{...rest,month:true}:rest
 })}))}
}
// A suggestion from the wording of the request, never a score.
export function suggestForm(brief:string){
 if(/월간|한\s*달|다음\s*달|몇\s*달|미리\s*예약|숙소|숙박|캠핑|펜션|여행|행사|기념일/.test(brief))
  return {id:'month',why:'먼 날짜까지 살펴볼 일이 많은 요청이에요.'}
 if(/당일|오늘|바로|빨리|빠르게|이번\s*주|주간|미용|헤어|네일|병원|진료|식당|상담|수업/.test(brief))
  return {id:'strip',why:'가까운 날짜와 시간을 자주 고르는 요청이에요.'}
}
