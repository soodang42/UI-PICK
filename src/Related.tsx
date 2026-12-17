import {useState} from 'react'
import {ArrowLeftRight,ArrowRight,Play,Plus,Sparkles,Check,ChevronLeft,Layers} from 'lucide-react'
import {alternatives} from './substitutes'
import {Showcase,showcaseOptions} from './screens/cards/Showcase'
import {ScreenBlock,cardOption} from './screens/blocks'
import {getScene} from './screens/spec'
import {Tile,makeEl,pattern} from './Picker'
import {palette,art} from './visual'
import {Phone,contrast} from './Phone'
import {Dialog} from './Home'
import type {Project,El,Screen} from './types'
import {initial} from './sim/engine'
import './related.css'

type Pick={el:El;name:string;summary:string;more?:string;con?:string}
export function near(p:Project,el:El):Pick[]{
 const photo=!!cardOption(el.type)
 if(photo||(/포토\s*카드|포카|photocard/i.test(p.idea)&&['hero','pro-postcard','pro-studio','pro-cover'].includes(el.type))){
  return showcaseOptions.filter(o=>'app-cards-'+o.key!==el.type).map(o=>({el:{...el,type:'app-cards-'+o.key,variant:el.variant||'0',action:'navigate',target:el.target||'app-carddetail'},name:o.label,summary:o.reason,more:o.pro,con:o.con}))
 }
 if(el.type.startsWith('app-')){
  const scene=getScene(el.type.split('-').slice(0,2).join('-'))
  if(!scene)return []
  return [0,1,2].filter(v=>String(v)!==el.variant).map(v=>({el:{...el,variant:String(v)},name:scene.variants[v],summary:scene.desc}))
 }
 return alternatives(p,el).map(({id,why})=>{
   const it=pattern(id)
   const title=({hero:'기본 이미지 카드',button:'기본 버튼',times:'한 줄 시간 선택',field:'한 줄 입력',link:'텍스트 링크'} as Record<string,string>)[id]
   const candidate=it?makeEl(p,it):{...el,type:id}
   return {el:{...candidate,id:el.id,label:el.label,style:el.style,action:el.action==='none'?candidate.action:el.action,overlay:el.overlay,group:el.group,zone:el.zone,target:el.target,tag:el.tag},name:it?.name||title||id,summary:why,more:it?.pro,con:it?.con}
 })
}
type Props={p:Project;screen:Screen;el:El;options:Pick[];apply:(e:El)=>void;hover:(e?:El)=>void;exit:()=>void}
export default function Related({p,screen,el,options,apply,hover,exit}:Props){
 const [trial,tryIt]=useState<Pick>(),[state,set]=useState(()=>initial(p))
 const look=palette(p)
 const style={'--p-bg':look.bg,'--p-card':look.card,'--p-ink':look.ink,'--p-soft':look.soft,'--p-accent':look.accent,'--p-contrast':contrast(look.accent),'--p-r':look.radius+'px'} as React.CSSProperties
 const isCard=!!cardOption(el.type)
 const label=cardOption(el.type)?.label||pattern(el.type)?.name||el.label
 const image=(e:El)=>{
  const it=pattern(e.type)
  if(it)return <Tile it={it} p={p}/>
  if(e.type.startsWith('app-'))return <div className="sub-mini" style={style} inert><div><ScreenBlock el={{...e,style:undefined}} p={p} live={false} info={()=>{}} go={()=>{}}/></div></div>
  if(e.type==='hero')return <div className="sub-hero" style={style}><img src={art(p.kind)} alt=""/><b>{el.label}</b></div>
  return <div className="sub-text" style={style}><span data-basic={e.type}>{e.type==='times'?'10:30　14:00　16:30':el.label}</span></div>
 }
 return <section className="sub-list">
   <header><button className="sub-all" onClick={exit}><ChevronLeft size={14}/>모든 UI 보기</button>
    <h3><Sparkles size={16}/>같은 기능의 다른 디자인</h3>
    <p><b>{label}</b> 대신 쓸 수 있는 {options.length}가지예요.</p>
   </header>
   <div className={'sub-options'+(isCard?' sub-photos':'')}>{options.map(option=>
    <article key={option.el.type+option.el.variant}>
     <button className="sub-choice" data-alt={option.el.type} aria-label={option.name+' 적용'} onMouseEnter={()=>{if(matchMedia('(hover:hover)').matches)hover(option.el)}} onMouseLeave={()=>hover()} onClick={()=>{hover();apply(option.el)}}>
       {image(option.el)}
       <span className="sub-name"><b>{option.name}</b></span>
       <small>{option.summary}</small>
       <span className="sub-use"><ArrowLeftRight size={13}/>이걸로 교체</span>
     </button>
     <button className="sub-test" onClick={()=>{tryIt(option);hover()}}><Play size={12}/>직접 체험</button>
    </article>)}</div>
   <button className="btn small sub-new" onClick={exit}><Plus size={15}/>다른 요소 추가</button>
   {trial&&<Dialog title={trial.name} width={640} close={()=>tryIt(undefined)}>
    <div className="sub-dialog"><div className="sub-preview"><Phone p={p} screen={{...screen,elements:[{...trial.el,style:{...trial.el.style,x:0,y:0},action:'demo',overlay:undefined}]}} mode="run" session={state} setSession={set} onPage={()=>tryIt(undefined)}/></div>
    <div><h3>{trial.summary}</h3><p>{trial.more}</p>{trial.con&&<p>참고할 점 · {trial.con}</p>}<button className="btn primary" onClick={()=>{apply(trial.el);tryIt(undefined)}}><Check size={16}/>이 디자인 적용</button></div></div>
   </Dialog>}
 </section>
}
