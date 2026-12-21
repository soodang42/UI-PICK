import {useRef,useState,type ReactNode} from 'react'
import {ArrowDownUp,ArrowLeft,ArrowUpRight,Bookmark,CalendarPlus,Check,ChevronDown,ChevronLeft,ChevronRight,Clock,Footprints,Heart,MapPin,Maximize2,Minus,Plus,RotateCw} from 'lucide-react'
import {Sample} from '../apps/keycaps/Art'
import {catalog,money,supports} from '../apps/keycaps/products'
import {identity} from '../identity'
import {Picture,design} from './Picture'
import './explore.css'

type Props={id:string,app:any,v:number}
type Spec={tradeoff?:string,title:string,action:string,steps:string[],layout:string,nav:string,theme:Record<string,string>}
type Choice={colors?:string[],name:string,info:string,summary:string,price:number,art:ReactNode}
const letters='ABC'
const toggle=(items:number[],i:number)=>items.includes(i)?items.filter(n=>n!==i):[...items,i]
function Products({app}:Pick<Props,'app'>){
 const [likes,save]=useState<number[]>([]),[low,sort]=useState(false),[selected,choose]=useState<number>()
 const keycaps=app.key==='keycaps'
 const goods:Choice[]=keycaps?catalog.map(s=>({name:s.name,colors:s.colors,info:s.keys+'키 · '+s.profile,summary:s.material+' · '+supports(s),price:s.price,
   art:<span aria-hidden className="ex-pic" style={{background:s.background}}><Sample item={s}/></span>})):
   ['미니 포스터','스티커 팩','데스크 매트','엽서 세트'].map((label,i)=>{
    const ix=i%3
    return {name:label,info:['A4 한 장','다이컷 6개','60 × 35cm','4장 한 묶음'][i],summary:app.specs[ix].title+' 에디션',
     price:[8800,3600,19000,6500][i],art:<span className="ex-merch" data-print={i}><Picture app={app} i={ix}/></span>}
   })
 const order=goods.map((_,i)=>i)
 if(low)order.sort((i,j)=>goods[i].price-goods[j].price)
 return <>
  <div className="ex-row ex-catalog"><strong>{keycaps?'키캡 세트':'기념품'}<small aria-live="polite">찜 {likes.length}</small></strong>
   <button aria-pressed={low} onClick={()=>sort(!low)}>{low?<Check size={16}/>:<ArrowDownUp size={16}/>}낮은 가격순</button></div>
  <div className="ex-grid ex-goods">{order.map(i=>{
   const g=goods[i],liked=likes.includes(i),shown=selected===i
   return <div key={g.name} className="ex-product">
    <button className="ex-item" aria-expanded={shown} onClick={()=>choose(shown?undefined:i)}>
     {g.art}<span className="ex-name"><b>{g.name}</b><ChevronDown size={15}/></span>
     <span className="ex-info">{g.info}
      {g.colors&&<span className="ex-swatch" aria-hidden>{g.colors.map(color=><i key={color} style={{background:color}}/>)}</span>}
     </span><strong>{money(g.price)}</strong>{shown&&<small>{g.summary}</small>}
    </button>
    <button className="ex-heart" aria-pressed={liked} aria-label={g.name+' 찜'} onClick={()=>save(toggle(likes,i))}>
     <Heart size={18} fill={liked?'currentColor':'none'}/>
    </button>
   </div>
  })}</div>
  <p className="ex-disclaimer">{app.title} · 예시 상품과 가격이에요.</p>
 </>
}

