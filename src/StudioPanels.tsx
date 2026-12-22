import {useEffect,useState,useLayoutEffect,useRef,type RefObject} from 'react'
import {AlignHorizontalJustifyCenter,AlignHorizontalJustifyEnd,AlignHorizontalJustifyStart,ChevronDown,ChevronUp,Check,Plus,Copy,Trash2,Scan,List,LayoutGrid,RotateCcw} from 'lucide-react'
import {Dialog} from './Home'
import {Phone} from './Phone'
import {ordered,duplicatePage,removePage,removalPlan} from './screens/flow'
import {NumberBox,hues} from './Inspector'
import {propertyLocked} from './edits/locks'
import type {Project,Screen,El,Commit} from './types'
type Style=NonNullable<El['style']>
type Slot='left'|'right'|'layers'
type Panels={left:number;right:number;layers:number}

// Persist layout on the current device, with CSS limits for smaller viewports.
export function useStudioSize(){
 const [size,setSize]=useState<Partial<Panels>>(()=>{
  try{
   const saved=JSON.parse(localStorage.getItem('uipick.studio-size')||'{}')
   const init:Partial<Panels>={}
   for(const key of ['left','right','layers'] as const)if(Number.isFinite(saved[key]))init[key]=saved[key]
   return init
  }catch{return {}}
 })
 useEffect(()=>{try{localStorage.setItem('uipick.studio-size',JSON.stringify(size))}catch{}},[size])
 function resize(name:Slot){
  const horizontal=name==='layers'
  const label=(horizontal?'레이어 목록 높이':name==='left'?'왼쪽 패널 너비':'오른쪽 패널 너비')
  const bounds=(aside:HTMLElement)=>{
   const box=aside.getBoundingClientRect()
   const lim=horizontal?[110,Math.max(130,box.height-280),aside.querySelector('.sd-layers')?.clientHeight||230]:
     [name==='left'?280:296,Math.min(560,window.innerWidth*.315),box.width]
   const adjust=(diff:number)=>setSize(prev=>({...prev,[name]:Math.round(Math.max(lim[0],Math.min(lim[1],lim[2]+diff*(name==='right'?-1:1))))}))
   return adjust
  }
  return <button className={'sd-divider sd-resize-'+name} aria-label={label+' 조절'} title={label+' 조절 · 두 번 누르면 초기화'}
   onDoubleClick={()=>setSize(s=>({...s,[name]:undefined}))}
   onKeyDown={e=>{
    const keys=horizontal?['ArrowUp','ArrowDown']:['ArrowLeft','ArrowRight']
    const arrow=keys.indexOf(e.key)
    if(arrow>=0){e.preventDefault();e.stopPropagation();bounds(e.currentTarget.closest('aside')!)((arrow*2-1)*10)}
   }}
   onPointerDown={e=>{
    if(!e.isPrimary||e.button!==0)return
    const node=e.currentTarget
    const adjust=bounds(node.closest('aside')!)
    node.setPointerCapture(e.pointerId)
    const move=(ev:PointerEvent)=>adjust(horizontal?ev.clientY-e.clientY:ev.clientX-e.clientX)
    node.addEventListener('pointermove',move)
    node.addEventListener('lostpointercapture',()=>node.removeEventListener('pointermove',move),{once:true})
   }}/>
 }
 const style={'--sd-left':size.left?size.left+'px':undefined,'--sd-right':size.right?size.right+'px':undefined,'--sd-layers':size.layers?size.layers+'px':undefined} as React.CSSProperties
 return {style,resize}
}

