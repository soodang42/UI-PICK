import {useRef,useState,type ReactNode} from 'react'
import {ArrowDownUp,ArrowLeft,ArrowUpRight,Bookmark,CalendarPlus,Check,ChevronDown,ChevronLeft,ChevronRight,Clock,Footprints,Heart,MapPin,Maximize2,Minus,Plus,RotateCw} from 'lucide-react'
import {Sample} from '../apps/keycaps/Art'
import {catalog,money,supports} from '../apps/keycaps/products'
import {Picture,design} from './Picture'
import './explore.css'

type Props={id:string,app:any,v:number}
type Spec={tradeoff?:string,title:string,action:string,steps:string[],layout:string,nav:string,theme:Record<string,string>}
type Choice={colors?:string[],name:string,summary:string,price:number,art:ReactNode}
const letters='ABC'
const toggle=(items:number[],i:number)=>items.includes(i)?items.filter(n=>n!==i):[...items,i]
function Products({app}:Pick<Props,'app'>){
 const [likes,save]=useState<number[]>([]),[low,sort]=useState(false),[selected,choose]=useState<number>()
 const keycaps=app.key==='keycaps'
 const goods:Choice[]=keycaps?catalog.map(s=>({name:s.name,colors:s.colors,summary:s.keys+'키 · '+s.profile+' · '+supports(s),price:s.price,
   art:<span className="ex-pic" style={{background:s.background}}><Sample item={s}/></span>})):
   ['미니 포스터','스티커 팩','데스크 매트','엽서 세트'].map((label,i)=>{
    const ix=i%3
    return {name:label,summary:app.specs[ix].title+' · '+['A4 한 장','다이컷 6개','60 × 35cm','4장 한 묶음'][i],
     price:[8800,3600,19000,6500][i],art:<Picture app={app} i={ix}/>}
   })
 const order=goods.map((_,i)=>i)
 if(low)order.sort((i,j)=>goods[i].price-goods[j].price)
 return <>
  <div className="ex-row ex-catalog"><strong>{keycaps?'키캡 세트':'기념품'}<small aria-live="polite">찜 {likes.length}</small></strong>
   <button aria-pressed={low} onClick={()=>sort(!low)}>{low?<Check size={16}/>:<ArrowDownUp size={16}/>}낮은 가격순</button></div>
  <div className="ex-grid">{order.map(i=>{
   const g=goods[i],liked=likes.includes(i),shown=selected===i
   return <div key={g.name} className="ex-product">
    <button className="ex-item" aria-expanded={shown} onClick={()=>choose(shown?undefined:i)}>
     {g.art}<span className="ex-name"><b>{g.name}</b>
      {g.colors&&<span className="ex-swatch" aria-hidden>{g.colors.map(color=><i key={color} style={{background:color}}/>)}</span>}
     </span><strong>{money(g.price)}</strong>{shown&&<small>{g.summary}</small>}
    </button>
    <button className="ex-heart" aria-pressed={liked} aria-label={g.name+' 찜'} onClick={()=>save(toggle(likes,i))}>
     <Heart size={18} fill={liked?'currentColor':'none'}/>
    </button>
   </div>
  })}</div>
  <p>{app.title} · 예시 상품과 가격이에요.</p>
 </>
}

