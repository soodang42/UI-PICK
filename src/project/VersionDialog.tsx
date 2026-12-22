import {useEffect,useRef,useState} from 'react'
import type {Project} from '../types'
import {apiFetch,teamServer} from '../ai/connection'
import {changes,coverageLines} from './versions'
import {requireMobileProject} from '../intake/mobile'
import {readProject} from './model'
import './versions.css'
import {ScreenCheck} from './ScreenCheck'

type Entry={key:string;label:string;at:string;name:string;projectId:string}
const prefix='uipick.snapshot.'
async function remote(body:object){
 const signal=AbortSignal.timeout(15000)
 const status=await apiFetch('/api/status',{signal})
 if(!status.ok)throw Error('팀 작업실에 다시 로그인해 주세요.')
 const response=await apiFetch('/api/versions',{method:'POST',signal,headers:{'Content-Type':'application/json','X-UI-Pick':(await status.json()).token},body:JSON.stringify(body)})
 if(!response.ok)throw Error(response.status===413?'4MB를 넘어요. JSON으로 보관하세요.':'서버 저장소 연결을 확인하고 다시 시도하세요.')
 return response.json()
}

export function Versions({current,close,open,apply}:{current?:Project;close:()=>void;open:(x:Project)=>void;apply:(x:Project)=>void}){
 const dialog=useRef<HTMLDialogElement>(null)
 const [label,setLabel]=useState(''),[message,setMessage]=useState(''),[busy,setBusy]=useState(false)
 const [local,setLocal]=useState<Entry[]>([]),[cloud,setCloud]=useState<Entry[]>([])
 const [old,setOld]=useState<Project>()
 function refresh(){
  const rows:Entry[]=[]
  for(const key of Object.keys(localStorage).filter(k=>k.startsWith(prefix))){
   try{const row=JSON.parse(localStorage.getItem(key)!).entry;if(typeof row?.at==='string'&&prefix+row.key===key)rows.push(row)}catch{continue}
  }
  setLocal(rows.sort((a,b)=>b.at.localeCompare(a.at)))
 }
 useEffect(()=>{dialog.current?.showModal();try{refresh()}catch{setMessage('브라우저 저장 공간을 확인하세요.')}},[])
 async function run(fn:()=>void|Promise<void>){
  setBusy(true);setMessage('')
  try{await fn()}catch(e){setMessage(e instanceof Error?e.message:'저장 공간과 연결을 확인하세요.')}finally{setBusy(false)}
 }
 function save(design:Project,title:string){
  const entry={key:crypto.randomUUID(),at:new Date().toISOString(),name:design.name,projectId:design.id,label:title}
  try{localStorage.setItem(prefix+entry.key,JSON.stringify({entry,design}))}
  catch{throw Error('기기 저장 공간이 부족해요. 내보내기에서 JSON을 먼저 보관하세요.')}
  refresh()
 }
 function list(rows:Entry[],online=false){
  return rows.map(row=>{
   const get=()=>requireMobileProject(readProject(JSON.parse(localStorage.getItem(prefix+row.key)!).design))
   return <article key={row.key}>
    <div><strong>{row.label}</strong><br/>{row.name} · {new Date(row.at).toLocaleString('ko-KR')}</div>
    <button className="btn small" onClick={()=>run(async()=>{setOld(online?requireMobileProject(readProject(await remote({key:row.key}))):get())})}>살펴보기</button>
    {!online&&teamServer&&<button className="btn small" onClick={()=>run(async()=>{
     if(!confirm('기획 원문, 첨부와 이력을 포함한 전체 설계를 내 팀 계정 저장소에 올릴까요?'))return
     await remote({key:row.key,label:row.label,design:get()})
     setMessage('서버에 저장했어요.');setCloud(await remote({}))
    })}>서버에 저장</button>}
    {!online&&<button className="btn small" onClick={()=>{if(confirm('기기에 저장한 이 버전을 삭제할까요?')){localStorage.removeItem(prefix+row.key);refresh()}}}>기기에서 삭제</button>}
   </article>
  })
 }
 return <dialog ref={dialog} className="version-panel" onCancel={close} aria-label="버전 저장·복원">
  <header><h2>버전 저장·복원</h2><button className="btn small" onClick={close}>닫기</button></header>
  <fieldset disabled={busy}>
   {current&&<><p>{current.name} · 현재 v{current.revision} · 자동 저장과 별도로 보관해요.</p>
    <form onSubmit={e=>{e.preventDefault();void run(()=>{save(current,label.trim());setLabel('');setMessage('이 기기에 저장했어요.')})}}>
     <input aria-label="버전 이름" placeholder="예) 첫 시안" maxLength={80} value={label} onChange={e=>setLabel(e.target.value)}/>
     <button className="btn primary" disabled={!label.trim()}>기기에 저장</button>
    </form></>}
   <p role="status">{busy?'처리 중…':message}</p>
   {old&&<section><h3>{old.name} · v{old.revision} · {new Date(old.updated).toLocaleString('ko-KR')}</h3>
    <ScreenCheck key={old.id+'-'+old.updated} project={old}/>
    <p>{old.history.slice(-2).join(' · ')}</p>
    <button className="btn primary" onClick={()=>run(()=>{if(current)save(current,'전체 복원 전');open(old)})}>전체를 사본으로 열기</button>
    {current&&old.id===current.id&&<details open><summary>현재 설계와 비교 · 선택 복원</summary>
     <p>이전 값으로 바뀝니다. 잠금이나 연결 충돌은 먼저 해결하세요.</p>
     {changes(current,old).map((change,i)=><article key={i}>{change.label}<button className="btn small" onClick={()=>run(()=>apply(change.restore()))}>이 부분 복원</button></article>)}
    </details>}
    <details><summary>요구사항 연결 확인</summary>{coverageLines(old).map((line,i)=><p key={i}>{line}</p>)}</details>
   </section>}
   <h3>이 기기의 버전</h3>{local.length?list(local):'아직 저장한 버전이 없어요.'}
   {teamServer&&<><h3>내 팀 계정</h3><button className="btn" onClick={()=>run(async()=>{const rows=await remote({});setCloud(rows);if(!rows.length)setMessage('서버에 저장한 버전이 없어요.')})}>서버 버전 불러오기</button>{list(cloud,true)}</>}
  </fieldset>
 </dialog>
}
