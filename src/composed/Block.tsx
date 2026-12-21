import {useState,useEffect,type CSSProperties} from 'react'
import {ArrowRight,ArrowUpRight,Check,Plus,Minus,Send,Search,ChevronRight} from 'lucide-react'
import {OpenTool} from '../open/Tools'
import {Meeting,useElapsed,chooseMinutes,useSelectedMinutes} from './Meeting'
import {type El,type Project} from '../types'
import {buttonLooks,generated,validArt} from './schema'
import {selectedVariant,contrast} from './generate'
import './blocks.css'
import {FreeLayout,useMotionValue} from './FreeLayout'
import './surfaces.css'
import {ArtSurface} from './Artwork'
import './finish.css'

import {useArt,PaintedPaths,materialFor} from './ArtLayers'
import {HomePanel} from './HomePanel'
import {keepFlat} from './CanvasPaint'
import {CanvasLayer} from './Canvas'
import {viewfinder} from './CanvasFit'
import {Photo} from './Photo'
import {CraftGlyph,semanticIcon} from './CraftGlyph'
import './block-craft.css'
type Props={p:Project;el:El;live:boolean;move?:()=>void;navigate?:(name:string)=>void;accent?:string}
export function BuiltBlock({p,el,live,move,navigate,accent=p.design.accent}:Props){
 const {kind,items,look,frame,panel,span,plane}=generated(el)!
 const {label,style={}}=el
 const variant=selectedVariant(p)
 const layout=variant?.nav||'tabs'
 const [picked,pick]=useState<number[]>([])
 const [value,change]=useState('')
 const [entries,save]=useState<string[]>([])
 const [count,setCount]=useState(()=>parseInt(items[0],10)||0)
 useEffect(()=>{if(!live)setCount(parseInt(items[0],10)||0)},[live,items[0]])
 const [done,finish]=useState(false)
 const minutes=useSelectedMinutes(p.id)
 const peers=kind==='choice'||kind==='camera'||kind==='button'||kind==='photo'?(
   el.id.startsWith('co-w-')?p.web?.pages.find(s=>s.sections.some(t=>t.pattern?.id===el.id))?.sections.map(t=>generated(t.pattern)):
   p.screens.find(s=>s.elements.some(t=>t.id===el.id))?.elements.map(t=>generated(t))
 ):undefined
 const linkedTimer=kind==='choice'&&items.length>0&&items.every(s=>/^\d{1,3}\s*분$/.test(s))&&peers?.some(t=>t?.kind==='timer')
 const guests=kind==='camera'&&items.every(s=>/^(나|본인|내 화면|me)$/i.test(s))?peers?.find(t=>t?.kind==='people')?.items:undefined
 const color=style.bg||accent
 const standard=!panel&&kind!=='layout'
 const roleMarks=!panel&&(kind==='list'||kind==='search'||kind==='cards'&&(!look||look==='plain'))
   ?items.map(item=>{
     const title=item.split('|')[0]
     const tab=p.composed?.outline?.tabs?.find(t=>t.label===title||t.target===title)
     return tab&&variant?.tabIcons&&Object.hasOwn(variant.tabIcons,tab.target)?variant.tabIcons[tab.target]:semanticIcon(tab?.icon||'',title)
   }):[]
 const hasIcons=roleMarks.some(Boolean)
 const css={'--co-accent':color,'--co-on':contrast(color),'--co-ink':style.color,
  '--row-weight':style.weight,'--row-align':style.align,'--row-ink':style.color,
  '--row-scheme':contrast(p.design.canvas||variant?.bg||'#ffffff')==='#FFFFFF'?'dark':'light',
  '--row-size':style.size!=null?style.size+'px':undefined,
  '--row-radius':style.radius!=null?style.radius+'px':undefined,
  '--co-r':style.radius!=null?style.radius+'px':el.frozen?(p.taste?.radius??p.design.radius??12)+'px':undefined,fontFamily:style.font||(el.frozen?p.taste?.font||p.design.font:undefined),fontSize:style.size,
  padding:style.pad??(el.frozen&&el.locks?.spacing?p.taste?.spacing:undefined),textAlign:style.align,fontWeight:style.weight} as CSSProperties
 const single=(i:number)=>{
  if(linkedTimer){chooseMinutes(p.id,parseInt(items[i],10));return}
  pick(picked.includes(i)?[]:[i])
 }
 function body(){
  if(panel)return <HomePanel compositionId={variant?.compositionId} artEdition={variant?.artEdition} request={p.composed?.prompt||p.idea} label={label} panel={panel} half={span==='half'} frame={frame}
   move={kind==='button'?move||(()=>navigate?.(items[0])):undefined} live={live} session={p.id+'-'+p.composed?.index}/>
  if(kind==='layout')return <FreeLayout frame={frame} navigate={navigate} library={(el.id.startsWith('co-w-')
    ?p.web?.pages.flatMap(page=>page.sections.map(s=>generated(s.pattern)))
    :p.screens.flatMap(page=>page.elements.map(e=>generated(e))))?.flatMap(b=>b?.kind==='layout'?b.items:[])} items={items} label={label} live={live} session={p.id+'-'+p.composed?.index}/>
  if(kind==='camera'||kind==='people'||kind==='timer'||kind==='invite')return <Meeting look={look??(layout==='rail'?'orbit':layout==='tabs'?'print':'plain')} kind={kind} label={label} items={guests?[...items,...guests]:items} live={live} sessionId={p.id} layout={layout} accent={color} dark={p.design.dark}/>
  if(kind==='photo')return <Photo small={(peers?.filter(s=>s?.kind==='photo').length??0)>1} live={live} frame={frame} label={label}/>
  if(kind==='button'){
   const treatment=look?buttonLooks[look]:!move?'fill':peers?.some(b=>b?.kind==='layout')?'link':peers?.some(b=>b?.kind==='hero')?'arrow':layout==='rail'?'split':layout==='bar'?'pill':'outline'
   return <button type="button" className="co-cta" aria-label={done?undefined:label} aria-pressed={move?undefined:done} data-form={treatment} onClick={()=>move?move():finish(!done)}>
   {done?<><Check aria-hidden size={17}/>완료 · {label}</>:<>{label}{move&&(treatment==='arrow'?<ArrowUpRight aria-hidden size={17}/>:<ArrowRight aria-hidden size={17}/>)}</>}</button>
  }
  if(kind==='hero'||kind==='text')return <div className="co-story" data-cover={kind==='hero'?look||'plain':undefined}>
   {kind==='hero'&&look&&look!=='plain'&&<ArtSurface look={look}/>}<strong>{label}</strong>{items.map((s,i)=><span key={i}>{s}</span>)}</div>
  if(kind==='map'||kind==='calendar'||kind==='audio')return <div className="co-tool"><OpenTool kind={({map:'map',calendar:'schedule',audio:'play'} as const)[kind]} live={live} subject={label} sessionId={p.id} accent={color}/>{!!items.length&&<small>{items.join(' · ')}</small>}</div>
  return <div className="co-box"><strong>{label}</strong>
   {kind==='illustration'&&validArt(items)&&<Artwork items={items} label={label} p={p} live={live}/>}
   {kind==='scene'&&<div className="co-scene">{items.map((item,i)=>{
    const [x,y,w,h,bg,shape,caption]=item.split('|')
    return <button key={i} aria-label={caption||label+' '+(i+1)} aria-pressed={picked.includes(i)} onClick={()=>single(i)} style={{left:x+'%',top:y+'%',width:w+'%',height:h+'%',background:bg,color:contrast(bg),borderRadius:shape==='oval'?'50%':shape==='pill'?999:4}}>{caption}</button>
   })}</div>}
   {kind==='counter'&&<div className="co-counter"><button aria-label="줄이기" onClick={()=>setCount(count-1)}><Minus size={17}/></button><b aria-live="polite">{count}</b><button aria-label="늘리기" onClick={()=>setCount(count+1)}><Plus size={17}/></button></div>}
   {(kind==='field'||kind==='chat')&&<>
    {kind==='chat'&&items.map((s,i)=>{
     const split=s.indexOf('|')
     return <span className="co-msg" key={i}>{split>0?<><small>{s.slice(0,split)}</small>{s.slice(split+1)}</>:s}</span>
    })}
    {entries.map((s,i)=><span className="co-msg co-mine" key={i}>{s}</span>)}
    <form className="co-input" onSubmit={e=>{e.preventDefault();if(value.trim()){save([...entries,value.trim()]);change('')}}}>
     <input aria-label={label} value={value} onChange={e=>change(e.target.value)} placeholder={kind==='chat'?'메시지 입력':items[0]||label}/>
     <button aria-label={kind==='chat'?'보내기':'추가'} disabled={!value.trim()}>{kind==='chat'?<Send size={17}/>:<CraftGlyph name="plus" size={18} fallback={Plus}/>}</button>
    </form></>}
   {kind==='search'&&<div className="co-input"><CraftGlyph name="search" size={19} fallback={Search}/><input type="search" aria-label={label} value={value} placeholder={label} onChange={e=>change(e.target.value)}/></div>}
   {['stats','list','checklist','vote','choice','search','cards','chart','progress'].includes(kind)&&<div className="co-options">
    {items.map((s,i)=>{
      if(kind==='search'&&!s.toLowerCase().includes(value.toLowerCase()))return null
      const [title,detail]=s.split('|'),active=linkedTimer?minutes===parseInt(s,10):picked.includes(i)
      if(kind==='chart'||kind==='progress'){
       const reading=s.match(/(-?\d+(?:\.\d+)?)\s*%/)?.[1]??detail?.match(/^-?\d+(?:\.\d+)?$/)?.[0]
       const n=Math.max(0,Math.min(100,Number(reading)))
       return <div key={i}><div className="co-measure"><span>{title}</span>{detail&&<b>{detail}</b>}</div>
        {reading!=null&&<div className="co-bar" aria-hidden><i style={{width:n+'%'}}/></div>}</div>
      }
      if(kind==='stats')return <div key={i}><b>{title}</b>{detail&&<small>{detail}</small>}</div>
      return <button type="button" key={i} aria-pressed={active} onClick={()=>kind==='checklist'?pick(active?picked.filter(k=>k!==i):[...picked,i]):single(i)}>
       {kind==='cards'&&look&&look!=='plain'&&<i className="co-poster"><ArtSurface look={look} variant={i}/></i>}
       {hasIcons&&<i className="co-row-mark" aria-hidden><CraftGlyph name={roleMarks[i]||(kind==='cards'?'grid':'list')} size={18} active={active}/></i>}
       {kind==='checklist'&&<i>{active&&<Check size={13}/>}</i>}
       {kind==='vote'&&<i className="co-radio" aria-hidden/>}
       <span>{title}{detail&&<small>{detail}</small>}</span>
       {kind==='choice'?<Check size={14} className="co-choice-check" aria-hidden/>:
        active&&kind!=='checklist'&&kind!=='vote'?<Check size={16}/>:kind==='list'?<ChevronRight size={16}/>:null}</button>
    })}
    {kind==='search'&&value&&!items.some(s=>s.toLowerCase().includes(value.toLowerCase()))&&<small>검색 결과가 없어요.</small>}
   </div>}
  </div>
 }
 if(plane)return <CanvasLayer guard={viewfinder(p,el)} flat={keepFlat(p.composed?.prompt||'')} el={el} layer={plane} live={live} move={move||(kind==='button'?()=>navigate?.(items[0]):undefined)}/>
 return <div className="co-block" data-kind={kind} data-standard={standard||undefined}
   data-no-shadow={style.shadow===false||undefined} inert={!live} style={css} onClick={e=>{if(live)e.stopPropagation()}}>{body()}</div>
}