const places=[
 {title:'은행나무 공방',area:'공원 북문',mins:7,x:24.7,y:29,route:'M155 156V113H79V61',via:'광장에서 북쪽으로 걸어 공원 북문에서 왼쪽 골목으로 들어가요.'},
 {title:'모퉁이 서재',area:'시장 골목',mins:4,x:66,y:39,route:'M155 156V113L212 82',via:'광장 분수대에서 오른쪽 대각선 길을 따라 시장 쪽으로 걸어요.'},
 {title:'느티나무 홀',area:'강변 산책로',mins:9,x:83,y:70,route:'M155 156H265V147',via:'분수대를 등지고 강변으로 난 산책로를 따라 동쪽으로 걸어요.'}
]
function Places({app,v,id}:Props){
 const [sel,pick]=useState(v),[details,expand]=useState(false)
 const list=id==='pro-map-list',place=places[sel]
 return <>
  <div className="ex-row"><strong>{app.title} 체험 공간</strong><small>예시 지도</small></div>
  <div className="ex-map">
   <svg viewBox="0 0 320 210" aria-hidden>
    <rect width="320" height="210" fill="#ebe8e0"/>
    <g fill="#dbd8d1">
     {Array.from({length:18},(_,i)=><rect key={i} x={6+(i*37)%292} y={13+(i*27)%138} width={11+i%4*3} height={8+i%5*3} rx="3"/>)}
    </g>
    <path fill="#b8d9ac" d="M0 0H137L114 39H83V75L0 109ZM198 119L236 98H278V152H198Z"/>
    <path d="M-10 88Q129 204 330 123" stroke="#96cfe8" strokeWidth="21" fill="none" transform="translate(0 29)"/>
    <path d="M-5 113H155L320 22M155 0V210M0 52H320M79 0V210M212 0V108M265 0V210M0 156H320" fill="none" stroke="#fffef6" strokeWidth="9"/>
    <path d="M13 89L30 115M52 27V59M155 72H265M24 0V52M184 32H317M123 52V112M295 50V156M188 97V155" fill="none" stroke="#fffef6" strokeWidth="4"/>
    <g fill="#7da967">{[14,31,45,56].map((x,i)=><circle key={x} cx={x} cy={16+8*(i%2)} r="8"/>)}</g>
    <g fontSize="11" fontWeight="680" textAnchor="middle" strokeWidth="2.5" stroke="#f8f9f4" paintOrder="stroke">
     <text x="44" y="77" fill="#427341">북문</text>
     <text x="253" y="90" fill="#6e675a">시장 골목</text>
     <text x="275" y="187" fill="#396579" transform="rotate(-17 275 187)">강변 산책로</text>
    </g>
    {(list||details)&&<g fill="none" strokeLinecap="round" strokeLinejoin="round">
     <path d={place.route} stroke="white" strokeWidth="8"/>
     <path d={place.route} stroke="#315bce" strokeWidth="4" strokeDasharray="4 6"/>
    </g>}
    <circle cx="155" cy="156" r="15" fill="#315bce" opacity=".16"/>
    <circle cx="155" cy="156" r="7" fill="#315bce" stroke="white" strokeWidth="3"/>
    <text x="155" y="180" fill="#243650" fontSize="12" fontWeight="700" textAnchor="middle">광장</text>
   </svg>
   {places.map((p,i)=><button key={p.title} aria-label={p.title+' 지도 핀'} aria-pressed={sel===i}
    style={{left:p.x+'%',top:p.y+'%'}} onClick={()=>pick(i)}><span><b>{i+1}</b></span></button>)}
  </div>
  {list&&<div className="ex-locations">{places.map((p,i)=><button key={p.title} onClick={()=>pick(i)} aria-pressed={sel===i}>
   <span className="ex-no">{i+1}</span><span>{p.title}<small>{p.area} · {app.specs[i].title}</small></span>
   <small>도보 {p.mins}분</small></button>)}</div>}
  <div className="ex-route"><div className="ex-row"><strong><MapPin size={17}/>{place.title}</strong>
   <button aria-expanded={details} onClick={()=>expand(!details)}><Footprints size={17}/>{details?'경로 접기':'길 안내'}</button></div>
  <small>{place.area} · 광장에서 도보 {place.mins}분</small></div>
  {details&&<div className="ex-note">{place.via}</div>}
 </>
}

