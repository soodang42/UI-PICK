import {useEffect,useRef,useState} from 'react'
import {requestSizeMessage} from '../intake/model'
import {Dialog} from '../Home'
import {apiFetch,filePage,hasServer,teamConnectionError,teamNotice,teamServer} from '../ai/connection'
import {Phone} from '../Phone'
import Website from '../web/Website'
import {properties,scopedTargets,relatedOwners,stamp,validEdits,applyEdits,copyEdited,type Property,type Edit} from './model'
import type {Commit,Project} from '../types'
import './edits.css'

type Props={initialText?:string;p:Project;surface:'app'|'web';owner:string;selected?:string;commit:Commit;copy?:(p:Project)=>void;close:()=>void}
type Status={available:boolean;token:string;model:string;remaining_krw:number}
export function ScopedEdit({p,surface,owner,selected,commit,copy,close,initialText}:Props){
 const current=useRef(p);current.current=p
 const [status,setStatus]=useState<Status>(),[message,note]=useState(''),[query,write]=useState(initialText||(surface==='app'?'글자 크기를 18px로 바꿔 줘.':'글자색을 #123a7c로 바꿔 줘.'))
 const [allowed,setAllowed]=useState<Property[]>(surface==='app'?['size']:['color'])
 const [owners,setOwners]=useState([owner])
 const related=relatedOwners(p,surface,owner)
 const list=scopedTargets(p,surface,owners)
 const key=(t:{owner:string;id:string})=>t.owner+'/'+t.id
 const [chosen,choose]=useState<string[]>(()=>{const first=selected?list.find(t=>t.id===selected&&!t.locked):list.find(t=>!t.locked);return first?[key(first)]:[]})
 const [consent,agree]=useState(false),[working,busy]=useState(false)
 const [response,setResponse]=useState<{snapshot:string;scope:ReturnType<typeof scopedTargets>;allowed:Property[];text:string;edits:Edit[];model:string}>()
 const [excluded,exclude]=useState<number[]>([]),[preview,showPreview]=useState(false)
 const running=useRef<AbortController|undefined>(undefined)
 const lastStamp=useRef(stamp(p)),active=useRef(true)
 const selectedTargets=list.filter(t=>chosen.includes(key(t))&&!t.locked&&related.find(r=>r.id===t.owner)?.permitted)
 const selectedEdits=response?.edits.filter((_,i)=>!excluded.includes(i))??[]
 const next=response&&selectedEdits.length?applyEdits(p,response.snapshot,response.scope,response.allowed,response.text,selectedEdits):undefined
 useEffect(()=>{setAllowed(rows=>rows.filter(k=>selectedTargets.every(t=>t.allowed.includes(k))))},[JSON.stringify(selectedTargets.map(t=>[key(t),t.allowed]))])
 useEffect(()=>{
  active.current=true
  if(!hasServer){note(filePage?'다운로드한 HTML에서는 외부 AI를 호출할 수 없어요. 로컬 디자인 도우미나 직접 속성 편집을 사용할 수 있어요.':'AI 편집은 HTTPS 팀 주소에서 사용할 수 있어요.');return()=>{active.current=false}}
  const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),6000)
  apiFetch('/api/status',{signal:ctl.signal}).then(r=>r.ok?r.json():null).then(s=>{
   if(!active.current)return
   if(s?.available&&typeof s.token==='string'&&typeof s.model==='string')setStatus(s)
   else note(!s&&teamServer?teamConnectionError:'AI 서버가 준비되지 않았어요. 원본은 유지됩니다.')
  }).catch(()=>{if(active.current)note(teamServer?teamConnectionError:'AI 서버에 연결할 수 없어요. 원본은 유지됩니다.')}).finally(()=>clearTimeout(timer))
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
  const scope=selectedTargets.map(t=>({...t})),snapshot=stamp(p),text=query.trim(),permitted=allowed.slice()
  const ctl=running.current=new AbortController(),timer=setTimeout(()=>ctl.abort(),35000)
  setResponse(undefined);busy(true);note('')
  try{
   const result=await apiFetch('/api/recommend',{method:'POST',signal:ctl.signal,headers:{'Content-Type':'application/json','X-UI-Pick':status.token},
    body:JSON.stringify({project_id:p.id,task:'edit',surface,role:(surface==='app'?p.screens.find(s=>s.id===owner)?.roles:p.web?.pages.find(s=>s.id===owner)?.roles)?.every(r=>r==='admin')?'admin':'customer',text,
     candidate_ids:['modal','alert-dialog','typed-confirmation'],consent:true,
     elements:scope.map(t=>({id:t.alias,kind:t.kind,locked:false})),allowed_targets:scope.map(t=>t.alias),allowed_properties:permitted})})
   const data=result.status===413?{error:'size'}:await result.json()
   if(!active.current||running.current!==ctl||stamp(current.current)!==snapshot)return
   if(data.error==='size'||data.fallback_reason==='size'){note(requestSizeMessage);return}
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
   <p>선택한 요소와 속성만 수정해요. 문구·입력값·이동 대상과 잠금은 유지해요. 화면마다 앞쪽 20개 중 총 10개까지 고를 수 있어요. 동작 수정은 기존 연결이 유효하고 권한이 있는 앱 버튼에서 지원해요.</p>
   <details><summary>영향받는 화면과 수정 범위 · {p.device||'웹 '+p.web?.viewport}</summary><p>같은 요구사항과 입력·동작 경로를 확인한 목록이에요. 선택하지 않은 화면은 보류하고 원본을 유지해요. 다른 권한의 화면은 함께 수정하지 않아요.</p>{related.map(r=><label className="se-owner" key={r.id}><input type="checkbox" aria-label={r.name+' 수정 범위'} checked={owners.includes(r.id)} disabled={working||!r.permitted} onChange={e=>{setOwners(e.target.checked?[...owners,r.id]:owners.filter(id=>id!==r.id));reset()}}/>{r.name} · {r.reason}{!r.permitted?' · 권한 범위 다름':''}</label>)}</details>
   {!!related.filter(r=>r.reason!=='별도 화면'&&!owners.includes(r.id)).length&&<p className="se-note">연관 화면 중 {related.filter(r=>r.reason!=='별도 화면'&&!owners.includes(r.id)).length}개는 보류해요. 공통 표현이나 동작을 바꾸면 보류한 화면과 차이가 생길 수 있으니 적용 전 범위를 확인해 주세요.</p>}
   {!list.length&&<p>이 페이지에는 수정 가능한 UI 요소가 없어요. 웹 제목·본문은 오른쪽 속성에서 직접 편집해 주세요.</p>}
   <div className="se-targets">{list.map(t=><label key={key(t)}><input type="checkbox" checked={chosen.includes(key(t))} disabled={t.locked||working||!related.find(r=>r.id===t.owner)?.permitted} onChange={()=>{choose(chosen.includes(key(t))?chosen.filter(id=>id!==key(t)):[...chosen,key(t)]);reset()}}/>{t.name}{owners.length>1?' · '+related.find(r=>r.id===t.owner)?.name:''}{t.locked?' · 잠김':''}{t.allowed.length<5?' · 허용: '+t.allowed.map(k=>properties[k]).join('·'):''}</label>)}</div>
   <div className="se-properties">{(Object.keys(properties) as Property[]).map(k=><label key={k}><input type="checkbox" checked={allowed.includes(k)} disabled={working||!selectedTargets.length||!selectedTargets.every(t=>t.allowed.includes(k))} onChange={()=>{setAllowed(allowed.includes(k)?allowed.filter(v=>v!==k):[...allowed,k]);reset()}}/>{properties[k]}</label>)}</div>
   <textarea className="u-field" aria-label="AI 부분 수정 요청" value={query} disabled={working} onChange={e=>{write(e.target.value);reset()}} placeholder="예: 글자 크기 18px, 글자색 #123a7c, 가로 위치 12px"/>
   <p className="se-note">전송 내용: 위 요청문, 선택한 요소의 임시 번호·UI 종류와 허용 속성. 프로젝트 문구·첨부·입력값·화면 이름은 전송하지 않아요. 예: 글꼴 Arial, 여백 16px, 애니메이션 없음, 동작 none. 위치는 −130~130px로 제한해요.</p>
   {teamServer&&<p className="se-note">{teamNotice}</p>}
   <label><input type="checkbox" checked={consent} disabled={working} onChange={e=>agree(e.target.checked)}/> 전송할 요청과 범위를 확인했고 AI 요청에 동의해요.</label>
   <div className="se-buttons"><button className="btn primary" disabled={!status||!consent||working||!selectedTargets.length||selectedTargets.length>10||!allowed.length||!query.trim()} onClick={request}>{working?'응답 대기 중…':'변경안 요청'}</button>
    {working&&<button className="btn" onClick={()=>{running.current?.abort();running.current=undefined;busy(false);note('요청을 취소했어요.')}}>요청 취소</button>}
    <span>{status?.model} {selectedTargets.length}/10개 선택</span></div>
   {message&&<p role="status">{message}</p>}
   {response&&<><p>AI 제안 · {response.model} · 선택한 변경만 한 번에 적용해요.</p>
    {response.edits.map((edit,i)=>{const target=response.scope.find(t=>t.alias===edit.target_id)!;return <label className="se-change" key={i}><input type="checkbox" checked={!excluded.includes(i)} onChange={()=>exclude(excluded.includes(i)?excluded.filter(v=>v!==i):[...excluded,i])}/><b>{related.find(r=>r.id===target.owner)?.name} · {target.name} · {properties[edit.property]}</b><span>{String(edit.property==='action'?target.action:target.style?.[edit.property]??'기본값')} → {edit.value}</span></label>})}
    <button className="btn" disabled={!next} onClick={()=>showPreview(!preview)}>전후 화면 {preview?'접기':'비교'}</button>
    {preview&&next&&[...new Set(response.scope.map(t=>t.owner))].map(id=><div key={id}><b>{related.find(r=>r.id===id)?.name}</b><div className="se-previews">{[p,next].map((project,i)=><div key={i}><b>{i?'변경안':'원본'}</b><div inert>{surface==='app'?<Phone p={project} screen={project.screens.find(s=>s.id===id)!}/>:<Website p={project} web={project.web!} page={project.web!.pages.find(s=>s.id===id)!} running={false} navigate={()=>{}} inspect={()=>{}} insert={()=>{}}/>}</div></div>)}</div></div>)}
    <div className="se-buttons"><button className="btn" onClick={close}>기존 유지</button>{copy&&<button className="btn" disabled={!next} onClick={()=>save(true)}>복사본에 적용</button>}<button className="btn primary" disabled={!next} onClick={()=>save()}>선택한 변경 적용</button></div>
   </>}
  </div>
 </Dialog>
}