type ScreenProps={p:Project;screen:Screen;commit:Commit;choose:(id:string)=>void;blank:()=>void;library:()=>void}
export function StudioScreens({p,screen,commit,choose,blank,library}:ScreenProps){
 const [grid,show]=useState(()=>{try{return localStorage.getItem('uipick.screen-view')!=='list'}catch{return true}})
 const [deleting,ask]=useState<Screen>()
 const [replacement,redirect]=useState('')
 const [scale,zoom]=useState(.36)
 const container=useRef<HTMLDivElement>(null)
 useLayoutEffect(()=>{
  const node=container.current!
  const ro=new ResizeObserver(()=>zoom(Math.min(.69,Math.max(.22,(node.clientWidth-58)/636))))
  ro.observe(node)
  return ()=>ro.disconnect()
 },[])
 useEffect(()=>{
  try{localStorage.setItem('uipick.screen-view',grid?'grid':'list')}catch{}
  container.current?.querySelector('.sd-thumb.active')?.scrollIntoView({block:'nearest'})
 },[grid,screen.id,scale])
 const list=ordered(p)
 const other=p.screens.filter(s=>!list.includes(s))
 const affected=deleting?p.screens.filter(s=>s!==deleting).flatMap(s=>s.elements.filter(a=>a.target===deleting.id).map(a=>({s,a}))):[]
 const blocked=affected.some(({a})=>a.locked||a.locks?.action)||deleting?.elements.some(a=>a.locked||Object.values(a.locks||{}).some(Boolean))
 const eligible=list.filter(s=>s.id!==deleting?.id&&affected.every(({s:source})=>source.id!==s.id&&source.roles.every(r=>s.roles.includes(r))))
 function remove(){
  if(!deleting||blocked||p.screens.length<2||affected.length&&!eligible.some(s=>s.id===replacement))return
  const gone=deleting.id
  const next=removePage(p,gone,replacement)
  const screens=next.screens.filter(s=>s.id!==gone).map(s=>({...s,elements:s.elements.map(e=>e.target===gone?{...e,target:replacement,tag:'custom-route'}:e)}))
  const routes=next.routeSettings
  const selectedScreen=screen.id===gone?replacement||screens[0].id:screen.id
  commit({...next,screens,journey:next.journey?.filter(id=>id!==gone),selectedScreen,
   requirements:next.requirements?.map(r=>({...r,screenIds:r.screenIds?.filter(id=>id!==gone)})),
   routeSettings:routes&&{ends:routes.ends.filter(id=>id!==gone),auth:routes.auth.filter(id=>id!==gone),external:routes.external.filter(id=>!deleting.elements.some(e=>e.id===id))}},'화면 삭제 · '+deleting.name)
  ask(undefined)
 }
 const cards=(pages:Screen[],offset:number)=><div className={'sd-pages '+(grid?'grid':'list')}>
  {pages.map((s,i)=><div key={s.id} className={'sd-thumb'+(screen.id===s.id?' active':'')}>
   <div className="sd-open" role="button" tabIndex={0} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();choose(s.id)}}} onClick={()=>choose(s.id)} aria-pressed={s.id===screen.id} title={s.name} aria-label={String(i+offset+1).padStart(2,'0')+' '+s.name+' 열기'}>
    {grid&&<div className="sd-mini" style={{height:Math.ceil(613*scale+16)}}><div inert style={{zoom:scale}}><Phone p={p} screen={s}/></div></div>}
    <span><i>{String(i+offset+1).padStart(2,'0')}</i><strong>{s.name}</strong></span>
   </div>
   <div className="sd-page-tools">
    <button title={s.name+' 복제'} onClick={()=>{
     const next=duplicatePage(p,s)
     const added=next.screens.find(x=>!p.screens.some(a=>a.id===x.id))
     commit({...next,selectedScreen:added?.id??screen.id},'화면 복제 · '+s.name)
    }}><Copy size={14}/></button>
    <button title={s.name+' 화면 삭제'} disabled={p.screens.length<=1||list.length===1&&list.includes(s)} onClick={()=>{ask(s);redirect(removalPlan(p,s.id).suggested?.id||'')}}><Trash2 size={14}/></button>
   </div>
  </div>)}
 </div>
 return <div className="sd-screenpane" ref={container}>
  <header><b>앱 화면 <span>{list.length}</span></b><button title="격자 보기" aria-pressed={grid} onClick={()=>show(true)}><LayoutGrid size={17}/></button><button title="목록 보기" aria-pressed={!grid} onClick={()=>show(false)}><List size={18}/></button></header>
  <div className="sd-add"><button onClick={library}><Plus size={15}/>화면 추가</button><button onClick={blank}>빈 화면</button></div>
  {cards(list,0)}
  {!!other.length&&<><h4>흐름 밖 화면 · {other.length}</h4>{cards(other,list.length)}</>}
  {deleting&&<Dialog title={'‘'+deleting.name+'’ 화면을 삭제할까요?'} close={()=>ask(undefined)} width={430}>
    <div className="sd-confirm">
    {blocked?<p>잠긴 요소가 있거나 잠긴 버튼이 연결된 화면이에요. 해당 요소의 잠금을 먼저 해제해 주세요.</p>:affected.length?<><p>이 화면으로 오는 연결 {affected.length}개가 있어요.</p>
     {eligible.length?<label>대신 이동할 화면<select className="u-field" value={replacement} onChange={e=>redirect(e.target.value)}><option value="">화면 선택</option>{eligible.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label>:<p>연결을 넘길 수 있는 화면이 없어요. 다른 화면을 추가하거나 연결을 먼저 수정해 주세요.</p>}</>:<p>이 화면과 화면에 놓인 요소 {deleting.elements.length}개가 삭제돼요. 실행 취소로 복원할 수 있어요.</p>}
    <footer><button className="btn" onClick={()=>ask(undefined)}>취소</button><button className="btn primary" disabled={blocked||affected.length>0&&!eligible.some(s=>s.id===replacement)} onClick={remove}>화면 삭제</button></footer>
    </div>
   </Dialog>}
 </div>
}

