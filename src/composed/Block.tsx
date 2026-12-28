import {photos as cardPhotos} from '../screens/photos'
import {columnsFor} from './collectionFit'
import {Goal,Trend} from './Measures'
import {useState,useEffect,type CSSProperties,type ReactNode} from 'react'
import {ArrowRight,ArrowUpRight,Check,Plus,Minus,Send,Search,ChevronRight,BedDouble,CalendarDays,Camera,Car,Clapperboard,Coffee,Dumbbell,Flower2,Image as Picture,Palette,PawPrint,Plane,Scissors,ShoppingBag,Stethoscope,Tent,Ticket,TrainFront,Baby,BookOpen,Landmark,PiggyBank,MessageCircle,MessagesSquare,Users,Bus,Compass,CookingPot,Headphones,MapPin,Music,Newspaper,Bookmark,Luggage,Package,ShoppingBasket,Sparkles,Clock,Gift,Droplet,Footprints,HeartPulse,History,Leaf,Medal,Moon,PenLine,Pill,Scale,Wallet,Trophy,Utensils,type LucideIcon,Armchair,Vote} from 'lucide-react'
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
import {Photo,PhotoBrief} from './Photo'
import {photoExample} from './photoExamples'
import {CraftGlyph,semanticIcon} from './CraftGlyph'
import {Seats} from './Seats'
import {Goods} from './ShopView'
import {PartBlock,confirmBooking,confirmMoney,fillBag,placeOrder,useBag,useMoney} from './PartView'
import './block-craft.css'
import './block-details.css'
import './collection.css'

// What stands before the name of a place to book.
// Money keeps its own sign; its parts share pictures with other apps.
const moneySign=(text:string)=>/적금|저축|저금|예금|돈\s*모으/.test(text)?PiggyBank:/은행|뱅킹|송금|계좌|통장|이체/.test(text)?Landmark:undefined
// A home made for one tool wears its sign.
const toolSigns:Partial<Record<string,LucideIcon>>={seats:Armchair,vote:Vote,timer:Clock,camera:Camera,photo:Camera}
const clubSign=(views:string[])=>views.some(v=>/^(?:posts|gallery)$/.test(v))?Picture:views.some(v=>/^(?:rooms|latest)$/.test(v))?MessageCircle:views.some(v=>/^(?:gather|meets)$/.test(v))?Users:views.some(v=>/^(?:hot|threads)$/.test(v))?MessagesSquare:undefined
// Where the way leads, or what is played, read or cooked.
const roamSign=(views:string[],text:string)=>{
 const v=views.find(v=>/^(?:mapview|places|spot|where|ways|cars|soon|arrivals|playing|feature|shelf|titles)$/.test(v))
 if(!v)return
 if(/^(?:mapview|places|spot|where|ways|cars|soon|arrivals)$/.test(v))return /지하철|전철/.test(text)?TrainFront:/버스|교통/.test(text)?Bus:/택시|대리|주차|충전/.test(text)?Car:/길\s*찾|내비|네비|경로/.test(text)?Compass:/맛집|식당/.test(text)?Utensils:/카페/.test(text)?Coffee:MapPin
 return /음악|노래|플레이리스트/.test(text)?Music:/팟캐스트|라디오|오디오/.test(text)?Headphones:/뉴스|기사|신문/.test(text)?Newspaper:/레시피|요리|집밥|반찬/.test(text)?CookingPot:/웹툰|만화|소설|전자책|책|매거진|잡지|블로그/.test(text)?BookOpen:/영화|드라마|영상|애니|OTT/i.test(text)?Clapperboard:v==='playing'?Music:BookOpen
}
const shopSign=(text:string)=>/가계부|지출|용돈|생활비/.test(text)?Wallet:/꽃/.test(text)?Flower2:/카페|커피|음료/.test(text)?Coffee:/배달|음식|식당|도시락|버거|치킨|피자|빵/.test(text)?Utensils:ShoppingBag
const signs:Record<string,LucideIcon>={salon:Scissors,clinic:Stethoscope,table:Utensils,cafe:Coffee,stay:BedDouble,stage:Clapperboard,craft:Palette,fitness:Dumbbell,yoga:Flower2,spa:Flower2,pet:PawPrint,studio:Camera,wash:Car,camp:Tent,train:TrainFront,plane:Plane,gallery:Picture,tennis:Trophy,futsal:Trophy,indoor:Trophy,badminton:Trophy,court:Trophy,sleep:Moon,weight:Scale,heart:HeartPulse,water:Droplet,pill:Pill,meal:Utensils,run:Footprints,calm:Leaf,gym:Dumbbell,streak:Medal,book:BookOpen,diary:PenLine,baby:Baby,suitcase:Luggage,boxes:Package,basket:ShoppingBasket,broom:Sparkles,clock:Clock,gift:Gift}
function homeMark(brief:string,first:string){
 if(first==='seats')return 'grid'
 const domains:[RegExp,string][]=[
  [/요가|운동|피트니스|러닝|수영|등산|훈련/,'activity'],[/식물|나무|정원|가드닝|농장|양봉|벌통/,'leaf'],
  [/미술관|전시|그림|화집|앨범|작품/,'image'],[/일기|문장|원고|필사|노트|글쓰기|구절|시집/,'edit'],
  [/독서|교재|서재|도서|도감/,'book'],[/음악|연주|녹음|소리/,'music'],[/바다|해변|여행|탐방|길찾기/,'compass'],
  [/수면|명상|불면/,'moon'],[/쇼핑|중고|배달|거래|장보기/,'bag'],[/예산|경비|금액|정산|가계부|은행|통장|계좌|송금|적금|저축/,'wallet'],[/단어|강의|인강/,'book']
 ]
 return domains.find(([pattern])=>pattern.test(brief))?.[1]||semanticIcon('',brief)||
  ({camera:'video',timer:'timer',invite:'send',progress:'activity',map:'map',stats:'chart',field:'edit',audio:'mic',
   checklist:'check',photo:'image',list:'bookmark',search:'search',calendar:'calendar'} as Record<string,string>)[first]||'grid'
}

