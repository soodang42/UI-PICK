import {useRef,useState} from 'react'
import {ConceptArt} from '../../concepts/Art'
import {ConceptFeature} from '../../concepts/Headers'
import type {CSSProperties,ReactNode} from 'react'
import {ArrowRight,ArrowUpRight,Bell,BookOpen,Check,ChevronLeft,ChevronRight,Coffee,Compass,GraduationCap,Heart,MapPin,PawPrint,Search,Sparkles,Star,UserRound} from 'lucide-react'
import type {El,Project} from '../../types'
import type {BlockProps} from '../shared'
import {content,uid} from '../../data'
import {art,contrast} from '../../visual'
import {isCardProject,themeFor} from './themes'
import {photos,photoNames,useCards} from '../photos'
import {Illustration} from './Illustration'
import {Avatar} from '../../character/Avatar'
import './entry.css'

const symbols={pet:PawPrint,book:BookOpen,study:GraduationCap,cafe:Coffee,other:Compass}
const searchHints={pet:'원하는 스타일을 찾아보세요',book:'책 제목 또는 저자 검색',study:'주제나 모임 이름 검색',cafe:'동네 또는 카페 검색',other:'궁금한 내용을 검색해 보세요'}
const copy={
 pet:{name:'MONGLE',line:'오늘도 보송한 하루',greet:'반가워요, 보호자님',hero:'우리 아이를 위한\n포근한 미용 시간',sub:'원하는 미용과 시간을 한 번에 골라요.',next:'기다림 없이\n시간을 골라요',last:'예약한 내역을\n한눈에 확인해요',pill:'오늘의 케어',list:'미용 전 준비',tip:'반려견의 피부 상태를 미리 알려주세요.'},
 book:{name:'BOOK CLUB',line:'책에서 책으로',greet:'다시 만나 반가워요',hero:'찾던 전공책을\n가까운 곳에서',sub:'원하는 책을 찾고 거래 방법을 골라요.',next:'책 상태와 가격을\n꼼꼼하게 비교해요',last:'필요한 책을\n관심 목록에 담아요',pill:'오늘의 책',list:'거래 전 확인',tip:'과목에 필요한 판본과 출판사를 대조해 보세요.'},
 study:{name:'STUDY',line:'함께 배우는 즐거움',greet:'오늘도 함께해요',hero:'꾸준히 배우는\n나만의 리듬',sub:'내 시간에 맞는 스터디를 찾아보세요.',next:'일정과 진행 방식을\n미리 살펴봐요',last:'함께할 모임에\n참여를 신청해요',pill:'오늘의 모임',list:'모임 안내',tip:'첫 모임 전에 자기소개를 짧게 준비해 보세요.'},
 cafe:{name:'COFFEE',line:'우리 동네 한 잔의 여유',greet:'잠시 쉬어 갈까요?',hero:'조용히 머물\n오늘의 카페',sub:'동네에 숨어 있는 작은 공간을 발견해요.',next:'어떤 분위기인지\n들여다봐요',last:'다음에 갈 곳을\n미리 저장해요',pill:'이달의 카페',list:'방문 팁',tip:'방문 전에 영업시간과 마지막 주문을 확인하세요.'},
 other:{name:'PICKS',line:'취향을 담은 발견',greet:'다시 만나 반가워요',hero:'나에게 맞는 것을\n찾아보세요',sub:'궁금한 내용을 직접 눌러 살펴보세요.',next:'관심 있는 내용을\n더 자세히 봐요',last:'다음에 볼 항목은\n저장해 두세요',pill:'오늘의 발견',list:'이용 팁',tip:'원하는 항목을 누르면 자세히 살펴볼 수 있어요.'}
}
function editorial(p:Project){
  const d=content[p.kind]
  const c={...copy[p.kind],info:d.info,price:d.price,detail:d.detail,title:d.item,search:searchHints[p.kind],second:d.detail,third:'관심 항목과 내역을 한곳에서 확인해요.',icon:symbols[p.kind],brand:d.name}
  if(p.kind==='other')return themeFor(p)
  if(p.kind==='pet'&&p.screens.find(s=>s.id==='home')?.elements.some(e=>e.type==='pro-gallery'&&e.id==='gallery'))
    return {...c,hero:'우리 아이의\n가장 예쁜 순간',sub:'사진을 넘기며 어울리는 스타일을 찾아요.',next:'사진을 키워서\n자세히 둘러봐요',second:'동그란 얼굴과 폭신한 귀까지 살펴봐요.',last:'마음에 드는 모습을\n저장해 두세요',pill:'오늘의 스타일',list:'작품 감상',tip:'사진을 크게 열어 미용 전후를 비교해 보세요.',info:'사진을 눌러 크게 보세요',price:'사진 보기',detail:'동그란 얼굴과 폭신한 귀',title:'몽글몽글 베어 컷'}
  if(p.kind==='pet')return {...c,list:'방문 전 안내'}
  return c
}

