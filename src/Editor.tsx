import {deviceElement,writeElement} from './edits/platform'
import {duplicateSelection} from './edits/groups'
import {guardProject} from './edits/locks'
import {Consistency} from './edits/DesignReview'
import {DeviceControl} from './intake/Targets'
import {BriefButton} from './brief/Studio'
import {CompareStudio} from './recommendation/CompareStudio'
import {ScopedEdit} from './edits/ScopedEdit'
import {GapHub} from './gaps/GapHub'
import {isButton} from './triggers'
import {partNames,cardLayers,designKey,readPart} from './screens/cards/partNames'
import type {PartEditor} from './screens/cards/partNames'
import {partBounds} from './screens/cards/useCardParts'
import {PartPanel} from './screens/cards/PartPanel'
import {useEffect,useRef,useState} from 'react'
import {LayoutGrid,PanelsTopLeft,MousePointer2,ZoomIn,Minus,Plus,Undo2,Redo2,Sparkles,ChevronDown,Play,MonitorSmartphone,Square,Layers,ShieldCheck,Paintbrush,Box,Columns2,Shuffle,GripVertical,ChevronRight,Lock,Unlock,ArrowUp,ArrowDown,X,Check,ClipboardList,PanelRight,Smartphone,Bookmark,ArrowLeft,Scan,AlignCenter,AlignVerticalSpaceAround,History,Copy,Group,ArrowLeftRight,WandSparkles,AlertTriangle} from 'lucide-react'
import type {El,Project,Screen,Commit,Actor} from './types'
import {canVisit,isSignIn,previewPages} from './planning/access'
import {uid,element,content} from './data'
import {Dialog} from './Home'
import {Phone} from './Phone'
import {pattern,Picker,Tryout,makeEl,ranked,reason,Tile} from './Picker'
import {rememberUsed} from './library/Library'
import {isPopup,overlayFor} from './Overlay'
import type {Pattern} from './library/catalog'
import Inspector,{typeName} from './Inspector'
import type {Go} from './Inspector'
import {initial} from './sim/engine'
import Suggestions from './Suggestions'
import Release from './release/Release'
import './editor.css'
import {getScene,startPage,variantOf} from './screens/spec'
import {ordered,insertPage} from './screens/flow'
import {kit,cardOption} from './screens/blocks'
import Related,{near} from './Related'
type Props={p:Project;commit:Commit;copyProject?:(p:Project)=>void;screen:Screen;page:(s:string)=>void;sel:string;select:(s:string)=>void;canUndo:boolean;canRedo:boolean;revert:(forward?:boolean)=>void;favorites:string[];toggleFav:(s:string)=>void;notify:(s:string)=>void;go:Go;pending?:El;clearPending:()=>void}
const dates=['pro-month','pro-dates','pro-week','pro-wizard']
const readCombos=():El[]=>{try{return JSON.parse(localStorage.getItem('uipick.combos')||'[]')}catch{return []}}
function replacement(old:El,next:El):El{
 const same=isButton(old)&&isButton(next)||old.type===next.type||old.type==='hero'&&next.type.startsWith('pro-')||pattern(old.type)?.category===pattern(next.type)?.category
 return {...next,id:old.id,label:same?old.label:next.label,style:{...old.style,...next.style},zone:old.zone,overlay:old.overlay,tag:old.tag,group:old.group,action:old.action==='none'?next.action:old.action,target:old.target}
}
export default function Editor({p,commit,copyProject,screen,page,sel,select,canUndo,canRedo,revert,favorites,toggleFav,notify,go,pending,clearPending}:Props){
 const hasKit=p.screens.some(s=>getScene(s.id))
 const [missing,setMissing]=useState('')
 const [panel,setPanel]=useState('canvas'),[left,setLeft]=useState('pick'),[right,setRight]=useState('style')
 const [run,setRun]=useState(false),[free,setFree]=useState(true),[factor,scale]=useState(0),[base,setBase]=useState(1)
 const [actor,setActor]=useState<Actor>(screen.roles[0])
 const [signedIn,signIn]=useState(false)
 const scoped=run&&!!p.planning
 const order=ordered(p)
 const everyScreen=[...order,...p.screens.filter(s=>!order.includes(s))]
 const sequence=scoped?previewPages(p,everyScreen,actor,signedIn):order
 const step=sequence.findIndex(s=>s.id===screen.id)
 const [modal,setModal]=useState(''),[item,setItem]=useState<Pattern>(),[ghost,hover]=useState<El>(),[link,setLink]=useState<El|undefined>(pending)
 const [comparing,setComparing]=useState<string[]>([]),[trial,setTrial]=useState('기본')
 const [session,setSession]=useState(()=>initial(p)),[combos,setCombos]=useState(readCombos)
 const [multi,setMulti]=useState<string[]>([]),[warning,warn]=useState('')
 const [askSwap,setAsk]=useState<El>(),[pageName,setPageName]=useState('')
 const workspace=useRef<HTMLDivElement>(null),clip=useRef<El|undefined>(undefined)
 const rawEl=screen.elements.find(e=>e.id===sel)
 const el=rawEl&&p.layoutScope==='device'?deviceElement(rawEl,p.device):rawEl
 const [focus,focusPart]=useState('')
 const photo=el&&!el.locked&&!run?cardOption(el.type):undefined
 const part=photo&&cardLayers[photo.key]?.includes(focus)?focus:''
 const related=el&&!el.locked?near(p,el):[]
 const showRelated=left==='related'&&el&&related.length>0
 const index=screen.elements.findIndex(e=>e.id===sel)
 const zoom=factor||base
 const buttons=screen.elements.filter(isButton)
 
 const choose=(id:string)=>{focusPart('');select(id);setRight('style');hover(undefined);if(!id&&left==='related')setLeft('pick')}
 const inspect=(id:string)=>{
  choose(id)
  const item=screen.elements.find(e=>e.id===id)
  if(item?.locked)setLeft('layers')
  else if(item&&near(p,item).length)setLeft('related')
  else if(left==='related')setLeft('pick')
 }
 const close=()=>{setModal('');setItem(undefined);setAsk(undefined);setLink(undefined);clearPending();hover(undefined)}
 const enterRole=(role:Actor,stay=false)=>{
  const available=previewPages(p,everyScreen,role)
  const start=stay&&available.includes(screen)?screen:available.find(isSignIn)??available[0]
  if(!start){notify('이 역할로 시작할 수 있는 화면이 없어요.');return false}
  setActor(role);signIn(false)
  if(start.id!==screen.id)page(start.id)
  return true
 }
 const play=(v:boolean)=>{
  if(p.planning&&v&&!run&&!enterRole(p.roles.find(r=>canVisit(p,screen,r.id))?.id??p.roles[0].id,true))return
  focusPart('');setRun(v);setPanel('canvas');hover(undefined);setTrial('기본')
 }
 const commitEls=(elements:El[],why:string)=>{
  if(p.layoutScope==='device')elements=elements.map(e=>{const old=screen.elements.find(x=>x.id===e.id);return old&&old!==e?writeElement(old,e,p.device,true):e})
  commit({...p,screens:p.screens.map(s=>s.id===screen.id?{...s,elements}:s)},why)
 }
 const update=(e:El,why='요소 속성 · '+typeName(e))=>{
  const original=screen.elements.find(a=>a.id===e.id)
  const cur=original&&p.layoutScope==='device'?deviceElement(original,p.device):original
  if(cur?.locked&&e.locked)return notify('잠금을 먼저 풀어 주세요.')
  if(cur?.zone&&cur.zone!=='body'&&(cur.style?.y!==e.style?.y||cur.style?.x!==e.style?.x))e={...e,zone:'body'}
  if(cur?.target!==e.target&&cur?.tag==='journey-next')e={...e,tag:'custom-route'}
  const dx=(e.style?.x||0)-(cur?.style?.x||0),dy=(e.style?.y||0)-(cur?.style?.y||0)
  commitEls(screen.elements.map(a=>a.id===e.id?e:a.group&&a.group===e.group&&!a.locked&&(dx||dy)?{...a,style:{...a.style,x:((p.layoutScope==='device'?deviceElement(a,p.device):a).style?.x||0)+dx,y:((p.layoutScope==='device'?deviceElement(a,p.device):a).style?.y||0)+dy}}:a),why)
 }
 const parts:PartEditor|undefined=el&&photo?{
  active:part,
  select:name=>{focusPart(name);setRight('style');hover(undefined)},
  change:(name,input,how)=>{
   const key=designKey(el)+'.'+name
   const next={...el.parts}
   const value={...input}
   const fit=partBounds(workspace.current,name,value)
   if(fit&&('scale' in value||'x' in value||'y' in value)){
    value.x=fit.x;value.y=fit.y;value.scale=fit.scale
   }
   if(Object.values(value).every(v=>v===undefined))delete next[key]
   else next[key]=value
   if(JSON.stringify(next)!==JSON.stringify(el.parts||{}))update({...el,parts:Object.keys(next).length?next:undefined},partNames[name]+' '+how)
  }
 }:undefined
 useEffect(()=>focusPart(''),[sel,el?.type,screen.id,el?.locked])
 const insert=(e:El,pos=screen.elements.length)=>{
  if(pattern(e.overlay?.type||e.type))rememberUsed([e.overlay?.type||e.type])
  const next=screen.elements.slice()
  next.splice(pos,0,e);commitEls(next,typeName(e)+' 배치');choose(e.id);play(false);close();notify(screen.name+'에 추가했어요')
 }
 const attach=(target:El,overlay:El)=>{
  if(target.locked)return notify('잠긴 버튼이에요.')
  rememberUsed([overlay.type])
  update({...target,overlay:overlayFor(overlay)},target.label+' → '+overlay.label+' 연결')
  choose(target.id);play(false);close();notify('연결했어요. 실행 모드에서 버튼을 눌러 보세요.')
 }
 const insertionIndex=(e:El)=>{
  const smart=p.kind==='pet'&&['pro-month','pro-week','pro-wizard','pro-dates','pro-slots','pro-period','pro-wheel','pro-direct'].includes(e.type)?screen.elements.findIndex(a=>a.action==='request'):-1
  return smart>=0?smart:index>=0?index+1:screen.elements.length
 }
 const popupButton=(e:El)=>({...element(e.id,'button',e.label+' 열기','notify'),overlay:overlayFor(e)})
 const add=(e:El,pos?:number,target?:string)=>{
  hover(undefined)
  if(isPopup(e.type)){
   const button=buttons.find(b=>b.id===(target||sel))
   if(button&&(!button.locked||target))return attach(button,e)
   if(!buttons.length)return insert(popupButton(e),pos)
   setItem(undefined);setModal('');setLink(e);return
  }
  insert(e,pos??insertionIndex(e))
 }
 const swap=(e?:El,force=false)=>{
  if(!el)return
  if(el.locked)return notify('잠금 해제 후 교체할 수 있어요.')
  if(!e){setModal('swap');return}
  if(isPopup(e.type))return add(e)
  if(!force&&isButton(el)&&!isButton(e)&&el.action!=='demo'){setAsk(e);setModal('warn');setItem(undefined);return}
  rememberUsed([e.type])
  update(replacement(el,e),typeName(el)+' → '+typeName(e)+' 교체')
  close();play(false);notify('같은 위치에서 교체했어요')
 }
 const del=()=>{
  if(!el)return
  if(el.locked)return notify('잠긴 요소예요.')
  commitEls(screen.elements.filter(x=>x.id!==el.id),el.label+' 삭제');choose('');setPanel('canvas');notify('삭제했어요. 실행 취소로 되돌릴 수 있어요.')
 }
 const reorder=(key:string,pos:number,target?:string)=>{
  if(key.startsWith('pick:')){const it=pattern(key.slice(5));if(it)add(makeEl(p,it),pos,target);return}
  if(key.startsWith('fix:')){try{const x=JSON.parse(key.slice(4));if(typeof x.type==='string'&&x.type.startsWith('fix-')&&typeof x.label==='string')insert({...x,id:uid()},pos)}catch{}return}
  const i=screen.elements.findIndex(e=>e.id===key);if(i<0)return
  if(screen.elements[i].locked)return notify('잠긴 요소예요.')
  if(pos===i||pos===i+1||pos<0||pos>screen.elements.length)return
  const arr=screen.elements.slice(),[old]=arr.splice(i,1)
  arr.splice(Math.max(0,pos-(pos>i?1:0)),0,old);commitEls(arr,'순서 변경');choose(key)
 }
 const nudge=(step:number)=>reorder(sel,index+(step===1?2:-1))
 const clone=(e?:El)=>{if(e)insert({...e,id:uid(),group:undefined,locked:false},index>=0?index+1:screen.elements.length)}
 const preview=(it:Pattern)=>{hover(undefined);setItem(it)}
 const save=(arr:El[])=>{setCombos(arr);try{localStorage.setItem('uipick.combos',JSON.stringify(arr))}catch{notify('이 탭에서만 조합을 보관합니다.')}}
 const compare=(id:string)=>{
  if(comparing.includes(id))setComparing(comparing.filter(i=>i!==id))
  else if(comparing.length<4)setComparing([...comparing,id])
  else notify('한 번에 네 가지까지 비교할 수 있어요')
 }
 // Adding and replacing use different targets. Show the exact insertion point
 // before a click, including the automatic date/time slot before a booking.
 const previewPlacement=(e:El)=>{
  const nodes=screen.elements.slice()
  if(showRelated&&el&&e.id===el.id){
   nodes[index]=e
   return {nodes,id:e.id,label:'교체 미리보기'}
  }
  if(isPopup(e.type)){
   const button=el&&isButton(el)&&!el.locked?el:buttons.find(b=>!b.locked)
   if(button){
    nodes[nodes.indexOf(button)]={...button,overlay:overlayFor(e)}
    return {nodes,id:button.id,label:button===el?'연결 미리보기':'버튼 연결 예시'}
   }
   if(buttons.length)return
   nodes.push(popupButton(e))
  }else nodes.splice(insertionIndex(e),0,e)
  return {nodes,id:e.id,label:'추가 미리보기'}
 }
 const placement=ghost&&!run&&!modal&&!item&&!link?previewPlacement(ghost):undefined
 const shown=placement?guardProject(p,{...p,screens:p.screens.map(s=>s.id===screen.id?{...s,elements:placement.nodes}:s)}).project.screens.find(s=>s.id===screen.id)!.elements:screen.elements
 const pickerProps={p,favorites,toggleFav,view:preview,library:()=>go('library')}
 useEffect(()=>{
  const w=workspace.current!
  const ro=new ResizeObserver(()=>setBase(Math.max(.48,Math.min(1.18,Math.floor(100*Math.min((w.clientHeight-22)/612,(w.clientWidth-32)/318))/100))))
  ro.observe(w);return()=>ro.disconnect()
 },[])
 useEffect(()=>{setMulti([]);hover(undefined);if(left==='related')setLeft('pick')},[screen.id])
 useEffect(()=>{
  setMulti(ids=>{
   const editable=ids.filter(id=>screen.elements.some(e=>e.id===id&&!e.locked))
   return editable.length===ids.length?ids:editable
  })
 },[screen.elements])
 useEffect(()=>{
  if(!workspace.current)return
  const timer=setTimeout(()=>{
   const frame=workspace.current?.querySelector('.ph-scroll');if(!frame)return
   const r=frame.getBoundingClientRect()
   const outside=Array.from(frame.querySelectorAll<HTMLElement>('.ph-el')).filter(n=>{const b=n.getBoundingClientRect();return b.left<r.left-1||b.right>r.right+1||b.top+frame.scrollTop*zoom<r.top-3||(n.querySelector('.pn-content')?.scrollWidth||0)>(n.querySelector('.pn-content')?.clientWidth||0)+2})
   warn(outside.length?'화면 경계 확인 · '+(screen.elements.find(e=>e.id===outside[0].dataset.element)?.label||'요소'):'')
  },450)
  return()=>clearTimeout(timer)
 },[screen,trial,zoom])
 useEffect(()=>{
  const keys=(e:KeyboardEvent)=>{
   if(document.querySelector('dialog[open]')||!(e.target instanceof HTMLElement)||e.target.closest('input,textarea,select,[contenteditable]'))return
   if(e.key==='Escape'){if(part){focusPart('');return}if(run)play(false);else{choose('');setPanel('canvas')}return}
   if(run)return
   const k=e.key.toLowerCase(),cmd=e.ctrlKey||e.metaKey
   if(parts&&part&&el&&!cmd){
    if(k==='delete'||k==='backspace'){e.preventDefault();parts.change(part,{},'초기화');return}
    if(k.startsWith('arrow')){
     e.preventDefault()
     const a=e.shiftKey?10:1, v=readPart(el,part)
     parts.change(part,{...v,x:(v.x||0)+(k==='arrowleft'?-a:k==='arrowright'?a:0),y:(v.y||0)+(k==='arrowup'?-a:k==='arrowdown'?a:0)},'위치 조절')
     return
    }
   }
   if(cmd&&['z','y','c','v','d'].includes(k)){
    if(k==='c'&&(!el||window.getSelection()?.toString()))return
    e.preventDefault()
    if(k==='z'||k==='y'){hover(undefined);revert(k==='y'||e.shiftKey)}
    if(k==='c'&&el){clip.current=el;notify('요소를 복사했어요')}
    if(k==='v')clone(clip.current)
    if(k==='d'){if(multi.length>1)commitEls(duplicateSelection(screen.elements,multi,uid),'그룹 선택 복제');else clone(el)}
   }else if(el&&(k==='delete'||k==='backspace')){e.preventDefault();del()}
   else if(el&&k.startsWith('arrow')){
    e.preventDefault()
    if(e.altKey){if(k==='arrowup'||k==='arrowdown')nudge(k==='arrowup'?-1:1);return}
    const a=e.shiftKey?10:1
    const x=Math.max(-130,Math.min(130,(el.style?.x||0)+(k==='arrowleft'?-a:k==='arrowright'?a:0)))
    const y=Math.max(index===0?0:-300,Math.min(1200,(el.style?.y||0)+(k==='arrowup'?-a:k==='arrowdown'?a:0)))
    if(x!==(el.style?.x||0)||y!==(el.style?.y||0))update({...el,style:{...el.style,x,y}},'요소 위치 변경')
   }
  }
  window.addEventListener('keydown',keys);return()=>window.removeEventListener('keydown',keys)
 })
 const screenChange=(s:string,fromButton=false)=>{
  if(scoped){
   const login=fromButton&&isSignIn(screen)
   if(!previewPages(p,p.screens,actor,signedIn||login).some(x=>x.id===s)){
    notify('현재 역할과 로그인 상태로는 열 수 없는 화면이에요.');return
   }
   if(login)signIn(true)
  }
  if(!p.screens.some(x=>x.id===s)){
   if(getScene(s)){setMissing(s);return}
   notify('연결할 화면을 먼저 추가해 주세요.');return
  }
  page(s);setPanel('canvas');setTrial('기본')
 }
 const layers=<div className="ed-layers">
  <details className="ed-layer-pages" key={screen.id}>
   <summary><Smartphone size={15}/><b>{screen.name}</b>화면 목록<ChevronDown size={14}/></summary>
   {p.screens.map(s=><button className={'ed-page'+(s.id===screen.id?' active':'')} key={s.id} onClick={()=>screenChange(s.id)}><Smartphone size={15}/>{s.name}<small>{s.elements.length}</small></button>)}
   <button className="btn small" onClick={()=>{setPageName('');setModal('screen')}}><Plus size={14}/>화면 추가</button>
   <button className="btn small" onClick={()=>go('pick')}><Plus size={14}/>화면 디자인 고르기</button>
  </details>
  <header>요소 순서<button className="ed-plain" onClick={()=>setModal('history')}><History size={15}/>기록</button></header>
  {!screen.elements.length&&<button className="btn small" onClick={()=>setLeft('pick')}><Plus size={15}/>첫 요소 추가</button>}
  {screen.elements.map((a,i)=><div key={a.id} className={'ed-layer ed-sort'+(a.id===sel?' active':'')} draggable={!a.locked}
   onDragStart={e=>e.dataTransfer.setData('text/plain',a.id)}
   onDragOver={e=>{e.preventDefault();const r=e.currentTarget.getBoundingClientRect();e.currentTarget.dataset.drop=e.clientY<r.top+r.height/2?'before':'after'}}
   onDragLeave={e=>{delete e.currentTarget.dataset.drop}}
   onDrop={e=>{e.preventDefault();const r=e.currentTarget.getBoundingClientRect();delete e.currentTarget.dataset.drop;reorder(e.dataTransfer.getData('text/plain'),i+(e.clientY<r.top+r.height/2?0:1))}}>
   <GripVertical size={14}/><input aria-label={a.label+' 묶기 선택'} type="checkbox" disabled={a.locked} checked={multi.includes(a.id)} onChange={()=>setMulti(m=>m.includes(a.id)?m.filter(k=>k!==a.id):[...m,a.id])}/>
   <button title={a.label||typeName(a)} onClick={()=>{choose(a.id);play(false)}}>{a.group?'▣ ':''}{a.label||typeName(a)}</button>
   <button title="위로 이동" disabled={a.locked||i===0} onClick={()=>reorder(a.id,i-1)}><ArrowUp size={15}/></button>
   <button title="아래로 이동" disabled={a.locked||i===screen.elements.length-1} onClick={()=>reorder(a.id,i+2)}><ArrowDown size={15}/></button>
   <button title={a.locked?'잠금 해제':'잠금'} onClick={()=>update({...a,locked:!a.locked},'레이어 잠금 전환')}>{a.locked?<Lock size={15}/>:<Unlock size={15}/>}</button></div>)}
  {!!screen.elements.length&&<>
  <div className="ed-groups"><button className="btn small" disabled={multi.length<2} onClick={()=>{const group=uid();commitEls(screen.elements.map(e=>multi.includes(e.id)?{...e,group}:e),'그룹 묶기');setMulti([])}}>그룹화</button><button className="btn small" disabled={!multi.length} onClick={()=>commitEls(screen.elements.map(e=>multi.includes(e.id)?{...e,group:undefined}:e),'그룹 해제')}>해제</button>
  <button className="btn small" disabled={!multi.length} onClick={()=>commitEls(screen.elements.map(e=>multi.includes(e.id)&&!e.locked?{...e,style:{...e.style,x:0}}:e),'가운데 정렬')}>가운데 정렬</button>
  <button className="btn small" disabled={multi.length<2} onClick={()=>commitEls(screen.elements.map(e=>multi.includes(e.id)&&!e.locked?{...e,style:{...e.style,y:0}}:e),'기본 간격으로 균등 분배')}>균등 간격</button>
  <button className="btn small" disabled={!multi.length} onClick={()=>commitEls(duplicateSelection(screen.elements,multi,uid),'그룹 선택 복제')}>선택한 그룹 복제</button></div>
  <p className="u-sub ed-keys">방향키로 1px, Shift와 함께 10px씩 움직여요. Alt + ↑↓ 로 순서를 바꿔요.</p>
  </>}
 </div>
 const compareItems=comparing.map(pattern).filter((i):i is Pattern=>!!i)
 return <main className="editor" data-panel={panel} data-preview={run}>
  <aside className="ed-left">
   <div className="ed-tabs">{[['pick','요소 추가',LayoutGrid],['layers','배치 순서',Layers],['saved','보관함',Bookmark]].map(([key,title,I]:any)=><button key={key} className={left===key||key==='pick'&&left==='related'?'active':''} onClick={()=>{setLeft(key);hover(undefined)}}><I size={16}/>{title}</button>)}</div>
   {showRelated&&el&&<Related key={el.id} screen={screen} p={p} el={el} options={related} preview={ghost} applyProject={next=>{commit(next,'비교한 디자인 적용 · '+screen.name);play(false);notify('최종 선택을 적용했어요. 실행 취소 한 번으로 돌아갈 수 있어요.')}} apply={(e,name)=>{
    if(el.locked)return notify('잠금을 먼저 풀어 주세요.')
    update(e,'같은 기능의 디자인 교체');play(false);setRight('style');notify(name+' 적용 완료')
   }} hover={hover} exit={()=>{setLeft('pick');hover(undefined)}}/>}
   {left==='pick'&&el&&related.length>0&&<button className="sub-return" onClick={()=>setLeft('related')}><Sparkles size={14}/>같은 기능의 디자인 {related.length}개 보기<ChevronRight size={14}/></button>}
   <div className="ed-picker" hidden={!!showRelated||!['pick','related'].includes(left)}>
    <Picker {...pickerProps} add={e=>add(e)} screen={screen} hover={hover} compare={compare} comparing={comparing} onDates={()=>{setComparing(dates);setModal('compare')}}/>
    {comparing.length>0&&<div className="ed-tray"><button className="btn primary" disabled={comparing.length<2} onClick={()=>setModal('compare')}>나란히 비교 ({comparing.length}/4)</button><button className="icon-btn" title="비교 비우기" onClick={()=>setComparing([])}><X size={15}/></button></div>}
   </div>
   {left==='layers'&&layers}
   {left==='saved'&&<div className="ed-layers"><header>내 조합</header>{combos.length?combos.map((a,i)=><div className="ed-layer" key={i}><button onClick={()=>clone(a)}>{a.label} · {typeName(a)}</button><button title="보관함에서 지우기" onClick={()=>save(combos.filter((_,j)=>j!==i))}><X size={16}/></button></div>):<p className="u-sub">요소를 선택하고 ‘내 조합 저장’을 누르면 다른 프로젝트에서도 꺼내 쓸 수 있어요.</p>}
    <header>즐겨찾기</header>{!favorites.length&&<p className="u-sub">UI 요소의 북마크를 눌러 저장하세요.</p>}{favorites.map(pattern).map(it=>it&&<div className="ed-layer" key={it.id}><button onClick={()=>preview(it)}>{it.name}</button><button onClick={()=>add(makeEl(p,it))}><Plus size={16}/></button></div>)}</div>}
  </aside>
  <section className="ed-center">
   <div className="ed-toolbar">
    <div className="u-flex"><button className="icon-btn" onClick={()=>revert()} title="실행 취소" disabled={!canUndo}><Undo2 size={17}/></button><button title="다시 실행" className="icon-btn" onClick={()=>revert(true)} disabled={!canRedo}><Redo2 size={17}/></button></div>
    <div className="ed-switch" role="group" aria-label="편집과 실행">
     <button aria-label="편집" aria-pressed={!run} className={!run?'active':''} onClick={()=>play(false)}><MousePointer2 size={15}/><span>편집</span>{run&&<span className="ed-return">으로</span>}</button>
     <button aria-label="실행" aria-pressed={run} className={run?'active':''} onClick={()=>play(true)}><Play size={14} fill="currentColor"/><span>실행</span>{run&&<span className="ed-return"> 중</span>}</button>
    </div>
    {scoped&&<select className="ed-drop" aria-label="앱 실행 역할" value={actor} onChange={e=>enterRole(e.target.value as Actor)}>
      {p.roles.map(role=><option value={role.id} key={role.id}>{role.name}</option>)}
    </select>}
    <div className="u-flex"><button className="icon-btn" title="디자인 일관성 확인" aria-label="디자인 일관성 확인" onClick={()=>setModal('consistency')}><Check size={17}/></button><BriefButton p={p} screen={screen} commit={commit} finish={()=>{play(false);choose('');notify('시안을 적용했어요. 실행 취소로 돌아갈 수 있어요.')}}/><button title="선택 속성 AI 수정" aria-label="선택 속성 AI 수정" className="icon-btn" onClick={()=>setModal('ai-edit')}><WandSparkles size={17}/></button><button title="디자인 도우미" className="icon-btn ed-magic" onClick={()=>setModal('helper')}><Sparkles size={18}/></button></div>
   </div>
   <div className="ed-stage" data-free={free} ref={workspace} onClick={e=>{if(e.target===e.currentTarget)choose('')}}>
    <div className="ed-phone-wrap" style={{zoom}}>
     <Phone parts={parts} p={p} screen={{...screen,elements:shown}} free={free} onPosition={e=>update(e,e.style?.scale!==el?.style?.scale||e.style?.boxH!==el?.style?.boxH||e.style?.width!==el?.style?.width?'드래그로 크기 조절':'자유 배치 · 위치')} trial={trial} ghost={placement?.id} selected={sel} onSelect={inspect} onMove={reorder} onPage={id=>screenChange(id,true)} runAs={scoped?actor:undefined} session={session} setSession={setSession} mode={run?'run':'edit'} onBook={b=>commit({...p,booking:b},'예약 일시 선택')}/>
    </div>
   </div>
   <div className="ed-canvas-foot">
    <label className="ed-drop"><Smartphone size={15}/>{screen.name}<ChevronDown size={13}/><select value={screen.id} aria-label="화면 전환" onChange={e=>screenChange(e.target.value)}>{(scoped?sequence:everyScreen).map(s=><option value={s.id} key={s.id}>{s.name}</option>)}</select></label>
    {p.journey&&run?<div className="ed-zoom"><button disabled={step<=0} title="흐름 이전 화면" onClick={()=>screenChange(sequence[step-1].id)}>‹</button><button title="화면 흐름" onClick={()=>go('screens')}>{step>=0?step+1:'–'} / {sequence.length}</button><button title="흐름 다음 화면" disabled={step===sequence.length-1} onClick={()=>screenChange(sequence[step+1].id)}>›</button></div>:<div className="ed-zoom"><button title="축소" disabled={zoom<=.5} onClick={()=>scale(Math.max(.5,zoom-.1))}><Minus size={14}/></button><button title="화면 맞춤" onClick={()=>scale(0)}>{Math.round(zoom*100)}%</button><button title="확대" disabled={zoom>=1.6} onClick={()=>scale(Math.min(1.6,zoom+.1))}><Plus size={14}/></button></div>}
    <DeviceControl p={p} screen={screen} edit={id=>{play(false);screenChange(id)}} update={commit}/>
   </div>
   <div className="ed-options">
    <button className="pk-create" onClick={()=>go('pick')} title="앱 화면 디자인 고르기"><PanelsTopLeft size={14}/>{getScene(screen.id)?'화면 교체':'화면 추가'}</button>
    <button title={free?'드래그로 위치 이동 · 누르면 순서 변경 모드':'드래그로 순서 변경 · 누르면 자유 배치'} onClick={()=>{setFree(!free);notify(free?'순서 변경 모드 · 요소 사이로 끌어 놓으세요':'자유 배치 모드 · 원하는 위치로 끌어 놓으세요')}} className={free?'active':''}><Scan size={14}/>{free?'자유 배치':'순서 변경'}</button>
    <button aria-label="화면 도구" onClick={()=>setModal('screen-tools')}><Columns2 size={14}/>더보기</button>
   </div>
   {warning&&<button className="ed-warning" onClick={()=>{setLeft('layers');setPanel('left')}}><AlertTriangle size={15}/>{warning}</button>}
   {placement&&<div className="ed-previewing">{placement.label}</div>}
  </section>
  <aside className="ed-right">
   <div className="ed-tabs"><button className={right==='style'?'active':''} onClick={()=>setRight('style')}><Paintbrush size={16}/>디자인</button><button className={right==='theme'?'active':''} onClick={()=>setRight('theme')}><Layers size={16}/>앱 스타일</button><button className={right==='check'?'active':''} onClick={()=>setRight('check')}><ShieldCheck size={16}/>출시 점검</button></div>
   <div className="ed-right-scroll" key={right+(right==='check'?'':el?.id||'')+part}>
    {right==='check'?<><GapHub compact p={p} screen={screen} commit={commit} locate={(sid,eid)=>{page(sid);select(eid);setRight('style');play(false)}} undo={()=>revert()}/><Release p={p} screen={screen} commit={commit} locate={(s,id)=>{page(s);select(id);play(false)}} notify={notify}/></>:<>
    {right==='style'&&parts&&el&&photo&&<PartPanel el={el} editor={parts} label={photo.label}/>}
    {(!part||right==='theme')&&<Inspector p={p} el={right==='theme'?undefined:el} screen={screen} commit={commit} go={go} change={update} move={nudge} remove={del} copy={()=>clone(el)} swap={swap} clear={()=>choose('')} preview={preview} hover={hover} play={()=>play(true)} saveCombo={()=>{if(el){save([el,...combos].slice(0,50));notify('보관함에 내 조합을 저장했어요')}}}/>}
    {el&&!el.locked&&!part&&right!=='theme'&&<details className="ed-scope ins-fold"><summary>다른 요소에도 적용<ChevronDown size={15}/></summary><div className="u-flex">{['같은 종류','프로젝트 전체'].map((t,i)=><button key={t} className="btn small" onClick={()=>{commit({...p,screens:p.screens.map(s=>({...s,elements:s.elements.map(a=>!a.locked&&!a.type.startsWith('fix-')&&(i||a.type===el.type)?{...a,style:{...a.style,bg:el.style?.bg,color:el.style?.color,font:el.style?.font,radius:el.style?.radius,weight:el.style?.weight},variant:a.type.startsWith('app-')||el.type.startsWith('app-')?a.variant:el.variant??a.variant}:a)}))},t+'에 스타일 적용');notify(t+'에 반영했어요') }}>{t}</button>)}</div></details>}
    </>}
   </div>
  </aside>
  <nav className="ed-mobile" aria-label="화면 편집 도구">{[['left','UI 추가',Plus],['canvas','화면',Smartphone],['right','속성',Paintbrush],['check','출시 점검',ShieldCheck]].map(([key,t,I]:any)=><button key={key} aria-label={key==='left'&&showRelated?'추천 UI':t} onPointerUp={e=>{if(e.pointerType==='touch'){setPanel(key==='check'?'right':key);if(key==='check')setRight('check');else if(key==='right')setRight('style')}}} onClick={()=>{setPanel(key==='check'?'right':key);if(key==='check')setRight('check');else if(key==='right')setRight('style')}} className={(panel==='right'&&right==='check'?'check':panel)===key?'active':''}><I size={17}/>{key==='left'&&showRelated?'디자인 교체':key==='right'?'꾸미기':t}</button>)}</nav>
  {modal==='screen-tools'&&<Dialog title="화면 도구" close={close}>
   <div className="ed-screen-tools">
    {hasKit&&<button title="앱 처음부터 실행" onClick={()=>{close();screenChange(startPage(p));play(true)}}><Play size={14}/>처음부터 실행</button>}
    <button title="여러 화면 비교" onClick={()=>setModal('pages')}><Columns2 size={16}/>여러 화면 비교</button>
    <label className="ed-drop">화면 상태 · {trial}<ChevronDown size={13}/><select aria-label="화면 상태" value={trial} onChange={e=>{setTrial(e.target.value);close()}}>{['기본','긴 한글','빈 결과','로딩','입력 오류','성공','비활성화','품절','글자 확대'].map(x=><option key={x}>{x}</option>)}</select></label>
   </div>
  </Dialog>}
  {modal==='consistency'&&<Consistency p={p} commit={commit} close={close}/>}
  {item&&<Tryout it={item} p={p} selected={el?.locked?undefined:el} close={close} apply={(e,replace)=>replace?swap(e):add(e)}/>}
  {!!missing&&<Dialog title={(getScene(missing)?.label||'새')+' 화면을 연결할까요?'} close={()=>setMissing('')}><p className="u-sub">아직 프로젝트에 없는 화면이에요. 지금 추가하면 이 자리에서 계속 체험할 수 있어요.</p><div className="u-flex" style={{marginTop:20,justifyContent:'end'}}><button className="btn" onClick={()=>setMissing('')}>닫기</button><button className="btn primary" onClick={()=>{const n=kit(p,missing.slice(4),variantOf(screen),false);commit(insertPage(p,n.screens.find(s=>s.id===missing)!,step+1),'앱 화면 연결 · '+getScene(missing)?.label);page(missing);setMissing('')}}>추가하고 이동</button></div></Dialog>}
  {modal==='helper'&&<Suggestions p={p} screen={screen} el={el} commit={commit} close={close} notify={notify}/>}
  {modal==='ai-edit'&&<ScopedEdit p={p} surface="app" owner={screen.id} selected={sel} commit={commit} copy={copyProject} close={close}/>}
  {modal==='swap'&&!item&&<Dialog title="다른 UI로 교체" close={close} width={520}><div className="ed-picker ed-swap"><Picker {...pickerProps} replace add={e=>swap(e)} hover={hover}/></div></Dialog>}
  {modal==='warn'&&askSwap&&<Dialog title="버튼 형태가 바뀌어요" close={close}><p>이 UI에는 기존 버튼 문구가 표시되지 않을 수 있어요. 연결한 동작은 유지합니다.</p><button className="btn primary" style={{marginTop:16}} onClick={()=>swap(askSwap,true)}>교체하기</button></Dialog>}
  {modal==='history'&&<Dialog title="변경 기록" close={close}>{p.history.length?p.history.slice().reverse().map((v,i)=><p className="u-row" key={i}>{v}</p>):<p>아직 변경한 내용이 없어요.</p>}</Dialog>}
  {link&&<Dialog title={link.label+' 연결하기'} close={close}><p>어떤 버튼을 누르면 열릴까요? 기존 문구와 동작은 유지돼요.</p>
   {buttons.map(a=><button className="ed-link-option" key={a.id} disabled={a.locked} onClick={()=>attach(a,link)}>{a.label}{a.locked?<Lock size={17} aria-label="잠김"/>:<ChevronRight size={17}/>}</button>)}
   <button className="ed-link-option" onClick={()=>insert({...element(uid(),'button',link.label+' 열기','notify'),overlay:overlayFor(link)})}><Plus size={16}/>새 버튼을 만들어 연결</button>
  </Dialog>}
  {modal==='screen'&&<Dialog title="새 화면 추가" close={close}><form className="u-flex" onSubmit={e=>{e.preventDefault();const s={id:uid(),roles:screen.roles,name:pageName.trim(),elements:[]};commit(insertPage(p,s,sequence.length),'화면 추가');page(s.id);setPanel('canvas');close()}}><input className="u-field" placeholder="화면 이름" autoFocus value={pageName} onChange={e=>setPageName(e.target.value)} maxLength={25}/><button disabled={!pageName.trim()} className="btn primary">추가</button></form></Dialog>}
  {modal==='pages'&&<Dialog title="화면 비교" close={close} width={1100}><div className="ed-multiple">{p.screens.map(s=><div key={s.id}><div inert><Phone p={p} screen={s}/></div><button className="btn" onClick={()=>{screenChange(s.id);close()}}>{s.name} 편집</button></div>)}</div></Dialog>}
  {modal==='compare'&&<CompareStudio p={p} screen={screen} close={close} drafts={compareItems.map(it=>{
   const candidate={...makeEl(p,it),id:'comparison-slot'}
   const elements=screen.elements.slice(),pos=elements.findIndex(e=>e.action==='request')
   if(isPopup(it.id)){
    const trigger=buttons.find(e=>!e.locked)
    if(trigger)elements[elements.indexOf(trigger)]={...trigger,overlay:overlayFor(candidate)}
    else elements.push({...popupButton(candidate),id:'comparison-slot'})
   }else elements.splice(pos<0?elements.length:pos,0,candidate)
   return {id:it.id,name:it.name,reason:reason(p,it)+' 참고 · '+it.con,project:{...p,screens:p.screens.map(s=>s.id===screen.id?{...s,elements}:s)}}
  })} apply={next=>{commit(next,'비교한 UI 최종 선택 · '+screen.name);play(false);choose('');close();notify('최종 선택을 적용했어요.')}}/>}
 </main>
}
