import {useImperativeHandle,useLayoutEffect,useRef,useState,type Ref,type RefObject} from 'react'
import {AlignCenterVertical,AlignEndVertical,AlignStartVertical,ChevronDown,GripVertical,RotateCcw,Scan} from 'lucide-react'
import type {Commit,El,Project} from '../types'
import {NumberBox} from '../Inspector'
import {positions} from '../library/Demo'
import {pattern} from '../Picker'
import {propertyLocked} from '../edits/locks'
import './canvasLayout.css'

type Props={
 p:Project;el?:El;first:boolean;free:boolean;floating?:boolean;toggle:()=>void
 commit:Commit;change:(el:El,reason:string)=>void
 workspace:RefObject<HTMLDivElement|null>
 preview:Ref<(draft?:El)=>void>
}

export function CanvasLayout({p,el,first,free,floating=false,toggle,commit,change,workspace,preview}:Props){
 const [collapsed,collapse]=useState(floating)
 const rail=useRef<HTMLElement>(null)
 const [draft,setDraft]=useState<El>()
 // Show pointer movement without writing a history entry for every pixel.
 useImperativeHandle(preview,()=>setDraft,[])
 const active=free&&el&&!el.locked?el:undefined
 const visible=active&&!collapsed
 useLayoutEffect(()=>{
  if(!floating||!visible)return
  const outside=(e:PointerEvent)=>{if(!rail.current?.contains(e.target as Node))collapse(true)}
  const escape=(e:KeyboardEvent)=>{if(e.key==='Escape'){e.preventDefault();collapse(true)}}
  document.addEventListener('pointerdown',outside,true)
  document.addEventListener('keydown',escape)
  return ()=>{document.removeEventListener('pointerdown',outside,true);document.removeEventListener('keydown',escape)}
 },[floating,visible])
 const label=free?'자유 배치':'순서 변경'
 return <aside className="cv-rail" ref={rail} aria-label="캔버스 배치" data-expanded={!!visible}>
  <div className="cv-toggle">
   <button type="button" className="cv-mode" aria-label={label} aria-pressed={free} onClick={toggle}
    title={free?'순서 변경 모드로 전환':'자유 배치 모드로 전환'}>
    {free?<Scan size={15}/>:<GripVertical size={15}/>}{label}
   </button>
   {active&&<button className="cv-fold" aria-expanded={!collapsed} aria-label={collapsed?'배치 설정 펼치기':'배치 설정 접기'}
    title={collapsed?'배치 설정 펼치기':'배치 설정 접기'} onClick={()=>collapse(!collapsed)}><ChevronDown size={15}/></button>}
  </div>
  {visible&&<LayoutFields key={p.selectedScreen+'/'+active.id+'/'+p.layoutScope+'/'+p.device} p={p} el={active}
   first={first} commit={commit} change={change} workspace={workspace}
   draft={draft?.id===active.id?draft:undefined}/>}
 </aside>
}

type Fields=Pick<Props,'p'|'first'|'commit'|'change'|'workspace'>&{el:El;draft?:El}

function HeightField({workspace,scale,height,set}:Pick<Props,'workspace'>&{
 scale:number;height?:number;set:(px:number)=>void
}){
 const [measured,measure]=useState<number>()
 const [edit,setEdit]=useState<string>()
 useLayoutEffect(()=>{
  if(height&&height>0)return
  // Measure the same box that boxH controls. Its unzoomed height excludes
  // canvas magnification, selection handles and outer margins.
  let observer:ResizeObserver|undefined
  const observe=()=>{
   const node=workspace.current?.querySelector<HTMLElement>('.ph-el[data-selected=true] > .pn-content')
   if(!node)return
   const read=()=>{
    const px=Math.round(parseFloat(getComputedStyle(node).height)*scale/100)
    if(px>0)measure(px)
   }
   read()
   observer=new ResizeObserver(read)
   observer.observe(node,{box:'border-box'})
  }
  // The stage ref may attach after this sibling when opening a saved project.
  const frame=workspace.current?undefined:requestAnimationFrame(observe)
  if(frame===undefined)observe()
  return ()=>{if(frame!==undefined)cancelAnimationFrame(frame);observer?.disconnect()}
 },[workspace,scale,height])
 const actual=height&&height>0?height:measured
 return <label className="ed-num"><span>높이</span>
  <input aria-label="높이" type="number" min={1} max={1200} value={edit??actual??''}
   onFocus={e=>e.target.select()} onBlur={()=>setEdit(undefined)}
   onKeyDown={e=>{if(e.key==='Enter')e.currentTarget.blur()}}
   onChange={e=>{
    setEdit(e.target.value)
    const value=e.target.valueAsNumber
    if(value>=1)set(Math.min(1200,Math.round(value)))
   }}/>
  px
 </label>
}