function Artwork({items,label,p,live}:{items:string[];label:string;p:Project;live:boolean}){
 const [,key,max,effect]=items[0].startsWith('motion|')?items[0].split('|'):[]
 const value=useMotionValue(p.id+'-'+p.composed?.index,key,live&&!!key)
 const elapsed=useElapsed(p.id,live&&key==='timer')
 const initial=key&&selectedVariant(p)?.pages.flatMap(x=>x.blocks).filter(b=>b.kind==='layout')
   .flatMap(b=>b.items).find(s=>s.split('|')[3]?.split(' ').includes('key='+key))?.match(/(?:[ |])value=([\d.]+)/)?.[1]
 const fraction=key==='timer'?elapsed:Math.min(1,Math.max(0,Number(value??initial??0)/Number(max)||0))
 const transform=effect==='travel'?'translateX('+124*fraction+'px)':effect==='rise'?'translateY('+(-74*fraction)+'px)':effect==='grow'?'scale('+(.55+.45*fraction)+')':undefined
 const model=useArt(key?items.slice(1):items,materialFor(p.composed?.prompt||p.idea,label),false,!!key,selectedVariant(p)?.artEdition)
 return <svg role="img" aria-label={label} viewBox={model.view} style={{width:'100%',display:'block',maxHeight:310}} strokeLinecap="round" strokeLinejoin="round">
  <PaintedPaths model={model} animation={key?{transform,transformBox:'fill-box',transformOrigin:'center'}:undefined}/>
 </svg>
}