export function StudioCommon({selected,apply}:{selected:El[];apply:(style:Style)=>void}){
 const shared=<K extends keyof Style>(key:K)=>selected.every(el=>el.style?.[key]===selected[0]?.style?.[key])?selected[0]?.style?.[key]:undefined
 return <section className="sd-common">
  <strong>공통 속성</strong>
  {(['bg','color'] as const).map(key=><div key={key}>
   <p>{key==='bg'?'배경색':'글자색'}</p>
   <div className="sd-dots">
    <button onClick={()=>apply({[key]:undefined})}>기본</button>
    {hues.map(h=><button key={h} title={h} style={{background:h}} onClick={()=>apply({[key]:h})}>{shared(key)===h&&<Check size={15}/>}</button>)}
    <label><Plus size={15}/><input type="color" aria-label={key==='bg'?'공통 배경색':'공통 글자색'} value={shared(key)||'#000000'} onChange={e=>apply({[key]:e.target.value})}/></label>
   </div>
  </div>)}
  <div className="ins-matrix"><NumberBox name="글자 크기" value={shared('size')??15} min={9} max={52} unit="px" set={size=>apply({size})}/><NumberBox name="모서리" value={shared('radius')??0} min={0} max={100} unit="px" set={radius=>apply({radius})}/></div>
  <p className="u-sub">여러 값이 섞이면 기본값으로 표시해요. 변경한 속성만 적용하고 잠금은 유지해요.</p>
 </section>
}

