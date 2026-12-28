import {CommonProperties,InspectorPanel,ConfirmLayerRemoval,type LayerRemoval} from './studio/LayerProperties'
import {LayerTree} from './studio/LayerTree'
import {CanvasLayout} from './studio/CanvasLayout'
import {useCanvasScreens} from './studio/CanvasScreens'
import {flushSync} from 'react-dom'
import {beforeNavigation,playInteraction,type Interaction} from './studio/interactions'
import type {CSSProperties} from 'react'
import {layoutSelection} from './studio/layerLayout'
import {DesignThread} from './studio/DesignThread'
import {PanelResizers} from './studio/PanelResizers'
import {MessageCircle,SlidersHorizontal,MousePointerClick,PaintRoller} from 'lucide-react'
import {Studio as BriefStudio} from './brief/Studio'
import {ScreenList} from './studio/ScreenList'
import {StylePreview} from './studio/StylePreview'
import {hasServer} from './ai/connection'
import {deviceElement,writeElement} from './edits/platform'
import {duplicateSelection,shiftedGroup} from './edits/groups'
import {guardProject} from './edits/locks'
import {DeviceControl} from './intake/Targets'
import {CompareStudio} from './recommendation/CompareStudio'
import {ScopedEdit} from './edits/ScopedEdit'
import {isButton} from './triggers'
import {partNames,cardLayers,designKey,readPart} from './screens/cards/partNames'
import type {PartEditor} from './screens/cards/partNames'
import {partBounds} from './screens/cards/useCardParts'
import {PartPanel} from './screens/cards/PartPanel'
import {useMemo,useEffect,useLayoutEffect,useRef,useState} from 'react'
import {LayoutGrid,MousePointer2,ZoomIn,Minus,Plus,Undo2,Redo2,Sparkles,ChevronDown,Play,MonitorSmartphone,Square,Layers,Box,Shuffle,GripVertical,ChevronRight,Lock,Unlock,ArrowUp,ArrowDown,X,ClipboardList,PanelRight,Smartphone,Bookmark,ArrowLeft,Scan,AlignCenter,AlignVerticalSpaceAround,History,Copy,Group,ArrowLeftRight,WandSparkles,AlertTriangle} from 'lucide-react'
import type {El,Project,Screen,Commit,Actor} from './types'
import {canVisit,isSignIn,previewPages} from './planning/access'
import {uid,element,content} from './data'
import {Dialog} from './Home'
import {Phone} from './Phone'
import {entranceFor} from './studio/entrance'
import {pattern,Picker,Tryout,makeEl,ranked,reason,Tile} from './Picker'
import {rememberUsed} from './library/Library'
import {isPopup,overlayFor} from './Overlay'
import type {Pattern} from './library/catalog'
import Inspector,{typeName} from './Inspector'
import {renameText} from './studio/InlineText'
import type {Go} from './Inspector'
import {initial} from './sim/engine'
import './editor.css'
import {getScene,variantOf} from './screens/spec'
import {ordered,insertPage} from './screens/flow'
import {kit,cardOption} from './screens/blocks'
import Related,{near} from './Related'
const leftTabs=[['chat','대화',MessageCircle],['pick','요소 추가',LayoutGrid],['saved','보관함',Bookmark]] as const
const rightTabs=[['screens','화면',Smartphone],['layers','레이어·속성',Layers],['style','앱 스타일',PaintRoller]] as const
type RightTab=typeof rightTabs[number][0]
type Props={planning:()=>void;request?:'locate';handled:()=>void;p:Project;commit:Commit;copyProject?:(p:Project)=>void;screen:Screen;page:(s:string)=>void;sel:string;select:(s:string)=>void;canUndo:boolean;canRedo:boolean;revert:(forward?:boolean)=>void;favorites:string[];toggleFav:(s:string)=>void;notify:(s:string)=>void;go:Go;pending?:El;clearPending:()=>void}
const dates=['pro-month','pro-dates','pro-week','pro-wizard']
const readCombos=():El[]=>{try{return JSON.parse(localStorage.getItem('uipick.combos')||'[]')}catch{return []}}
function replacement(old:El,next:El):El{
 const same=isButton(old)&&isButton(next)||old.type===next.type||old.type==='hero'&&next.type.startsWith('pro-')||pattern(old.type)?.category===pattern(next.type)?.category
 return {...next,id:old.id,label:same?old.label:next.label,style:{...old.style,...next.style},zone:old.zone,overlay:old.overlay,tag:old.tag,group:old.group,action:old.action==='none'?next.action:old.action,target:old.target}
}
export default function Editor({planning,request,handled,p,commit,copyProject,screen,page,sel,select,canUndo,canRedo,revert,favorites,toggleFav,notify,go,pending,clearPending}:Props){
 const [missing,setMissing]=useState('')
 const [instruction,setInstruction]=useState('')
 const [panel,setPanel]=useState('canvas'),[left,setLeft]=useState('chat'),[right,setRight]=useState<RightTab>(sel?'layers':'screens')
 const [run,setRun]=useState(false),[free,setFree]=useState(true)
 const [runChat,setRunChat]=useState(false)
 const beforeStyle=useRef<'screens'|'layers'>('screens')
 const styling=right==='style'&&!run
 const openInspector=(tab:RightTab)=>{
  if(tab==='style'&&right!=='style')beforeStyle.current=right
  setRight(tab);setPanel('right');hover(undefined)
 }
 const backToEdit=()=>{
  if(styling)setRight(beforeStyle.current)
  setPanel('canvas');hover(undefined)
 }
 const chatButton=useRef<HTMLButtonElement>(null)
 const compactThread=run?!runChat:left!=='chat'
 const [actor,setActor]=useState<Actor>(screen.roles[0])
 const [signedIn,signIn]=useState(false)
 const scoped=run&&!!p.planning
 const order=ordered(p)
 const everyScreen=[...order,...p.screens.filter(s=>!order.includes(s))]
 const sequence=scoped?previewPages(p,everyScreen,actor,signedIn):order
 const step=sequence.findIndex(s=>s.id===screen.id)
 const [modal,setModal]=useState(''),[item,setItem]=useState<Pattern>(),[ghost,hover]=useState<El>(),[link,setLink]=useState<El|undefined>(pending)
 const [comparing,setComparing]=useState<string[]>([])
 const [session,setSession]=useState(()=>initial(p)),[combos,setCombos]=useState(readCombos)
 const [folded,setFolded]=useState<string[]>([])
 const [batch,setBatch]=useState<string[]>([]),[warning,warn]=useState('')
 const [askSwap,setAsk]=useState<El>(),[pageName,setPageName]=useState('')
 const drafts=useMemo<import('./composed/Block').RunDrafts>(()=>new Map(),[run,actor,p.id,p.device])
 const canvas=useCanvasScreens(everyScreen,screen.id,run,id=>screenChange(id))
 const {stage:workspace,many,zoom,scale,factor}=canvas
 const activePhone=()=>workspace.current?.querySelector<HTMLElement>('[data-edit-current=true]')??null
 const clip=useRef<El|undefined>(undefined)
 const [removal,setRemoval]=useState<LayerRemoval>()
 const layoutPreview=useRef<((draft?:El)=>void)|null>(null)
 const leaving=useRef<AbortController|null>(null)
 useEffect(()=>()=>{leaving.current?.abort();leaving.current=null},[screen.id,run])
 const multi=(sel?[sel]:batch).filter(id=>screen.elements.some(e=>e.id===id&&!e.locked))
 const rawEl=screen.elements.find(e=>e.id===sel)
 const el=rawEl&&p.layoutScope==='device'?deviceElement(rawEl,p.device):rawEl
 const [focus,focusPart]=useState('')
 const photo=el&&!el.locked&&!run?cardOption(el.type):undefined
 const part=photo&&cardLayers[photo.key]?.includes(focus)?focus:''
 const related=el&&!el.locked?near(p,el):[]
 const showRelated=left==='related'&&el&&related.length>0
 const index=screen.elements.findIndex(e=>e.id===sel)
 const buttons=screen.elements.filter(isButton)
 
 const openChat=()=>{
  if(run)setRunChat(true)
  else {setLeft('chat');setPanel('left')}
  hover(undefined)
 }
 const closeRunChat=()=>{
  setRunChat(false)
  chatButton.current?.focus({preventScroll:true})
 }
 const toggleChat=()=>{
  if(run&&runChat){closeRunChat();return}
  openChat()
  requestAnimationFrame(()=>document.querySelector<HTMLTextAreaElement>('#editor-chat textarea')?.focus({preventScroll:true}))
 }
 const choose=(id:string,inspectSelection=true,owner=screen)=>{
  focusPart('');setBatch([]);select(id);hover(undefined)
  const group=owner.elements.find(e=>e.id===id)?.group
  if(group)setFolded(prev=>prev.includes(group)?prev.filter(g=>g!==group):prev)
  if(id&&inspectSelection)setRight('layers')
  if(left==='related'&&id!==sel)setLeft('pick')
 }
 const selectLayers=(ids:string[])=>{
  if(ids.length<=1){choose(ids[0]||'',false);return}
  focusPart('');hover(undefined);setBatch(ids);select('')
  if(left==='related')setLeft('pick')
 }
 const inspect=(id:string,owner=screen)=>{
  if(owner.elements.some(e=>e.id===id&&e.locked)){
   notify('잠긴 요소예요. 레이어에서 자물쇠를 눌러 잠금을 풀 수 있어요.')
   return
  }
  if(owner.id!==screen.id)screenChange(owner.id)
  choose(id,true,owner)
  if(id&&!free&&window.matchMedia('(max-width:980px)').matches)setPanel('right')
 }
 const close=()=>{setModal('');setInstruction('');setItem(undefined);setAsk(undefined);setLink(undefined);clearPending();hover(undefined)}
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
  if(styling)setRight(beforeStyle.current)
  if(!v)setRunChat(false)
  focusPart('');setRun(v);setPanel('canvas');hover(undefined)
 }
 useEffect(()=>{
  if(!request)return
  play(false)
  setRight(sel?'layers':'screens')
  if(sel&&window.matchMedia('(max-width:980px)').matches)setPanel('right')
  handled()
 },[request])
 const saveLayers=(elements:El[],why:string)=>{
  commit({...p,screens:p.screens.map(s=>s.id===screen.id?{...s,elements}:s)},why)
 }
 const commitEls=(elements:El[],why:string)=>{
  if(p.layoutScope==='device')elements=elements.map(e=>{const old=screen.elements.find(x=>x.id===e.id);return old&&old!==e?writeElement(old,e,p.device,true):e})
  saveLayers(elements,why)
 }
 const toggleLock=(items:El[],label:string)=>{
  const locked=items.some(item=>!item.locked)
  const ids=new Set(items.map(item=>item.id))
  const action=locked?'잠금':'잠금 해제'
  saveLayers(screen.elements.map(e=>ids.has(e.id)?{...e,locked}:e),'레이어 잠금 · '+label+' '+action)
  if(locked&&multi.some(id=>ids.has(id)))selectLayers(multi.filter(id=>!ids.has(id)))
  notify('‘'+(label.length>28?label.slice(0,28)+'…':label)+'’ '+(locked?'잠금 완료':'잠금 해제 완료'))
 }
 const alignLayers=(axis:'x'|'y')=>{
  const result=layoutSelection(activePhone(),p,screen.elements,multi,axis)
  if(typeof result==='string')return notify(result)
  commitEls(result,axis==='x'?'가운데 정렬':'세로 간격 균등 분배')
 }
 const update=(e:El,why='요소 속성 · '+typeName(e))=>{
  const original=screen.elements.find(a=>a.id===e.id)
  if(original&&why.startsWith('요소 잠금')&&!!e.locked!==!!original.locked)return toggleLock([original],original.label||typeName(original))
  const cur=original&&p.layoutScope==='device'?deviceElement(original,p.device):original
  if(cur?.locked&&e.locked)return notify('잠금을 먼저 풀어 주세요.')
  if(cur?.zone&&cur.zone!=='body'&&(cur.style?.y!==e.style?.y||cur.style?.x!==e.style?.x))e={...e,zone:'body'}
  if(cur?.target!==e.target&&cur?.tag==='journey-next')e={...e,tag:'custom-route'}
  const dx=(e.style?.x||0)-(cur?.style?.x||0),dy=(e.style?.y||0)-(cur?.style?.y||0)
  if(e.group&&cur&&(dx||dy)){
   const frame=activePhone()?.querySelector('.ph-scroll')
   const members=screen.elements.map(a=>p.layoutScope==='device'&&a.group===e.group?deviceElement(a,p.device):a)
   const moved=shiftedGroup(members,cur,dx,dy,!!frame&&getComputedStyle(frame).display==='flex')
   if(!moved)return notify('그룹 안에 위치가 잠긴 요소가 있어요.')
   commitEls(members.map(a=>{
    const offset=moved.get(a.id)
    if(!offset)return a
    const next=a.id===e.id?e:a
    return {...next,style:{...next.style,x:a.style?.x,y:a.style?.y,...offset}}
   }),why)
   return
  }
  commitEls(screen.elements.map(a=>a.id===e.id?e:a),why)
 }
 const parts:PartEditor|undefined=el&&photo?{
  active:part,
  select:name=>{focusPart(name);setRight('layers');hover(undefined)},
  change:(name,input,how)=>{
   const key=designKey(el)+'.'+name
   const next={...el.parts}
   const value={...input}
   const fit=partBounds(activePhone(),name,value)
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
  next.splice(pos,0,e);commitEls(next,typeName(e)+' 배치')
  if(!run){choose(e.id);play(false)}
  close();notify(screen.name+'에 추가했어요')
 }
 const attach=(target:El,overlay:El)=>{
  if(target.locked)return notify('잠긴 버튼이에요.')
  rememberUsed([overlay.type])
  update({...target,overlay:overlayFor(overlay)},target.label+' → '+overlay.label+' 연결')
  if(!run){choose(target.id);play(false)}
  close();notify('연결했어요. 실행 모드에서 버튼을 눌러 보세요.')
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
 const protectedLayer=(e:El)=>e.locked||Object.values(e.locks??{}).some(Boolean)
 const askRemove=(items:El[],name:string)=>{
  if(!items.length)return
  if(items.some(protectedLayer))return notify('잠금이 있는 요소예요. 삭제하려면 먼저 잠금을 풀어 주세요.')
  setRemoval({screenId:screen.id,ids:items.map(e=>e.id),name})
 }
 const del=()=>{
  const targets=screen.elements.filter(e=>multi.includes(e.id))
  if(!targets.length)return
  askRemove(targets,targets.length===1?(targets[0].label||typeName(targets[0])):'선택한 레이어')
 }
 const confirmRemove=()=>{
  if(!removal)return
  setRemoval(undefined)
  if(removal.screenId!==screen.id)return
  const targets=screen.elements.filter(e=>removal.ids.includes(e.id))
  if(targets.length!==removal.ids.length||targets.some(protectedLayer))return notify('목록이나 잠금이 바뀌었어요. 다시 선택해 주세요.')
  const groups=new Set(targets.map(e=>e.group))
  const kept=screen.elements.filter(e=>!removal.ids.includes(e.id))
  const next=kept.map(e=>e.group&&groups.has(e.group)&&!e.locked&&!kept.some(other=>other.id!==e.id&&other.group===e.group)?{...e,group:undefined}:e)
  saveLayers(next,removal.name+' 삭제')
  if(multi.some(id=>removal.ids.includes(id)))selectLayers(multi.filter(id=>!removal.ids.includes(id)))
  notify('삭제했어요. 실행 취소로 복원할 수 있어요.')
 }
 const reorder=(key:string,pos:number,target?:string)=>{
  if(key.startsWith('pick:')){const it=pattern(key.slice(5));if(it)add(makeEl(p,it),pos,target);return}
  if(key.startsWith('fix:')){try{const x=JSON.parse(key.slice(4));if(typeof x.type==='string'&&x.type.startsWith('fix-')&&typeof x.label==='string')insert({...x,id:uid()},pos)}catch{}return}
  const i=screen.elements.findIndex(e=>e.id===key);if(i<0)return
  if(screen.elements[i].locked||screen.elements[i].locks?.position)return notify('위치가 잠긴 요소예요.')
  if(pos===i||pos===i+1||pos<0||pos>screen.elements.length)return
  const arr=screen.elements.slice(),[old]=arr.splice(i,1)
  arr.splice(Math.max(0,pos-(pos>i?1:0)),0,old);saveLayers(arr,'순서 변경');if(right!=='layers')choose(key)
 }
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
 const placement=ghost&&!run&&!styling&&!modal&&!item&&!link?previewPlacement(ghost):undefined
 const shown=placement?guardProject(p,{...p,screens:p.screens.map(s=>s.id===screen.id?{...s,elements:placement.nodes}:s)}).project.screens.find(s=>s.id===screen.id)!.elements:screen.elements
 const pickerProps={p,favorites,toggleFav,view:preview,library:()=>go('library')}
 // A drag can start on an unselected phone. Resolve the active editor at
 // pointer-up, after its screen and selection have been committed.
 const actions=useRef({id:screen.id,update,reorder})
 useLayoutEffect(()=>{actions.current={id:screen.id,update,reorder}})
 const drop=(owner:Screen,key:string,pos:number,target?:string)=>{
  if(owner.id!==screen.id){
   if(!key.startsWith('pick:')&&!key.startsWith('fix:'))return notify('순서는 같은 화면 안에서만 바꿀 수 있어요.')
   flushSync(()=>screenChange(owner.id))
  }
  if(actions.current.id===owner.id)actions.current.reorder(key,pos,target)
 }
 useEffect(()=>{setBatch([]);setRemoval(undefined);hover(undefined);if(left==='related')setLeft('pick')},[screen.id])
 useEffect(()=>{
  if(sel){if(batch.length)setBatch([]);return}
  if(batch.length&&multi.length!==batch.length)selectLayers(multi)
 },[screen.elements,sel])
 useEffect(()=>{
  if(!workspace.current)return
  const timer=setTimeout(()=>{
   const frame=activePhone()?.querySelector('.ph-scroll');if(!frame)return
   const r=frame.getBoundingClientRect()
   const outside=Array.from(frame.querySelectorAll<HTMLElement>('.ph-el')).filter(n=>{const b=n.getBoundingClientRect();return b.left<r.left-1||b.right>r.right+1||b.top+frame.scrollTop*zoom<r.top-3||(n.querySelector('.pn-content')?.scrollWidth||0)>(n.querySelector('.pn-content')?.clientWidth||0)+2})
   warn(outside.length?'화면 경계 확인 · '+(screen.elements.find(e=>e.id===outside[0].dataset.element)?.label||'요소'):'')
  },450)
  return()=>clearTimeout(timer)
 },[screen,zoom])
 useEffect(()=>{
  const keys=(e:KeyboardEvent)=>{
   if(e.defaultPrevented||e.isComposing||document.querySelector('dialog[open]')||!(e.target instanceof HTMLElement))return
   if(e.key==='Escape'&&run&&runChat){
    if(!e.target.closest('select,.ed-stage :is(input,textarea,[contenteditable])')){e.preventDefault();closeRunChat()}
    return
   }
   if(e.target.closest('input:not([type=checkbox]),textarea,select,[contenteditable]'))return
   const k=e.key.toLowerCase(),cmd=e.ctrlKey||e.metaKey
   if(styling){
    if(e.key==='Escape'){e.preventDefault();backToEdit()}
    if(!cmd||!['z','y'].includes(k))return
   }
   if(e.key==='Escape'){if(part){focusPart('');return}if(right==='layers'&&multi.length){selectLayers([]);return}if(run)play(false);else{choose('');setPanel('canvas')}return}
   if(run)return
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
    if(k==='d'){if(right==='layers'&&multi.length)saveLayers(duplicateSelection(screen.elements,multi,uid),'선택 복제');else clone(el)}
   }else if(multi.length&&(k==='delete'||k==='backspace')){e.preventDefault();del()}
   else if(el&&k.startsWith('arrow')&&!e.target.closest('.ly-tree')){
    e.preventDefault()
    if(e.altKey)return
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
  const navigate=()=>{page(s);setPanel('canvas')}
  if(run&&workspace.current&&s!==screen.id){
   if(leaving.current)return
   const controller=new AbortController()
   const pending=beforeNavigation(workspace.current,screen.elements,controller.signal)
   if(pending){
    leaving.current=controller
    pending.then(()=>{if(!controller.signal.aborted)navigate()})
    return
   }
  }
  navigate()
 }
 const listLocks=()=>{setRight('layers');setPanel('right');hover(undefined)}
 const layers=<LayerTree elements={screen.elements} checked={multi} setChecked={selectLayers}
  folded={folded} setFolded={setFolded} lock={toggleLock} remove={askRemove}
  reorder={reorder} save={saveLayers} history={()=>setModal('history')} notify={notify}/>
 const screenList=<ScreenList p={p} screens={everyScreen} current={screen.id} add={()=>go('pick')}
  remove={(next,removed)=>{
   commit(next,removed.name+' 화면 삭제')
   if(run)play(false)
   notify('화면을 삭제했어요. 실행 취소로 복원할 수 있어요.')
  }}
  select={id=>{if(run)play(false);page(id);setPanel('canvas')}}/>
 const applyStyle=(all:boolean)=>{
  if(!el)return
  const scope=all?'프로젝트 전체':'같은 종류'
  const screens=p.screens.map(s=>({...s,elements:s.elements.map(a=>{
   if(a.locked||a.type.startsWith('fix-')||!all&&a.type!==el.type)return a
   const style={...a.style,bg:el.style?.bg,color:el.style?.color,font:el.style?.font,radius:el.style?.radius,weight:el.style?.weight}
   return {...a,style,variant:a.type.startsWith('app-')||el.type.startsWith('app-')?a.variant:el.variant??a.variant}
  })}))
  commit({...p,screens},scope+'에 스타일 적용')
  notify(scope+'에 반영했어요')
 }
 const replayMotion=()=>{
  const layer=workspace.current?.querySelector<HTMLElement>('.ph-el[data-selected=true]')
  if(!layer)return notify('미리보기에서 요소를 선택해 주세요.')
  const entry=layer.getAnimations().find(a=>a instanceof CSSAnimation&&a.animationName.startsWith('ph'))
  if(!(entry instanceof CSSAnimation))return notify('다시 볼 등장 효과를 선택해 주세요.')
  if(window.matchMedia('(max-width:980px)').matches)setPanel('canvas')
  requestAnimationFrame(()=>{
   if(!layer.isConnected||!layer.getAnimations().includes(entry))return
   layer.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'})
   // Only explicit previews use the full timing under reduced motion.
   const duration=el&&entranceFor(p,el).duration
   if(duration===undefined)return
   entry.effect?.updateTiming({duration,iterations:1})
   entry.currentTime=0
   entry.play()
  })
 }
 const previewInteraction=(kind:Interaction,style:NonNullable<El['style']>)=>{
  const layer=workspace.current?.querySelector<HTMLElement>('.ph-el[data-selected=true]')
  if(!layer)return
  if(window.matchMedia('(max-width:980px)').matches)setPanel('canvas')
  layer.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'})
  playInteraction(layer,style,kind,true)
 }
 const inspector=<Inspector p={p} workspace={workspace} previewInteraction={previewInteraction} el={right==='layers'?el:undefined} screen={screen} screens={everyScreen} applyStyle={applyStyle} replayMotion={replayMotion} commit={commit} go={go} change={update} swap={swap} preview={preview} hover={hover} play={()=>play(true)} saveCombo={()=>{if(el){save([el,...combos].slice(0,50));notify('보관함에 내 조합을 저장했어요')}}}/>
 const compareItems=comparing.map(pattern).filter((i):i is Pattern=>!!i)
 return <main className="editor" data-panel={panel} data-preview={run} data-run-chat={run&&runChat} data-styling={styling}>
  <aside className="ed-left" id="editor-chat">
   {run&&runChat&&<header className="run-chat-head">
    <MessageCircle size={16}/>대화<span>{screen.name}</span>
    <button className="icon-btn" aria-label="대화 닫기" title="대화 닫기 (Esc)" onClick={closeRunChat}><X size={17}/></button>
   </header>}
   <div className="ed-tabs" role="group" aria-label="대화 및 요소">
    {leftTabs.map(([key,title,I])=>{
     const active=left===key||key==='pick'&&left==='related'
     return <button key={key} aria-pressed={active} className={active?'active':''} onClick={()=>{setLeft(key);hover(undefined)}}><I size={16}/>{title}</button>
    })}
   </div>
   {showRelated&&el&&<Related key={el.id} screen={screen} p={p} el={el} options={related} preview={ghost} applyProject={next=>{commit(next,'비교한 디자인 적용 · '+screen.name);play(false);notify('최종 선택을 적용했어요. 실행 취소 한 번으로 돌아갈 수 있어요.')}} apply={(e,name)=>{
    if(el.locked)return notify('잠금을 먼저 풀어 주세요.')
    update(e,'같은 기능의 디자인 교체');play(false);setRight('layers');notify(name+' 적용 완료')
   }} hover={hover} exit={()=>{setLeft('pick');hover(undefined)}}/>}
   {left==='pick'&&el&&related.length>0&&<button className="sub-return" onClick={()=>setLeft('related')}><Sparkles size={14}/>같은 기능의 디자인 {related.length}개 보기<ChevronRight size={14}/></button>}
   <div className="ed-picker" hidden={!!showRelated||!['pick','related'].includes(left)}>
    <Picker {...pickerProps} add={e=>add(e)} screen={screen} hover={hover} compare={compare} comparing={comparing} onDates={()=>{setComparing(dates);setModal('compare')}}/>
    {comparing.length>0&&<div className="ed-tray"><button className="btn primary" disabled={comparing.length<2} onClick={()=>setModal('compare')}>나란히 비교 ({comparing.length}/4)</button><button className="icon-btn" title="비교 비우기" onClick={()=>setComparing([])}><X size={15}/></button></div>}
   </div>
   {left==='saved'&&<div className="ed-layers"><header>내 조합</header>{combos.length?combos.map((a,i)=><div className="ed-layer" key={i}><button onClick={()=>clone(a)}>{a.label} · {typeName(a)}</button><button title="보관함에서 지우기" onClick={()=>save(combos.filter((_,j)=>j!==i))}><X size={16}/></button></div>):<p className="u-sub">요소를 선택하고 ‘내 조합 저장’을 누르면 다른 프로젝트에서도 꺼내 쓸 수 있어요.</p>}
    <header>즐겨찾기</header>{!favorites.length&&<p className="u-sub">UI 요소의 북마크를 눌러 저장하세요.</p>}{favorites.map(pattern).map(it=>it&&<div className="ed-layer" key={it.id}><button onClick={()=>preview(it)}>{it.name}</button><button onClick={()=>add(makeEl(p,it))}><Plus size={16}/></button></div>)}</div>}
   <div className="thread-pane" data-compact={compactThread}>
    <DesignThread canUndo={canUndo} canRedo={canRedo} revert={revert} compact={compactThread} openChat={openChat} key={p.id} add={add} p={p} screen={screen} el={el} remove={item=>askRemove([item],item.label||typeName(item))} planning={planning} commit={commit}
     after={()=>hover(undefined)} tools={(id,q)=>{setInstruction(q);setModal(id)}}/>
   </div>
  </aside>
  <section className="ed-center">
   {styling&&<StylePreview key={screen.id} p={p} screens={everyScreen} current={screen.id} back={backToEdit}/>}
   <div className="ed-toolbar">
    <div className="u-flex"><button className="icon-btn" onClick={()=>revert()} title="실행 취소" disabled={!canUndo}><Undo2 size={17}/></button><button title="다시 실행" className="icon-btn" onClick={()=>revert(true)} disabled={!canRedo}><Redo2 size={17}/></button></div>
    <div className="ed-switch" role="group" aria-label="편집과 실행">
     <button aria-label="편집" aria-pressed={!run} className={!run?'active':''} onClick={()=>play(false)}><MousePointer2 size={15}/><span>편집</span>{run&&<span className="ed-return">으로</span>}</button>
     <button aria-label="실행" aria-pressed={run} className={run?'active':''} onClick={()=>play(true)}><Play size={14} fill="currentColor"/><span>실행</span>{run&&<span className="ed-return"> 중</span>}</button>
    </div>
    {scoped&&<select className="ed-drop" aria-label="앱 실행 역할" value={actor} onChange={e=>enterRole(e.target.value as Actor)}>
      {p.roles.map(role=><option value={role.id} key={role.id}>{role.name}</option>)}
    </select>}
    <div className="dr-toolbar-end">
     <button className="dr-action" ref={chatButton} aria-controls="editor-chat" aria-expanded={run?runChat:undefined} onClick={toggleChat}><MessageCircle/>대화</button>
     {canvas.controls}
    </div>
   </div>
   <div className="cv-work">
    <div className="cv-split" data-many={many} style={{'--phone-room':factor?Math.ceil(338*factor+6)+'px':undefined} as CSSProperties}
     onClick={e=>{if(!run&&e.target instanceof Element&&e.target.matches('.cv-split,.cv-rail,.ed-stage,.ed-phone-wrap'))choose('')}}>
     {canvas.pager}
     {!run&&<CanvasLayout key={canvas.count} floating={many} p={p} el={!part&&!placement?el:undefined} first={index===0}
      free={free} preview={layoutPreview} workspace={workspace} change={update} commit={commit}
      toggle={()=>{setFree(!free);notify(free?'순서 변경 모드 · 요소 사이로 끌어 놓으세요':'자유 배치 모드 · 원하는 위치로 끌어 놓으세요')}}/>}
     <div className="ed-stage" data-free={free} ref={workspace}>
      {canvas.render((owner,active)=>
       <Phone drafts={drafts} parts={active?parts:undefined} p={p} screen={active?{...screen,elements:shown}:owner} free={free}
        onEditText={(tab,text)=>{if(active&&el&&!el.locked)update(renameText(el,tab,text),tab===undefined?'문구 수정':(tab+1)+'번 탭 이름 수정')}}
        onLayoutPreview={draft=>{if(actions.current.id===owner.id)layoutPreview.current?.(draft)}}
        onPosition={e=>{
         if(actions.current.id!==owner.id)return
         const prev=owner.elements.find(item=>item.id===e.id)
         if(!prev)return
         const style=deviceElement(prev,p.device).style
         actions.current.update(e,e.style?.scale!==style?.scale||e.style?.boxH!==style?.boxH||e.style?.width!==style?.width?'드래그로 크기 조절':'자유 배치 · 위치')
        }}
        ghost={active?placement?.id:undefined} selected={active?sel:''} selection={active?multi:undefined} onSelect={id=>inspect(id,owner)}
        onMove={(key,pos,target)=>drop(owner,key,pos,target)} onPage={id=>screenChange(id,true)} runAs={scoped?actor:undefined} session={session}
        setSession={setSession} mode={run?'run':'edit'} onBook={b=>commit({...p,booking:b},'예약 일시 선택')}/>
      )}
     </div>
    </div>
   </div>
   <div className="ed-canvas-foot">
    <label className="ed-drop"><Smartphone size={15}/>{screen.name}<ChevronDown size={13}/><select value={screen.id} aria-label="화면 전환" onChange={e=>screenChange(e.target.value)}>{(scoped?sequence:everyScreen).map(s=><option value={s.id} key={s.id}>{s.name}</option>)}</select></label>
    {p.journey&&run?<div className="ed-zoom"><button disabled={step<=0} title="흐름 이전 화면" onClick={()=>screenChange(sequence[step-1].id)}>‹</button><button title="화면 흐름" onClick={()=>go('screens')}>{step>=0?step+1:'–'} / {sequence.length}</button><button title="흐름 다음 화면" disabled={step===sequence.length-1} onClick={()=>screenChange(sequence[step+1].id)}>›</button></div>:<div className="ed-zoom"><button title="축소" disabled={zoom<=(many?.2:.5)} onClick={()=>scale(Math.max(many?.2:.5,zoom-.1))}><Minus size={14}/></button><button title="화면 맞춤" onClick={()=>scale(0)}>{Math.round(zoom*100)}%</button><button title="확대" disabled={zoom>=1.6} onClick={()=>scale(Math.min(1.6,zoom+.1))}><Plus size={14}/></button></div>}
    <DeviceControl p={p} screen={screen} edit={id=>{play(false);screenChange(id)}} update={commit}/>
   </div>
   {warning&&<button className="ed-warning" onClick={listLocks}><AlertTriangle size={15}/>{warning}</button>}
   {placement&&<div className="ed-previewing">{placement.label}</div>}
  </section>
  <aside className="ed-right">
   <div className="ed-tabs" role="group" aria-label="화면 및 디자인">
    {rightTabs.map(([key,title,I])=><button key={key} aria-pressed={right===key} className={right===key?'active':''}
     onClick={()=>openInspector(key)}><I size={15}/>{title}</button>)}
   </div>
   <div className="ed-right-scroll">
    <InspectorPanel mode={right} layers={layers}
     selection={JSON.stringify([screen.id,multi,part])}>
      {right==='screens'?screenList:right==='style'?inspector:multi.length>1?<CommonProperties p={p} elements={screen.elements} ids={multi} align={alignLayers} commit={commitEls} save={saveLayers}/>:
       !el||el.locked?<div className="ly-empty-props">
        <SlidersHorizontal size={21}/><b>속성</b>
        <p>{screen.elements.length?'레이어를 눌러 선택하고 다시 누르면 해제돼요. 길게 끌어 순서를 바꿀 수 있어요.':'먼저 화면에 요소를 추가해 주세요.'}</p>
        {!screen.elements.length&&<button className="btn small" onClick={()=>{setLeft('pick');setPanel('left')}}><Plus size={15}/>요소 추가</button>}
       </div>:<>
    {parts&&el&&photo&&<PartPanel el={el} editor={parts} label={photo.label}/>}
    {!part&&inspector}
    {el&&related.length>0&&<button className="dr-related" onClick={()=>{setLeft('related');setPanel('left')}}><Layers size={16}/>같은 기능의 다른 디자인<ChevronRight size={15}/></button>}
       </>}
    </InspectorPanel>
   </div>
  </aside>
  {(!run||runChat)&&<PanelResizers mode={run?'chat':'app'}/>}
  <nav className="ed-mobile" aria-label="화면 편집 도구">
   {([['chat','대화',MessageCircle],['pick','요소',Plus],['canvas','캔버스',MousePointer2],['screens','화면',Smartphone],['layers','레이어',Layers]] as const).map(([key,t,I])=>
    <button key={key} className={(panel==='left'?(left==='chat'?'chat':'pick'):panel==='right'?right:panel)===key?'active':''} onClick={()=>{
      if(key==='chat'||key==='pick'){setLeft(key);setPanel('left')}
      else if(key==='canvas')backToEdit()
      else openInspector(key)
    }}><I size={17}/>{t}</button>)}
  </nav>
  {removal&&<ConfirmLayerRemoval pending={removal} cancel={()=>setRemoval(undefined)} confirm={confirmRemove}/>}
  {modal==='brief'&&<BriefStudio initialText={instruction} p={p} screen={screen} commit={commit} close={close} finish={()=>{if(!run)play(false);choose('');notify('시안을 적용했어요.')}}/>}
  {item&&<Tryout it={item} p={p} selected={el?.locked?undefined:el} close={close} apply={(e,replace)=>replace?swap(e):add(e)}/>}
  {!!missing&&<Dialog title={(getScene(missing)?.label||'새')+' 화면을 연결할까요?'} close={()=>setMissing('')}><p className="u-sub">아직 프로젝트에 없는 화면이에요. 지금 추가하면 이 자리에서 계속 체험할 수 있어요.</p><div className="u-flex" style={{marginTop:20,justifyContent:'end'}}><button className="btn" onClick={()=>setMissing('')}>닫기</button><button className="btn primary" onClick={()=>{const n=kit(p,missing.slice(4),variantOf(screen),false);commit(insertPage(p,n.screens.find(s=>s.id===missing)!,step+1),'앱 화면 연결 · '+getScene(missing)?.label);page(missing);setMissing('')}}>추가하고 이동</button></div></Dialog>}
  {modal==='ai-edit'&&<ScopedEdit initialText={instruction} p={p} surface="app" owner={screen.id} selected={sel} commit={commit} copy={copyProject} close={close}/>}
  {modal==='swap'&&!item&&<Dialog title="다른 UI로 교체" close={close} width={520}><div className="ed-picker ed-swap"><Picker {...pickerProps} replace add={e=>swap(e)} hover={hover}/></div></Dialog>}
  {modal==='warn'&&askSwap&&<Dialog title="버튼 형태가 바뀌어요" close={close}><p>이 UI에는 기존 버튼 문구가 표시되지 않을 수 있어요. 연결한 동작은 유지합니다.</p><button className="btn primary" style={{marginTop:16}} onClick={()=>swap(askSwap,true)}>교체하기</button></Dialog>}
  {modal==='history'&&<Dialog title="변경 기록" close={close}>{p.history.length?p.history.slice().reverse().map((v,i)=><p className="u-row" key={i}>{v}</p>):<p>아직 변경한 내용이 없어요.</p>}</Dialog>}
  {link&&<Dialog title={link.label+' 연결하기'} close={close}><p>어떤 버튼을 누르면 열릴까요? 기존 문구와 동작은 유지돼요.</p>
   {buttons.map(a=><button className="ed-link-option" key={a.id} disabled={a.locked} onClick={()=>attach(a,link)}>{a.label}{a.locked?<Lock size={17} aria-label="잠김"/>:<ChevronRight size={17}/>}</button>)}
   <button className="ed-link-option" onClick={()=>insert({...element(uid(),'button',link.label+' 열기','notify'),overlay:overlayFor(link)})}><Plus size={16}/>새 버튼을 만들어 연결</button>
  </Dialog>}
  {modal==='screen'&&<Dialog title="새 화면 추가" close={close}><form className="u-flex" onSubmit={e=>{e.preventDefault();const s={id:uid(),roles:screen.roles,name:pageName.trim(),elements:[]};commit(insertPage(p,s,sequence.length),'화면 추가');page(s.id);setPanel('canvas');close()}}><input className="u-field" placeholder="화면 이름" autoFocus value={pageName} onChange={e=>setPageName(e.target.value)} maxLength={25}/><button disabled={!pageName.trim()} className="btn primary">추가</button></form></Dialog>}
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
