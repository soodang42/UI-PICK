import {sceneRecommendations} from './screens/spec'
import {useState,useRef,useEffect,useMemo} from 'react'
import {learnedDecision} from './learned/rank'
import {ArrowLeftRight,Bookmark,Check,ChevronDown,ChevronRight,Expand,GripVertical,Lightbulb,Plus,RotateCcw,Search,Sparkles,X} from 'lucide-react'
import {items,categories,relevant} from './library/catalog'
import {searchCatalog} from './library/search'
import type {Pattern} from './library/catalog'
import {Demo,motions,variants,positions} from './library/Demo'
import {Extra,extras,extraLabel} from './visuals'
import {Dialog} from './Home'
import type {El,Project,Screen} from './types'
import {uid,content} from './data'
import {styles} from './visual'
import {suited} from './Styles'
import {Screenshot,type ImageFeatures} from './recommendation/Screenshot'
import {rankPatterns} from './recommendation/model'
const locations=['버튼에 연결하거나 안내 영역','본문 또는 고정 영역','상단 또는 하단','스크롤 본문','입력 영역','상태 표시 영역','상호작용 대상']
export const catalog:Pattern[]=[...items,...extras].map(it=>({...it,location:locations[it.category],state:'기본 · 체험',purpose:it.use,behavior:it.description,implemented:true}))
export const pattern=(id:string)=>catalog.find(it=>it.id===id)
export const labelFor=(p:Project,it:Pattern)=>it.id.startsWith('pro-')?extraLabel(p,it.id):it.name
export function makeEl(p:Project,it:Pattern):El{
 return {id:uid(),type:it.id,label:labelFor(p,it),action:'demo',variant:p.design.shape}
}
const lists={
 pet:'pro-dates pro-month pro-week pro-wizard pro-slots pro-wheel pro-direct pro-ticket modal bottom-sheet pro-go pro-postcard pro-bell pro-rating pro-map pro-dock toast pro-steps',
 book:'pro-cover pro-checkout search-bar pro-invoice pro-profile pro-love slide-to-confirm pro-quantity pro-chips pro-map pro-candy pro-bridge',
 study:'pro-studio pro-profile pro-dates pro-go pro-chips pro-steps pro-ticket pro-quantity pro-bridge pro-map pro-rating',
 cafe:'pro-map pro-postcard pro-chips pro-love pro-rating pro-line pro-profile pro-daynight pro-segment',
 other:'pro-studio pro-go pro-line pro-segment pro-profile pro-love pro-candy pro-rating pro-daynight'
}
export function ranked(p:Project,scope?:Screen,priorityMode=''){
 const text=p.idea+' '+(p.notes||'')
 const portfolio=/포트폴리오|예약\s*(없이|없고|제외|안)|사진\s*(구경|둘러)/.test(text)
 const forGallery='pro-gallery pro-comparison pro-zoom pro-thumbnails carousel pro-magazine pro-love pro-cover pro-filter-sheet pro-scroll-tabs pro-map'
 const byScreen:Record<string,string>={manage:'list pro-steps pro-quantity modal alert-dialog pro-profile progress-bar pro-checkout',records:'pro-ticket pro-steps modal bottom-sheet snackbar alert-dialog pro-bell empty-state',shipping:'address-suggestions pro-map text-field toggle-switch live-validation progress-bar'}
 const context=scope&&(byScreen[scope.id]||sceneRecommendations(scope.id)|| (scope.id.startsWith('app-')?'pro-chips pro-dock pro-steps pro-go list modal':''))
 const actions=[
  [/채팅|대화|메시지/,'chat-bubbles quoted-reply retry-message message-reaction'],
  [/비교|전후/,'pro-comparison pro-compare-table'],[/앨범|갤러리|작품/,'pro-gallery pro-zoom carousel'],
  [/검색|찾기/,'pro-suggest search-bar pro-recent pro-filter-sheet'],
  [/회원가입|가입 폼/,'step-form consent-group password-reveal'],
  [/구독|요금제/,'plan-cards price-table renewal-notice'],
  [/예약|일정|날짜/,'pro-dates pro-month pro-week pro-wizard pro-slots'],
  [/설문|조사/,'step-form radio-button pro-rating'],
  [/요리|레시피|메뉴|맛집/,'pro-magazine pro-thumbnails pro-filter-sheet'],
  [/긴 문구|정보량|다양한 옵션/,'accordion pro-chips pro-filter-sheet'],
  [/삭제|되돌리|실수/ ,p.rules.reversible?'snackbar modal':'typed-confirmation alert-dialog']
 ] as const
 const focus=priorityMode||(/어린이|고령|어르신|큰 글/.test(text)?'큰 글자로':/한 손/.test(text)?'한 손으로':'')
 const priorityModes:Record<string,string>={'한 손으로':'pro-wheel bottom-sheet pro-dates pro-dock pro-go','큰 글자로':'pro-wizard pro-direct pro-go step-form','정보를 많이':'pro-week pro-month pro-compare-table list','더 차분하게':'pro-dates inline-notice pro-line','움직임 줄이기':'pro-direct inline-notice pro-month list'}
 const targeted=context||actions.filter(([re])=>re.test(text)).map(([,s])=>s).join(' ')
 const existing=(scope?[scope]:p.screens).flatMap(s=>s.elements.map(e=>e.type))
 const device=p.targets?.length===2?'pro-dock pro-fab action-sheet bottom-sheet':p.device==='Android'?'pro-fab bottom-sheet':'pro-dock action-sheet'
 const extra=existing.includes('pro-dates')&&!existing.includes('pro-slots')?'pro-slots pro-wheel':existing.includes('pro-slots')?'modal bottom-sheet':''
 const byIntent:Record<string,string>={'한 손으로':'bottom-sheet pro-dock','큰 글자로':'pro-go list','정보를 많이':'pro-compare-table grid','더 차분하게':'inline-notice pro-line','움직임 줄이기':'list inline-notice'}
 const activeFocus=(p.kind==='pet'&&!portfolio&&!context?priorityModes:byIntent)[focus]||''
 if(portfolio&&!scope?.id.startsWith("app-")){
  const hint:Record<string,string>={'한 손으로':'pro-thumbnails','큰 글자로':'pro-zoom','정보를 많이':'pro-magazine','더 차분하게':'pro-cover','움직임 줄이기':'pro-gallery'}
  return rankPatterns(p,scope,[...new Set(((hint[focus]||'')+' '+forGallery).split(' ').map(pattern).filter((x):x is Pattern=>!!x))])
 }

 const mood=p.design.shape!=='Minimal'?p.design.shape:suited(p)
 const top:Record<string,string>={'Modern Dark':'pro-dock pro-invoice','Glassmorphism':'pro-aurora pro-studio','Neumorphism':'pro-daynight pro-segment','Retro Pixel':'pro-candy pro-cover','Illustration':'pro-postcard pro-map','Bento Grid':'pro-cover pro-checkout'}
 const related=p.kind==='pet'&&!context?'pro-dates pro-postcard pro-slots pro-go modal bottom-sheet pro-week pro-month':''
 const priority=(activeFocus+' '+extra+' '+(top[mood]||'')+' '+(targeted.startsWith('pro-dates')?related+' '+targeted:targeted+' '+related)+' '+lists[p.kind]+' '+device).split(' ').map(pattern).filter((x):x is Pattern=>!!x)
 return rankPatterns(p,scope,[...new Set([...priority,...catalog.filter(it=>!it.id.startsWith("pro-")&&relevant(it,p))])].filter(it=>!context||context.includes(it.id)||it.category===5).map((it,i)=>({it,order:i+(existing.includes(it.id)?5:0)-(p.device==='Android'&&it.id==='bottom-sheet'?3:0)})).sort((a,b)=>a.order-b.order).map(x=>x.it))
}
export function reason(p:Project,it:Pattern){
 const override:Record<string,string>={
  'pro-dates':'이번 주에 가능한 날짜를 앱을 떠나지 않고 고를 수 있어요.',
  'pro-slots':'마감된 시간대를 먼저 보여 주면 선택을 번복할 일이 줄어요.',
  'pro-ticket':'일정과 장소를 예약증처럼 모아두면 다시 찾기 쉬워요.',
  'bottom-sheet':'상세 정보를 남겨 두고 하단에서 '+(p.kind==='pet'?'방문 시간':'옵션')+'을 고를 수 있어요.',
  'modal':'사용자가 실수로 '+content[p.kind].primary+' 내역을 취소하지 않도록 한 번 더 확인해요.',
  'pro-postcard':'친근한 그림을 먼저 보여 주고 자세한 설명은 눌러서 읽게 할 수 있어요.',
  'pro-go':'다음 행동을 한눈에 찾도록 넓은 버튼과 화살표로 강조해요.'
 }
 return override[it.id]||it.use+' 적합해요. '+it.pro
}
type PanelProps={screen?:Screen;hover?:(el?:El)=>void;compare?:(id:string)=>void;comparing?:string[];onDates?:()=>void;p:Project;favorites:string[];toggleFav:(id:string)=>void;add:(e:El)=>void;view:(item:Pattern)=>void;library:()=>void;replace?:boolean}
const cats=['추천','전체','팝업','버튼','메뉴','콘텐츠','입력','상태','제스처']
export function Tile({it,p,variant}:{it:Pattern,p:Project,variant?:string}){
 const el=makeEl(p,it)
 return <div className={'pick-picture pick-tint-'+(it.category%5)} inert>
  <div className={'pick-zoom'+(it.id.startsWith('pro-')?' pro':'')+' pic-'+it.id}>
   {it.id.startsWith('pro-')?<Extra compact p={p} el={el}/>:<Demo id={it.id} variant={variant||p.design.shape} showcase/>}
  </div>
 </div>
}
export function Picker({p,screen,hover,compare,comparing,onDates,favorites,toggleFav,add,view,library,replace}:PanelProps){
 const [tab,setTab]=useState(replace?1:0),[query,setQuery]=useState(''),[saved,setSaved]=useState(false)
 const [scope,setScope]=useState(true),[focus,setFocus]=useState('')
 const [more,setMore]=useState(false)
 const [image,showImage]=useState(false)
 const [imageFeatures,setImageFeatures]=useState<ImageFeatures>()
 const list=ranked(p,scope?screen:undefined,focus)
 const rec=tab===0&&!query&&!saved
 const time=useRef(0)
 useEffect(()=>()=>clearTimeout(time.current),[])
 const stop=()=>{clearTimeout(time.current);hover?.(undefined)}
 const start=(it:Pattern)=>{stop();if(!matchMedia('(hover: hover)').matches)return;time.current=window.setTimeout(()=>hover?.(makeEl(p,it)),420)}
 const dateSet=rec&&list.some(x=>x.id==='pro-month')

 const candidates=saved?catalog.filter(it=>favorites.includes(it.id)):rec?list:catalog
 const search=searchCatalog(candidates,{query,project:p,screen,surface:'app',category:saved?-1:tab-2,visualDensity:imageFeatures?.density,
  preferred:rec?list.map(item=>item.id):undefined,dedupe:rec||!!query.trim()})
 const [learned,tryLearned]=useState(false)
 const standard=search.results.map(result=>result.item)
 const ids=standard.map(x=>x.id).join(' ')
 const decision=useMemo(()=>learned&&rec?learnedDecision(
   [p.idea.slice(0,3500),focus,scope?screen?.name:''].filter(Boolean).join(' '),ids.split(' ')):undefined,
   [ids,p.idea,focus,scope,screen?.name,learned,rec])
 const pool=decision?.applied?decision.ids.map(id=>standard.find(x=>x.id===id)!):standard
 return <>
  <div className="pick-tools">
   <button className="btn small" onClick={()=>showImage(true)}>스크린샷으로 UI 찾기</button>
   {image&&<Screenshot close={()=>showImage(false)} search={(value,features)=>{setQuery(value);setImageFeatures(features);setTab(1);setSaved(false)}}/>}
   {imageFeatures&&<p className="rc-help">이미지 검색 · {imageFeatures.density==='compact'?'정보 중심 우선':'간결한 구성 우선'} · 모서리 {imageFeatures.radius==='unknown'?'확인 필요':imageFeatures.radius==='round'?'둥글게':'각지게'} · 현재 프로젝트 색 사용 <button onClick={()=>setImageFeatures(undefined)}>특징 해제</button></p>}
   <div className="u-flex"><label className="pick-search"><Search size={17}/><input placeholder="예) 아래에서 올라오는 창" aria-label="UI 요소 검색" value={query} onChange={e=>{setQuery(e.target.value);setTab(1);setSaved(false)}}/>{query&&<button aria-label="검색 초기화" onClick={()=>setQuery('')}><X size={15}/></button>}</label>
    <button className={'icon-btn pick-saved'+(saved?' active':'')} title="즐겨찾기 모아보기" aria-pressed={saved} onClick={()=>setSaved(!saved)}><Bookmark size={17} fill={saved?'currentColor':'none'}/></button>
   </div>
   <div className="pick-tabs">{cats.slice(0,4).map((name,i)=><button key={i} className={!saved&&tab===i?'active':''} onClick={()=>{setSaved(false);setTab(i);setQuery('')}}>{i===0&&<Sparkles size={13}/>}{name}</button>)}
    <label className={tab>3&&!saved?'active':''}>{!saved&&tab>3?cats[tab]:'더보기'}<ChevronDown size={13}/><select aria-label="UI 카테고리" value={tab>3?tab:''} onChange={e=>{setTab(+e.target.value);setQuery('');setSaved(false)}}><option disabled value="">카테고리</option>{categories.map((n,i)=><option value={i+2} key={n}>{n}</option>)}</select></label>
   </div>
  </div>
  {screen&&rec&&<details className="pick-fold"><summary>{learned?(decision?.applied?'학습 순위 · 실험':'기본 순위 · 판단 보류'):focus||'추천 조건'}<ChevronDown size={13}/></summary><div className="pick-context"><button onClick={()=>setScope(!scope)}>{scope?'현재 화면':'앱 전체'}<ArrowLeftRight size={12}/></button><select aria-label="추천 조건" value={focus} onChange={e=>setFocus(e.target.value)}><option value="">추천 조건</option>{['더 차분하게','한 손으로','큰 글자로','정보를 많이','움직임 줄이기'].map(x=><option key={x}>{x}</option>)}</select></div><label className="pick-train"><input type="checkbox" checked={learned} onChange={e=>tryLearned(e.target.checked)}/>학습 모델로 정렬 · 실험</label></details>}
  <div className="pick-scroll" key={tab+query+saved}>
   <header><b>{saved?'즐겨찾기':query?'검색 결과':tab===0?'프로젝트 맞춤 추천':tab===1?'모든 UI':categories[tab-2]}</b><span>{pool.length}</span><button title="디자인 모음 열기" onClick={library}><Expand size={15}/></button></header>
   {dateSet&&onDates&&<button className="date-set" onClick={onDates}><Sparkles size={15}/>날짜 선택 4가지 비교<ChevronRight size={15}/></button>}
   <div className="pick-grid">
   {(rec&&!more?pool.slice(0,8):pool).map(it=><div key={it.id} className="pick-item" data-picker={it.id} onMouseEnter={()=>start(it)} onMouseLeave={stop} onDragStartCapture={stop}>
     <div className="pick-drag" draggable role="button" tabIndex={0} onKeyDown={e=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();view(it)}}} aria-label={it.name+' 체험'} onClick={()=>{stop();view(it)}}
      onDragStart={e=>{e.dataTransfer.setData('text/plain','pick:'+it.id);e.dataTransfer.effectAllowed='copy';document.body.classList.add('picking')}} onDragEnd={()=>document.body.classList.remove('picking')}>
      <Tile it={it} p={p}/>
      <span>{it.id==='pro-dates'?'가로 날짜 띠':it.id==='pro-slots'?'시간대 칩':it.name}</span>{rec&&<small title={reason(p,it)+' / 주의 · '+it.con}>{it.pro}</small>}
     </div>
     <button aria-label={it.name+' 즐겨찾기'} className={'pick-mark'+(favorites.includes(it.id)?' on':'')} onClick={()=>toggleFav(it.id)}><Bookmark size={14} fill={favorites.includes(it.id)?'currentColor':'none'}/></button>
     {compare&&<button title={comparing?.includes(it.id)?'비교에서 빼기':'비교 담기'} aria-label={it.name+' 비교 담기'} aria-pressed={comparing?.includes(it.id)} className="pick-compare" onClick={()=>{stop();compare(it.id)}}>{comparing?.includes(it.id)?<Check size={13}/>:<ArrowLeftRight size={14}/>}</button>}
     <button aria-label={it.name+(replace?' 교체':' 추가')} title={replace?'선택한 요소 교체':'바로 추가'} className="pick-add" onClick={()=>{stop();add(makeEl(p,it))}}>{replace?<><ArrowLeftRight size={14}/>교체</>:<><Plus size={14}/>추가</>}</button>
   </div>)}
   </div>
   {rec&&pool.length>8&&<button className="ed-more" onClick={()=>setMore(!more)}>{more?'추천 접기':'다른 방식 더 보기'}<ChevronDown size={14}/></button>}
   {!pool.length&&<div className="pick-empty">{saved&&!favorites.length?'마음에 드는 요소에 북마크를 눌러 보세요.':search.emptyReason}<button className="btn small" onClick={()=>{setSaved(false);setQuery('');setTab(1)}}>전체 보기</button></div>}
  </div>
 </>
}
export function Tryout({it,p,close,apply,selected}:{it:Pattern,p:Project,close:()=>void,apply:(el:El,replace:boolean)=>void,selected?:El}){
 const [variant,setVariant]=useState(selected?.type===it.id&&selected.variant||p.design.shape),[motion,setMotion]=useState(selected?.type===it.id&&selected.style?.motion||'기본'),[placement,setPlacement]=useState(selected?.type===it.id&&selected.placement||'기본'),[cycle,replay]=useState(0)
 const el={...makeEl(p,it),variant,placement,style:{motion}}
 const extra=it.id.startsWith('pro-')
 const [showcase,setShowcase]=useState(it.category===0)
 return <Dialog title={it.name+' · '+it.en} close={close} width={750}>
  <div className="pick-dialog">
   <section>
    <div className="pick-live" key={cycle} data-effect={motion}>{extra?<Extra p={p} el={el}/>:<Demo id={it.id} variant={variant} position={placement} motion={motion} showcase={showcase}/>}</div>
    <div className="pick-tip">미리보기에서 직접 눌러 보세요<button title="처음부터 재생" onClick={()=>{setShowcase(it.category===0);replay(c=>c+1)}}><RotateCcw size={14}/>초기화</button></div>
    {!extra&&<div className="pick-looks">{variants.map((v,i)=><button onClick={()=>{setVariant(v);setShowcase(it.category===0);replay(c=>c+1)}} key={v} aria-pressed={variant===v}>
     <i style={{background:styles[i].color}}/>{styles[i].ko}</button>)}</div>}
    <div className="pick-selects"><label>애니메이션<select value={motion} onChange={e=>{setMotion(e.target.value);replay(c=>c+1)}}>{motions.map(m=><option key={m}>{m}</option>)}</select></label>
     {it.category===0&&<label>위치<select value={placement} onChange={e=>setPlacement(e.target.value)}>{positions.map(m=><option key={m}>{m}</option>)}</select></label>}</div>
   </section>
   <section><p>{it.description}</p><div className="pick-why"><b><Sparkles size={15}/> 추천 이유</b><p>{reason(p,it)}</p></div>
    <dl>{[['배치 위치',locations[it.category]],['사용 상황',it.use],['장점',it.pro],['단점',it.con],['주의할 점',it.access]].map(([l,v])=><div key={l}><dt>{l}</dt><dd>{v}</dd></div>)}</dl>
   </section>
  </div>
  <div className="pick-actions">{selected&&<button className="btn" onClick={()=>apply(el,true)}><ArrowLeftRight size={16}/>선택 요소 교체</button>}<button className="btn primary" onClick={()=>apply(el,false)}><Plus size={17}/>화면에 추가</button></div>
 </Dialog>
}
