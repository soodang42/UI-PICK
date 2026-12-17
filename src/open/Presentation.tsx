import {AlarmClock,Bookmark,CalendarDays,Calculator,Camera,ChartNoAxesCombined,Check,GitCompareArrows,LayoutGrid,MapPinned,MessagesSquare,NotebookPen,PanelsTopLeft,Play,Rows3,Search,Share2,ShoppingBag,SquareCheckBig,Star,Timer,Vote} from 'lucide-react'
import type {El,Project,Commit} from '../types'
import type {Planning} from '../planning/types'
import {isAction,specs,actionIds,variant,layouts,type Layout,type Composition} from './design'
import './presentation.css'
const icons={search:Search,map:MapPinned,record:NotebookPen,track:ChartNoAxesCombined,schedule:CalendarDays,alert:AlarmClock,
 calculate:Calculator,compare:GitCompareArrows,capture:Camera,share:Share2,discuss:MessagesSquare,checklist:SquareCheckBig,vote:Vote,
 timer:Timer,save:Bookmark,order:ShoppingBag,review:Star,play:Play}
export function actionIcon(key:string){
 const id=key.replace(/^tool_/,'')
 return isAction(id)?icons[id]:undefined
}
export function CoverArt({open}:{open:Composition}){
 const [first,second,third]=open.actions
 const Main=icons[first],Small=icons[second||'save'],Second=icons[third||'record']
 return <div className="od-art" aria-hidden>
   <svg viewBox="0 0 160 120" fill="none">
    <circle cx="83" cy="61" r="52" fill="#ffffff17" stroke="#ffffff55"/>
    <circle cx="83" cy="61" r="45" stroke="#ffffff77" strokeDasharray="2 6"/>
    <ellipse cx="81" cy="60" rx="81" ry="27" stroke="#fff" opacity=".8" transform="rotate(-28 81 60)"/>
    <path d="M9 26q10 0 10-12 0 12 10 12-10 0-10 12 0-12-10-12M126 91q7 0 7-9 0 9 7 9-7 0-7 9 0-9-7-9" fill="#ffda83"/>
    <circle cx="63" cy="107" r="3" fill="white"/>
    <circle cx="96" cy="14" r="3" fill="#d2ff96"/>
   </svg>
   <div><Main strokeWidth={2.1}/></div><div><Small/></div><div><Second/></div>
 </div>
}
export function OpenTitle({el,open}:{el:El;open:Composition}){
 const s=el.style
 return <div className="od-title" style={{background:s?.bg,borderRadius:s?.radius,padding:s?.pad}}>
   <b style={{fontSize:s?.size,fontFamily:s?.font,fontWeight:s?.weight,color:s?.color,textAlign:s?.align}}>{el.label}</b>
   <CoverArt open={open}/>
 </div>
}
const options=Object.keys(layouts) as Layout[]
const glyphs={cover:PanelsTopLeft,panel:LayoutGrid,list:Rows3}
function LayoutOptions({open,onChange}:{open:Composition;onChange:(layout:Layout)=>void}){
 return <div className="od-options" role="group" aria-label="홈 디자인">{options.map(k=>{
   const Icon=glyphs[k]
   return <button type="button" key={k} aria-pressed={k===variant(open)} onClick={()=>onChange(k)}>
     <Icon size={15}/>{layouts[k]}{k===open.layout&&<small>추천</small>}
   </button>
 })}</div>
}
export function LayoutBar({p,update}:{p:Project;update:Commit}){
 const planning=p.planning,open=planning?.composition
 if(!open)return null
 return <LayoutOptions open={open} onChange={k=>{
  if(k!==variant(open))update({...p,planning:{...planning!,composition:{...open,explicit:k},layoutChoice:k}},'홈 디자인 변경')
 }}/>
}
export function Customize({plan,open,set}:{plan:Planning;open:Composition;set:(p:Planning)=>void}){
 return <div className="od-plan">
   <LayoutOptions open={open} onChange={layoutChoice=>set({...plan,layoutChoice})}/>
   <details open={open.origin==='suggestion'||!!plan.customTopic||!!plan.customActions||undefined}><summary>{open.origin==='suggestion'?'무엇을 하는 서비스인가요? 주제와 기능을 골라 주세요.':'주제와 기능 바꾸기'}</summary>
    <label>주제 <input maxLength={16} value={plan.customTopic??open.topic} onChange={e=>set({...plan,customTopic:e.target.value})}/></label>
    <div className="od-picks">{actionIds.map(k=>{
      const on=open.actions.includes(k)
      return <button key={k} type="button" disabled={on&&open.actions.length===1} aria-pressed={on} onClick={()=>{
        const customActions=on?open.actions.filter(x=>x!==k):[...open.actions,k]
        set({...plan,customActions})
      }}>{on&&<Check size={13}/>}{specs[k][0]}</button>
    })}</div>
    <button className="od-reset" type="button" onClick={()=>set({...plan,customTopic:undefined,customActions:undefined,layoutChoice:undefined})}>다시 추천받기</button>
   </details>
 </div>
}
