import {DeviceControl} from '../intake/Targets'
import {BriefButton} from '../brief/Studio'
import {GapHub} from '../gaps/GapHub'
import {ArrowRight,ChevronLeft,GripVertical,PenLine,Plus,Play,Redo2,Sparkles,Undo2,X,Shuffle,SlidersHorizontal,Palette,ChevronRight} from 'lucide-react'
import {useState} from 'react'
import type {Project,Screen,Commit} from '../types'
import {Phone} from '../Phone'
import {changeOrder,ordered,suggestFlow,generateFlow} from './flow'
import {getScene} from './spec'
import {Dialog} from '../Home'
import './board.css'
type BoardProps={p:Project;update:Commit;edit:(id:string)=>void;watch:(id:string)=>void;pick:(id:string)=>void;insert:(at:number)=>void;undo:()=>void;redo:()=>void;canUndo:boolean;canRedo:boolean;highlight?:string;reveal:(id:string)=>void}
export function Board({p,update,edit,watch,pick,insert,undo,redo,canUndo,canRedo,highlight,reveal}:BoardProps){
 const list=ordered(p),{title,why,order}=suggestFlow(p)
 const [drag,dragging]=useState(''),[over,target]=useState(''),[pending,remove]=useState<Screen>(),[ask,restore]=useState(false)
 const [rename,name]=useState<Screen>(),[label,set]=useState('')
 const ids=list.map(s=>s.id)
 const home=list.find(s=>s.id==='app-feed')??list.find(s=>s.id===p.selectedScreen)??list[0]
 const [more,showMore]=useState(false)
 const move=(id:string,to:number)=>{
  if(ids.indexOf(id)===to)return
  const next=ids.filter(s=>s!==id)
  next.splice(to,0,id)
  update(changeOrder(p,next),'화면 순서 변경')
  reveal(id)
 }
 return <section className="fl-board">
  <div className="fl-head">
   <div>
    <span className="fl-kicker"><Sparkles size={14}/>{p.journeyName||title}</span>
    <h1>내 앱 화면 <span>{list.length}개</span></h1>
   </div>
   <div className="fl-actions">
    <button className="btn" onClick={()=>watch(ids[0])}><Play size={15}/>처음부터 체험</button>
    <button className="btn primary fl-start" onClick={()=>edit(home.id)}>{home.id==='app-feed'&&home.name==='홈'?'홈 화면 편집':'화면 편집'}<ArrowRight size={16}/></button>
   </div>
  </div>
  <div className="fl-bar">
   <button className="btn fl-add" onClick={()=>insert(list.length)}><Plus size={16}/>화면 추가</button>
   <BriefButton p={p} commit={update} finish={edit}/>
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
   <p>{why}</p>
  </div>
  <div className="sk-grid fl-grid">{list.map((s,i)=>{
   const spec=getScene(s.id)
   return <article id={'flow-'+s.id} className="fl-card" key={s.id} data-page={s.id} data-highlight={s.id===highlight} data-over={over===s.id&&drag!==s.id} data-drag={drag===s.id} draggable
    onDragStart={e=>{e.dataTransfer.setData('text/plain',s.id);dragging(s.id)}}
    onDragEnd={()=>{dragging('');target('')}} onDragOver={e=>{e.preventDefault();target(s.id)}}
    onDrop={e=>{e.preventDefault();if(drag)move(drag,i);dragging('');target('')}}>
    <div className="fl-title"><GripVertical size={14}/><em>{String(i+1).padStart(2,'0')}</em><button title="화면 이름 변경" onClick={()=>{name(s);set(s.name)}}>{s.name}<PenLine size={12}/></button><button title={s.name+' 흐름에서 빼기'} disabled={list.length===1} onClick={()=>remove(s)}><X size={15}/></button></div>
    <button type="button" className="sk-scape" data-tint={i%6} data-scene={spec?.key} onClick={()=>spec?pick(spec.key):edit(s.id)} aria-label={s.name+' 디자인 선택'}><div inert><Phone p={p} screen={s}/></div><span>{spec?'3가지 디자인 보기':'직접 편집'}</span></button>
    <div className="fl-tools"><button aria-label={s.name+' 앞으로'} disabled={!i} onClick={()=>move(s.id,i-1)}><ChevronLeft size={16}/></button>
     <button aria-label={s.name+' 뒤로'} disabled={i===list.length-1} onClick={()=>move(s.id,i+1)}><ChevronRight size={16}/></button><div className="u-spacer"/>
     {spec&&<button className="fl-looks" title="디자인 3가지 비교" aria-label={s.name+' 디자인 바꾸기'} onClick={()=>pick(spec.key)}><Palette size={14}/>디자인</button>}
     <button onClick={()=>watch(s.id)} aria-label={s.name+' 실행'} title="이 화면부터 체험"><Play size={14}/></button>
     <button className="fl-edit" onClick={()=>edit(s.id)}>편집<ArrowRight size={13}/></button>
    </div>
    <button title={s.name+' 다음에 추가'} aria-label={s.name+' 다음에 추가'} className="fl-plus" onClick={()=>insert(i+1)}><Plus size={15}/></button>
   </article>
  })}
  <button className="fl-more" onClick={()=>insert(list.length)}><Plus size={28}/><b>화면 추가하기</b></button></div>
  {pending&&<Dialog title="흐름에서 뺄까요?" close={()=>remove(undefined)}><p className="u-sub">‘{pending.name}’을 순서에서 제외해요. 화면 추가에서 다시 넣을 수 있어요.</p><div className="fl-confirm"><button className="btn" onClick={()=>remove(undefined)}>취소</button><button className="btn primary" onClick={()=>{update(changeOrder(p,ids.filter(id=>id!==pending.id)),'화면 흐름에서 제외');remove(undefined)}}>흐름에서 빼기</button></div></Dialog>}
  {rename&&<Dialog title="화면 이름 변경" close={()=>name(undefined)}><form className="u-flex" onSubmit={e=>{e.preventDefault();if(!label.trim())return;update({...p,screens:p.screens.map(s=>s.id===rename.id?{...s,name:label.trim()}:s)},'화면 이름 변경');name(undefined)}}><input className="u-field" autoFocus maxLength={23} value={label} onChange={e=>set(e.target.value)}/><button disabled={!label.trim()} className="btn primary">변경</button></form></Dialog>}
  {ask&&<Dialog title="추천 순서로 다시 구성할까요?" close={()=>restore(false)}><p className="u-sub ip-summary">{p.idea}</p><div className="fl-road" style={{flexWrap:'wrap'}}>{order.map((id,i)=><div key={id}><b>{i+1}. {p.screens.find(s=>s.id===id)?.name||getScene(id)?.label}</b></div>)}</div><p className="u-sub">직접 추가한 화면은 나중에 다시 넣을 수 있어요.</p><div className="fl-confirm"><button className="btn" onClick={()=>restore(false)}>취소</button><button className="btn primary" onClick={()=>{update(generateFlow(p),'아이디어에 맞춰 흐름 재구성');restore(false)}}>추천 순서 적용</button></div></Dialog>}
 </section>
}
