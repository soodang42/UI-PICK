import {ChevronRight,Copy,Folder,FolderOpen,GripVertical,Group,History,Lock,Trash2,Ungroup,Unlock,X} from 'lucide-react'
import {useEffect,useRef,type Dispatch,type SetStateAction,type TouchEvent as ReactTouchEvent} from 'react'
import type {El} from '../types'
import {uid} from '../data'
import {duplicateSelection} from '../edits/groups'
import {typeName} from '../Inspector'
import {filterLabels,filterType} from '../screens/social/inbox'

type Props={
 elements:El[];checked:string[];setChecked:(ids:string[])=>void
 folded:string[];setFolded:Dispatch<SetStateAction<string[]>>
 lock:(items:El[],name:string)=>void;remove:(items:El[],name:string)=>void
 reorder:(id:string,pos:number)=>void;save:(items:El[],why:string)=>void
 history:()=>void;notify:(message:string)=>void
}

export function LayerTree({elements,checked,setChecked,folded,setFolded,lock,remove,reorder,save,history,notify}:Props){
 const tree=useRef<HTMLDivElement>(null)
 const stopTouch=useRef<()=>void>(()=>{})
 const suppress=useRef(false)
 useEffect(()=>()=>stopTouch.current(),[])
 const follow=checked.at(-1)
 useEffect(()=>{
  const list=tree.current
  if(!list||!follow)return
  const row=Array.from(list.querySelectorAll<HTMLElement>('[data-layer]')).find(node=>node.dataset.layer===follow)
  row?.scrollIntoView({block:'nearest'})
 },[follow])
 const clearDrop=()=>tree.current?.querySelectorAll<HTMLElement>('[data-drop]').forEach(n=>delete n.dataset.drop)
 const mark=(row:HTMLElement,y:number)=>{
  clearDrop()
  const rect=row.getBoundingClientRect()
  const after=y>=rect.top+rect.height/2
  row.dataset.drop=after?'after':'before'
  return Number(row.dataset.index)+(after?1:0)
 }
 // Allow normal scrolling until a long press starts a touch drag.
 const startTouch=(event:ReactTouchEvent<HTMLDivElement>,item:El)=>{
  stopTouch.current()
  if(item.locked||item.locks?.position||event.touches.length!==1||(event.target as Element).closest('button,input'))return
  const row=event.currentTarget,list=tree.current!,origin=event.touches[0]
  let active=false,dest=-1
  const timer=window.setTimeout(()=>{active=true;row.dataset.moving='true'},320)
  const move=(e:globalThis.TouchEvent)=>{
   const touch=e.touches[0]
   if(!active){if(Math.hypot(touch.clientX-origin.clientX,touch.clientY-origin.clientY)>8)stop();return}
   if(e.cancelable)e.preventDefault()
   const bounds=list.getBoundingClientRect()
   if(touch.clientY<bounds.top+22)list.scrollTop-=12
   if(touch.clientY>bounds.bottom-22)list.scrollTop+=12
   const target=document.elementFromPoint(touch.clientX,touch.clientY)?.closest<HTMLElement>('[data-layer]')
   dest=target&&list.contains(target)?mark(target,touch.clientY):-1
   if(dest<0)clearDrop()
  }
  const stop=()=>{
   clearTimeout(timer);delete row.dataset.moving;clearDrop()
   row.removeEventListener('touchmove',move);row.removeEventListener('touchend',end);row.removeEventListener('touchcancel',stop)
   stopTouch.current=()=>{}
  }
  const end=(e:globalThis.TouchEvent)=>{
   stop()
   if(!active)return
   if(e.cancelable)e.preventDefault()
   if(dest>=0)reorder(item.id,dest)
  }
  stopTouch.current=stop
  row.addEventListener('touchmove',move,{passive:false})
  row.addEventListener('touchend',end,{passive:false})
  row.addEventListener('touchcancel',stop)
 }
 const names=elements.map(el=>el.type===filterType?filterLabels(el).join(' · '):el.label.trim()||typeName(el)||'요소')
 const numbers=names.map((name,i)=>names.indexOf(name)===names.lastIndexOf(name)?0:names.slice(0,i+1).filter(n=>n===name).length)
 const groups=new Map<string,number[]>()
 elements.forEach((el,i)=>{
  if(!el.group)return
  const members=groups.get(el.group)??[]
  members.push(i)
  groups.set(el.group,members)
 })
 const selected=elements.filter(el=>!el.locked&&checked.includes(el.id))
 const ids=selected.map(el=>el.id)
 const count=ids.length
 const grouped=selected.some(el=>!!el.group)
 const sameGroup=grouped&&selected.every(el=>el.group===selected[0].group)
 const toggle=(keys:string[])=>{
  if(!keys.length)return notify('잠긴 요소예요. 자물쇠를 눌러 잠금을 풀 수 있어요.')
  const on=keys.every(key=>checked.includes(key))
  setChecked(on?checked.filter(id=>!keys.includes(id)):[...new Set([...checked,...keys])])
 }
 const regroup=(join:boolean)=>{
  const group=join?uid():undefined
  const next=elements.map(el=>ids.includes(el.id)?{...el,group}:el)
  const prior=new Set(selected.map(el=>el.group))
  // Dissolve a lone remainder when splitting an existing folder.
  const cleaned=next.map(el=>el.group&&prior.has(el.group)&&!el.locked&&next.filter(a=>a.group===el.group).length===1?{...el,group:undefined}:el)
  save(cleaned,join?'그룹화':'그룹 해제')
  setChecked(ids)
  notify(join?count+'개 요소를 그룹으로 묶었어요.':'선택한 요소를 그룹에서 분리했어요.')
 }
 const row=(i:number)=>{
  const el=elements[i],name=names[i]+(numbers[i]?' '+numbers[i]:''),fixed=el.locked||el.locks?.position
  const picked=ids.includes(el.id)
  const choose=()=>toggle(el.locked?[]:[el.id])
  return <div key={el.id} className="ed-layer ed-sort" data-layer={el.id} data-index={i} data-checked={picked} data-locked={!!el.locked}
   draggable={!fixed} onTouchStart={ev=>startTouch(ev,el)} onContextMenu={e=>{if(e.currentTarget.dataset.moving)e.preventDefault()}}
   onClick={e=>{if(!suppress.current&&!(e.target as Element).closest('button,input'))choose()}}
   onDragStart={e=>{suppress.current=true;e.dataTransfer.setData('text/plain',el.id);e.dataTransfer.effectAllowed='move';e.currentTarget.dataset.moving='true'}}
   onDragEnd={e=>{delete e.currentTarget.dataset.moving;clearDrop();window.setTimeout(()=>suppress.current=false,0)}}
   onDragOver={e=>{e.preventDefault();mark(e.currentTarget,e.clientY)}}
   onDragLeave={e=>{if(!e.currentTarget.contains(e.relatedTarget as Node|null))delete e.currentTarget.dataset.drop}}
   onDrop={e=>{e.preventDefault();window.setTimeout(()=>suppress.current=false,0);const pos=mark(e.currentTarget,e.clientY);clearDrop();reorder(e.dataTransfer.getData('text/plain'),pos)}}>
   <GripVertical size={15} aria-hidden="true"/>
   <input type="checkbox" aria-label={name+' 선택'} disabled={el.locked} checked={picked} onChange={choose}/>
   <span className="ly-name" title={name}><span>{names[i]}</span>{numbers[i]>0&&<small>{numbers[i]}</small>}</span>
   <button className="ly-lock" title={el.locked?'잠금 해제':'잠금'} aria-label={name+(el.locked?' 잠금 해제':' 잠금')} onClick={()=>lock([el],name)}>{el.locked?<Lock size={15}/>:<Unlock size={15}/>}</button>
   <button className="ly-delete" title="삭제" aria-label={name+' 삭제'} aria-haspopup="dialog" onClick={()=>remove([el],name)}><Trash2 size={15}/></button>
  </div>
 }
 let number=0
 return <>
  <div className="ly-bar">
   <b aria-live="polite">{count?count+'개 선택':'레이어'}{!count&&<small>{elements.length}</small>}</b>
   {count>=2&&!sameGroup&&<button className="ly-join" onClick={()=>regroup(true)}><Group/>그룹화</button>}
   {grouped&&<button className="ly-ungroup" onClick={()=>regroup(false)}><Ungroup/>그룹 해제</button>}
   {!!count&&<button title="선택 복제" aria-label="선택 복제" onClick={()=>{save(duplicateSelection(elements,ids,uid),'선택 복제');notify(count+'개 요소를 목록 끝에 복제했어요.')}}><Copy/></button>}
   {count?<button title="선택 해제" aria-label="레이어 선택 해제" onClick={()=>setChecked([])}><X/></button>:<button onClick={history}><History/>기록</button>}
  </div>
  <div className="ly-tree" ref={tree} aria-label="레이어 목록">
   {elements.map((el,i)=>{
    const group=el.group,indices=group&&groups.get(group)
    if(!group||!indices||indices.length<2)return row(i)
    if(indices[0]!==i)return null
    const members=indices.map(n=>elements[n])
    const keys=members.filter(e=>!e.locked).map(e=>e.id)
    const locked=!keys.length,open=!folded.includes(group),name='그룹 '+(++number)
    const selectedCount=keys.filter(key=>ids.includes(key)).length
    const FolderIcon=open?FolderOpen:Folder
    return <section className="ly-folder" key={group} aria-label={name} data-open={open}>
     <div className="ly-head" onClick={e=>{if(!(e.target as Element).closest('button,input'))toggle(keys)}}>
      <button className="ly-expand" aria-expanded={open} aria-label={name+(open?' 접기':' 펼치기')} onClick={()=>setFolded(prev=>open?[...prev,group]:prev.filter(key=>key!==group))}><ChevronRight size={15}/></button>
      <input type="checkbox" disabled={locked} checked={!locked&&selectedCount===keys.length} aria-label={name+' 전체 선택'}
       ref={node=>{if(node)node.indeterminate=selectedCount>0&&selectedCount<keys.length}}
       onChange={()=>toggle(keys)}/>
      <span className="ly-folder-name"><FolderIcon size={16}/><b>{name}</b><small>{members.length}</small></span>
      <button className="ly-lock" aria-label={name+(locked?' 잠금 해제':' 잠금')} title={locked?'그룹 잠금 해제':'그룹 잠금'} onClick={()=>lock(members,name)}>{locked?<Lock size={15}/>:<Unlock size={15}/>}</button>
      <button className="ly-delete" aria-label={name+' 삭제'} title="그룹 삭제" aria-haspopup="dialog" onClick={()=>remove(members,name)}><Trash2 size={15}/></button>
     </div>
     {open&&<div className="ly-children">{indices.map(row)}</div>}
    </section>
   })}
  </div>
  {!elements.length&&<p className="ly-empty">이 화면에 요소를 추가해 보세요.</p>}
 </>
}
