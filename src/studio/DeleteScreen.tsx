import {useState} from 'react'
import {Lock,Trash2} from 'lucide-react'
import {Dialog} from '../Home'
import {propertyLocked} from '../edits/locks'
import {removalPlan} from '../screens/flow'
import type {Project,Screen} from '../types'

type Props={
 p:Project;screens:Screen[];screen:Screen;current:string
 cancel:()=>void;confirm:(next:Project)=>void
}

export function DeleteScreen({p,screens,screen,current,cancel,confirm}:Props){
 const [redirect,setRedirect]=useState('')
 const {id,name}=screen
 // Include screens outside the ordered flow when checking incoming links.
 const {affected,candidates}=removalPlan({...p,journey:screens.map(s=>s.id)},id)
 const locked=screen.elements.some(el=>el.locked||Object.values(el.locks??{}).some(Boolean))
 const fixed=affected.find(({element})=>propertyLocked(element,'action'))
 const blocked=locked?'이 화면에 잠긴 요소가 있어요. 디자인 잠금을 먼저 풀어 주세요.':
  fixed?'‘'+fixed.screen.name+'’ 화면의 ‘'+fixed.element.label+'’ 연결이 잠겨 있어요. 먼저 잠금을 풀어 주세요.':''
 const alternatives=candidates.filter(s=>!p.planning?.inactive?.includes(s.id))
 const destination=alternatives.find(s=>s.id===redirect)
 const erase=()=>{
  if(blocked||screens.length<2||redirect&&!destination)return
  const at=screens.findIndex(s=>s.id===id)
  const neighbor=screens[at+1]??screens[at-1]
  const removedIds=new Set(screen.elements.map(el=>el.id))
  const incoming=new Set(affected.map(({element})=>element.id))
  const remaining=p.screens.filter(s=>s.id!==id).map(s=>{
   if(!s.elements.some(el=>incoming.has(el.id)))return s
   return {...s,elements:s.elements.map(el=>{
    if(!incoming.has(el.id))return el
    if(destination)return {...el,target:destination.id,tag:'custom-route'}
    return {...el,action:'none' as const,target:undefined,tag:el.tag==='journey-next'?undefined:el.tag}
   })}
  })
  const settings=p.routeSettings
  const journey=p.journey?.filter(key=>key!==id)
  const comparisons=p.comparisons&&{...p.comparisons}
  if(comparisons)delete comparisons[id]
  const prefix=JSON.stringify(['app',id]).slice(0,-1)+','
  const styleExceptions=p.styleExceptions&&Object.fromEntries(Object.entries(p.styleExceptions).filter(([key])=>!key.startsWith(prefix)))
  confirm({...p,screens:remaining,selectedScreen:current===id?neighbor.id:current,
   journey:p.journey?.length&&!journey?.length?[neighbor.id]:journey,
   comparisons,styleExceptions,routeSettings:settings&&{
    auth:settings.auth.filter(key=>key!==id),ends:settings.ends.filter(key=>key!==id),
    external:settings.external.filter(key=>!removedIds.has(key))
   }})
 }
 return <Dialog title={blocked?'화면을 삭제할 수 없어요':'화면을 정말 삭제할까요?'} close={cancel} width={410}>
  <div className="dr-delete-dialog">
   {blocked?<p><Lock size={15}/> {blocked}</p>:<>
    <p><strong>‘{name}’</strong> 화면과 그 안의 요소가 함께 삭제돼요. 실행 취소로 복원할 수 있어요.</p>
    {!!affected.length&&<div className="dr-delete-links">
     <p>이 화면으로 연결되는 버튼 {affected.length}개는 남아 있어요.</p>
     {alternatives.length?<label>삭제 후 연결
      <select className="u-field" value={redirect} onChange={e=>setRedirect(e.target.value)}>
       <option value="">연결 해제</option>
       {alternatives.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}
      </select>
     </label>:<p>버튼의 화면 연결만 해제돼요.</p>}
    </div>}
   </>}
   <div className="dr-delete-actions">
    <button type="button" className="btn" onClick={cancel}>{blocked?'닫기':'취소'}</button>
    {!blocked&&<button type="button" className="btn dr-confirm-delete" onClick={erase}><Trash2 size={15}/>화면 삭제</button>}
   </div>
  </div>
 </Dialog>
}
