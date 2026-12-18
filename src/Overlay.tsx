import {useState,useEffect,useRef} from 'react'
import {CalendarCheck,Check,Receipt,ArrowRight,X,Info,Clock3,Undo2} from 'lucide-react'
import {art,styles} from './visual'
import {content} from './data'
import {Switch} from './Home'
import {Demo} from './library/Demo'
import type {El,Project} from './types'
import './overlay.css'
export const popups={modal:'중앙 확인창','bottom-sheet':'요약형 바텀시트','full-screen':'전체 화면 요약',toast:'결과 토스트'}
export const layouts=['아이콘 강조','제목 중심','매장 사진','영수증','세로 버튼','좌우 버튼']
export const isPopup=(id:string)=>['modal','alert-dialog','bottom-sheet','full-screen','toast','snackbar','summary-sheet','action-sheet','top-banner','progress-toast','multi-select-sheet','expanding-sheet','share-sheet','searchable-sheet','checklist-dialog','typed-confirmation'].includes(id)
type Popup=NonNullable<El['overlay']>
// Previously saved summary sheets share the bottom-sheet ID with the time picker.
export function overlayFor(el:El):Popup{
 return {type:el.type,variant:el.variant,placement:el.placement,motion:el.style?.motion,
  ...(el.type==='bottom-sheet'?{picker:true}:{})}
}
type LayerProps={p:Project;el:El;close:()=>void;confirm:(selection?:string)=>void;booking:{date:string;time:string};undo?:()=>void;message?:string}
const focusable='button:not(:disabled):not([inert] *),input:not(:disabled)'
export function Layer({p,el,close,confirm,booking,undo,message}:LayerProps){
 const o=el.overlay!,d=content[p.kind],l=o.layout||layouts[0]
 const type=o.type
 const sheet=type.endsWith('-sheet'),full=type==='full-screen',toast=['toast','snackbar','top-banner'].includes(type)
 const picker=sheet&&(type!=='bottom-sheet'||o.picker===true)
 const [leaving,setLeaving]=useState(false)
 const [hovered,hover]=useState(false)
 const [focused,focus]=useState(false)
 const snack=type==='snackbar'
 const canRestore=snack&&p.rules.reversible&&!!undo
 const ref=useRef<HTMLButtonElement>(null)
 const panel=useRef<HTMLDivElement>(null)
 const run=useRef(false)
 const exitTimer=useRef<ReturnType<typeof setTimeout>|undefined>(undefined)
 const reduced=()=>o.motion==='없음'||window.matchMedia('(prefers-reduced-motion: reduce)').matches
 const duration=leaving?o.exitDuration??o.duration??260:o.duration??260
 const easing=leaving?o.exitEasing??o.easing:o.easing
 const direction=leaving?o.exitDirection??o.direction:o.direction
 const dismiss=(ok=false,selection?:string)=>{if(run.current)return;run.current=true;setLeaving(true);exitTimer.current=setTimeout(()=>{close();if(ok)confirm(picker?selection:undefined)},reduced()?0:o.exitDuration??o.duration??260)}
 useEffect(()=>{
  const previous=document.activeElement as HTMLElement|null
  const start=ref.current||panel.current?.querySelector<HTMLElement>(focusable)
  start?.focus({preventScroll:true})
  return()=>{clearTimeout(exitTimer.current);if(previous?.isConnected)previous.focus({preventScroll:true})}
 },[])
 useEffect(()=>{
  if(!toast||hovered||focused)return
  const t=setTimeout(close,snack?6000:2400)
  return()=>clearTimeout(t)
 },[el,toast,snack,hovered,focused])
 const title=el.action==='request'?d.primary+(p.kind==='pet'?'을':'를')+(p.rules.approval?' 신청할까요?':' 확정할까요?'):el.action==='cancel'?d.primary+(p.kind==='pet'?'을':'를')+' 취소할까요?':'‘'+el.label+'’ 진행할까요?'
 const variant=o.variant||p.design.shape
 const color=variant===p.design.shape?p.design.accent:styles.find(s=>s.name===variant)?.color||p.design.accent
 const custom=picker||!['modal','alert-dialog','bottom-sheet','full-screen','toast','snackbar'].includes(type)
 const actions=<div className="ov-actions" style={{flexDirection:l==='세로 버튼'?(o.reverse?'column-reverse':'column'):o.reverse?'row-reverse':'row'}}><button onClick={()=>dismiss()}>취소</button><button ref={ref} onClick={()=>dismiss(true)}>확인</button></div>
 const sum=<div className="ov-sum"><b>{p.name}</b><span>{p.screens[0].elements.find(e=>e.id==='hero')?.label||d.item}</span><span><Clock3 size={14}/>{p.kind==='pet'?booking.date+' · '+booking.time:d.info}</span><b>{d.price}</b></div>
 if(snack)return <div className="ov-cover message" data-anchor={o.placement} data-motion={o.motion}
   style={{'--ov-time':(o.motion==='없음'?0:o.duration??260)+'ms','--ov-ease':o.easing||'ease-out'} as React.CSSProperties}>
   <div className="ov-window" role="status" data-direction={o.direction||'아래'}
     onMouseEnter={()=>hover(true)} onMouseLeave={()=>hover(false)} onFocus={()=>focus(true)}
     onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))focus(false)}}
     onKeyDown={e=>{if(e.key==='Escape'){e.stopPropagation();close()}}}
     style={{display:'flex',alignItems:'center',textAlign:'left',gap:8,borderRadius:o.radius??14,fontSize:13,background:'#191f32',color:'white'}}>
     <div style={{flex:1,minWidth:0,overflowWrap:'anywhere'}}><b>{message||(el.action==='navigate'?'이전 화면에서 이동했어요.':el.label)}</b>
       {!canRestore&&<small style={{fontSize:11,marginTop:2}}>{p.rules.reversible?'여기서는 되돌릴 수 없어요.':'이 작업은 되돌릴 수 없어요.'}</small>}
     </div>
     {canRestore&&<button type="button" onClick={()=>{if(run.current)return;run.current=true;close();undo?.()}}
       style={{display:'inline-flex',alignItems:'center',flexShrink:0,gap:4,minHeight:34,color:'#c1d2ff',fontWeight:740}}>
       <Undo2 size={14}/>실행 취소
     </button>}
     <button type="button" aria-label="안내 닫기" onClick={close} style={{display:'grid',placeItems:'center',minWidth:26,minHeight:34}}><X size={15}/></button>
   </div>
 </div>
 return <div className={'ov-cover'+(sheet?' sheet':'')+(full?' full':'')+(toast?' message':'')+(leaving?' leaving':'')} role="dialog" data-anchor={o.placement} data-motion={o.motion} aria-label="연결된 팝업" aria-modal="true"
   style={{alignItems:type==='top-banner'?'start':undefined,paddingTop:type==='top-banner'?44:undefined,background:toast?'transparent':'rgba(8,17,38,'+(o.shade??40)/100+')','--ov-accent':color,'--ov-time':(reduced()?0:duration)+'ms','--ov-ease':easing||(o.motion==='바운스'?'cubic-bezier(.25,1.55,.5,1)':'ease-out')} as React.CSSProperties}
   onKeyDown={e=>{if(e.key==='Escape'){e.stopPropagation();dismiss()}if(e.key==='Tab'){const a=e.currentTarget.querySelectorAll<HTMLElement>(focusable);if(!e.shiftKey&&e.target===a[a.length-1]){e.preventDefault();a[0].focus()}if(e.shiftKey&&e.target===a[0]){e.preventDefault();a[a.length-1].focus()}}}}
   onClick={e=>{if(e.target===e.currentTarget&&o.outside!==false)dismiss()}}>
   <div ref={panel} className="ov-window" data-picker={picker||undefined} style={{borderRadius:full?0:sheet?(o.radius??24)+'px '+(o.radius??24)+'px 0 0':o.radius??20}} data-skin={variant} data-direction={direction||(o.motion==='페이드'?'페이드':sheet||o.motion==='슬라이드'?'아래':'확대')}>
    {toast?<button onClick={()=>dismiss()}><Check size={17}/> {message||el.label+' 완료'}</button>:custom?<>{!picker&&<button className="ov-close" aria-label="팝업 닫기" onClick={()=>dismiss()}><X size={16}/></button>}<Demo id={type} variant={variant} motion={o.motion} position={o.placement} showcase onResult={dismiss}/></>:<>
     {sheet&&<i/>}{full&&<button className="ov-close" onClick={()=>dismiss()} title="돌아가기"><X size={20}/></button>}
     {(l==='매장 사진'||full||variant==='Illustration')&&<img src={art(p.kind)} alt=""/>}
     {l==='아이콘 강조'&&!full&&variant!=='Illustration'&&<div className="ov-symbol"><CalendarCheck size={24}/></div>}
     {l==='영수증'&&<Receipt size={24}/>}<h3>{title}</h3>
     {sheet||full||l==='영수증'?sum:<p>{p.name} · {p.kind==='pet'?booking.date+' '+booking.time:d.item}</p>}
     {el.action==='request'&&p.rules.approval&&<small>신청 후 관리자 승인이 필요해요.</small>}{actions}
    </>}
   </div>
 </div>
}
export function OverlaySettings({el,change,play}:{el:El;change:(e:El,why?:string)=>void;play:()=>void}){
 const o=el.overlay
 const update=(patch:Partial<Popup>)=>change({...el,overlay:{type:'modal',...o,...patch}},'팝업 속성 변경')
 return <div className="ov-settings">
  <div className="ins-heading"><b>누르면 열기</b>{o&&<button className="ed-plain" onClick={()=>change({...el,overlay:undefined},'팝업 연결 해제')}>연결 해제</button>}</div>
  <div className="ov-options">{Object.entries(popups).map(([id,name])=><button key={id} aria-pressed={o?.type===id&&!o?.picker} onClick={()=>update({type:id,picker:undefined})}><i data-ov={id}/>{name}</button>)}</div>
  {o&&<>
   {o.type==='toast'&&<p>토스트는 결과만 알려줘요. 확인이 필요하다면 중앙 확인창이나 시트를 선택하세요.</p>}
   {o.type==='snackbar'&&<p>스낵바는 동작을 먼저 실행해요. 복구할 수 있는 변경만 안내가 사라지기 전에 되돌릴 수 있어요.</p>}
   <div className="ins-line">구조<select aria-label="팝업 구조" value={o.layout||layouts[0]} onChange={e=>update({layout:e.target.value})}>{layouts.map(l=><option key={l}>{l}</option>)}</select></div>
   <div className="ins-line">스타일<select aria-label="팝업 스타일" value={o.variant||'Minimal'} onChange={e=>update({variant:e.target.value})}>{styles.map(l=><option key={l.name}>{l.name}</option>)}</select></div>
   <details><summary>배경 · 닫기 · 모션 설정</summary>
    <div className="ins-line">배경 가림<input type="range" aria-label="배경 가림" max={85} value={o.shade??40} onChange={e=>update({shade:+e.target.value})}/>{o.shade??40}%</div>
    <div className="ins-line">모서리<input type="range" aria-label="팝업 모서리" max={40} value={o.radius??20} onChange={e=>update({radius:+e.target.value})}/>{o.radius??20}px</div>
    <div className="ins-line">바깥을 눌러 닫기<Switch label="바깥을 눌러 닫기" checked={o.outside!==false} onChange={()=>update({outside:o.outside===false})}/></div>
    <div className="ins-line">확인 버튼 먼저<Switch label="확인 버튼 먼저" checked={!!o.reverse} onChange={()=>update({reverse:!o.reverse})}/></div>
    <div className="ins-line">등장 방향<select aria-label="등장과 퇴장" value={o.direction||(o.type==='bottom-sheet'?'아래':'확대')} onChange={e=>update({direction:e.target.value,motion:'기본'})}>{['확대','아래','위','왼쪽','오른쪽','페이드'].map(x=><option key={x}>{x}</option>)}</select></div>
    <div className="ins-line">시간<input type="range" min={50} max={800} step={10} aria-label="지속 시간" value={o.duration??260} onChange={e=>update({duration:+e.target.value})}/>{o.duration??260}ms</div>
    <div className="ins-line">속도 변화<select aria-label="감속" value={o.easing||'ease-out'} onChange={e=>update({easing:e.target.value})}><option value="linear">일정하게</option><option value="ease-out">천천히 멈춤</option><option value="ease-in-out">부드럽게</option></select></div>
    <div className="ins-line">퇴장 방향<select aria-label="퇴장 방향" value={o.exitDirection||o.direction||(o.type==='bottom-sheet'?'아래':'확대')} onChange={e=>update({exitDirection:e.target.value})}>{['확대','아래','위','왼쪽','오른쪽','페이드'].map(x=><option key={x}>{x}</option>)}</select></div>
    <div className="ins-line">퇴장 시간<input type="range" min={50} max={800} step={10} aria-label="퇴장 시간" value={o.exitDuration??o.duration??260} onChange={e=>update({exitDuration:+e.target.value})}/>{o.exitDuration??o.duration??260}ms</div>
    <div className="ins-line">퇴장 감속<select aria-label="퇴장 감속" value={o.exitEasing||o.easing||'ease-out'} onChange={e=>update({exitEasing:e.target.value})}><option value="linear">일정하게</option><option value="ease-out">천천히 멈춤</option><option value="ease-in-out">부드럽게</option></select></div>
   </details>
   <button className="ed-plain" onClick={play}>실행해서 버튼 눌러보기<ArrowRight size={14}/></button>
  </>}
 </div>
}
