// Sample opening hours for a prototype. Every date control reads the same table,
// so switching between controls never changes what can be booked.
export const hours=['10:00','11:30','13:00','14:00','15:30','17:00']
const pad=(n:number)=>String(n).padStart(2,'0')
export const dateValue=(day:Date)=>[day.getFullYear(),pad(day.getMonth()+1),pad(day.getDate())].join('-')
export const clockValue=(now:Date)=>pad(now.getHours())+':'+pad(now.getMinutes())
const noon=(date:string)=>new Date(date+'T12:00:00')
export function dayAfter(date:string,n:number){
  const day=noon(date)
  day.setDate(day.getDate()+n)
  return dateValue(day)
}
export type Slot={time:string;state:'open'|'full'|'past'}
export function slotsFor(date:string,now=new Date()):Slot[]{
  const day=noon(date).getDate(),today=dateValue(now)
  const taken=[day%6,(day*5+2)%6]
  return hours.map((time,i)=>({time,state:date<today||date===today&&time<=clockValue(now)?'past':
    // Two in the afternoon stays open: it is the time a new draft starts with.
    time!=='14:00'&&taken.includes(i)?'full':'open'}))
}
export const isOpen=(date:string,time:string,now=new Date())=>slotsFor(date,now).some(s=>s.time===time&&s.state==='open')
export function sayTime(time:string){
  const [h,m]=time.split(':').map(Number)
  return (h<12?'오전 ':'오후 ')+(h%12||12)+':'+pad(m)
}
export function sayDate(date:string){
  const day=noon(date)
  return day.getMonth()+1+'월 '+day.getDate()+'일 ('+'일월화수목금토'[day.getDay()]+')'
}
// Seven days per page, starting today. A date picked on the month grid opens on its own page.
export function weekOf(date:string,today:string){
  const gap=Math.round((noon(date).getTime()-noon(today).getTime())/864e5)
  return dayAfter(today,Math.max(0,Math.floor(gap/7))*7)
}