export function entryBlocks(p:Project,kind:string,v:number):El[]{
  const c=editorial(p)
  const name=p.name||c.brand
  const title=p.kind==='other'?c.title:p.screens.find(s=>s.id==='home')?.elements.find(e=>e.type==='hero')?.label||c.title
  const part=(part:string,label:string,target?:string):El=>({
    id:uid(),type:'app-'+kind+'-'+part,label,action:target?'navigate':'demo',variant:String(v),...(target?{target}:{})
  })
  switch(kind){
    case 'splash':return [
      part('poster',name),part('line',c.line),part('start',v===1?'들어가기':'바로 시작하기','app-onboard')
    ]
    case 'onboard':return [
      part('top','건너뛰기','app-login'),part('story',c.hero),part('start','시작하기','app-login')
    ]
    case 'login':return [
      part('welcome',c.greet),part('account','다온'),part('start','데모 계정으로 로그인','app-feed'),part('guest','둘러보기','app-feed')
    ]
    case 'feed':return [
      part('top',name),part('search',c.search,isCardProject(p)?'app-cards':'app-search'),
      part('feature',title,isCardProject(p)?'app-cards':'home'),part('note',c.list)
    ]
    default:return []
  }
}

function PhotoPack({slide}:{slide:number}){
  const cards=[[1,2,0],[5,0,3],[3,1,4],[4,5,2]][slide]||[1,2,0]
  return <div className="enx-photo-pack" aria-hidden="true">
    <div className="enx-photo-deck">{cards.map((i,n)=><div className="enx-photo-card" key={i}>
      <img src={photos[i]} draggable={false} alt=""/>
      {n===2&&<span>Blue Hour</span>}
    </div>)}</div>
  </div>
}
function CardHeart({p,info}:Pick<BlockProps,'p'|'info'>){
  const {hearted,heart}=useCards(p)
  const saved=hearted.includes(0)
  return <button className="enx-heart" aria-label={photoNames[0]+' 카드 찜'} aria-pressed={saved}
    onClick={()=>{heart(0);info(photoNames[0]+(saved?' 카드를 찜에서 뺐어요.':' 카드를 찜했어요.'))}}>
    <Heart size={20} fill={saved?'currentColor':'none'}/></button>
}
function Picture({p,slide=0}:{p:Project;slide?:number}){
  const kind=p.kind
  if(p.avatar)return <div className="enx-art"><Avatar spec={p.avatar}/></div>
  if(isCardProject(p))return <PhotoPack slide={slide}/>
  if(kind==='other')return <Illustration motif={themeFor(p).art}/>
  if(kind==='cafe')return <svg className="enx-art" viewBox="0 0 200 200" fill="none" aria-hidden="true">
    <ellipse cx="95" cy="168" rx="81" ry="21" fill="#67412e" opacity=".15"/>
    <ellipse cx="95" cy="160" rx="83" ry="23" fill="#ffefc9"/>
    <path d="M144 79c53-19 55 51 0 51" stroke="#dc9665" strokeWidth="17"/>
    <path d="M146 74c52-17 53 50-1 50" stroke="#fff3d6" strokeWidth="14"/>
    <path d="M30 60h125q0 104-64 104T30 60" fill="#f2b77e"/>
    <path d="M32 63h96c-2 86-75 122-96 0" fill="#ffe6bd"/>
    <ellipse cx="92" cy="61" rx="63" ry="25" fill="#fff2d9"/>
    <ellipse cx="92" cy="61" rx="54" ry="19" fill="#85513c"/>
    <ellipse cx="92" cy="65" rx="49" ry="15" fill="#b26b42"/>
    <path d="M90 75c-60-16-24-32 0-17 27-15 53-1 0 17" fill="#fff2d9"/>
    <path d="M79 37q-14-9 0-20m23 16q-12-10 3-22" stroke="#fff" strokeLinecap="round" strokeWidth="6"/>
  </svg>
  return <img draggable={false} className="enx-art" src={art(kind)} alt=""/>
}
function Burst({star=false}:{star?:boolean}){
  return <svg className="enx-burst" viewBox="0 0 112 112" aria-hidden="true">
    {star?<path fill="currentColor" d="M56 0 65 31 95 15 80 45 112 56 80 65 95 95 65 80 56 112 46 80 15 95 30 65 0 56 30 45 15 15 46 31Z"/>:
      Array.from({length:12},(_,i)=><ellipse key={i} fill="currentColor" cx="56" cy="29" rx="15" ry="28" transform={'rotate('+i*30+' 56 56)'}/>)}
  </svg>
}
function Artwork({p,v,slide=0,welcome=false,intro=false}:{p:Project;v:number;slide?:number;welcome?:boolean;intro?:boolean}){
  const Icon=editorial(p).icon
  if(p.concept&&!p.avatar&&!intro)return <div className="cx-plate" aria-hidden="true"><ConceptArt p={p} concept={p.concept}/></div>
  return <div className="enx-figure" aria-hidden="true">
    {v===0?<><Burst/><div className="enx-orbit"/><span className="enx-medal"><Icon size={19}/></span></>:
      v===1?<><div className="enx-sun"/><span className="enx-index">0{slide+1}</span><div className="enx-rule"/></>:
      <><div className="enx-mosaic"><i/><i/><i/><i/></div><Burst star/><span className="enx-medal"><Icon size={22}/></span></>}
    <Picture p={p} slide={welcome?3:slide}/>
    <Sparkles size={25} className="enx-twinkle"/><Star size={14} className="enx-mini" fill="currentColor"/>
  </div>
}
function Story({p,v,label}:{p:Project;v:number;label:string}){
  const [slide,set]=useState(0)
  const start=useRef(0)
  const c=editorial(p)
  const pages=[[label,c.sub],[c.next,c.second],[c.last,c.third]]
  const move=(step:number)=>set(i=>(i+step+3)%3)
  return <div className="enx-pager">
    <div className="enx-scene" key={slide}
      onPointerDown={e=>{start.current=e.clientX;e.currentTarget.setPointerCapture(e.pointerId)}}
      onPointerUp={e=>{const dx=e.clientX-start.current;if(Math.abs(dx)>35)move(dx>0?-1:1)}}>
      <div className="enx-scene-art">
        <Artwork p={p} v={v} slide={slide} intro/>
        {slide>0&&<div className="enx-sticker">{slide===1?<Search/>:<Heart fill="currentColor"/>}</div>}
      </div>
      <div className="enx-caption" aria-live="polite"><h2>{pages[slide][0]}</h2><p>{pages[slide][1]}</p></div>
    </div>
    <div className="enx-pagination"><button aria-label="이전 안내" onClick={()=>move(-1)}><ChevronLeft size={16}/></button>
      {pages.map((_,i)=><button key={i} aria-label={(i+1)+'번째 안내'} aria-pressed={i===slide} onClick={()=>set(i)}><i/></button>)}
      <button aria-label="다음 안내" onClick={()=>move(1)}><ChevronRight size={16}/></button></div>
  </div>
}