type PositionProps={p:Project;el:El;workspace:RefObject<HTMLDivElement|null>;first:boolean;commit:Commit;change:(next:El,why:string)=>void;notify:(t:string)=>void;free:boolean;toggle:()=>void;expanded:boolean;expand:(v:boolean)=>void}
export function StudioPosition({p,el,workspace,first,commit,change,notify,free,toggle,expanded,expand}:PositionProps){
 const [height,setHeight]=useState(0)
 const s=el.style||{},plane=el.block?.plane
 const reach=plane?360:130
 const node=()=>workspace.current?.querySelector<HTMLElement>('.ph-el[data-selected=true]')
 useLayoutEffect(()=>{
  const current=node()
  if(!current)return
  const measure=()=>setHeight(current.offsetHeight)
  measure()
  const ro=new ResizeObserver(measure)
  ro.observe(current)
  return ()=>ro.disconnect()
 },[el.id,el.type,p.device,workspace])
 const set=(style:Style,why='요소 배치 수치')=>{
  if(Object.keys(style).some(k=>propertyLocked(el,k)))return notify('이 속성의 잠금을 먼저 풀어 주세요.')
  change({...el,style:{...s,...style}},why)
 }
 function align(side:number){
  const selected=node(), parent=selected?.closest('.ph-scroll') as HTMLElement
  if(!selected||!parent)return
  const a=selected.getBoundingClientRect(),b=parent.getBoundingClientRect()
  const zoom=b.width/parent.offsetWidth||1
  const css=getComputedStyle(parent)
  const fromLeft=(a.left-b.left)/zoom,toRight=(b.right-a.right)/zoom
  const dx=side===0?(toRight-fromLeft)/2:side<0?parseFloat(css.paddingLeft)-fromLeft:toRight-parseFloat(css.paddingRight)
  set({x:Math.max(-reach,Math.min(reach,Math.round((s.x||0)+dx)))},'요소 정렬')
 }
 const yMin=plane?-Math.min(1200,plane.y):first?0:-300
 return <div className="sd-position">
  <button className="sd-posbtn" aria-expanded={expanded} onClick={()=>expand(!expanded)}><Scan size={16}/>{free?'자유 배치':'순서 변경'}{expanded?<ChevronUp size={15}/>:<ChevronDown size={15}/>}</button>
  {expanded&&<div className="sd-position-card">
   <div className="ins-heading"><b>위치</b><button onClick={()=>set({x:undefined,y:undefined})}><RotateCcw size={14}/>원위치</button></div>
   <div className="ins-matrix"><NumberBox name="X" unit="px" min={-reach} max={reach} value={s.x??0} set={x=>set({x})}/><NumberBox name="Y" unit="px" min={yMin} max={1200} value={s.y??0} set={y=>set({y})}/></div>
   <div className="sd-posrow">요소 정렬<div className="sd-align">{[AlignHorizontalJustifyStart,AlignHorizontalJustifyCenter,AlignHorizontalJustifyEnd].map((I,i)=><button key={i} title={['왼쪽 정렬','가운데 정렬','오른쪽 정렬'][i]} onClick={()=>align(i-1)}><I size={17}/></button>)}</div></div>
   <hr/>
   <div className="ins-heading"><b>크기</b><button onClick={()=>set({width:undefined,boxH:undefined,height:undefined,scale:undefined})}><RotateCcw size={14}/>원래 크기</button></div>
   <div className="ins-matrix"><NumberBox name="너비" unit="%" value={s.width??100} min={20} max={plane?400:100} set={width=>set({width})}/><NumberBox name="높이" unit="px" min={0} max={1200} value={s.boxH??height} set={boxH=>set({boxH:boxH||undefined})}/></div>
   <label className="sd-posrow"><input type="range" aria-label="전체 크기" min={35} max={150} value={s.scale??100} onChange={e=>{const scale=+e.target.value;set({scale,...(s.boxH?{boxH:Math.max(24,Math.min(1200,Math.round(s.boxH*scale/(s.scale||100))))}:{})})}}/>{s.scale??100}%</label>
   <hr/>
   <NumberBox name="여백" unit="px" value={s.pad??0} min={0} max={60} set={pad=>set({pad})}/>
   {!plane&&<label className="sd-posrow">영역<select aria-label="배치 영역" value={el.zone||'body'} onChange={e=>change({...el,zone:e.target.value},'배치 영역 변경')}><option value="body">스크롤 본문</option><option value="top">상단 고정</option><option value="bottom">하단 고정</option></select></label>}
   <label className="sd-posrow">적용 범위<select aria-label="배치 적용 범위" value={p.layoutScope||'common'} onChange={e=>commit({...p,layoutScope:e.target.value as 'common'|'device'},'기기별 배치 편집 범위')}><option value="common">공통 배치</option><option value="device">{p.device||'iOS'} 배치만</option></select></label>
   <button className="sd-reorder" onClick={toggle}>{free?'순서 변경 모드로':'자유 배치 모드로'}</button>
  </div>}
 </div>
}