// Destination coordinates and walking routes use the same 320 × 220 street plan.
const places=[
 {title:'은행나무 공방',area:'공원 북문',mins:7,x:76,y:66,route:'M143 151V121Q143 114 136 114H104Q76 114 76 86V66',via:'광장 분수대에서 북쪽으로 걸어요. 첫 갈림길에서 왼쪽으로 돌면 공원 북문이 보여요.'},
 {title:'모퉁이 서재',area:'시장 골목',mins:4,x:216,y:76,route:'M143 151V121Q143 114 150 110L216 76',via:'광장 분수대에서 북쪽으로 나와 오른쪽 대각선 길을 따라 시장 골목으로 들어가요.'},
 {title:'느티나무 홀',area:'강변 산책로',mins:9,x:261,y:151,route:'M143 151Q196 164 261 151',via:'분수대에서 오른쪽으로 돌아 강을 따라 걸어요. 다리 앞 느티나무가 있는 곳까지 가면 돼요.'}
]
const stops:Record<string,string[]>={
 walk:['은행나무 쉼터','반려견 음수대','느티나무 잔디밭'],
 film:['북문 카메라 대여점','골목 사진관','강변 현상소'],
 book:['은행나무 책방','모퉁이 서재','강변 도서관'],
 garden:['북문 온실','골목 화원','강변 수목원'],
 ramen:['북문 국수집','골목 라멘','강변 면옥']
}
const crossroads='M-5 114H143L325 20M143 -4V151M143 151Q196 164 261 151L324 129M261 151L294 225'
const river='M-16 123C81 217 224 237 340 158'
function StreetPlan({route}:{route?:string}){
 return <svg viewBox="0 0 320 220" aria-hidden>
  <rect width="320" height="220" fill="#efede6"/>
  <path fill="#d5e9c1" d="M0 0H114V75Q114 101 81 101H0ZM186 135L279 94H320V160Q239 199 166 182Z"/>
  <path fill="#c4dfaa" d="M0 0H43Q58 28 20 39T0 98ZM320 95V144L269 160Q258 117 320 95"/>
  <g fill="#dfdcd3">
   {[[125,0,9,39],[124,51,10,19],[153,4,18,16],[175,4,22,16],[209,0,16,21],[231,0,35,21],
    [154,34,14,21],[173,34,24,21],[209,33,29,16],[154,64,13,29],[176,63,14,13],[270,60,18,16],
    [294,60,15,16],[284,83,26,10],[226,96,23,8],[199,108,16,12],[113,126,20,15],[13,123,26,10],
    [56,124,25,20],[88,124,12,12],[74,148,26,9],[13,187,20,21],[48,201,29,17],[305,201,16,15]].map(([x,y,w,h],i)=>
    <rect key={i} x={x} y={y} width={w} height={h} rx="2"/>)}
  </g>
  <path d={river} fill="none" stroke="#cde5d3" strokeWidth="42"/>
  <path d={river} fill="none" stroke="#99d4ea" strokeWidth="28"/>
  <g fill="none" strokeLinecap="round">
   <path d="M55 174l14 7M90 191l9 3M174 202h19M208 204l10-1M311 175l12-7" stroke="#e7faff" strokeWidth="2"/>
   <path d="M-4 58Q29 57 37 32L49 -4M37 32Q87 29 76 66M76 66V86Q76 114 104 114M76 66Q84 49 114 46M35 114V94Q35 87 43 87H76M188 158Q214 132 254 119T330 110" stroke="#fffff2" strokeWidth="5"/>
   <path d="M116 -3V82L143 114M144 28H320M202 -6V83M143 60H205M253 57H320M179 95V128L274 91V49M42 114V221M105 114V156M216 76V116" stroke="#fffefa" strokeWidth="6"/>
   <path d={crossroads} stroke="#ddd8ca" strokeWidth="12"/>
   <path d={crossroads} stroke="#fffdf5" strokeWidth="9"/>
  </g>
  {[[13,17],[28,21],[20,32],[96,13],[104,25],[12,88],[23,92],[94,81],[103,90],[222,139],[234,134],[306,118],[312,144]].map(([x,y],i)=>
   <g key={i}><circle cx={x} cy={y+2} r="7" fill="#80af73"/><circle cx={x} cy={y} r="6.5" fill={i%2?'#a3c978':'#8dbf78'}/></g>)}
  <g fontSize="11.5" fontWeight="730" textAnchor="middle" strokeWidth="3" stroke="#fffff5" paintOrder="stroke">
   <text x="36" y="72" fill="#396443">공원 북문</text>
   <text x="267" y="88" fill="#6a6151">시장 골목</text>
   <text x="234" y="199" fill="#285674" stroke="#cff1ff" transform="rotate(-11 234 199)">강변 산책로</text>
   <text x="143" y="177" fill="#324052">광장</text>
  </g>
  {route&&<g fill="none" strokeLinecap="round" strokeLinejoin="round">
   <path d={route} stroke="#fff" strokeWidth="8"/>
   <path d={route} stroke="var(--ex-path)" strokeWidth="4.5" strokeDasharray="3 6"/>
  </g>}
  <circle cx="143" cy="151" r="16" fill="#256bec" opacity=".16"/>
  <circle cx="143" cy="151" r="7.5" fill="#286deb" stroke="white" strokeWidth="3"/>
 </svg>
}
function Places({app,v,id}:Props){
 const [sel,pick]=useState(v),[details,expand]=useState(false)
 const list=id==='pro-map-list',place=places[sel]
 const names=stops[app.key]||places.map(p=>p.title)
 const {Icon}=identity(app.key,v)
 return <>
  <div className="ex-row ex-map-head"><strong><Icon size={18}/>{app.key==='walk'?'산책길에 들를 곳':app.title+' 체험 공간'}</strong><small>예시 지도</small></div>
  <div className="ex-map">
   <StreetPlan route={list||details?place.route:undefined}/>
   {places.map((p,i)=><button key={p.title} aria-label={names[i]+' 지도 핀'} aria-pressed={sel===i}
    style={{left:p.x/320*100+'%',top:p.y/220*100+'%'}} onClick={()=>pick(i)}>
    <span><svg viewBox="0 0 36 42" aria-hidden><path fill="currentColor" stroke="white" strokeWidth="2.4" d="M18 40C15 40 2 27 2 18a16 16 0 0 1 32 0c0 9-13 22-16 22Z"/></svg><b>{i+1}</b></span>
   </button>)}
  </div>
  {list&&<div className="ex-locations">{places.map((p,i)=><button key={p.title} onClick={()=>pick(i)} aria-pressed={sel===i}>
   <span className="ex-no">{i+1}</span><span>{names[i]}<small>{p.area}</small></span>
   <small><Footprints size={14}/>도보 {p.mins}분</small></button>)}</div>}
  <div className="ex-route"><div className="ex-row">
   <div aria-live="polite"><strong><MapPin size={17}/>{names[sel]}</strong>
    <small>{list?'광장 출발':place.area+' · 광장에서 도보 '+place.mins+'분'}</small></div>
   <button aria-expanded={details} onClick={()=>expand(!details)}><Footprints size={17}/>{details?'경로 접기':'길 안내'}</button>
  </div></div>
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

const filmStories=[
 {title:'한낮의 지중해',location:'아말피',gear:'Atlas 50 · 50 mm',text:'골목 끝에서 바다가 열렸다. 붉은 꽃이 화면 한쪽에 살짝 걸리도록 뒤로 한 발 물러섰다. 파란 수평선이 한층 또렷해졌다.'},
 {title:'저녁의 바다 열차',location:'가마쿠라',gear:'Mio 28 · 28 mm',text:'건널목에 해가 걸릴 때까지 전차 세 대를 보냈다. 네 번째 전차가 바다를 절반쯤 가린 순간, 차창마다 노을이 들어왔다.'},
 {title:'모래의 등고선',location:'메르주가',gear:'Square 6 · 80 mm',text:'모래 언덕을 따라 한 사람이 걸었다. 발자국과 그림자가 짧게 만나는 순간을 흑백 필름 한 장에 담았다.'}
]
function Collection({id,app,v}:Props){
 const specs:Spec[]=app.specs
 const [sel,choose]=useState(v),[open,show]=useState(false),[saved,save]=useState<number[]>([])
 const [opened,expand]=useState<number[]>([])
 const swipe=useRef(0)
 const s=specs[sel]
 const magazine=id==='pro-magazine'
 const story=magazine&&app.key==='film'?filmStories[sel]:undefined
 const picture=(i:number,full=false)=><Picture app={app} i={i} full={full}/>
 const sequence=(item:Spec)=><ol className="ex-steps">{item.steps.map((step,i)=><li key={i}>{step}</li>)}</ol>
 const favorite=(i:number,profile=false)=>{
  const Icon=profile?Heart:Bookmark
  return <button className="ex-save" aria-pressed={saved.includes(i)} aria-label={(story?.title||specs[i].title)+(profile?' 관심 등록':' 보관')}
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
 const pages=<div className="ex-pages"><button aria-label={magazine?'이전 글':'이전 시안'} onClick={()=>pick(sel-1)}><ChevronLeft size={20}/></button>
  <span aria-live="polite">{!magazine&&letters[sel]+'안'}<span className="ex-dots" aria-hidden>{specs.map((_,i)=><i key={i} data-here={i===sel}/>)}</span>{sel+1} / {specs.length}</span>
  <button aria-label={magazine?'다음 글':'다음 시안'} onClick={()=>pick(sel+1)}><ChevronRight size={20}/></button></div>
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
 if(magazine){
  const {brand,Icon}=identity(app.key,v),issue=identity(app.key,sel)
  return <>
   <div className="ex-issue"><span><Icon size={19}/>{brand}</span><b>Vol. 0{sel+1}</b></div>
   {slide}
   <div className="ex-caption">
    <div className="ex-row"><small>{story?<><MapPin size={14}/>{story.location}<span>{story.gear}</span></>:s.action}</small>{favorite(sel)}</div>
    <h3>{story?.title||s.title}</h3>
   </div>
   <div className="ex-reading"><p>{story?.text||s.tradeoff||issue.guide}</p></div>{pages}
  </>
 }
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
 const {brand,Icon,line}=identity(app.key,sel)
 return <>
  <button className={'ex-poster '+(folded?'ex-postcard':banner?'ex-banner':'ex-cover')} style={design(s)}
   aria-expanded={open} onClick={()=>show(!open)}>
   <span className="ex-mast"><span><Icon size={18}/>{brand}</span><small>0{sel+1} / 03</small></span>
   <b>{s.title}</b>{picture(sel)}
   {!banner&&<span className="ex-deck">{line}</span>}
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