export function EntryBlock({p,el,live,go,info}:BlockProps){
  const [,kind,part]=el.type.split('-')
  const v=Number(el.variant)||0
  const c=editorial(p),d=content[p.kind],Icon=c.icon
  const [expanded,toggle]=useState(false)
  const [saved,save]=useState(false)
  const label=el.label
  const route=(target:string)=>{if(live)go(el.target||target)}
  const css=el.style||{}
  const ink=css.color??(css.bg&&(kind==='splash'||part==='start')?contrast(css.bg):undefined)
  const styling={
    '--enx-main':css.bg||'var(--p-accent)','--enx-button':css.bg,'--enx-text':ink,'--enx-size':css.size?css.size+'px':undefined,
    '--enx-radius':css.radius!=null?css.radius+'px':undefined,'--enx-weight':css.weight,
    fontFamily:css.font,textAlign:css.align,color:ink,letterSpacing:css.tracking===undefined?undefined:css.tracking+'px',
    minHeight:css.height,padding:css.pad,borderRadius:css.radius,background:part==='start'?undefined:css.bg,
    boxShadow:css.shadow?'0 6px 16px #12234424':undefined
  } as CSSProperties
  const title=(text:string)=><h2 className="enx-title" data-edit-label="label" data-long={text.length>9}
    style={{width:css.align?'100%':undefined,textAlign:css.align,letterSpacing:css.tracking}}>{text}</h2>
  const stamp=<div className="enx-stamp"><Icon size={15} strokeWidth={2.4}/>{p.kind==='other'&&!isCardProject(p)?p.name:c.name}</div>
  let body:ReactNode
  if(part==='start'){
    const next=kind==='splash'?'app-onboard':kind==='onboard'?'app-login':'app-feed'
    body=<button className="enx-action" style={{textAlign:css.align??(v===1?'left':undefined),justifyContent:css.align}}
      onClick={()=>{if(kind==='login'&&live)info('데모 계정으로 체험 중이에요.');route(next)}}>
      {kind==='login'&&<UserRound size={18}/>}<span data-edit-label="label">{label}</span>{v===1?<ArrowUpRight size={21}/>:<ArrowRight size={19}/>}</button>
  }else if(kind==='splash'){
    if(part==='poster')body=<>{stamp}{title(label)}<Artwork p={p} v={v}/></>
    else body=<><span data-edit-label="label" style={{flex:v===1?1:undefined}}>{label}</span><div className="enx-loader" aria-hidden="true"><i/><i/><i/></div></>
  }else if(kind==='onboard'){
    body=part==='top'?<>{stamp}<button data-edit-label="label" onClick={()=>route('app-login')}>{label}<ChevronRight size={14}/></button></>:<Story p={p} v={v} label={label}/>
  }else if(kind==='login'){
    if(part==='welcome')body=<>{stamp}<Artwork p={p} v={v} welcome/><div>{title(label)}<p>개인정보 입력 없이 바로 체험하세요.</p></div></>
    else if(part==='guest')body=<button data-edit-label="label" onClick={()=>route('app-feed')}>로그인 없이 {label}<ChevronRight size={14}/></button>
    else body=<button className="enx-account" aria-expanded={expanded} onClick={()=>toggle(!expanded)}>
      <span className="enx-avatar"><UserRound size={21}/></span><span><b data-edit-label="label">{label}</b><small>{expanded?'실제 계정과 연결되지 않아요.':d.user+' · 데모 계정'}</small></span>
      <span className="enx-check"><Check size={14}/></span></button>
  }else if(kind==='feed'){
    if(part==='top')body=<><div>{v===1&&<small>{c.name} / JOURNAL</small>}<b data-edit-label="label" data-long={label.length>10} title={label}>{label}</b></div>
      <button className="enx-bell" aria-label="알림" onClick={()=>live&&go('app-alerts')}><Bell size={18}/><i/></button></>
    else if(part==='search')body=<button className="enx-search" onClick={()=>route('app-search')}><Search size={17}/><span data-edit-label="label">{label}</span>{v===2&&<ArrowRight size={16}/>}</button>
    else if(part==='feature'&&p.concept&&!el.locked)body=<ConceptFeature p={p} el={el} text={c} photo={isCardProject(p)?<PhotoPack slide={0}/>:undefined} open={()=>route('home')} go={id=>{if(live)go(id)}}/>
    else if(part==='feature')body=<button className="enx-feature" onClick={()=>route('home')}>
      <div className="enx-feat-image"><Burst star={v===2}/><Picture p={p}/><Sparkles size={19}/></div>
      <div className="enx-feat-caption"><small>{c.pill}</small><b data-edit-label="label">{label}</b><span>{c.detail}</span><strong>{c.price} <ArrowUpRight size={16}/></strong></div>
    </button>
    else body=<><button className="enx-note" aria-expanded={expanded} onClick={()=>toggle(!expanded)}>
      <span className="enx-note-icon">{p.kind==='cafe'?<MapPin/>:<Icon/>}</span><span><b data-edit-label="label">{label}</b><small>{expanded?c.tip:c.info}</small></span>
      <ChevronRight className="enx-chevron" size={17}/></button>
      {isCardProject(p)?<CardHeart p={p} info={info}/>:<button className="enx-heart" aria-label="관심 목록" aria-pressed={saved} onClick={()=>{save(!saved);info(saved?'관심 표시를 해제했어요.':'체험 화면에서 관심 표시를 했어요.')}}><Heart size={20} fill={saved?'currentColor':'none'}/></button>}</>
  }
  return <div className={'enx enx-v'+v+' enx-'+kind+' enx-'+part+(isCardProject(p)?' enx-pickmate':'')} style={styling} inert={!live}>{body}</div>
}
