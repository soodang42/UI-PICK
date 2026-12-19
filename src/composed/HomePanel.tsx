import type {CSSProperties} from 'react'
import {ArrowRight,ArrowUpRight,ChevronRight} from 'lucide-react'
import {CraftGlyph} from './CraftGlyph'
import {useLastSaved} from './FreeLayout'
import type {HomePanel as Panel,Frame} from './schema'
import './home-panels.css'

type Props={label:string;panel:Panel;frame?:Frame;move?:()=>void;half:boolean;session:string;live:boolean}

// A simple illustrated surface can carry a little thickness and an edge light.
// Leave outlines, curves and all non-rectangular silhouettes as originally drawn.
function layer(line:string){
 const [fill,stroke,width,d]=line.split('|')
 const points=(d?.match(/-?[\d.]+/g)||[]).map(Number)
 const [x,y,right,top,end,bottom,start,last,...rest]=points
 const rect=d?.replace(/[-\d.,\s]/g,'')==='MLLLZ'&&!rest.length&&x===start&&y===top&&right===end&&bottom===last
  &&right>x&&bottom>y&&x>=0&&y>=0&&right<=200&&bottom<=140&&fill!=='none'
 return {fill,stroke,width,d,points,box:rect?{x,y,width:right-x,height:bottom-y}:null}
}

// Absolute MLQC path endpoints and their Bézier control points enclose the
// entire drawing. Fit the group as a whole without editing its path data.
function fittedView(layers:ReturnType<typeof layer>[]){
 const points=layers.flatMap(l=>l.points)
 if(!points.length||points.length%2||!points.every(Number.isFinite))return
 const xs=points.filter((_,i)=>i%2===0),ys=points.filter((_,i)=>i%2===1)
 const x=Math.min(...xs),y=Math.min(...ys),w=Math.max(...xs)-x,h=Math.max(...ys)-y
 if(w<16||h<16||x<0||y<0||x+w>200||y+h>140||w>=178&&h>=120)return
 return {view:[x-6,y-6,w+12,h+12].join(' '),portrait:h>w*1.08}
}

function Drawing({art,feature}:{art:string[];feature:boolean}){
 const layers=art.map(layer)
 const first=layers[0]?.box
 const mat=first?.width===200&&first.height===140&&layers.length>1
 const flat=layers.filter(l=>l.box).length>=Math.max(3,layers.length*.5)
 const fit=feature?fittedView(layers):undefined
 return <span aria-hidden className="up-drawing" data-relief={flat||undefined} data-object={fit?.portrait||undefined}>
  <svg viewBox={fit?.view||'0 0 200 140'} strokeLinecap="round" strokeLinejoin="round">
   {layers.map(({box,fill,stroke,width,d},i)=>{
    if(i===0&&mat)return <rect key={i} width="200" height="140" rx="19" fill={fill} stroke={stroke} strokeWidth={width}/>
    if(!box||!flat)return <path key={i} fill={fill} stroke={stroke} strokeWidth={width} d={d}/>
    const edge=Math.min(box.width,box.height),rx=Math.min(12,edge*.22)
    const raised=edge>25&&(box.width<170||box.height<108)
    return <g key={i}>
     {raised&&<rect {...box} y={box.y+4} rx={rx} fill="#0A1625" fillOpacity=".13"/>}
     <rect {...box} rx={rx} fill={fill} stroke={stroke} strokeWidth={width}/>
     {raised&&<path d={'M'+(box.x+rx)+' '+(box.y+2)+'h'+(box.width-rx*2)} stroke="#fff" strokeOpacity=".5" strokeWidth="2"/>}
    </g>
   })}
  </svg>
 </span>
}

export function HomePanel({label,panel,frame,move,half,session,live}:Props){
 const {role,tone,detail,eyebrow,action,icon,art}=panel
 const saved=useLastSaved(session,live&&role==='recent')
 const size=frame?.area??.27,side=frame?.focusX??.5
 const cover=!half&&(role==='poster'||(role==='feature'&&size>.47))
 const compact=(frame?.density??0)>.8
 const words=role==='headline'||role==='section'
 const thumb=half||role==='story'||role==='shortcut'||role==='stat'||role==='recent'
 const title=saved||label
 const actionText=move&&action&&action!==title&&!thumb&&role!=='action'&&role!=='search'
 const artNode=art.length>0&&!words&&<Drawing art={art} feature={!half&&!cover&&role==='feature'}/>
 const Element=move?'button':'div'
 const showSymbol=!artNode&&!words&&role!=='stat'
 return <Element type={move?'button':undefined} onClick={move} className="up-home-cell"
  style={{'--up-scale':Math.round(100+Math.min(.68,size)*18)+'%'} as CSSProperties}
  data-role={role} data-symbol={icon} data-tone={tone} data-short={half||undefined} data-dense={compact||undefined}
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
