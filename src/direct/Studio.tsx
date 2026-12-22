import {useEffect,useLayoutEffect,useRef,useState,type ReactNode} from 'react'
import {createPortal} from 'react-dom'
import {Check,Columns2,Download,Maximize,Minimize,MousePointer2,Pencil,Plus,RotateCcw,Square,X} from 'lucide-react'
import {Frame,downloadHome,validEdit,type Edit} from './Frame'
import {names,heading,type Model,type Work,type Sample} from './store'

type Props={
 work:Work;busy:boolean;error:string;unsaved:boolean;model:Model;close:()=>void
 stop:()=>void;update:(w:Work)=>void;settings:ReactNode;canSend:boolean;generate:()=>void
}
function Progress({model}:{model:Model}){
 const [seconds,tick]=useState(0)
 useEffect(()=>{
  const start=Date.now()
  const id=setInterval(()=>tick(Math.floor((Date.now()-start)/1000)),1000)
  return ()=>clearInterval(id)
 },[])
 return <div className="fd-progress">
  <span className="fd-orb" aria-hidden="true"/>
  <strong role="status">{names[model]}가 화면을 만들고 있어요</strong>
  <span>한 번 요청했어요 · {seconds}초</span>
 </div>
}

function Inspector({edit,sample,change,write}:{edit?:Edit;sample:Sample;change:(e?:Edit)=>void;write:(edits:Edit[])=>void}){
 const other=sample.edits.filter(e=>e.id!==edit?.id)
 const original=sample.edits.find(e=>e.id===edit?.id)
 return <div className="fd-edit">
  {edit?<form onSubmit={e=>{
    e.preventDefault()
    if(!validEdit(edit)||other.length>=128)return
    write([...other,edit]);change(undefined)
   }}>
    <label>문구<textarea aria-label="선택한 문구" value={edit.text} maxLength={500} onChange={e=>change({...edit,text:e.target.value})}/></label>
    <div>
     <label>글자색<input type="color" value={edit.color} onChange={e=>change({...edit,color:e.target.value})}/></label>
     <label>글자 크기<input type="number" min="8" max="96" value={edit.size||''} onChange={e=>change({...edit,size:Number(e.target.value)})}/></label>
    </div>
    <button className="btn primary" disabled={!validEdit(edit)||other.length>=128}><Check size={15}/>적용</button>
    {original&&<button type="button" className="btn" onClick={()=>{write(other);change(undefined)}}>이 문구 되돌리기</button>}
    {other.length>=128&&<small>수정 가능한 항목 수를 넘었어요.</small>}
   </form>:<p><MousePointer2 size={20}/>화면에서 바꿀 글자를 눌러 주세요.</p>}
  {!!sample.edits.length&&<button type="button" className="btn" onClick={()=>{write(sample.edits.slice(0,-1));change(undefined)}}><RotateCcw size={14}/>마지막 수정 취소</button>}
  <small>이 기기에만 적용돼요. AI에 다시 보내지 않아요.</small>
 </div>
}
export function Studio({work,busy,error,unsaved,model,close,stop,update,settings,canSend,generate}:Props){
 const modal=useRef<HTMLDialogElement>(null)
 const canvas=useRef<HTMLDivElement>(null)
 const [side,compare]=useState(false)
 const [editing,inspect]=useState(false)
 const [zoomed,zoom]=useState(false)
 const [edit,change]=useState<Edit>()
 const [size,resize]=useState({w:0,h:0})
 const chosen=work.items.find(v=>v.id===work.chosen)||work.items[0]
 const count=work.items.length
 const visible=side?work.items:chosen?[chosen]:[]
 const width=390,height=844
 const columns=side?Math.max(1,Math.min(count,Math.max(side&&size.w>=280?2:1,Math.floor((size.w+16)/270)))):1
 const scale=zoomed&&!side?1:Math.max(.12,Math.min(1,((size.w-16*(columns-1))/columns-4)/width,Math.max(380,size.h-44)/height))
 useLayoutEffect(()=>{
  const el=modal.current!
  el.showModal()
  const observer=new ResizeObserver(([entry])=>resize({w:entry.contentRect.width,h:entry.contentRect.height}))
  observer.observe(canvas.current!)
  return ()=>{observer.disconnect();el.close()}
 },[])
 useEffect(()=>{canvas.current?.scrollTo(0,0)},[side,zoomed,count])
 const choose=(v:Sample)=>{
  if(busy)return
  compare(false);inspect(false);change(undefined)
  if(v!==chosen)update({...work,chosen:v.id})
 }
 const write=(edits:Edit[])=>update({...work,items:work.items.map(s=>s===chosen?{...s,edits}:s)})
 return createPortal(<dialog ref={modal} className="fd-studio" data-testid="direct-studio" aria-label="자유 디자인"
  onCancel={e=>{e.preventDefault();e.stopPropagation();close()}}>
  <header className="fd-top">
   <div className="fd-brand"><strong>UI PICK</strong><span>자유 디자인</span></div>
   <details className="fd-prompt">
    <summary title="보낸 문장 전체 보기">{heading(work.text)}</summary><div>{work.text}</div>
   </details>
   {chosen&&<button className="btn" onClick={()=>downloadHome(chosen.html,chosen.edits,'UI PICK '+names[chosen.model]+' '+(work.items.indexOf(chosen)+1))}>
    <Download size={16}/>HTML 저장</button>}
   <button className="icon-btn" aria-label="시안 닫기" onClick={close}><X size={21}/></button>
  </header>
  {chosen&&<div className="fd-bar">
   <div className="fd-segment" aria-label="미리보기 크기" role="group">
    {!side&&<button onClick={()=>zoom(!zoomed)} aria-label={zoomed?'화면에 맞추기':'실제 크기'} aria-pressed={zoomed}>{zoomed?<Minimize size={16}/>:<Maximize size={16}/>}</button>}
   </div>
   {count>1&&<button className="btn" aria-pressed={side} disabled={busy} onClick={()=>{compare(!side);inspect(false);change(undefined);zoom(false)}}><Columns2 size={16}/>나란히 보기</button>}
   <button className="btn" disabled={busy} aria-pressed={editing} onClick={()=>{inspect(!editing);compare(false);change(undefined)}}><Pencil size={15}/>{editing?'수정 마치기':'직접 수정'}</button>
  </div>}
  <div className="fd-workspace">
   <div className="fd-canvas" ref={canvas}>
    {!chosen&&!busy&&<div className="fd-empty"><strong>첫 시안을 받지 못했어요</strong><span>다시 요청하거나 닫아서 문장을 바꿀 수 있어요.</span></div>}
    {!!size.w&&!!visible.length&&<div className="fd-set" style={{gridTemplateColumns:'repeat('+columns+',max-content)'}}>
     {visible.map(v=>{
      const label=names[v.model]+' '+String(work.items.indexOf(v)+1).padStart(2,'0')
      return <article key={v.id} data-testid="direct-result" className="fd-result" data-web="false" data-compact={side&&scale*width<265} data-selected={side&&v===chosen}>
       <div>
        {!side&&count>1?<select value={v.id} aria-label="시안 고르기" disabled={busy} onChange={e=>choose(work.items.find(it=>it.id===e.target.value)!)}>
         {work.items.map((it,k)=><option key={it.id} value={it.id}>{names[it.model]} {String(k+1).padStart(2,'0')}</option>)}
        </select>:<strong>{label}</strong>}
        <small>{v.effort==='medium'?'더 고민하기':'기본'}{!!v.edits.length&&' · 수정됨'}</small>
        {side&&<button className="btn small" aria-label="이 시안 열기" aria-pressed={v===chosen} disabled={busy} onClick={()=>choose(v)}>{v===chosen&&<Check size={14}/>}<span>이 시안 </span>열기</button>}
       </div>
       <Frame html={v.html} title={label} width={width} height={height} scale={scale} active={!busy&&!side}
        edits={v.edits} onPick={editing?change:undefined}/>
       {side&&<button className="fd-open" disabled={busy} aria-label={label+' 크게 보기'} onClick={()=>choose(v)}/>}
      </article>
     })}
    </div>}
   </div>
   {editing&&chosen&&<Inspector edit={edit} sample={chosen} change={change} write={write}/>}
   {busy&&<Progress model={model}/>}
  </div>
  {error&&<div className="fd-error" role="alert">{error}</div>}
  <footer>
   <small className={unsaved?"fd-warn":undefined}>{unsaved?'저장 공간을 확인하세요. 화면을 닫기 전에 HTML로 저장해 주세요.':side?'시안을 눌러 열어 보세요. 저장은 선택한 시안에 적용돼요.':chosen?'이 기기에 저장됨 · 카메라와 마이크는 미리보기에서 꺼져 있어요.':'작성한 문장만 보내요. 모델을 자동으로 바꾸지 않아요.'}</small>
   {canSend&&settings}
   {busy?<button className="btn" onClick={stop}><Square size={14}/>멈추기</button>:canSend&&<button className="btn primary"
    title="같은 문장을 한 번 더 보내요" onClick={()=>{inspect(false);change(undefined);compare(false);zoom(false);generate()}}><Plus size={17}/>{chosen?'한 장 더':'다시 요청'}</button>}
  </footer>
 </dialog>,document.body)
}
