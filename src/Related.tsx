import {useState} from 'react'
import {ArrowLeftRight,Play,Plus,Sparkles,Check,ChevronLeft} from 'lucide-react'
import {designChoices} from './substitutes'
import {showcaseOptions} from './screens/cards/Showcase'
import {ScreenBlock,cardOption} from './screens/blocks'
import {getScene} from './screens/spec'
import {Tile,makeEl,pattern} from './Picker'
import {palette,art} from './visual'
import {Phone,contrast} from './Phone'
import {Dialog} from './Home'
import type {Project,El,Screen} from './types'
import {initial} from './sim/engine'
import './related.css'
import {CompareStudio} from './recommendation/CompareStudio'
import {PartCompare} from './composed/PartCompare'
import {formOf,formsFor,withForm} from './composed/forms'

type Pick={el:El;name:string;summary:string;more?:string;con?:string}
function choiceKey(e:El){
 // Screen components share a type across three designs. Cards and library
 // elements already have distinct types, independently of their styling.
 if(formsFor(e).length)return e.type+':'+formOf(e)
 return e.type.startsWith('app-')&&!cardOption(e.type)?e.type+':'+(e.variant||'0'):e.type
}
export function near(p:Project,el:El):Pick[]{
 const forms=formsFor(el)
 if(forms.length)return forms.map(f=>({el:withForm(el,f.id),name:f.name,summary:f.summary,more:f.good,con:f.care}))
 const photo=!!cardOption(el.type)
 if(photo||(/포토\s*카드|포카|photocard/i.test(p.idea)&&['hero','pro-postcard','pro-studio','pro-cover'].includes(el.type))){
  return showcaseOptions.map(o=>({el:'app-cards-'+o.key===el.type?el:{...el,type:'app-cards-'+o.key,variant:el.variant||'0',action:'navigate',target:el.target||'app-carddetail'},name:o.label,summary:o.reason,more:o.pro,con:o.con}))
 }
 if(el.type.startsWith('app-')){
  const scene=getScene(el.type.split('-').slice(0,2).join('-'))
  if(!scene)return []
  return scene.variants.map((name,v)=>({el:{...el,variant:String(v)},name,summary:scene.desc}))
 }
 return designChoices(p,el).map(({id,why})=>{
   const it=pattern(id)
   const title=({hero:'기본 이미지 카드',button:'기본 버튼',times:'한 줄 시간 선택',field:'한 줄 입력',link:'텍스트 링크'} as Record<string,string>)[id]
   if(id===el.type)return {el,name:it?.name||title||id,summary:why,more:it?.pro,con:it?.con}
   const candidate=it?makeEl(p,it):{...el,type:id}
   return {el:{...candidate,id:el.id,label:el.label,style:el.style,action:el.action==='none'?candidate.action:el.action,overlay:el.overlay,group:el.group,zone:el.zone,target:el.target,tag:el.tag},name:it?.name||title||id,summary:why,more:it?.pro,con:it?.con}
 })
}
type Props={p:Project;screen:Screen;el:El;options:Pick[];apply:(e:El,name:string)=>void;applyProject?:(p:Project)=>void;preview?:El;hover:(e?:El)=>void;exit:()=>void}
export default function Related({p,screen,el,options,apply,applyProject,preview,hover,exit}:Props){
 const [trial,tryIt]=useState<Pick>(),[state,set]=useState(()=>initial(p))
 const [compare,showCompare]=useState(false)
 const look=palette(p)
 const style={'--p-bg':look.bg,'--p-card':look.card,'--p-ink':look.ink,'--p-soft':look.soft,'--p-accent':look.accent,'--p-contrast':contrast(look.accent),'--p-r':look.radius+'px'} as React.CSSProperties
 const isCard=!!cardOption(el.type),forms=formsFor(el)
 const current=choiceKey(el)
 const showing=preview&&preview.id===el.id?choiceKey(preview):current
 const label=options.find(o=>choiceKey(o.el)===showing)?.name||pattern(el.type)?.name||el.label
 const select=(option:Pick)=>{
  hover()
  if(choiceKey(option.el)!==current)apply(option.el,option.name)
 }
 const image=(e:El)=>{
  const it=pattern(forms.find(f=>f.id===formOf(e))?.tile??e.type)
  if(it)return <Tile it={it} p={p}/>
  if(e.type.startsWith('app-'))return <div className="sub-mini" style={style} inert><div><ScreenBlock el={{...e,style:undefined}} p={p} live={false} info={()=>{}} go={()=>{}}/></div></div>
  if(e.type==='hero')return <div className="sub-hero" style={style}><img src={art(p.kind)} alt=""/><b>{el.label}</b></div>
  return <div className="sub-text" style={style}><span data-basic={e.type}>{e.type==='times'?'10:30　14:00　16:30':el.label}</span></div>
 }
 return <section className="sub-list">
   <header><button className="sub-all" onClick={exit}><ChevronLeft size={14}/>모든 UI 보기</button>
    <h3><Sparkles size={16}/>같은 기능의 다른 디자인</h3>
    <p className="sub-status" data-preview={showing!==current}><span>{showing!==current?'미리보기':'적용 중'}</span><b title={label}>{label}</b></p>
   </header>
   <div className={'sub-options'+(isCard?' sub-photos':'')}>{options.map(option=>{
    const key=choiceKey(option.el),selected=key===current
    return <article key={key} data-current={selected}>
     <button className="sub-choice" data-alt={option.el.type} aria-label={option.name+' 적용'} aria-pressed={selected}
      onPointerMove={event=>{if(event.pointerType==='mouse'&&!selected&&showing!==key)hover(option.el)}}
      onPointerLeave={()=>hover()} onClick={()=>select(option)}>
       {image(option.el)}
       <span className="sub-name"><b>{option.name}</b></span>
       <small>{option.summary}</small>
       <span className="sub-use">{selected?<><Check size={14} strokeWidth={2.5}/>적용 중</>:<><ArrowLeftRight size={13}/>이걸로 교체</>}</span>
     </button>
     <button className="sub-test" onClick={()=>{if(forms.length)showCompare(true);else tryIt(option);hover()}}><Play size={12}/>직접 체험</button>
    </article>})}</div>
   <button className="btn small sub-new" onClick={exit}><Plus size={15}/>다른 요소 추가</button>
   {options.length>=2&&<button className="btn small" onClick={()=>showCompare(true)}>{forms.length?'두 방식 나란히 써 보기':'같은 기능 나란히 비교·재추천'}</button>}
   {compare&&forms.length>0&&<PartCompare p={p} screen={screen} el={el} close={()=>showCompare(false)} apply={(next,name)=>{showCompare(false);apply(next,name)}}/>}
   {compare&&!forms.length&&<CompareStudio p={p} screen={screen} drafts={options.slice(0,4).map((option,i)=>({id:'related-'+option.el.type+'-'+(option.el.variant||i),name:option.name,reason:option.summary,project:{...p,screens:p.screens.map(s=>s.id===screen.id?{...s,elements:s.elements.map(e=>e.id===el.id?option.el:e)}:s)}}))} close={()=>showCompare(false)} apply={next=>{if(applyProject)applyProject(next);else{const value=next.screens.find(s=>s.id===screen.id)!.elements.find(e=>e.id===el.id)!;apply(value,'비교한 시안')}showCompare(false)}}/>}
   {trial&&<Dialog title={trial.name} width={640} close={()=>tryIt(undefined)}>
    <div className="sub-dialog"><div className="sub-preview"><Phone p={p} screen={{...screen,elements:[{...trial.el,style:{...trial.el.style,x:0,y:0},action:'demo',overlay:undefined}]}} mode="run" session={state} setSession={set} onPage={()=>tryIt(undefined)}/></div>
    <div><h3>{trial.summary}</h3><p>{trial.more}</p>{trial.con&&<p>참고할 점 · {trial.con}</p>}<button className="btn primary" onClick={()=>{select(trial);tryIt(undefined)}}><Check size={16}/>{choiceKey(trial.el)===current?'돌아가기':'이 디자인 적용'}</button></div></div>
   </Dialog>}
 </section>
}