// Only compare short, non-negative series with a common unit. Long captions
// and mixed units keep their full text in the row layout below.
function columns(items:string[],trend=false){
 if(items.length<3||items.length>7)return
 const rows:{name:string;value:number;caption:string;unit:string}[]=[]
 for(const item of items){
  const match=/^([^|]{1,3})\|([\d,]+(?:\.\d+)?)(%|°C|dB|분|시간|건|개|일|회|장|점|명|km|cm|m|kg|g|ml|원)?$/i.exec(item)
  if(!match||match[2].length+(match[3]?.length??0)>(match[3]==='원'?8:6))return
  const [,name,value,unit='']=match
  rows.push({name,value:Number(value.replaceAll(',','')),caption:value+unit,unit})
 }
 if(rows.some(row=>row.unit!==rows[0].unit))return
 const max=Math.max(...rows.map(row=>row.value))
 const scale=Math.max(max,rows[0].unit==='%'?100:1)
 if(trend||rows.some(r=>r.caption.length>4))return <Trend rows={rows} scale={scale}/>
 return <div className="co-options co-columns">
  {rows.map(({name,value,caption},i)=><div className="co-column" key={i}
    data-peak={value===max&&max>0||undefined} style={{'--column-ratio':value/scale} as CSSProperties}>
   <span>{name}</span><b>{caption}</b><i aria-hidden/>
  </div>)}
 </div>
}
// States that need no attention stay neutral; the others take the accent.
const quietState=/^(?:사용 중|납부|출석|영업 종료|복용함|반납 완료|충분|보통|낮음|대기|.*완료)$/
type Draft={picked:number[];value:string;entries:string[];count:number}
export type RunDrafts=Map<string,Draft>
type Props={drafts?:RunDrafts;p:Project;el:El;live:boolean;mark?:ReactNode;move?:()=>void;navigate?:(name:string)=>void;accent?:string}
export function BuiltBlock({drafts,p,el,live,mark,move,navigate,accent=p.design.accent}:Props){
 const {kind,items,look,frame,panel,span,plane,month,shop,part}=generated(el)!
 const {label,style={}}=el
 const variant=selectedVariant(p)
 const layout=variant?.nav||'tabs'
 const brand=kind==='text'&&!mark&&p.composed?.origin==='local'&&variant?.proportions&&layout==='tabs'
  &&el.id.startsWith('co-a-0-0')?homeMark(p.idea,variant.pages[0]?.blocks.find(b=>b.kind!=='text'&&b.kind!=='button')?.kind||''):''
 const large=kind==='text'&&!mark&&p.screens.find(s=>s.id==='home')?.elements,Sign=large&&large[0]?.id===el.id?toolSigns[large.map(e=>generated(e)).find(b=>b?.part?.view==='tool')?.kind||'']||(b=>b?.big?b.scene?/^(?:desk|gift)$/.test(b.scene)&&moneySign(p.idea)||signs[b.scene]||CalendarDays:clubSign(large.map(e=>generated(e)?.part?.view||''))||roamSign(large.map(e=>generated(e)?.part?.view||''),p.idea)||shopSign(p.idea):undefined)(large.map(e=>generated(e)?.part).find(b=>b?.big)):undefined
 const session=p.id+'-'+(p.composed?.index??0),bagged=useBag(session).some(Boolean)
 const everything=()=>p.screens.flatMap(s=>s.elements).map(e=>generated(e))
 const sums=(part||kind==='button')&&everything().find(b=>b?.kind==='stats')?.items||undefined,sending=kind==='button'?everything().find(b=>b?.part?.view==='send'):undefined
 const payable=useMoney(session,sums,!!sending?.part?.past)
 const screenOf=(view:string)=>p.screens.length>1?p.screens.find(s=>s.elements.some(e=>generated(e)?.part?.view===view))?.name:variant?.pages.find(g=>g.blocks.some(b=>b.part?.view===view))?.name
 const opens=(view:string)=>{const name=screenOf(view);return name&&navigate?()=>navigate(name):undefined}
 // Another page that shows one of these, not the one it is pressed on.
 const away=(views:string[])=>{const s=p.screens.find(s=>s.id!=='home'&&s.elements.some(e=>views.includes(generated(e)?.part?.view||'')));return s&&navigate?()=>navigate(s.name):undefined}
 const memory=live&&['field','counter','checklist','vote','choice','search','chat'].includes(kind)?drafts:undefined
 const [draft,update]=useState<Draft>(()=>memory?.get(el.id)??{picked:[],value:'',entries:[],count:parseInt(items[0],10)||0})
 const {picked,value,entries,count}=draft
 useEffect(()=>{memory?.set(el.id,draft)},[memory,el.id,draft])
 const pick=(picked:number[])=>update(d=>({...d,picked}))
 const change=(value:string)=>update(d=>({...d,value}))
 const save=(entries:string[])=>update(d=>({...d,entries}))
 const setCount=(count:number)=>update(d=>({...d,count}))
 useEffect(()=>{if(!live)setCount(parseInt(items[0],10)||0)},[live,items[0]])
 const [done,finish]=useState(false)
 const minutes=useSelectedMinutes(p.id)
 const peers=kind==='choice'||kind==='camera'||kind==='button'||kind==='photo'?(
   el.id.startsWith('co-w-')?p.web?.pages.find(s=>s.sections.some(t=>t.pattern?.id===el.id))?.sections.map(t=>generated(t.pattern)):
   p.screens.find(s=>s.elements.some(t=>t.id===el.id))?.elements.map(t=>generated(t))
 ):undefined
 const linkedTimer=kind==='choice'&&items.length>0&&items.every(s=>/^\d{1,3}\s*분$/.test(s))&&peers?.some(t=>t?.kind==='timer')
 const guests=kind==='camera'&&items.every(s=>/^(나|본인|내 화면|me)$/i.test(s))?peers?.find(t=>t?.kind==='people')?.items:undefined
 // A layer background is the surface, not the accent for its own child buttons.
 const color=kind==='button'||kind==='hero'?style.bg||accent:accent
 const standard=!panel&&kind!=='layout'
 const roleMarks=!panel&&(kind==='list'||kind==='search'||kind==='cards'&&(!look||look==='plain'))
   ?items.map(item=>{
     const title=item.split('|')[0]
     const tab=p.composed?.outline?.tabs?.find(t=>t.label===title||t.target===title)
     return tab&&variant?.tabIcons&&Object.hasOwn(variant.tabIcons,tab.target)?variant.tabIcons[tab.target]:semanticIcon(tab?.icon||'',title)
   }):[]
 const pictures=roleMarks.map((mark,i)=>{
  if(kind==="cards"&&/포토카드/.test(label))return {src:cardPhotos[i%cardPhotos.length]}
  if(mark&&kind!=='cards')return
  const title=items[i].split('|')[0]
  return photoExample(title,label,(p.composed?.index??0)+i)
 })
 // A row with an unrelated thumbnail is worse than a deliberately typographic grid.
 const allPictures=pictures.every(Boolean)&&pictures.length>0
 if(kind==='cards'&&!allPictures)pictures.fill(undefined)
 const hasIcons=roleMarks.some(Boolean)||pictures.some(Boolean)
 const form=variant?.proportions
 const local=!!(p.composed?.origin==='local'&&form?.balance&&!panel&&!plane)
 const lead=local&&p.screens.find(s=>s.id==='home')?.elements.find(e=>e.block&&!['text','button'].includes(e.block.kind))?.id===el.id
 const [peak,wide,mid,power]=form?.balance||[]
 // With no appropriate image, use the real titles as the visual material.
 const indexRows=local&&['list','cards','search'].includes(kind)&&!hasIcons&&(!look||look==='plain'||kind==='list'||items.some(s=>s.includes('|')))&&items.length>1&&items.length<=5
 const feature=indexRows&&lead&&!value&&kind!=='search'&&items.length<5
 const split=feature&&kind==='cards'&&look==='plain'&&columnsFor(items)
 // New homes state which form their leading rows take; older ones follow the type.
 const arranged=local&&lead&&(kind==='list'||kind==='cards')&&look&&items.some(s=>s.includes('|'))?({bloom:'feature',print:'figure',horizon:'spine',orbit:'folio'} as Partial<Record<string,string>>)[look]:undefined
 const emphasis=arranged&&indexRows?arranged:split?'spread':feature?(power>=117||wide>=5&&peak<3?'feature':mid<47?'spine':'folio'):indexRows?'index':undefined
 const notebook=kind==='field'&&lead&&!/수량|배합|금액|코드|검색|횟수/.test(label)
 const swatches:Record<string,string>={'비취':'#56ac98','호박색':'#c56515','코발트':'#305bcc','파랑':'#4e89cf','초록':'#33925c','분홍':'#ed8b9c','보라':'#8d72ce','노랑':'#f3bc43','빨강':'#d9493c'}
 const swatchRow=kind==='choice'&&items.length>0&&items.every(t=>Object.hasOwn(swatches,t))
 const fallbackIcon=/식물|화분|가드닝/.test(label)?'leaf':kind==='cards'?'grid':'list'
 // Mark only deliberate overrides. A new draft keeps its own typography,
 // gradients and art direction until the user edits that property.
 const overrides=(['size','weight','tracking','color','bg','align','radius','shadow','font'] as const)
  .filter(k=>style[k]!=null).join(' ')
 const css={'--control-height':style.boxH?style.boxH+'px':undefined,'--co-accent':color,'--co-on':contrast(color),'--co-ink':style.color,
  '--row-weight':style.weight,'--row-align':style.align,'--row-ink':style.color,
  '--row-scheme':p.design.dark?'dark':'light',
  '--row-font':style.font,'--row-tracking':style.tracking!=null?style.tracking+'px':undefined,
  '--row-justify':style.align==='left'?'flex-start':style.align==='right'?'flex-end':'center',
  '--row-bg':style.bg,'--row-on-bg':style.bg?style.color||contrast(style.bg):undefined,
  '--row-elevation':style.shadow?'0 5px 17px -5px rgb(16 27 54 / 30%)':'none',
  '--row-size':style.size!=null?style.size+'px':undefined,
  '--row-radius':style.radius!=null?style.radius+'px':undefined,
  '--co-r':style.radius!=null?style.radius+'px':el.frozen?(p.taste?.radius??p.design.radius??12)+'px':undefined,fontFamily:style.font||(el.frozen?p.taste?.font||p.design.font:undefined),fontSize:style.size,
  padding:style.pad??(el.frozen&&el.locks?.spacing?p.taste?.spacing:undefined),textAlign:style.align,fontWeight:style.weight} as CSSProperties
 const single=(i:number)=>{
  if(linkedTimer){chooseMinutes(p.id,parseInt(items[i],10));return}
  pick(picked.includes(i)?[]:[i])
 }
 function body(){
  // Booking pages always read the rows as they stand now, edits included.
  if(part&&kind==='calendar'&&!items.length){
   const rows=p.screens.flatMap(s=>s.elements).map(e=>generated(e)).find(b=>(b?.kind==='list'||b?.kind==='cards')&&b.items.length)
   return <PartBlock label={label} items={rows?.items||[]} part={part} session={p.id+'-'+(p.composed?.index??0)}/>
  }
  if(part){
   const social=/^(?:rooms|latest|friends|posts|gallery|hot|topics|threads|gather|meets|meetup|joined|talk|comments|post|find|mapview|places|spot|saved|spotinfo|where|ways|guide|cars|called|trips|soon|arrivals|stops|playing|feature|shelf|titles|kept|player|reader|recipe)$/.test(part.view),all=part.view==='write'||kind==='field'||social?everything():[],first=p.screens.find(s=>s.id==='home')||p.screens[0]
   const songs=all.find(b=>b?.part?.view==='titles'&&b.part.visibleRows)?.items
   const shared=songs&&['find','kept','player','playing'].includes(part.view)?songs:undefined
   return <PartBlock label={label} items={part.view==='sendcheck'||part.view==='sent'?all.find(b=>b?.part?.view==='send')?.items||[]:shared??items} part={part.view==='titles'&&(style.scale??100)<100?{...part,page:undefined,big:false}:part} session={session} live={live} {...(part.big&&!social?{every:opens('all')}:{})} sums={sums} lesson={opens('lessons')} {...(social?{open:part.view==='find'&&opens('detail')||opens('meetup')||opens('comments')||opens('talk')||opens('player')||opens('reader')||opens('recipe')||opens('spotinfo')||opens('stops')||(part.view==='mapview'||part.view==='where'?away(['cars','ways']):opens('guide')||(part.view==='cars'?opens('called'):part.view==='find'?opens('detail'):undefined)),talk:opens('talk'),write:opens('post'),browse:away(['threads','meets','places','trips','titles']),people:(all.find(b=>b?.part?.view==='friends')||all.find(b=>b?.part?.view==='where')||all.find(b=>b?.part?.view==='mapview'))?.items,topics:all.find(b=>b?.part?.view==='topics')?.items}:{})} find={((s?:string)=>s&&navigate?()=>navigate(s):undefined)(p.screens.find(s=>s.id!=='home'&&s.elements.some(e=>generated(e)?.kind==='search'))?.name)} book={opens('month')||opens('slots')} detail={opens('detail')} bag={opens('bag')} home={navigate&&first?()=>navigate(first.name):undefined}
    rows={shared??(all.find(b=>(b?.kind==='list'||b?.kind==='cards')&&b.items.length)||all.find(b=>b?.kind==='checklist'))?.items} tasks={all.find(b=>b?.kind==='checklist')?.items}/>
  }
  if(shop)return <Goods label={label} items={items} shop={shop} session={session} detail={opens('detail')}/>
  if(kind==='seats')return <Seats label={label} look={look} mode={items[0]}/>
  if(panel)return <HomePanel compositionId={variant?.compositionId} artEdition={variant?.artEdition} request={p.composed?.prompt||p.idea} label={label} panel={panel} half={span==='half'} frame={frame}
   move={kind==='button'?move||(()=>navigate?.(items[0])):undefined} live={live} session={p.id+'-'+p.composed?.index}/>
  if(kind==='layout')return <FreeLayout frame={frame} navigate={navigate} library={(el.id.startsWith('co-w-')
    ?p.web?.pages.flatMap(page=>page.sections.map(s=>generated(s.pattern)))
    :p.screens.flatMap(page=>page.elements.map(e=>generated(e))))?.flatMap(b=>b?.kind==='layout'?b.items:[])} items={items} label={label} live={live} session={p.id+'-'+p.composed?.index}/>
  if(kind==='camera'||kind==='people'||kind==='timer'||kind==='invite')return <Meeting roomy={!p.screens.find(s=>s.id==='home')?.elements.some(e=>e.id===el.id)} look={look??(layout==='rail'?'orbit':layout==='tabs'?'print':'plain')} kind={kind} label={label} items={guests?[...items,...guests]:items} live={live} sessionId={p.id} layout={layout} accent={color} dark={p.design.dark}/>
  if(kind==='photo'){
   const photos=peers?.filter(s=>s?.kind==='photo')||[]
   return <Photo small={photos.length>1} offset={Math.max(0,photos.indexOf(el.block))} live={live} frame={frame} label={label}/>
  }
  if(kind==='button'){
   const treatment=look?buttonLooks[look]:!move?'fill':peers?.some(b=>b?.kind==='layout')?'link':peers?.some(b=>b?.kind==='hero')?'arrow':layout==='rail'?'split':layout==='bar'?'pill':'outline'
   const here=(view:string)=>!!peers?.some(b=>b?.part?.view===view),to=(view:string)=>!!p.screens.find(s=>s.id===el.target)?.elements.some(e=>generated(e)?.part?.view===view)
   return <button type="button" data-edit-label="label" className="co-cta" style={{background:style.bg,color:style.color||(style.bg?contrast(style.bg):undefined),borderColor:style.bg,borderRadius:style.radius}} aria-label={done?undefined:label} aria-pressed={move?undefined:done} data-form={treatment} disabled={live&&(!bagged&&here('bag')&&to('placed')||!payable&&(here('send')&&to('sendcheck')||here('sendcheck')&&to('sent')))||undefined} onClick={()=>{
    if(live&&move&&!el.navigationOnly){
     if(here('review'))confirmBooking(session)
     if(here('sendcheck')&&to('sent')&&sending)confirmMoney(session,sending.items,!!sending.part?.past)
     if(here('detail')&&to('bag'))fillBag(session)
     if(to('placed'))placeOrder(session,here('detail'))
    }
    move?move():finish(!done)}}>
   {done?<><Check aria-hidden size={17}/>완료 · {label}</>:<>{mark}{label}{!mark&&move&&(treatment==='arrow'?<ArrowUpRight aria-hidden size={17}/>:<ArrowRight aria-hidden size={17}/>)}</>}</button>
  }
  if(kind==='hero'||kind==='text')return <div className="co-story" data-cover={kind==='hero'?look||'plain':undefined}>
   {kind==='hero'&&look&&look!=='plain'&&<ArtSurface look={look}/>}<strong data-edit-label="label">{mark}{Sign?<i className="co-home-symbol" aria-hidden><Sign size={21}/></i>:brand&&<i className="co-home-symbol" aria-hidden><CraftGlyph name={brand} size={22} fixed active/></i>}{label}</strong>{Sign&&screenOf('mine')&&<button type="button" className="co-mine" aria-label="내 예약 바로 보기" onClick={live?opens('mine'):undefined}><Ticket aria-hidden size={16}/>내 예약</button>}{Sign&&(['saved','kept','trips'] as const).map(v=>screenOf(v)&&<button key={v} type="button" className="co-mine" aria-label={v==='trips'?'이용 내역 바로 보기':'저장한 것 바로 보기'} onClick={live?opens(v):undefined}>{v==='trips'?<History aria-hidden size={16}/>:<Bookmark aria-hidden size={16}/>}{v==='saved'?'저장한 곳':v==='kept'?'보관함':'이용 내역'}</button>)}{Sign&&screenOf('bag')&&<button type="button" className="co-mine" aria-label="장바구니 바로 보기" onClick={live?opens('bag'):undefined}><ShoppingBag aria-hidden size={16}/>장바구니</button>}{Sign&&screenOf('all')&&<button type="button" className="co-mine" aria-label="지난 기록 바로 보기" onClick={live?opens('all'):undefined}><History aria-hidden size={16}/>{/^(?:내역|단어장)$/.test(screenOf('all')||'')?screenOf('all'):'모아보기'}</button>}{Sign&&screenOf('joined')&&<button type="button" className="co-mine" aria-label="내 모임 바로 보기" onClick={live?opens('joined'):undefined}><Users aria-hidden size={16}/>내 모임</button>}{Sign&&!screenOf('all')&&screenOf('planner')&&<button type="button" className="co-mine" aria-label="달력 바로 보기" onClick={live?opens('planner'):undefined}><CalendarDays aria-hidden size={16}/>달력</button>}{items.map((s,i)=><span key={i}>{s}</span>)}</div>
  if(kind==='map'||kind==='calendar'||kind==='audio')return <div className="co-tool"><OpenTool kind={({map:'map',calendar:'schedule',audio:'play'} as const)[kind]} live={live} subject={label} sessionId={p.id} accent={color} month={month} locations={kind==='map'?items:undefined}/>{!!items.length&&kind!=='map'&&<small>{items.join(' · ')}</small>}</div>
  if(kind==='chart'){
   const plot=columns(items,look==='contour')
   if(plot)return <div className="co-box"><strong>{mark}{label}</strong>{plot}</div>
  }
  if(kind==='progress'&&items.length===1&&/^\d+(?:\.\d+)?%$/.test(items[0])){
   const progress=Math.min(100,parseFloat(items[0]))
   if(look==='orbit')return <div className="co-box"><strong>{mark}{label}</strong><Goal value={progress} unit={label}/></div>
   return <div className="co-box co-progress-row">
    <strong>{mark}{label}</strong><b>{items[0]}</b>
    <div className="co-bar" aria-hidden><i style={{width:progress+'%'}}/></div>
   </div>
  }
  const checked=kind==='checklist'?picked.filter(n=>n<items.length).length:0
  return <div className="co-box"><strong data-edit-label="label">{mark}{label}
   {kind==='checklist'&&!!items.length&&<small className="co-completed" aria-live="polite">
    {checked===items.length?'모두 완료':checked+' / '+items.length}
   </small>}
  </strong>
   {kind==='illustration'&&validArt(items)&&<Artwork items={items} label={label} p={p} live={live}/>}
   {kind==='scene'&&<div className="co-scene">{items.map((item,i)=>{
    const [x,y,w,h,bg,shape,caption]=item.split('|')
    return <button key={i} aria-label={caption||label+' '+(i+1)} aria-pressed={picked.includes(i)} onClick={()=>single(i)} style={{left:x+'%',top:y+'%',width:w+'%',height:h+'%',background:bg,color:contrast(bg),borderRadius:shape==='oval'?'50%':shape==='pill'?999:4}}>{caption}</button>
   })}</div>}
   {kind==='counter'&&<div className="co-counter" data-large={local&&lead&&look==='print'||undefined}><button aria-label="줄이기" onClick={()=>setCount(count-1)}><Minus size={17}/></button><b aria-live="polite">{count}</b><button aria-label="늘리기" onClick={()=>setCount(count+1)}><Plus size={17}/></button></div>}
   {(kind==='field'||kind==='chat')&&<>
    {kind==='chat'&&items.map((s,i)=>{
     const split=s.indexOf('|')
     return <span className="co-msg" key={i}>{split>0?<><small>{s.slice(0,split)}</small>{s.slice(split+1)}</>:s}</span>
    })}
    {entries.map((s,i)=><span className="co-msg co-mine" key={i}>{s}</span>)}
    <form className="co-input" data-notebook={notebook||undefined} onSubmit={e=>{e.preventDefault();if(value.trim()){save([...entries,value.trim()]);change('')}}}>
     {notebook?<textarea rows={3} aria-label={label} value={value} onChange={e=>change(e.target.value)} placeholder={items[0]||label}/>:
     <input aria-label={label} value={value} onChange={e=>change(e.target.value)} placeholder={kind==='chat'?'메시지 입력':items[0]||label}/>}
     <button aria-label={kind==='chat'?'보내기':notebook?'저장':'추가'} disabled={!value.trim()}>{kind==='chat'?<Send size={17}/>:notebook?<><Check size={16}/>저장</>:<CraftGlyph name="plus" size={18} fallback={Plus}/>}</button>
    </form></>}
   {kind==='search'&&<div className="co-input"><CraftGlyph name="search" size={19} fallback={Search}/><input type="search" aria-label={label} value={value} placeholder={label} onChange={e=>change(e.target.value)}/></div>}
   {['stats','list','checklist','vote','choice','search','cards','chart','progress'].includes(kind)&&<div className="co-options"
     data-collection={emphasis} data-gallery={kind==='cards'&&allPictures||undefined} data-compact-stats={kind==='stats'&&items.length===3&&items.every(row=>row.split('|').every(s=>s.length<=5))||undefined}>
    {items.map((s,i)=>{
      if(kind==='search'&&!s.toLowerCase().includes(value.toLowerCase()))return null
      const [title,detail,state]=s.split('|'),active=linkedTimer?minutes===parseInt(s,10):picked.includes(i)
      if(kind==='chart'||kind==='progress'){
       const reading=s.match(/(-?\d+(?:\.\d+)?)\s*%/)?.[1]??detail?.match(/^-?\d+(?:\.\d+)?$/)?.[0]
       const n=Math.max(0,Math.min(100,Number(reading)))
       return <div key={i}><div className="co-measure"><span>{title}</span>{detail&&<b>{detail}</b>}</div>
        {reading!=null&&<div className="co-bar" aria-hidden><i style={{width:n+'%'}}/></div>}</div>
      }
      if(kind==='stats')return <div key={i}><b>{title}</b>{detail&&<small>{detail}</small>}</div>
      return <button type="button" key={i} aria-pressed={active} onClick={()=>kind==='checklist'?pick(active?picked.filter(k=>k!==i):[...picked,i]):single(i)}>
       {kind==='cards'&&look&&look!=='plain'&&!arranged&&<i className="co-poster"><ArtSurface look={look} variant={i}/></i>}
       {indexRows&&<b className="co-entry-number" aria-hidden>{String(i+1).padStart(2,'0')}</b>}
       {pictures[i]?<i className={kind==='cards'?'co-poster':'co-row-photo'} aria-hidden>
        <img src={pictures[i].src} draggable={false} alt=""/>
       </i>:hasIcons&&<i className="co-row-mark" aria-hidden><CraftGlyph name={roleMarks[i]||fallbackIcon} size={18} active={active}/></i>}
       {kind==='checklist'&&<i>{active&&<Check size={13}/>}</i>}
       {kind==='vote'&&<i className="co-radio" aria-hidden/>}
       {swatchRow&&<i className="co-swatch" style={{background:swatches[title]}} aria-hidden/>}
       <span>{title}{detail&&<small>{detail}</small>}</span>
       {state&&<em className="co-state" data-quiet={quietState.test(state)||undefined}>{state}</em>}
       {kind==='choice'?<Check size={14} className="co-choice-check" aria-hidden/>:
        active&&kind!=='checklist'&&kind!=='vote'?<Check size={16}/>:feature&&i===0&&arranged!=='figure'?<ArrowUpRight size={20} aria-hidden/>:kind==='list'?<ChevronRight size={16}/>:null}</button>
    })}
    {kind==='search'&&value&&!items.some(s=>s.toLowerCase().includes(value.toLowerCase()))&&<small>검색 결과가 없어요.</small>}
   </div>}
  </div>
 }
 if(plane)return <CanvasLayer guard={viewfinder(p,el)} flat={keepFlat(p.composed?.prompt||'')} el={el} layer={plane} live={live} move={move||(kind==='button'?()=>navigate?.(items[0]):undefined)}/>
 const content=kind==='photo'||kind==='layout'
  ?<PhotoBrief.Provider value={{idea:p.composed?.prompt||p.idea,index:p.composed?.index??0}}>{body()}</PhotoBrief.Provider>
  :body()
 return <div className="co-block" data-kind={kind} data-shop={shop?.form} data-part={part?.view} data-standard={standard&&!shop&&!part||undefined} data-custom={overrides||undefined}
   data-no-shadow={style.shadow===false||undefined} inert={!live} style={css} onClick={e=>{if(live)e.stopPropagation()}}>{content}</div>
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