function LayoutFields({p,el,first,commit,change,workspace,draft}:Fields){
 const s=(draft??el).style??{}
 const position=propertyLocked(el,'x'),size=propertyLocked(el,'scale')
 const update=(patch:El['style'],reason='배치 변경')=>change({...el,style:{...el.style,...patch}},reason)
 const yMin=first?0:-300
 // A scaled layer or a grid cell can be narrower than its 100% width setting.
 const [fullWidth,setFullWidth]=useState(false)
 useLayoutEffect(()=>{
  const frame=workspace.current?.querySelector<HTMLElement>('[data-edit-current=true] .ph-scroll')
  const layer=frame?.querySelector<HTMLElement>('.ph-el[data-selected=true]')
  if(!frame||!layer)return
  const measure=()=>{
   const css=getComputedStyle(frame)
   const available=frame.clientWidth-parseFloat(css.paddingLeft)-parseFloat(css.paddingRight)
   setFullWidth(available>0&&Math.abs(available-layer.offsetWidth)<1)
  }
  measure()
  const observer=new ResizeObserver(measure)
  observer.observe(frame)
  observer.observe(layer)
  return ()=>observer.disconnect()
 },[workspace,el.type])
 const atFullWidth=fullWidth&&!s.x
 const align=(side:'left'|'center'|'right')=>{
  const frame=workspace.current?.querySelector<HTMLElement>('[data-edit-current=true] .ph-scroll')
  const layer=frame?.querySelector<HTMLElement>('.ph-el[data-selected=true]')
  if(!frame||!layer||!frame.offsetWidth)return
  const bounds=frame.getBoundingClientRect(),box=layer.getBoundingClientRect()
  const zoom=bounds.width/frame.offsetWidth,css=getComputedStyle(frame)
  const left=bounds.left+parseFloat(css.paddingLeft)*zoom
  const right=bounds.right-parseFloat(css.paddingRight)*zoom
  const dx=side==='left'?left-box.left:side==='right'?right-box.right:(left+right-box.left-box.right)/2
  const x=Math.round((s.x??0)+dx/zoom)
  if(x!==(s.x??0))update({x},'요소 정렬')
 }
 const field=(key:'x'|'y'|'width'|'pad',name:string,min:number,max:number)=>
  <NumberBox name={name} value={s[key]??(key==='width'?100:0)} min={min} max={max}
   unit={key==='width'?'%':'px'} set={value=>update({[key]:value},name+' 조절')}/>
 return <div className="cv-layout" role="group" aria-label="배치 설정">
  <fieldset disabled={position}>
   <legend>위치</legend>
   <button className="cv-reset" aria-label="원위치" title="원위치" onClick={()=>update({x:0,y:0},'원위치')}><RotateCcw size={13}/>원위치</button>
   <div className="cv-pair">{field('x','X',-150,150)}{field('y','Y',yMin,1200)}</div>
   <div className="cv-align-row" title={position?'위치가 잠겨 있어요':atFullWidth?'화면 너비를 가득 채우고 있어요. 너비를 줄이면 정렬할 수 있어요.':undefined}>
    <span>요소 정렬</span>
    <div className="cv-align" role="group" aria-label="요소 정렬">
     <button disabled={atFullWidth} aria-label="요소 왼쪽 정렬" title="요소 왼쪽 정렬" onClick={()=>align('left')}><AlignStartVertical/></button>
     <button disabled={atFullWidth} aria-label="요소 가운데 정렬" title="요소 가운데 정렬" onClick={()=>align('center')}><AlignCenterVertical/></button>
     <button disabled={atFullWidth} aria-label="요소 오른쪽 정렬" title="요소 오른쪽 정렬" onClick={()=>align('right')}><AlignEndVertical/></button>
    </div>
   </div>
  </fieldset>
  <fieldset disabled={size}>
   <legend>크기</legend>
   <button className="cv-reset" aria-label="원래 크기" title="원래 크기" onClick={()=>update({scale:undefined,width:undefined,boxH:undefined,height:undefined},'원래 크기')}><RotateCcw size={13}/>원래 크기</button>
   <div className="cv-pair">{field('width','너비',20,100)}
    <HeightField key={el.type} workspace={workspace} height={s.boxH} scale={s.scale??100} set={boxH=>update({boxH},'높이 조절')}/>
   </div>
   <div className="cv-scale"><input type="range" aria-label="요소 크기 비율" min="35" max="150" value={s.scale??100} onChange={e=>{
    const scale=+e.target.value
    update({scale,...(s.boxH?{boxH:Math.max(24,Math.min(1200,Math.round(s.boxH*scale/(s.scale||100))))}:{})},'전체 크기 조절')
   }}/><span>{s.scale??100}%</span></div>
  </fieldset>
  <div className="cv-extra">
   <fieldset disabled={propertyLocked(el,'pad')}>{field('pad','여백',0,60)}</fieldset>
   <label>영역<select aria-label="배치 영역" disabled={position} value={el.zone||'body'} onChange={e=>change({...el,zone:e.target.value},'배치 영역 변경')}>
    <option value="body">스크롤 본문</option><option value="top">상단 고정</option><option value="bottom">하단 고정</option>
   </select></label>
   {pattern(el.type)?.category===0&&<label>팝업 위치<select disabled={position} aria-label="팝업 위치" value={el.placement||'기본'} onChange={e=>change({...el,placement:e.target.value},'팝업 위치 변경')}>
    {positions.map(name=><option key={name}>{name}</option>)}
   </select></label>}
   <label title="위치·크기·여백을 적용할 기기">적용 범위<select aria-label="배치 적용 범위" value={p.layoutScope||'common'} onChange={e=>commit({...p,layoutScope:e.target.value as 'common'|'device'},'기기별 배치 편집 범위')}>
    <option value="common">공통 배치</option><option value="device">{p.device||'iOS'} 배치만</option>
   </select></label>
  </div>
 </div>
}
