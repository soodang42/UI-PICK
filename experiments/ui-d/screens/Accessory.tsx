import {useContext,type ReactNode} from 'react'
import {extensions,widgets} from 'studio:registry'
import {Pref} from './parts'
import {routes} from './member-routes'
import {native} from './nav-custom'
import './accessory.css'

export const titles={multi:'받을 소식',list:'자주 묻는 질문',week:'주간 일정',profile:'초대 대상',sort:'검색 결과 정렬'}
type Slot=keyof typeof titles
export const where:Record<string,string>={
 notice:'MY → 알림 및 화면 설정',
 multi:'MY → 설정 → 알림 종류와 시간',
 list:'MY → 도움말 → 고객센터',
 week:'MY에서 이 앱의 일정이나 달력을 열어 보세요.',
 profile:'MY에서 멤버 관리 → 초대를 열어 보세요.',
 sort:'검색할 항목이 2개 이상이면 검색창 아래에 나타나요.'
}
type Entry={id:string,label:string,detail?:string}
type Props={slot:Slot,label:string,items:Entry[],value:string,onSelect:(id:string)=>void,children?:ReactNode}
const available=(slot:Slot,os:string)=>extensions.filter(e=>e.family===slot&&e.devices.includes(os==='ios'?'iOS':'Android'))
export function accessoryChoices(key:string,v:number,os:string){
 const slots:Slot[]=[]
 if(key!=='sky'&&!native(key,v,'field'))slots.push('sort')
 if(routes[key]?.agenda)slots.push('week')
 if(routes[key]?.teamSpace)slots.push('profile')
 slots.push('multi','list')
 return slots.flatMap(slot=>{
  const options=available(slot,os)
  return options.length?[{key:slot,title:titles[slot],choices:[{id:'original',name:'원래 디자인'},...options]}]:[]
 })
}
export function Accessory({slot,label,items,value,onSelect,children}:Props){
 const {os,selected,screenId}=useContext(Pref)
 const Widget=widgets[slot]
 const part=available(slot,os).find(p=>p.id===selected[slot])
 if(!Widget||!part)return <>{children}</>
 function choose(type:string,id?:string){
  if(type!=='select'||typeof id!=='string')return
  if(slot!=='multi'&&!items.some(t=>t.id===id))return
  onSelect(id)
 }
 return <div className="uid-parts up-ext u-accessory" data-slot={slot} data-slot-id={screenId+'-'+slot} data-part={part.id} data-base-id={part.baseId}>
  <Widget key={part.id} id={part.id} variant={Number(part.id.slice(-2))} label={label} items={items} value={value} onAction={choose}/>
 </div>
}
