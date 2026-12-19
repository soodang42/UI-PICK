import type {CSSProperties} from 'react'
import {ArrowRight,ArrowUpRight,ChevronRight} from 'lucide-react'
import {CraftGlyph} from './CraftGlyph'
import {useLastSaved} from './FreeLayout'
import type {HomePanel as Panel,Frame} from './schema'
import {materialFor,PaintedPaths,useArt} from './ArtLayers'
import './home-panels.css'
import './editions.css'

type Props={compositionId?:number;artEdition?:number;request?:string;label:string;panel:Panel;frame?:Frame;move?:()=>void;half:boolean;session:string;live:boolean}

function Drawing({art,feature,request,subject,edition}:{edition?:number;art:string[];feature:boolean;request:string;subject:string}){
 const model=useArt(art,materialFor(request,subject),feature,false,edition)
 return <span aria-hidden className="up-drawing" data-relief={model.flat||undefined}
  data-optical={!!model.optical||undefined} data-object={model.portrait||undefined}>
  <svg viewBox={model.view} strokeLinecap="round" strokeLinejoin="round">
   <PaintedPaths model={model}/>
  </svg>
 </span>
}

export function HomePanel({compositionId,artEdition,request='',label,panel,frame,move,half,session,live}:Props){
 const {role,tone,detail,eyebrow,action,icon,art}=panel
 const saved=useLastSaved(session,live&&role==='recent')
 const size=frame?.area??.27,side=frame?.focusX??.5
 const cover=!half&&(role==='poster'||(role==='feature'&&size>.47))
 const compact=(frame?.density??0)>.8
 const words=(role==='headline'||role==='section')&&(!panel.zone||!art.length)
 const thumb=half||role==='story'||role==='shortcut'||role==='stat'||role==='recent'
 const title=saved||label
 const actionText=move&&action&&action!==title&&!thumb&&role!=='action'&&role!=='search'
 const artNode=art.length>0&&!words&&<Drawing edition={artEdition} art={art} request={request} subject={label+' '+detail} feature={!half&&!cover&&role==='feature'}/>
 const Element=move?'button':'div'
 const showSymbol=!artNode&&!words&&role!=='stat'
 return <Element type={move?'button':undefined} onClick={move} className="up-home-cell"
  style={{'--up-scale':Math.round(100+Math.min(.68,size)*18)+'%'} as CSSProperties}
  data-ordinal={panel.ordinal?String(panel.ordinal).padStart(2,'0'):undefined} data-layout={compositionId} data-zone={panel.zone} data-role={role} data-symbol={icon} data-tone={tone} data-short={half||undefined} data-dense={compact||undefined}
  data-cover={cover||undefined} data-leading={!cover&&!half&&side<.38||undefined}
  data-masthead={role==='headline'&&size>.47||undefined}
  data-field={role==='search'&&(frame?.focusY??1)<.26||undefined}
  data-inline={role==='action'&&half&&side<.41||undefined}>
   {showSymbol&&<span className="up-cell-icon"><CraftGlyph name={panel.customIcon||(role==='search'?'search':icon)} fixed={!!panel.customIcon} label={label} size={20}/></span>}
   {artNode}
   <span className="up-copy">
    {eyebrow&&eyebrow!==title&&<span className="up-kicker">{eyebrow}</span>}
    <strong>{title}</strong>
    {detail&&!saved&&detail!==title&&role!=='action'&&(role!=='search'||(!half&&detail.length<=22))&&<span className="up-caption">{detail}</span>}
    {actionText&&<span className="up-link">{action}<ArrowUpRight size={14}/></span>}
   </span>
   {!!move&&!half&&role==='search'&&<ArrowRight className="up-more" size={17} aria-hidden/>}
   {!!move&&!actionText&&(!half||role==='shortcut')&&role!=='search'&&<ChevronRight className="up-more" size={16} aria-hidden/>}
 </Element>
}
