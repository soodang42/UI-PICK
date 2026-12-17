import {DeviceControl} from '../intake/Targets'
import {BriefButton} from '../brief/Studio'
import {GapHub} from '../gaps/GapHub'
import {ArrowRight,ChevronLeft,Copy,GripVertical,PenLine,Plus,Play,Redo2,Sparkles,Undo2,X,Shuffle,SlidersHorizontal,Palette,ChevronRight} from 'lucide-react'
import {useMemo,useState} from 'react'
import type {Project,Screen,Commit} from '../types'
import {Phone} from '../Phone'
import {changeOrder,ordered,suggestFlow,generateFlow,removalPlan,removePage,duplicatePage} from './flow'
import {buildPlanned} from '../planning/generate'
import {getScene} from './spec'
import {Dialog} from '../Home'
import {Naming} from '../intake/Naming'
import {applyName} from '../intake/names'
import {CharacterButton} from '../character/Editor'
import {LayoutBar} from '../open/Presentation'
import {ConceptPicker} from '../concepts/Gallery'
import './board.css'
type BoardProps={p:Project;update:Commit;edit:(id:string)=>void;watch:(id:string)=>void;pick:(id:string)=>void;insert:(at:number)=>void;undo:()=>void;redo:()=>void;canUndo:boolean;canRedo:boolean;highlight?:string;reveal:(id:string)=>void}
export function Board({p,update,edit,watch,pick,insert,undo,redo,canUndo,canRedo,highlight,reveal}:BoardProps){
 const list=ordered(p),{why}=suggestFlow(p)
 const [drag,dragging]=useState(''),[over,target]=useState(''),[pending,remove]=useState<Screen>(),[ask,restore]=useState(false)
 const [rename,name]=useState<Screen>(),[label,set]=useState('')
 const [redirect,setRedirect]=useState('')
 const plan=pending?removalPlan(p,pending.id):undefined
 const suggestion=useMemo(()=>{
  if(!ask)return
  if(!p.planning)return generateFlow(p)
  const merged=buildPlanned(p,p.planning,true)
  return {...p,screens:merged.screens,journey:merged.journey}
 },[p,ask])
 const recommended=suggestion?ordered(suggestion):[]
 const ids=list.map(s=>s.id)
 const home=list.find(s=>s.id==='app-feed')??list.find(s=>s.id===p.selectedScreen)??list[0]
 const [more,showMore]=useState(false)
 const [naming,showNaming]=useState(false)
 const move=(id:string,to:number)=>{
  if(to<0||to>=ids.length||ids.indexOf(id)===to)return
  const next=ids.filter(s=>s!==id)
  next.splice(to,0,id)
  update(changeOrder(p,next),'화면 순서 변경')
  reveal(id)
 }
 return <section className="fl-board">
  <div className="fl-head">
   <div>
    <button className="fl-kicker nm-choose" title="이름 추천" aria-label="이름 추천" onClick={()=>showNaming(true)}>
      {!p.planning&&p.journeyName&&p.journeyName!==p.name&&<span>{p.journeyName} · </span>}{p.name}<PenLine size={13}/>
    </button>
    {naming&&<Naming p={p} close={()=>showNaming(false)} save={name=>update(applyName(p,name),'프로젝트 이름 변경')}/>}
      <h1>내 앱 화면 <span>{list.length}개</span></h1>
      {p.planning&&<small className="nm-provenance">{p.source}</small>}
   </div>
   <div className="fl-actions">
    <button className="btn" onClick={()=>watch(ids[0])}><Play size={15}/>처음부터 체험</button>
    <button className="btn primary fl-start" onClick={()=>edit(home.id)}>{home.id==='app-feed'&&home.name==='홈'?'홈 화면 편집':'화면 편집'}<ArrowRight size={16}/></button>
   </div>
  </div>
  <div className="fl-bar">
   <ConceptPicker p={p} commit={update}/>
   <button className="btn fl-add" onClick={()=>insert(list.length)}><Plus size={16}/>화면 추가</button>
   <BriefButton p={p} commit={update} finish={edit}/>
   <CharacterButton p={p} commit={update}/>
   {!p.concept&&<LayoutBar p={p} update={update}/>}
   <div className="u-spacer"/>
   <button className="fl-more-tools" aria-expanded={more} aria-controls="fl-optional" onClick={()=>showMore(!more)}><SlidersHorizontal size={15}/>더보기</button>
   {(canUndo||canRedo)&&<>
    <button className="icon-btn" title="실행 취소" onClick={undo} disabled={!canUndo}><Undo2 size={16}/></button>
    <button className="icon-btn" title="다시 실행" onClick={redo} disabled={!canRedo}><Redo2 size={16}/></button>
   </>}
  </div>
  <div className="fl-optional" id="fl-optional" hidden={!more}>
   <div className="ip-kicker"><DeviceControl board p={p} screen={list.find(s=>s.id===p.selectedScreen)||list[0]} edit={edit} update={update}/>
    <button className="fl-reset" onClick={()=>restore(true)}><Shuffle size={14}/>다시 추천</button>
   </div>
   <GapHub p={p} commit={update} locate={id=>edit(id)} undo={undo}/>
   <p>{p.planning?p.plan.purpose:why}</p>
  </div>
  <div className="sk-grid fl-grid">{list.map((s,i)=>{
   const spec=getScene(s.id)
   return <article id={'flow-'+s.id} className="fl-card" key={s.id} data-page={s.id} data-highlight={s.id===highlight} data-over={over===s.id&&drag!==s.id} data-drag={drag===s.id} draggable
    onKeyDown={e=>{
     if(!e.altKey||!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return
     e.preventDefault()
     move(s.id,i+(['ArrowLeft','ArrowUp'].includes(e.key)?-1:1))
    }}
    onDragStart={e=>{e.dataTransfer.setData('text/plain',s.id);dragging(s.id)}}
    onDragEnd={()=>{dragging('');target('')}} onDragOver={e=>{e.preventDefault();target(s.id)}}
    onDrop={e=>{e.preventDefault();if(drag)move(drag,i);dragging('');target('')}}>
    <div className="fl-title"><GripVertical size={14}/><em>{String(i+1).padStart(2,'0')}</em><button title="화면 이름 변경" onClick={()=>{name(s);set(s.name)}}>{s.name}<PenLine size={12}/></button>
     <button className="fl-copy" title={s.name+' 복제'} aria-label={s.name+' 복제'} onClick={()=>{const next=duplicatePage(p,s);update(next,'화면 복제');reveal(next.selectedScreen)}}><Copy size={14}/></button>
     <button title={s.name+' 흐름에서 빼기'} disabled={list.length===1} onClick={()=>{setRedirect(removalPlan(p,s.id).suggested?.id||'');remove(s)}}><X size={15}/></button></div>
    <button type="button" className="sk-scape" data-tint={i%6} data-scene={spec?.key} onClick={()=>spec?pick(spec.key):edit(s.id)} aria-label={s.name+' 디자인 선택'}><div inert><Phone p={p} screen={s}/></div><span>{spec?'3가지 디자인 보기':'직접 편집'}</span></button>
    <div className="fl-tools"><button aria-label={s.name+' 앞으로'} title="앞으로 이동 · Alt + ←" disabled={!i} onClick={()=>move(s.id,i-1)}><ChevronLeft size={16}/></button>
     <button aria-label={s.name+' 뒤로'} disabled={i===list.length-1} onClick={()=>move(s.id,i+1)}><ChevronRight size={16}/></button><div className="u-spacer"/>
     {spec&&<button className="fl-looks" title="디자인 3가지 비교" aria-label={s.name+' 디자인 바꾸기'} onClick={()=>pick(spec.key)}><Palette size={14}/>디자인</button>}
     <button onClick={()=>watch(s.id)} aria-label={s.name+' 실행'} title="이 화면부터 체험"><Play size={14}/></button>
     <button className="fl-edit" onClick={()=>edit(s.id)}>편집<ArrowRight size={13}/></button>
    </div>
    <button title={s.name+' 다음에 추가'} aria-label={s.name+' 다음에 추가'} className="fl-plus" onClick={()=>insert(i+1)}><Plus size={15}/></button>
   </article>
  })}
  <button className="fl-more" onClick={()=>insert(list.length)}><Plus size={28}/><b>화면 추가하기</b></button></div>
  {pending&&plan&&<Dialog title="흐름에서 뺄까요?" close={()=>remove(undefined)}>
   <p>‘{pending.name}’은 화면 추가에서 다시 넣을 수 있어요. 바로 되돌리려면 실행 취소를 눌러 주세요.</p>
   {pending.id===ids[0]&&<p>‘{list[1].name}’이 첫 화면이 돼요.</p>}
   {plan.affected.length>0&&<div className="fl-impact"><strong>이 화면으로 오는 버튼 {plan.affected.length}개</strong>
    {plan.affected.map(({screen,element:e})=><p key={screen.id+'-'+e.id}>{screen.name} · {e.label}{e.locked?' (잠김 · 연결 유지)':''}</p>)}
    {plan.affected.some(a=>!a.element.locked)&&<label>대신 열 화면<select className="u-field" value={redirect} onChange={e=>setRedirect(e.target.value)}>
     {plan.candidates.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}<option value="">기존 연결 유지</option>
    </select></label>}
    {(!redirect||plan.affected.some(a=>a.element.locked))&&<p>기존 연결을 유지한 버튼은 순서에서 빠진 ‘{pending.name}’을 계속 열어요.</p>}
   </div>}
   <div className="fl-confirm"><button className="btn" onClick={()=>remove(undefined)}>취소</button><button className="btn primary" onClick={()=>{update(removePage(p,pending.id,redirect),'화면 흐름에서 제외');remove(undefined)}}>흐름에서 빼기</button></div>
  </Dialog>}
  {rename&&<Dialog title="화면 이름 변경" close={()=>name(undefined)}><form className="u-flex" onSubmit={e=>{e.preventDefault();if(!label.trim())return;update({...p,screens:p.screens.map(s=>s.id===rename.id?{...s,name:label.trim()}:s)},'화면 이름 변경');name(undefined)}}><input className="u-field" autoFocus maxLength={23} value={label} onChange={e=>set(e.target.value)}/><button disabled={!label.trim()} className="btn primary">변경</button></form></Dialog>}
  {ask&&suggestion&&<Dialog title="추천 순서로 다시 구성할까요?" close={()=>restore(false)}><p className="u-sub ip-summary">{p.idea}</p>
   <div className="fl-road" style={{flexWrap:'wrap'}}>{recommended.map(({id,name},i)=><div key={id}><b>{i+1}. {name}{!ids.includes(id)&&<small> 추가</small>}</b></div>)}</div>
   <p>직접 만든 화면과 기존 순서는 유지해요. {recommended.length===ids.length?'지금 구성에 필요한 화면이 모두 있어요.':(recommended.length-ids.length)+'개 화면을 사이에 추가해요.'}</p>
   <div className="fl-confirm"><button className="btn" onClick={()=>restore(false)}>취소</button><button className="btn primary" onClick={()=>{update(suggestion,'아이디어에 맞춰 흐름 재구성');restore(false)}}>추천 순서 적용</button></div></Dialog>}
 </section>
}
