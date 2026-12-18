import {useEffect,useRef,useState} from 'react'
import {Dialog} from '../Home'
import {Phone} from '../Phone'
import Website from '../web/Website'
import {properties,targets,stamp,validEdits,applyEdits,copyEdited,type Property,type Edit} from './model'
import type {Commit,Project} from '../types'
import './edits.css'

type Props={p:Project;surface:'app'|'web';owner:string;selected?:string;commit:Commit;copy?:(p:Project)=>void;close:()=>void}
type Status={available:boolean;token:string;model:string;remaining_krw:number}
const local=()=>location.protocol==='http:'&&['localhost','127.0.0.1','[::1]'].includes(location.hostname)
const options={mode:'same-origin',cache:'no-store',redirect:'error'} as const
export function ScopedEdit({p,surface,owner,selected,commit,copy,close}:Props){
 const current=useRef(p);current.current=p
 const [status,setStatus]=useState<Status>(),[message,note]=useState(''),[query,write]=useState(surface==='app'?'글자 크기를 18px로 바꿔 줘.':'글자색을 #123a7c로 바꿔 줘.')
 const [allowed,setAllowed]=useState<Property[]>(surface==='app'?['size']:['color'])
 const list=targets(p,surface,owner)
 const [chosen,choose]=useState<string[]>(()=>{const first=selected?list.find(t=>t.id===selected&&!t.locked):list.find(t=>!t.locked);return first?[first.id]:[]})
 const [consent,agree]=useState(false),[working,busy]=useState(false)
 const [response,setResponse]=useState<{snapshot:string;scope:ReturnType<typeof targets>;allowed:Property[];text:string;edits:Edit[];model:string}>()
 const [excluded,exclude]=useState<number[]>([]),[preview,showPreview]=useState(false)
 const running=useRef<AbortController|undefined>(undefined)
 const lastStamp=useRef(stamp(p)),active=useRef(true)
 const selectedTargets=list.filter(t=>chosen.includes(t.id)&&!t.locked)
 const selectedEdits=response?.edits.filter((_,i)=>!excluded.includes(i))??[]
 const next=response&&selectedEdits.length?applyEdits(p,response.snapshot,response.scope,response.allowed,response.text,selectedEdits):undefined
 useEffect(()=>{
  active.current=true
  if(!local()){note('다운로드한 HTML에서는 외부 AI를 호출할 수 없어요. 로컬 디자인 도우미나 직접 속성 편집을 사용할 수 있어요.');return()=>{active.current=false}}
  const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),6000)
  fetch('/api/status',{...options,signal:ctl.signal}).then(r=>r.ok?r.json():null).then(s=>{
   if(!active.current)return
   if(s?.available&&typeof s.token==='string'&&typeof s.model==='string')setStatus(s)
   else note('AI 서버가 준비되지 않았어요. 원본은 유지됩니다.')
  }).catch(()=>{if(active.current)note('AI 서버에 연결할 수 없어요. 원본은 유지됩니다.')}).finally(()=>clearTimeout(timer))
  return()=>{active.current=false;ctl.abort();clearTimeout(timer);running.current?.abort()}
 },[])
 useEffect(()=>{
  const key=stamp(p)
  if(key===lastStamp.current)return
  lastStamp.current=key;running.current?.abort();running.current=undefined;busy(false);setResponse(undefined)
  note('원본이 바뀌어 이전 응답을 폐기했어요. 범위를 다시 확인해 주세요.')
 },[p])
 function reset(){setResponse(undefined);exclude([]);agree(false);showPreview(false)}
 async function request(){
  if(!status||!consent||!selectedTargets.length||selectedTargets.length>10||!allowed.length||!query.trim()||running.current)return
  const scope=selectedTargets.map(t=>({...t,style:undefined})),snapshot=stamp(p),text=query.trim(),permitted=allowed.slice()
  const ctl=running.current=new AbortController(),timer=setTimeout(()=>ctl.abort(),35000)
  setResponse(undefined);busy(true);note('')
  try{
   const result=await fetch('/api/recommend',{...options,method:'POST',signal:ctl.signal,headers:{'Content-Type':'application/json','X-UI-Pick':status.token},
    body:JSON.stringify({project_id:p.id,task:'edit',surface,role:(surface==='app'?p.screens.find(s=>s.id===owner)?.roles:p.web?.pages.find(s=>s.id===owner)?.roles)?.every(r=>r==='admin')?'admin':'customer',text,
     candidate_ids:['modal','alert-dialog','typed-confirmation'],consent:true,
     elements:scope.map(t=>({id:t.alias,kind:t.kind,locked:false})),allowed_targets:scope.map(t=>t.alias)})})
   const data=await result.json()
   if(!active.current||running.current!==ctl||stamp(current.current)!==snapshot)return
   if(!result.ok||data.source!=='ai'||!validEdits(data.edits,scope,permitted,text)){
    note('허용하지 않은 대상·속성이 있거나 요청과 값이 달라 응답을 적용하지 않았어요.');return
   }
   setResponse({snapshot,scope,allowed:permitted,text,edits:data.edits,model:typeof data.model==='string'?data.model:status.model});exclude([])
  }catch{if(active.current&&running.current===ctl)note(ctl.signal.aborted?'요청을 중단했어요. 원본은 유지됩니다.':'응답을 받지 못했어요. 원본은 유지됩니다.')}
  finally{clearTimeout(timer);if(running.current===ctl){running.current=undefined;if(active.current)busy(false)}}
 }
 function save(asCopy=false){
  if(!response)return
  const updated=applyEdits(current.current,response.snapshot,response.scope,response.allowed,response.text,selectedEdits)
  if(!updated){note('원본·잠금·허용 범위가 달라 적용을 중단했어요. 다시 요청해 주세요.');return}
  if(asCopy&&copy)copy(copyEdited(updated))
  else commit(updated,'AI 선택 속성 수정 · '+selectedEdits.length+'건')
  close()
 }
 return <Dialog title="AI로 선택한 속성만 수정" width={820} close={close}>
  <div className="se-editor">
   <p>선택한 요소의 글자·색·위치만 수정해요. 문구·입력값·이동 대상과 잠금은 변경하지 않아요. 현재 화면의 앞쪽 20개 중 최대 10개를 고를 수 있고, 웹에서는 실제 지원하는 속성만 선택할 수 있어요.</p>
   {!list.length&&<p>이 페이지에는 수정 가능한 UI 요소가 없어요. 웹 제목·본문은 오른쪽 속성에서 직접 편집해 주세요.</p>}
   <div className="se-targets">{list.map(t=><label key={t.id}><input type="checkbox" checked={chosen.includes(t.id)} disabled={t.locked||working} onChange={()=>{choose(chosen.includes(t.id)?chosen.filter(id=>id!==t.id):[...chosen,t.id]);reset()}}/>{t.name}{t.locked?' · 잠김':''}</label>)}</div>
   <div className="se-properties">{(Object.keys(properties) as Property[]).map(k=><label key={k}><input type="checkbox" checked={allowed.includes(k)} disabled={working||!selectedTargets.every(t=>t.allowed.includes(k))} onChange={()=>{setAllowed(allowed.includes(k)?allowed.filter(v=>v!==k):[...allowed,k]);reset()}}/>{properties[k]}</label>)}</div>
   <textarea className="u-field" aria-label="AI 부분 수정 요청" maxLength={1800} value={query} disabled={working} onChange={e=>{write(e.target.value);reset()}} placeholder="예: 글자 크기 18px, 글자색 #123a7c, 가로 위치 12px"/>
   <p className="se-note">전송 내용: 위 요청문, 선택한 요소의 임시 번호와 UI 종류. 프로젝트 문구·첨부·입력값·다른 화면은 전송하지 않아요. 위치는 화면 경계를 고려해 −130~130px로 제한해요. 요청 후 취소해도 이미 처리한 요청에는 비용이 들 수 있어요.</p>
   <label><input type="checkbox" checked={consent} disabled={working} onChange={e=>agree(e.target.checked)}/> 전송할 요청과 범위를 확인했고 AI 요청에 동의해요.</label>
   <div className="se-buttons"><button className="btn primary" disabled={!status||!consent||working||!selectedTargets.length||selectedTargets.length>10||!allowed.length||!query.trim()} onClick={request}>{working?'응답 대기 중…':'변경안 요청'}</button>
    {working&&<button className="btn" onClick={()=>{running.current?.abort();running.current=undefined;busy(false);note('요청을 취소했어요. 이미 보낸 요청에는 비용이 들 수 있어요.')}}>요청 취소</button>}
    <span>{status?.model} {selectedTargets.length}/10개 선택</span></div>
   {message&&<p role="status">{message}</p>}
   {response&&<><p>AI 제안 · {response.model} · 선택한 변경만 한 번에 적용해요.</p>
    {response.edits.map((edit,i)=>{const target=response.scope.find(t=>t.alias===edit.target_id)!;return <label className="se-change" key={i}><input type="checkbox" checked={!excluded.includes(i)} onChange={()=>exclude(excluded.includes(i)?excluded.filter(v=>v!==i):[...excluded,i])}/><b>{target.name} · {properties[edit.property]}</b><span>{String(list.find(t=>t.id===target.id)?.style?.[edit.property]??'기본값')} → {edit.value}</span></label>})}
    <button className="btn" disabled={!next} onClick={()=>showPreview(!preview)}>전후 화면 {preview?'접기':'비교'}</button>
    {preview&&next&&<div className="se-previews">{[p,next].map((project,i)=><div key={i}><b>{i?'변경안':'원본'}</b><div inert>{surface==='app'?<Phone p={project} screen={project.screens.find(s=>s.id===owner)!}/>:<Website p={project} web={project.web!} page={project.web!.pages.find(s=>s.id===owner)!} running={false} navigate={()=>{}} inspect={()=>{}} insert={()=>{}}/>}</div></div>)}</div>}
    <div className="se-buttons"><button className="btn" onClick={close}>기존 유지</button>{copy&&<button className="btn" disabled={!next} onClick={()=>save(true)}>복사본에 적용</button>}<button className="btn primary" disabled={!next} onClick={()=>save()}>선택한 변경 적용</button></div>
   </>}
  </div>
 </Dialog>
}
