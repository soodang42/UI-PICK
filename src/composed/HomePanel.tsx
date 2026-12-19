import type {CSSProperties} from 'react'
import {ArrowUpRight,ChevronRight,LayoutGrid,Search} from 'lucide-react'
import {symbols} from './AppNavigation'
import {useLastSaved} from './FreeLayout'
import type {HomePanel as Panel,Frame} from './schema'
import './home-panels.css'

type Props={label:string;panel:Panel;frame?:Frame;move?:()=>void;half:boolean;session:string;live:boolean}

export function HomePanel({label,panel,frame,move,half,session,live}:Props){
 const {role,tone,detail,eyebrow,action,icon,art}=panel
 const saved=useLastSaved(session,live&&role==='recent')
 const Icon=role==='search'?Search:Object.hasOwn(symbols,icon)?symbols[icon]:LayoutGrid
 const size=frame?.area??.27,side=frame?.focusX??.5
 const cover=role==='poster'||(role==='feature'&&size>.47)
 const compact=(frame?.density??0)>.8
 const words=role==='headline'||role==='section'
 const thumb=half||role==='story'||role==='shortcut'||role==='stat'||role==='recent'
 const title=saved||label
 const actionText=move&&action&&action!==title&&!thumb&&role!=='action'&&role!=='search'
 const full=art[0]?.split('|')[3]?.replace(/[ ,]/g,'').match(/^M00L2000L200140L0140Z?$/)
 const visible=full?art.slice(1):art
 const artNode=visible.length>0&&!words&&<span aria-hidden className="up-drawing">
  <svg viewBox="0 0 200 140" strokeLinecap="round" strokeLinejoin="round">
   {visible.map((layer,i)=>{
    const [fill,stroke,width,d]=layer.split('|')
    return <path key={i} fill={fill} stroke={stroke} strokeWidth={width} d={d}/>
   })}
  </svg>
 </span>
 const Element=move?'button':'div'
 const accentBackground=full&&/^#[a-f0-9]{6}$/i.test(art[0].slice(0,7))?art[0].slice(0,7):undefined
 const showSymbol=!artNode&&!words&&role!=='stat'
 return <Element type={move?'button':undefined} onClick={move} className="up-home-cell"
  style={{'--up-backing':accentBackground,'--up-scale':Math.round(93+Math.min(.68,size)*45)+'%'} as CSSProperties}
  data-role={role} data-tone={tone} data-short={half||undefined} data-dense={compact||undefined}
  data-cover={cover||undefined} data-leading={side<.38||undefined}
  data-masthead={role==='headline'&&size>.47||undefined}
  data-field={role==='search'&&(frame?.focusY??1)<.26||undefined}
  data-inline={role==='action'&&half&&side<.41||undefined}>
   {showSymbol&&<span className="up-cell-icon"><Icon aria-hidden size={20} strokeWidth={1.8}/></span>}
   {artNode}
   <span className="up-copy">
    {eyebrow&&eyebrow!==title&&<span className="up-kicker">{eyebrow}</span>}
    <strong>{title}</strong>
    {detail&&!saved&&detail!==title&&role!=='action'&&role!=='search'&&<span className="up-caption">{detail}</span>}
    {actionText&&<span className="up-link">{action}<ArrowUpRight size={14}/></span>}
   </span>
   {!!move&&!actionText&&(!half||role==='shortcut')&&role!=='search'&&<ChevronRight className="up-more" size={16} aria-hidden/>}
 </Element>
}
