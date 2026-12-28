import {useEffect,useRef,useState,type DragEvent,type ClipboardEvent} from 'react'
import {FileText,Paperclip,X,LoaderCircle,FileUp} from 'lucide-react'
import {Dialog} from '../Home'
import {readBrief,readableTypes,fileTypes} from './read'
import type {BriefFile} from './model'
import './intake.css'

export function useAttachments(files:BriefFile[],change:(next:BriefFile[])=>void,onImage?:(file:File)=>void,home=false) {
 const input=useRef<HTMLInputElement>(null)
 const [busy,read]=useState(false),[drag,highlight]=useState(false),[errors,report]=useState<string[]>([])
 const [view,preview]=useState<BriefFile>()
 const active=useRef(true),depth=useRef(0),reading=useRef(false)
 useEffect(()=>{active.current=true;return()=>{active.current=false}},[])
 async function load(incoming:FileList|null){
  if(!incoming?.length||reading.current)return
  const batch=Array.from(incoming)
  const images=onImage?batch.filter(f=>f.type.startsWith('image/')||/\.(?:png|jpe?g|webp)$/i.test(f.name)):[]
  reading.current=true;read(true);report([])
  const next=[...files],issues:string[]=[]
  if(images.length>1)issues.push('이미지는 한 번에 한 장씩 첨부해 주세요.')
  if(images.length===1)onImage?.(images[0])
  for(const f of batch){
   if(images.includes(f))continue
   try{
    const text=await readBrief(f)
    if(!active.current)return
    if(next.some(x=>x.name===f.name&&x.text===text))issues.push(f.name+' 파일은 이미 첨부했어요.')
    else next.push({name:f.name,text})
   }catch(e){issues.push(f.name+' · '+(e instanceof Error?e.message:'파일을 읽지 못했어요.'))}
  }
  if(!active.current)return
  if(next.length!==files.length)change(next)
  report(issues);read(false);reading.current=false
 }
 const stop=(e:DragEvent)=>{
  if(!e.dataTransfer.types.includes('Files'))return false
  e.preventDefault();e.stopPropagation();return true
 }
 const drop={
  'data-file-drag':drag||undefined,
  onPaste:onImage?(e:ClipboardEvent)=>{
   const files=e.clipboardData.files
   if(!Array.from(files).some(f=>f.type.startsWith('image/')))return
   e.preventDefault();e.stopPropagation();void load(files)
  }:undefined,
  onDragEnter:(e:DragEvent)=>{if(stop(e)){depth.current++;highlight(true)}},
  onDragOver:(e:DragEvent)=>{if(stop(e))e.dataTransfer.dropEffect='copy'},
  onDragLeave:(e:DragEvent)=>{if(stop(e)&&--depth.current<=0){depth.current=0;highlight(false)}},
  onDrop:(e:DragEvent)=>{if(stop(e)){depth.current=0;highlight(false);load(e.dataTransfer.files)}}
 }
 const button=<><input hidden type="file" multiple accept={onImage?fileTypes+',image/png,image/jpeg,image/webp':fileTypes} aria-label={onImage&&!home?'이미지 또는 문서 선택':'기획 파일 선택'} ref={input} disabled={busy} onChange={e=>{load(e.currentTarget.files);e.currentTarget.value=''}}/>
  <button type="button" className="ip-attach" aria-label={onImage&&!home?'이미지 또는 문서 첨부':undefined} title={home?readableTypes+' 파일 또는 이미지 첨부':onImage?'이미지를 잘라 비슷한 요소를 찾거나 문서를 첨부해요.':readableTypes+' 파일을 여러 개 선택하거나 끌어 놓으세요.'} onClick={()=>input.current?.click()} disabled={busy}>
   {busy?<LoaderCircle size={16}/>:<Paperclip size={16}/>}{busy?'읽는 중':'파일 첨부'}
  </button></>
 const list=<>
  {drag&&<div className="ip-drop"><FileUp size={20}/>여기에 파일을 놓으세요</div>}
  {!!files.length&&<div className="ip-files" aria-live="polite">{files.map((f,i)=>
   <div key={i} className="ip-file"><button type="button" title={f.name+' 내용 확인'} onClick={()=>preview(f)}><FileText size={17}/><b>{f.name}</b><span>{f.text.length.toLocaleString('ko-KR')}자</span></button>
    <button type="button" disabled={busy} aria-label={f.name+' 첨부 취소'} onClick={()=>{report([]);change(files.filter((_,j)=>i!==j))}}><X size={14}/></button></div>)}</div>}
  {!!errors.length&&<div role="alert" className="ip-issue"><span>{errors.join('\n')}</span><button type="button" aria-label="알림 닫기" onClick={()=>report([])}><X size={16}/></button></div>}
  {view&&<Dialog title="첨부 내용 확인" width={650} close={()=>preview(undefined)}>
   <div className="ip-source"><h3>{view.name}</h3><p>{view.text.length.toLocaleString('ko-KR')}자 · {view.source==='link'?'링크에서 읽은 본문이에요.':view.source==='image'?'이미지에서 읽어 온 내용이에요.':'이 브라우저에서 읽은 본문이에요.'}</p>
    <pre tabIndex={0}>{view.text}</pre>
    <div><button type="button" className="btn primary" onClick={()=>preview(undefined)}>확인</button></div>
   </div></Dialog>}
 </>
 return {button,list,busy,drop}
}