function Ticket({app,v}:Pick<Props,'app'|'v'>){
 const [current,choose]=useState(v),[open,show]=useState(false),[marked,mark]=useState<number>()
 const slots=['11:00','14:00','16:30'],s:Spec=app.specs[current]
 return <>
  <div className="ex-row"><strong>토요일 체험 시간</strong><small>예시 일정</small></div>
  <div className="ex-times">{slots.map((time,i)=><button key={time} aria-pressed={current===i} onClick={()=>choose(i)}>
   {i===marked&&<Check size={15}/>}{time}</button>)}</div>
  <div className="ex-pass">
   <div className="ex-pass-head">{app.title}<b>{letters[current]}관</b></div>
   <div className="ex-pass-main"><h3>{s.title}</h3>
    <strong><Clock size={19}/>{slots[current]} <small>40분</small></strong>
    <p>{s.action}</p>
    <button aria-expanded={open} onClick={()=>show(!open)}>{open?'순서 접기':'체험 순서 보기'}{open?<Minus size={15}/>:<Plus size={15}/>}</button>
    {open&&<ol>{s.steps.map((step,i)=><li key={i}>{step}</li>)}</ol>}
   </div>
   <div className="ex-stub"><i aria-hidden/><small>PREVIEW　 /　 {letters[current]} 0{current+1}</small></div>
  </div>
  <button className="ex-main" aria-pressed={current===marked} onClick={()=>mark(marked===current?undefined:current)}>
   {marked===current?<Check size={18}/>:<CalendarPlus size={18}/>}{marked===current?'일정에서 빼기':marked===undefined?'일정에 담기':'이 시간으로 변경'}</button>
  <p role="status">{marked===undefined?'선택한 시간은 이 화면에서만 기록돼요.':'담은 일정　'+slots[marked]+' · '+app.specs[marked].title}</p>
 </>
}

