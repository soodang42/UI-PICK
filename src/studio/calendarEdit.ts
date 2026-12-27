import type {El,Project,Screen} from '../types'
import {bookingCalendarViews} from '../composed/blend'
import {generated} from '../composed/schema'

export function calendarEdit(p:Project,screen:Screen,selected:El|undefined,request:string){
 const text=request.replace(/\s/g,'')
 if(/하지마|않게|않아|바꾸지|취소|비교|추천/.test(text)||!/바꿔|변경|나오게|보이게|보여|전환|만들|해줘|해주세요/.test(text))return
 const monthly=/월별|월간|한달/
 const weekly=/주별|주간|한주|일주일/
 const words=[...text.matchAll(/월별|월간|한달|주별|주간|한주|일주일/g)]
 const last=words.at(-1)?.[0]
 if(!last||!/날짜|달력|캘린더/.test(text)&&!(monthly.test(text)&&weekly.test(text)))return
 if(words.length>1&&monthly.test(text)&&weekly.test(text)&&!/말고|대신|에서|을|를/.test(text))return
 const mode:'month'|'week'=monthly.test(last)?'month':'week'
 const choices=screen.elements.filter(el=>{
  const block=generated(el)
  return block?.kind==='calendar'&&block.part&&bookingCalendarViews.includes(block.part.view)
 })
 const target=choices.find(el=>el.id===selected?.id)??(choices.length===1?choices[0]:undefined)
 if(!target)return {message:choices.length?'이 화면에 달력이 여러 개 있어요. 바꿀 달력을 먼저 선택해 주세요.':'현재 화면에 바꿀 수 있는 예약 달력이 없어요.'}
 if(target.locked||Object.values(target.locks??{}).some(Boolean))return {message:'달력 요소가 잠겨 있어요.'}
 const block=generated(target)!
 const part=block.part!
 const description=mode==='month'?'월간 달력':'주간 날짜 선택'
 if((part.calendar??(part.view==='month'?'month':'week'))===mode)return {message:'이미 '+description+'으로 표시돼요.'}
 const elements=screen.elements.map(el=>el.id===target.id?{...el,block:{...block,part:{...part,calendar:mode}}}:el)
 return {next:{...p,screens:p.screens.map(s=>s.id===screen.id?{...s,elements}:s)},message:description+'으로 바꿨어요. 실행 취소로 되돌릴 수 있어요.'}
}
