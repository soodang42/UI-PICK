import {useMemo,useEffect,useRef,useState,type FormEvent} from 'react'
import {ArrowUp,Check,Copy,Download,FileCode2,LockKeyhole,LockKeyholeOpen,MessageCircle,Undo2,X} from 'lucide-react'
import {KitControls} from './KitControls'
import {widgetCommand} from './widget'
import {editBlocks} from './assembly'
import {where} from './Accessory'
import {selectedOption,choices,brief,interpret,type Look} from './styling'
import './edit-panel.css'
import './home-actions.css'
import {exportStudio} from './portable'
import {planKit} from './recommendKit'
import {KitLab} from './KitLab'
const hints:Look={
 film:'기종 비교에서 표를 바꾸면 고른 카메라와 금액이 유지돼요.',
 stage:'신청 상세에서 일정 조정을 열어 보세요. 확정하기 전까지 시간을 바꿀 수 있어요.',
 route:'이동 조건에서 우회 경로를 비교해 보세요.',
 press:'인쇄 설정에서 메뉴와 저장 버튼을 바꿀 수 있어요.',
 audio:'녹음 구간을 골라 저장 버튼을 확인해 보세요.'
}
interface Props{
 reveal:(key:string)=>string|undefined
 app:any;v:number;os:string;look:Look;locked:(k:string)=>boolean;input?:{request:string,reason:string,notes?:string[]}
 change:(k:string,id:string)=>void;lock:(k:string,on:boolean)=>void;undo:()=>void;canUndo:boolean;close:()=>void
}
export function EditPanel({reveal,app,v,os,look,locked,input,change,lock,undo,canUndo,close}:Props){
 const rows=choices(app.key,v,os),s=app.specs[v]
 const [text,set]=useState(''),[question,send]=useState(''),[status,inform]=useState(''),[copied,copy]=useState(false)
 const [shareStatus,setShareStatus]=useState('')
 const [opened,announce]=useState<{key:string,text:string}|null>(null)
 function showPart(key:string){
  const error=reveal(key)
  announce({key,text:error||(key==='profile'?'멤버 관리에서 초대를 눌러 보세요.':'열었어요. 디자인을 골라 비교해 보세요.')})
 }
 const doc=useRef<HTMLDialogElement>(null),preview=useRef<HTMLTextAreaElement>(null)
 const message=useRef<HTMLDivElement>(null)
 const content=brief(app,v,os,look,locked,input)
 const widget=question?widgetCommand(question,look.kitWidget,locked('kit')):undefined
 const compose=widget??(question?editBlocks(question,look.kit,locked('kit')):undefined)
 const response=question?interpret(question,rows,look,locked):null
 const plans=useMemo(()=>question?planKit(question):[],[question])
 const batch=plans.length>1
 const recommendation=response&&!response.undo&&response.lock===undefined&&!(response.row&&locked(response.row.key))&&
  !/잠금|잠가|잠궈|금지/.test(question)&&(batch||(!compose&&!response.option))?plans[0]:null
 const handledTogether=!!recommendation&&batch&&!(compose&&plans.every(g=>g.native))&&!widget&&!/(?:앞으로|맨\s*앞|빼줘|없애줘|제거해|삭제해|지워줘)/.test(question)
 function customize(k:string,value:string){send('');inform('');change(k,value)}
 useEffect(()=>{if(question)message.current?.scrollIntoView({block:'nearest'})},[question])
 function ask(e:FormEvent){
  e.preventDefault()
  if(text.trim()){send(text.trim());inform('');set('')}
 }
 function apply(){
  if(!response)return
  if(compose?.value!==undefined)change(widget?'kitWidget':'kit',compose.value)
  else if(response.undo&&canUndo)undo()
  else if(response.row){
   if(response.lock!==undefined)lock(response.row.key,response.lock)
   else if(response.option)change(response.row.key,response.option.id)
  }
  inform(response.undo?'마지막 변경을 되돌렸어요.':'적용 완료 · '+(compose?.message??response.message))
  send('')
 }
 function download(){
  const blob=URL.createObjectURL(new Blob([content],{type:'text/markdown;charset=utf-8'}))
  const a=document.createElement('a')
  a.href=blob;a.download='UI-PICK-'+s.id+'-'+os+'.md';a.click()
  setTimeout(()=>URL.revokeObjectURL(blob),1000)
 }
 async function clipboard(){
  try {await navigator.clipboard.writeText(content);copy(true)}
  catch{preview.current?.select();copy(document.execCommand('copy'))}
 }
 const tip=hints[app.key]||'홈에서 하단 메뉴를 바꾸거나 MY의 설정에서 알림 방식을 확인해 보세요.'
 const example=rows.some(r=>r.key==='buttonSize')?'버튼 크기 조금 줄여줘':'모서리를 살짝 둥글게'
 return <aside className="ui-edit" aria-label="선택한 디자인 편집">
  <header><span><small>시안 {'ABC'[v]} · {app.title}</small><b>{s.title}</b></span><button aria-label="패널 닫기" onClick={close}><X size={18}/></button></header>
  <main>
   <p className="edit-tip">{tip}</p>
   <form onSubmit={ask} className="edit-prompt">
    <label htmlFor="style-ask"><MessageCircle size={15}/>말로 바꾸기 <em>기기에서 처리</em></label>
    <div><textarea id="style-ask" rows={2} value={text} onChange={e=>set(e.target.value)} onKeyDown={e=>{
     if(e.key==='Enter'&&!e.shiftKey&&!e.nativeEvent.isComposing&&e.keyCode!==229){
      e.preventDefault();e.currentTarget.form?.requestSubmit()
     }
    }} placeholder={example} autoComplete="off"/><button type="submit" disabled={!text.trim()} aria-label="변경안 확인"><ArrowUp size={16}/></button></div>
    <small>여러 기능을 함께 적어도 돼요. 예) 예약 날짜를 고르고 완료 알림을 잠깐 띄워줘</small>
   </form>
   <div className="edit-reply" aria-live="polite" ref={message}>
    {response?<><small>{question}</small><b>{response.undo&&!canUndo?'되돌릴 변경이 없거나 잠겨 있어요.':handledTogether?plans.length+'가지 기능을 찾았어요. 필요한 것만 골라 보세요.':recommendation&&!batch?recommendation.action+'에 어울리는 요소를 골라 보세요.':compose?.message??response.message}</b>
     <span><button type="button" onClick={()=>send('')}>닫기</button>
     {!handledTogether&&(compose?compose.value!==undefined:response.undo?canUndo:response.option||response.lock!==undefined)&&<button type="button" onClick={apply}><Check size={14}/>적용</button>}</span>
    </>:status&&<small>{status}</small>}
   </div>
   <KitLab current={plans} app={app} v={v} shape={look.shape} prompt={recommendation?question:question?null:''} request={input?.request||''} value={look.kit||''} locked={locked('kit')} onChange={next=>customize('kit',next)}/>
   <KitControls value={look.kit||''} onChange={next=>customize('kit',next)} change={customize} locked={locked('kit')} lock={on=>{lock('kit',on);send('');inform('')}} look={look}/>
   {rows.map(r=>{
    const now=selectedOption(r,look),held=locked(r.key)
    return <section key={r.key}>
     <div><strong>{r.key==='dock'?'탭 디자인':r.title}</strong><button title={r.title+' 잠금'} aria-pressed={held} onClick={()=>{lock(r.key,!held);send('');inform('')}}>{held?<LockKeyhole size={14}/>:<LockKeyholeOpen size={14}/>}</button></div>
     <select data-setting={r.key} aria-label={r.title} disabled={held} value={now.id} onChange={e=>{send('');inform('');change(r.key,e.target.value)}}>
      {r.choices.map((o,i)=><option key={o.id} value={o.id}>{i+1}. {o.name}</option>)}
     </select>
     {where[r.key]&&<>
       <small className="edit-location">{where[r.key]}</small>
       <button type="button" className="edit-jump" aria-label={r.title+' 위치 보기'} onClick={()=>showPart(r.key)}>앱에서 보기 <ArrowUp size={13}/></button>
       {opened?.key===r.key&&<small className="edit-location" role="status">{opened.text}</small>}
     </>}
     {now.pro&&<details><summary>{now.easyName||now.name}</summary><small>{now.use} · {now.pro}. {now.con}.</small></details>}
    </section>
   })}
   <section className="kit-save">
    <button type="button" onClick={()=>{try{exportStudio(app,v,os,look,locked);setShareStatus('파일을 열면 지금 고른 시안부터 시작해요.')}catch{setShareStatus('파일을 만들지 못했어요. 최신 스튜디오 파일에서 다시 시도하세요.')}}}><Download size={15}/>편집한 앱 HTML 저장</button>
    <small role="status">{shareStatus||'앱 모음과 이 시안의 디자인 설정만 담아요. 요청 문장과 체험 기록은 빠져요.'}</small>
   </section>
  </main>
  <footer>
   <button className="ui-undo" disabled={!canUndo} onClick={()=>{send('');inform('');undo()}}><Undo2 size={15}/>교체 되돌리기</button>
   <button className="brief-open" onClick={()=>{copy(false);doc.current?.showModal()}}><FileCode2 size={16}/>개발 지시서</button>
  </footer>
  <dialog className="brief-doc" ref={doc} aria-label="개발 지시서">
   <header><span><small>{s.title} · {os==='ios'?'iOS':'Android'}</small><b>개발 지시서</b></span><button aria-label="지시서 닫기" onClick={()=>doc.current?.close()}><X size={19}/></button></header>
   <p>{input?.request?'이 탭에서 입력한 요청을 포함해요. 공유 전에 내용을 확인해 주세요.':'이 앱의 예시 설명과 선택한 시안의 설정을 담았어요.'}</p>
   <textarea aria-label="지시서 내용" ref={preview} readOnly value={content}/>
   <footer><button onClick={download}><Download size={16}/>파일 저장</button><button onClick={clipboard}>{copied?<Check size={16}/>:<Copy size={16}/>}{copied?'복사했어요':'지시서 복사'}</button></footer>
  </dialog>
 </aside>
}