function Collection({id,app,v}:Props){
 const specs:Spec[]=app.specs
 const [sel,choose]=useState(v),[open,show]=useState(false),[saved,save]=useState<number[]>([])
 const [opened,expand]=useState<number[]>([])
 const swipe=useRef(0)
 const s=specs[sel]
 const picture=(i:number,full=false)=><Picture app={app} i={i} full={full}/>
 const sequence=(item:Spec)=><ol className="ex-steps">{item.steps.map((step,i)=><li key={i}>{step}</li>)}</ol>
 const favorite=(i:number,profile=false)=>{
  const Icon=profile?Heart:Bookmark
  return <button className="ex-save" aria-pressed={saved.includes(i)} aria-label={specs[i].title+(profile?' 관심 등록':' 보관')}
   onClick={()=>save(toggle(saved,i))}><Icon size={18} fill={saved.includes(i)?'currentColor':'none'}/>{profile&&'관심'}</button>
 }
 const detail=(item:Spec)=><div className="ex-note"><strong>{item.action}</strong>{sequence(item)}</div>
 const caption=<div className="ex-caption"><div className="ex-row"><h3>{s.title}</h3>{favorite(sel)}</div><p>{s.action}</p></div>
 function pick(i:number){
  choose((i+specs.length)%specs.length)
  show(false)
 }
 const slide=<div className="ex-hero ex-swipe"
  onPointerDown={e=>{swipe.current=e.clientX;e.currentTarget.setPointerCapture(e.pointerId)}}
  onPointerUp={e=>{
   const dx=e.clientX-swipe.current
   if(e.currentTarget.hasPointerCapture(e.pointerId)&&Math.abs(dx)>38)pick(sel-Math.sign(dx))
  }}>{picture(sel)}</div>
 const pages=<div className="ex-pages"><button aria-label="이전 시안" onClick={()=>pick(sel-1)}><ChevronLeft size={20}/></button>
  <span aria-live="polite">{letters[sel]}안<span className="ex-dots" aria-hidden>{specs.map((_,i)=><i key={i} data-here={i===sel}/>)}</span>{sel+1} / {specs.length}</span>
  <button aria-label="다음 시안" onClick={()=>pick(sel+1)}><ChevronRight size={20}/></button></div>
 const action=<button className="ex-main" aria-expanded={open} onClick={()=>show(!open)}>{open?'상세 접기':'상세 보기'}<ChevronDown size={17}/></button>
 const heading=<div className="ex-row"><strong>{app.title}</strong><small>시안 {specs.length}개</small></div>
 if(['grid','list','pro-gallery'].includes(id)){
  if(open)return <>
   <div className="ex-row"><button onClick={()=>show(false)}><ArrowLeft size={17}/>목록으로</button>{favorite(sel)}</div>
   <div className="ex-zoom">{picture(sel,true)}</div>
   <h3>{s.title}</h3>{detail(s)}
  </>
  return <>{heading}<div className={id==='list'?'ex-list':id==='grid'?'ex-grid':'ex-gallery'}>
   {specs.map((item,i)=><button className="ex-item" key={i} onClick={()=>{choose(i);show(true)}}>
    {picture(i)}<span><small>{letters[i]}안</small><b>{item.title}</b>{id==='list'&&<small>{item.action}</small>}</span>
    {id==='pro-gallery'?<Maximize2 size={16}/>:<ChevronRight size={17}/>}
   </button>)}
  </div></>
 }
 if(id==='accordion'||id==='pro-profile'){
  const profiles=id==='pro-profile'
  return <>{heading}
   {specs.map((item,i)=><div className={profiles?'ex-profile':'ex-fold'} key={i}>
    <div className="ex-row">
     <button className="ex-summary" aria-expanded={opened.includes(i)} onClick={()=>expand(toggle(opened,i))}>
      {profiles?picture(i):<span className="ex-no">{letters[i]}</span>}
      <span><b>{item.title}</b><small>{profiles?item.action:item.layout}</small></span>
      {!profiles&&<ChevronDown size={18}/>}
     </button>
     {profiles&&favorite(i,true)}
    </div>
    {opened.includes(i)&&(profiles?sequence(item):detail(item))}
   </div>)}
   {profiles&&<p role="status">관심 시안 {saved.length}개</p>}
  </>
 }
 if(id==='pro-thumbnails')return <>
  {slide}{caption}
  <div className="ex-thumbs">{specs.map((item,i)=><button key={i} aria-label={item.title} aria-pressed={sel===i} onClick={()=>pick(i)}>{picture(i)}</button>)}</div>
  {pages}
 </>
 if(id==='pro-magazine')return <>
  <div className="ex-issue"><span>{app.title}</span><b>VOL. 0{sel+1}</b></div>
  {slide}
  {caption}<div className="ex-reading"><strong>{s.layout}</strong><p>{s.tradeoff||s.steps.join(' → ')}</p></div>{pages}
 </>
 if(id==='flip-card'||id==='pro-flip'){
  const photo=id==='pro-flip'
  return <>
   <button className="ex-flip" data-photo={photo} aria-pressed={open} aria-label={open?'앞면 보기':'뒷면 보기'} onClick={()=>show(!open)} style={design(s)}>
    <span className="ex-face" aria-hidden={open}>
     {photo?picture(sel):<span className="ex-mark" aria-hidden>?</span>}
     <span><small>{app.title}　·　{letters[sel]}안</small><b>{s.title}</b>{photo?null:'어떤 기능을 쓸 수 있을까요?'}</span>
     <span className="ex-turn"><RotateCw size={17}/>뒤집어 보기</span>
    </span>
    <span className="ex-face ex-answer" aria-hidden={!open}><small>{s.title}</small><b>{s.action}</b>
     <span>{s.steps.join(' → ')}</span><span className="ex-turn"><RotateCw size={17}/>앞면 보기</span>
    </span>
   </button>{pages}
  </>
 }
 if(id==='card')return <>
  <div className="ex-panel"><div className="ex-hero">{picture(sel)}</div>{caption}{action}{open&&sequence(s)}</div>{pages}
 </>
 const folded=id==='pro-postcard',banner=id==='pro-studio'
 return <>
  <button className={'ex-poster '+(folded?'ex-postcard':banner?'ex-banner':'ex-cover')} style={design(s)}
   aria-expanded={open} onClick={()=>show(!open)}>
   <span className="ex-mast">{app.title}<small>0{sel+1} / 03</small></span>
   <b>{s.title}</b>{picture(sel)}
   <span className="ex-turn">{open?'접기':folded?'엽서 펼치기':'자세히 보기'}<ArrowUpRight size={17}/></span>
  </button>
  {open?<div className="ex-reveal">{detail(s)}</div>:banner&&<p>{s.action}</p>}{pages}
 </>
}

export function Explore(props:Props){
 const {app,v,id}=props
 return <div data-ui-demo={id} className="ex-demo" key={app.key+'-'+v+'-'+id}>
  {id==='pro-map'||id==='pro-map-list'?<Places {...props}/>:id==='pro-ticket'?<Ticket app={app} v={v}/>:
   id==='pro-products'?<Products app={app}/>:<Collection {...props}/>}
 </div>
}
