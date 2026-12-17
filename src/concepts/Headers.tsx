import {ArrowUpRight, ChevronRight, CircleDot, Layers, Orbit} from 'lucide-react'
import type {El,Project} from '../types'
import {ConceptArt} from './Art'
import {getScene} from '../screens/spec'

function Picture({p}:{p:Project}){
 return <span className="cx-visual" aria-hidden="true"><ConceptArt p={p} concept={p.concept!}/></span>
}
function Caption({p}:{p:Project}){
 const topic=p.planning?.composition?.topic
 return <span className="cx-caption">{p.concept==='folio'?<>Nº 01 <i/> {topic||'TODAY'}</>:
   p.concept==='grid'?<><Layers size={13}/> {topic||'MY SPACE'}</>:
   p.concept==='pulse'?<><Orbit size={13}/> {topic||'CONTROL'}</>:<><CircleDot size={12}/> {topic||'오늘의 시작'}</>}</span>
}
export function ConceptTitle({p,el}:{p:Project,el:El}){
 const s=el.style||{}
 return <div className="cx-hero" style={{padding:s.pad,background:s.bg,borderRadius:s.radius,color:s.color}}>
  <span className="cx-heading"><Caption p={p}/><strong style={{fontSize:s.size,fontWeight:s.weight,fontFamily:s.font,textAlign:s.align}}>{el.label}</strong></span>
  <Picture p={p}/>
 </div>
}
type Props={p:Project;el:El;photo?:React.ReactNode;text:{pill:string;detail:string;price:string};open:()=>void;go:(id:string)=>void}
export function ConceptFeature({p,el,photo,text,open,go}:Props){
 const pages=(p.journey||[]).map(id=>p.screens.find(s=>s.id===id))
   .filter(s=>s?.id.startsWith('app-')&&!['app-splash','app-onboard','app-login','app-feed','app-alerts','app-settings','app-my'].includes(s.id)&&s.roles.includes('a'))
   .slice(0,3)
 return <>
   <button className="cx-feature" onClick={open}>
    {photo?<span className="cx-visual cx-album">{photo}</span>:<Picture p={p}/>}
    <span className="cx-copy"><small>{text.pill}</small><strong>{el.label}</strong><span>{text.detail}</span><b>{text.price}<ArrowUpRight size={15}/></b></span>
   </button>
   {pages.length>1&&!el.overlay&&el.action==='navigate'&&<div className="cx-links">
    {pages.map((s,i)=>{
     const Icon=getScene(s!.id)?.icon||Layers
     return <button key={s!.id} onClick={()=>go(s!.id)}>{p.concept==='story'||p.concept==='folio'?<em>0{i+1}</em>:<Icon size={17}/>}
       <span>{s!.name}</span>{p.concept==='story'&&<ChevronRight size={15}/>}</button>
    })}
   </div>}
 </>
}
