import {ArrowLeftRight, ChevronDown, Component} from 'lucide-react'
import type {CSSProperties,MouseEvent} from 'react'
import type {El, Project, WebLayout, WebSection} from '../types'
import {Demo, positions} from '../library/Demo'
import {entranceFor} from '../studio/entrance'
import EntranceSelect from '../studio/EntranceSelect'
import {items} from '../library/catalog'
import {Extra, extras} from '../visuals'
import {setLook, styles} from '../visual'
import {generated} from '../composed/schema'
import {BlockControls} from '../composed/BlockControls'

const library = new Map([...items,...extras].map(item=>[item.id,item]))
export function patternName(element:El) {
  return generated(element)?element.label:library.get(element.type)?.name??element.label
}

// These controls perform a single action. A form, menu or dialog must retain
// its own controls even if the section also includes a navigation button.
export function isLinkPattern(section:WebSection) {
  return !section.button && !!section.pattern &&
    ['primary-button','secondary-button','pro-go','pro-candy','pro-aurora'].includes(section.pattern.type)
}

export function buttonText(section:WebSection) {
  return section.button || (section.pattern && section.target && !isLinkPattern(section)?'이동하기':'')
}

function hasLabel(element:El) {
  const type=element.type
  const category=library.get(type)?.category
  return type.startsWith('pro-') || category===0 || (category===1 && type!=='speed-dial') ||
    ['text-field','search-bar','checkbox','radio-button','toggle-switch','date-picker','time-picker','file-upload','floating-label'].includes(type)
}

type ControlsProps={
  el:El; project:Project; replace:()=>void; change:(element:El)=>void
}
export function PatternSettings({el,project,replace,change}:ControlsProps) {
  const custom=generated(el)
  const item=library.get(el.type)
  const variant=el.variant||project.design.shape
  const extra=el.type.startsWith('pro-')
  const setStyle=(changes:El['style'])=>change({...el,style:{...el.style,...changes}})
  return <>
    <div className="wb-pattern-row">
      <Component size={18}/><b>{patternName(el)}</b>
      <button type="button" className="btn small" onClick={replace} aria-label="다른 UI로 교체"><ArrowLeftRight size={14}/>다른 디자인</button>
    </div>
    {custom?<BlockControls key={el.id} web el={el} change={change}/>:<>
    {hasLabel(el)&&<label>표시할 문구<input className="u-field" aria-label="UI 문구" value={el.label}
      placeholder="기본 문구 사용" onChange={e=>change({...el,label:e.target.value})}/></label>}
    <label>디자인 스타일<select className="u-field" aria-label="UI 스타일" value={variant} onChange={e=>change({...el,variant:e.target.value})}>
      {styles.map(style=><option key={style.name} value={style.name}>{style.ko}</option>)}
    </select></label>
    <div className="wb-row">
      <label className="wb-row wb-color">글자색
        <span><input type="color" aria-label="UI 글자색" value={el.style?.color||'#202538'}
          onChange={e=>setStyle({color:e.target.value})}/>{el.style?.color||'스타일 기본값'}</span>
      </label>
      {el.style?.color&&<button className="btn small" type="button" aria-label="UI 글자색 초기화"
        onClick={()=>setStyle({color:undefined})}>초기화</button>}
    </div>
    <details className="wb-fine">
      <summary>크기와 효과<ChevronDown size={15}/></summary>
      <div className="wb-effects">
      <label>글꼴<select className="u-field" aria-label="UI 글꼴" value={el.style?.font||project.design.font||'Pretendard'} onChange={e=>setStyle({font:e.target.value})}>{['Pretendard','Arial','Georgia','monospace','Malgun Gothic','Batang','Gungsuh'].map(font=><option key={font}>{font}</option>)}</select></label>
      <label>여백<input type="number" min={0} max={100} aria-label="UI 여백" className="u-field" value={el.style?.pad??0} onChange={e=>setStyle({pad:Math.max(0,Math.min(100,Number(e.target.value)))})}/></label>
      <label>모서리<input type="number" min={0} max={100} aria-label="UI 모서리" className="u-field" value={el.style?.radius??12} onChange={e=>setStyle({radius:Math.max(0,Math.min(100,Number(e.target.value)))})}/></label>
      <label>등장 효과<EntranceSelect className="u-field" value={entranceFor(project,el)} disabled={el.locks?.motion} onChange={motion=>setStyle({motion})}/></label>
      <label>크기<select className="u-field" aria-label="UI 크기" value={el.style?.scale??100} onChange={e=>setStyle({scale:Number(e.target.value)})}>
        {[75,90,100,110,125,150].map(scale=><option key={scale} value={scale}>{scale}%</option>)}
      </select></label>
      {item?.category===0&&!extra&&<label>팝업 위치<select className="u-field" aria-label="팝업 위치" value={el.placement??'기본'} onChange={e=>change({...el,placement:e.target.value})}>
        {positions.map(position=><option key={position}>{position}</option>)}
      </select></label>}
      {item?.category===6&&!extra&&<label>동작 속도<select className="u-field" aria-label="동작 속도" value={el.style?.speed??1} onChange={e=>setStyle({speed:Number(e.target.value)})}>
        {[.5,1,1.5,2].map(speed=><option key={speed} value={speed}>{speed}×</option>)}
      </select></label>}
      </div>
    </details>
    </>}
  </>
}

type DisplayProps={
  project:Project; section:WebSection; layout:WebLayout; running:boolean; follow:(event:MouseEvent)=>void
}
export function WebPattern({project,section,layout,running,follow}:DisplayProps) {
  const el=section.pattern!
  const extra=el.type.startsWith('pro-')
  const variant=el.variant||project.design.shape
  const {motion}=entranceFor(project,el)
  const link=isLinkPattern(section)
  const theme=extra&&variant!==project.design.shape?setLook(project,variant):project
  const preview=section.accent?{...theme,design:{...theme.design,accent:section.accent}}:theme
  const sideBySide=layout.width>760&&section.align!=='center'&&!!(section.title||section.body||buttonText(section))
  const width=layout.width-2*layout.gutter
  const room=sideBySide?(width-layout.gap)/2:width
  // Keep a usable intrinsic width for calendars and forms, including at 320 px.
  const zoom=Math.min(room/272,(el.style?.scale??100)/100*(layout.width>=1024?1.4:1))
  return <div className="wb-pattern" data-ui={el.type} data-effect={motion} inert={!running}
    key={[el.id,variant,motion,running].join('/')} style={{zoom,'--override-fg':el.style?.color,'--override-font':el.style?.font||project.design.font,'--override-radius':el.style?.radius!=null?el.style.radius+'px':undefined,fontFamily:el.style?.font,padding:el.style?.pad,borderRadius:el.style?.radius} as CSSProperties}
    onClick={running&&link?event=>{if((event.target as Element).closest('button'))follow(event)}:undefined}>
    {extra?<div className="lib-extra">
      <Extra p={preview} el={el}/>
    </div>:<Demo id={el.type} label={el.label} showcase={!running} variant={variant} motion={motion}
      position={el.placement} speed={el.style?.speed} accent={section.accent??el.style?.bg}/>}
  </div>
}
