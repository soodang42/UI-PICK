import {useEffect,useRef,useState} from 'react'
import {Dialog} from '../Home'
import {apiFetch,hasServer} from '../ai/connection'
import type {BriefFile} from './model'

type Mode='text'|'reference'
type Status={token:string;available:boolean;remaining_krw:number;image_brief_max_krw:number|null}
const labels={text:'이미지 속 글 읽기',reference:'UI 디자인 참고'}

export async function imagePreview(file:File){
 if(file.size>12*1024*1024)throw Error('이미지는 12MB까지 첨부할 수 있어요.')
 const bytes=new Uint8Array(await file.slice(0,12).arrayBuffer())
 const kind = bytes[0]===255&&bytes[1]===216?'image/jpeg':
  bytes[0]===137&&String.fromCharCode(...bytes.slice(1,4))==='PNG'?'image/png':
  String.fromCharCode(...bytes.slice(0,4))==='RIFF'&&String.fromCharCode(...bytes.slice(8,12))==='WEBP'?'image/webp':''
 if(!kind)throw Error('PNG, JPG, WebP 이미지로 넣어 주세요.')
 const image=await createImageBitmap(file.slice(0,file.size,kind))
 try{
  const canvas=document.createElement('canvas')
  for(const side of [1440,1200,1000,800]){
   const scale=Math.min(1,side/Math.max(image.width,image.height))
   canvas.width=Math.max(1,Math.round(image.width*scale));canvas.height=Math.max(1,Math.round(image.height*scale))
   const context=canvas.getContext('2d',{alpha:false})!
   context.fillStyle='white';context.fillRect(0,0,canvas.width,canvas.height)
   context.drawImage(image,0,0,canvas.width,canvas.height)
   const data=canvas.toDataURL('image/jpeg',.78)
   if(data.length<=260_000)return data
  }
  throw Error('이미지가 너무 복잡해요. 필요한 부분만 잘라서 넣어 주세요.')
 }finally{image.close()}
}

export function ImageBrief({file,close,attach}:{file:File;close:()=>void;attach:(file:BriefFile)=>void}){
 const [preview,show]=useState(''),[mode,setMode]=useState<Mode>('text')
 const [result,setResult]=useState<string>(),[error,setError]=useState(''),[busy,setBusy]=useState(false)
 const [status,setStatus]=useState<Status|null|undefined>(hasServer?undefined:null)
 const pending=useRef<AbortController|null>(null)
 useEffect(()=>{
  const ctl=new AbortController()
  imagePreview(file).then(data=>{if(!ctl.signal.aborted)show(data)}).catch(e=>{
   if(!ctl.signal.aborted)setError(e instanceof Error?e.message:'이미지를 읽지 못했어요.')
  })
  if(hasServer)apiFetch('/api/status',{signal:ctl.signal}).then(res=>res.ok?res.json():null)
   .then(value=>{if(!ctl.signal.aborted)setStatus(value)}).catch(()=>{if(!ctl.signal.aborted)setStatus(null)})
  return ()=>{ctl.abort();pending.current?.abort()}
 },[file])
 const max=status?.image_brief_max_krw
 const available=!!status?.available&&typeof max==='number'&&status.remaining_krw>=max
 async function analyze(){
  if(!available||!status||!preview||pending.current)return
  const controller=new AbortController()
  pending.current=controller;setBusy(true);setError('')
  const timeout=window.setTimeout(()=>controller.abort(),40_000)
  try{
   const response=await apiFetch('/api/brief/image',{method:'POST',signal:controller.signal,
    headers:{'Content-Type':'application/json','X-UI-Pick':status.token},
    body:JSON.stringify({mode,consent:true,project_id:crypto.randomUUID(),artContact:preview})})
   if(!response.ok)throw Error('이미지 분석에 연결하지 못했어요. 팀 로그인과 이미지 분석 설정을 확인해 주세요.')
   const data=await response.json()
   if(data.source!=='ai')throw Error(data.error==='budget'?'AI 사용 예산이 부족해요.':'이미지를 분석하지 못했어요. 잠시 후 다시 시도해 주세요.')
   if(!data.text?.trim())throw Error('읽을 수 있는 글자를 찾지 못했어요. 더 선명한 이미지를 넣어 주세요.')
   setResult(data.text)
  }catch(e){
   if(pending.current===controller)setError(controller.signal.aborted?'이미지 분석 응답 시간이 초과됐어요.':e instanceof Error?e.message:'이미지 분석을 완료하지 못했어요.')
  }finally{
   clearTimeout(timeout)
   if(pending.current===controller){pending.current=null;setBusy(false)}
  }
 }
 return <Dialog title="이미지 기획 자료" close={close} width={620}>
  <div className="ip-image-brief">
   {preview&&<img src={preview} alt="분석할 이미지 미리보기"/>}
   {result===undefined?<fieldset disabled={busy}><legend>이미지를 어떻게 사용할까요?</legend>
    {(['text','reference'] as const).map(value=><label key={value}><input type="radio" name="image-brief-mode"
     value={value} checked={mode===value} onChange={()=>setMode(value)}/>{labels[value]}</label>)}
   </fieldset>:<label>기획에 넣을 내용<textarea rows={7} value={result} onChange={event=>setResult(event.target.value)}/></label>}
   {result===undefined&&<p>{available?'‘AI로 분석’을 누르면 미리보기 이미지 한 장을 팀 서버를 거쳐 외부 AI로 전송해요. 개인정보는 가려 주세요. 최대 '+max+'원으로 예상돼요.':
    status===undefined?'AI 연결을 확인하고 있어요.':!hasServer?'이미지 분석은 팀 서버에서 사용할 수 있어요.':'현재 이미지 분석을 사용할 수 없어요. 팀 로그인과 예산을 확인해 주세요.'}</p>}
   {error&&<p role="alert" className="ip-issue">{error}</p>}
   <footer>{result===undefined?<button type="button" className="btn primary" onClick={analyze}
    disabled={!available||!preview||busy}>{busy?'이미지 분석 중':'AI로 분석'}</button>:
    <button type="button" className="btn primary" disabled={!result.trim()} onClick={()=>attach({
     name:labels[mode]+' · '+file.name,text:(mode==='reference'?'화면 디자인 참고 사항\n':'')+result.trim(),source:'image'
    })}>기획에 추가</button>}</footer>
  </div>
 </Dialog>
}
