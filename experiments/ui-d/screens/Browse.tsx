import {useContext,useRef,useLayoutEffect} from 'react'
import {ArrowLeft,ArrowUpRight,ChevronRight,Bookmark,Clock3,History,Home,Search,SlidersHorizontal,UserRound,X,Check,LayoutGrid,Rows3,Compass,ArrowUpDown,ArrowUp} from 'lucide-react'
import {extra} from 'studio:registry'
import {identity} from './identity'
import {browseIndex} from './browse-data'
import {Next,Line,type PageProps} from './Journeys'
import './browse.css'
import {facetOf} from './explore-filters'
import {Pref} from './parts'
import {customizedPlan} from './nav-custom'
import './nav-custom.css'
import {ExploreLocal,localPicture} from './ExploreLocal'
import {ExploreLife,lifePicture} from './ExploreLife'
import {ExploreStudio,studioPicture} from './ExploreStudio'
import type {ExploreProps} from './ExploreTypes'
import {Work,WorkBar} from './ExploreWork'
import './explore-bars.css'
import blue from './assets/glass2.webp'
import beach from './assets/glass4.webp'
import glow from './assets/glass3.webp'
import midnight from './assets/glass7.webp'
const match=(s:string)=>s.normalize('NFKC').toLowerCase().replace(/\s+/g,'')
const consonants='ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'
const initials=(s:string)=>[...s.replace(/\s/g,'')].map(c=>{const n=c.charCodeAt(0)-44032;return n>=0&&n<11172?consonants[Math.floor(n/588)]:c}).join('')
const presets:Record<string,string>={browse:'home',findNow:'search',quickHits:'search',foundItems:'search',filterSheet:'search',noHits:'search',browseDetail:'home',savedTab:'saved',recentTab:'recent',profileTab:'mine'}
const localKeys=new Set('film stage walk campus route sail rail ramen court ferry garage lost paddle rally stadium stay studio shelter volunteer cinema'.split(' '))
const studioKeys=new Set('clay audio book garden dye press orbit tide night closet boulder post vinyl bouquet choir podcast pour sign lens loop'.split(' '))
export function Browse({app,Icon,brand,v,page,data:d,set,close,go}:PageProps){
 const {object,cats,items}=browseIndex(app),task=extra[app],Art=task?.Art
 const {plan,attrs}=customizedPlan(app,v,useContext(Pref).selected),Panel=localKeys.has(app)?ExploreLocal:studioKeys.has(app)?ExploreStudio:ExploreLife
 const which=(tabKey:string)=>Number(tabKey.slice(3))
 const pictures=Array.from(new Set([0,1,2].map(i=>identity(app,i).cover).filter((s):s is string=>!!s)))
 if(app==='tide')pictures.splice(0,3,blue,beach,pictures[2],pictures[0],glow,midnight)
 const tab:string=d.exTab||presets[page]||'home'
 const term:string=d.exText??(page==='noHits'?'없는 항목':page==='quickHits'?items[0].name[0]:page==='foundItems'?cats[0]:'')
 const saved:number[]=d.exSaved??[1,3],viewed:number[]=d.exViewed??[0,4],history:string[]=d.exHistory??[items[0].name,cats[2]]
 const sort=d.exSort||0,cat=d.exCat??-1,only=!!d.exOnly,grid=d.exGrid??(['tray','swatch','pair','stack'].includes(plan.tool)&&v!==1),ref=useRef<HTMLDivElement>(null),input=useRef<HTMLInputElement>(null)
 const detail:number=d.exOpen?.[tab]??(page==='browseDetail'&&tab==='home'?0:-1),sheet=d.exSheet??(page==='filterSheet'),preview=items[detail]
 const facet=facetOf(app),needle:number=d.exFacet??-1,pendingFacet:number=d.exPF??needle
 const committed=d.exCommit??(['foundItems','noHits'].includes(page)),count=Number(needle!==-1)+Number(cat!==-1)+Number(only)+Number(sort!==0)
 const pendingCat=d.exPC??cat,pendingSort=d.exPS??sort,pendingOnly=d.exPO??only
 const choose=(n:number)=>set({exSaved:saved.includes(n)?saved.filter(i=>i!==n):[n,...saved]})
 const remember=(word:string)=>word.trim()?[word.trim(),...history.filter(x=>match(x)!==match(word))].slice(0,6):history
 function filter(word:string,category:number,order:number,star:boolean,slice:number=needle){
 const q=match(word).replace(/,/g,'')
 return items.filter(x=>!q||match(plan.facts[x.i]).replace(/,/g,'').includes(q)||match(x.cat+x.name).includes(q)||match(x.name+x.cat).includes(q)||initials(x.name).includes(word.trim().replace(/\s/g,'')))
 .filter(x=>(slice<0||facet.options[slice]?.ids.includes(x.i))&&(category<0||x.i%3===category)&&(!star||saved.includes(x.i)))
 .sort((a,b)=>order===1?b.views-a.views:order===2?a.name.localeCompare(b.name,'ko'):a.i-b.i)
 }
 const show=(word:string,commit=true,reset=false)=>{
 set({exTab:'search',exText:word,exCommit:commit,exHistory:commit?remember(word):history,...(reset?{exFacet:-1,exCat:-1,exSort:0,exOnly:false}:{}),exOpen:{...d.exOpen,search:-1}})
 if(commit)input.current?.blur()
 position.current['search:-1']=0;ref.current?.scrollTo(0,0)
 }
 const layer=useRef<HTMLDivElement>(null)
 useLayoutEffect(()=>{
 const stack=layer.current
 if(!sheet||!stack)return
 const lower=Array.from(stack.children).filter(x=>!x.classList.contains('nb-sheet')) as HTMLElement[]
 const before=document.activeElement as HTMLElement|null
 const dialog=stack.querySelector<HTMLElement>('[role="dialog"]')
 if(before&&stack.contains(before))dialog?.querySelector('button')?.focus({preventScroll:true})
 lower.forEach(x=>x.inert=true)
 return ()=>{lower.forEach(x=>x.inert=false);if(before&&stack.contains(before))before.focus({preventScroll:true})}
 },[sheet])
 const active=tab+':'+detail
 const position=useRef<Record<string,number>>({})
 const savePos=()=>{position.current[active]=ref.current?.scrollTop||0}
 const navigate=(key:string)=>{
 if(!plan.hasSearch&&key==='home'&&tab!=='home'&&tab!=='search'&&d.exArea==='search')key='search'

 if(key===tab){
 if(preview)set({exOpen:{...d.exOpen,[tab]:-1}})
 else{ref.current?.scrollTo({top:0,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});if(key==='search')input.current?.focus()}
 return
 }
 savePos()
 set({exTab:key,exLast:tab,exSheet:false,...(tab==='recent'||tab==='saved'?{exSavedTab:tab}:{}),...(tab==='search'||tab==='home'?{exArea:tab}:{})})
 }
 useLayoutEffect(()=>{if(ref.current)ref.current.scrollTop=position.current[active]||0

 },[active])
 const open=(n:number)=>{savePos();set({exOpen:{...d.exOpen,[tab]:n},exViewed:[n,...viewed.filter(x=>x!==n)],exHistory:tab==='search'?remember(term):history})}
 const back=()=>{if(sheet)set({exSheet:false});else if(preview)set({exOpen:{...d.exOpen,[tab]:-1}});else if(tab!=='home')navigate('home');else close()}
 const matchList=filter(term,cat,sort,only)
 const picture=localKeys.has(app)?localPicture:studioKeys.has(app)?studioPicture:lifePicture
 const media=(n:number)=><span className={'nb-art nb-art'+n%3}>{picture(app,n,v)??(pictures.length?<img src={pictures[n%pictures.length]} alt=""/>:Art?<span className="xi-art"><Art v={n%3}/></span>:<Icon size={38}/>)}</span>
 const star=(n:number)=><button className="nb-bookmark" data-nb="save" aria-pressed={saved.includes(n)} aria-label={items[n].name+(saved.includes(n)?' 저장 취소':' 저장')} onClick={()=>choose(n)}><Bookmark size={19} fill={saved.includes(n)?'currentColor':'none'}/></button>
 const list=(src:typeof items,tiles=grid)=><div className={tiles?'nb-cards':'nb-rows'}>{src.map(x=><section key={x.i}><button className="nb-hit" data-nb="item" onClick={()=>open(x.i)}>{media(x.i)}<span><small>{x.cat}</small><b>{x.name}</b><small className="nb-results-facts">{plan.facts[x.i]}</small></span></button>{star(x.i)}</section>)}</div>
 const tool=<button className="nb-tool" aria-label="검색 필터" data-nb="filter" onClick={()=>set({exSheet:true,exPC:cat,exPF:needle,exPS:sort,exPO:only})}><SlidersHorizontal size={19}/>{count>0&&<i>{count}</i>}</button>
 const find=<form className="nb-input" onSubmit={e=>{e.preventDefault();show(term)}}><Search size={20}/><input aria-label={object+' 검색'} autoComplete="off" enterKeyHint="search" type="search" value={term} placeholder={plan.hint} ref={input} onChange={e=>show(e.target.value,false)} onKeyDown={e=>{if(e.key==='Escape'){e.stopPropagation();show('',false)}}}/>{term&&<button type="button" aria-label="입력 지우기" onClick={()=>{show('',false);input.current?.focus()}}><X size={17}/></button>}</form>
 const openSearch=<button className="nb-input" aria-label={object+' 검색 열기'} data-nb="open" onClick={()=>beginSearch()}><Search size={20}/><span>{plan.hint}</span><ArrowUpRight size={17}/></button>
 const gridBtn=<button aria-label={grid?'목록으로 보기':'모아 보기'} className="nb-tool" onClick={()=>set({exGrid:!grid})}>{grid?<Rows3 size={19}/>:<LayoutGrid size={19}/>}</button>
 const reset=()=>{show('',false,true);input.current?.focus()}
 const options=(x:number,patch:(n:number)=>void)=><div className="nb-pick">{['전체',...cats].map((c,n)=><button key={c} onClick={()=>patch(n-1)} aria-pressed={x===n-1}>{c}</button>)}</div>
 const beginSearch=(word?:string)=>{
 if(tab!=='search')savePos()
 if(word===undefined&&tab!=='search'&&d.exText!==undefined){navigate('search');if(!(d.exOpen?.search>=0))requestAnimationFrame(()=>input.current?.focus({preventScroll:true}));return}
 show(word||'',!!word,true)
 if(!word)requestAnimationFrame(()=>input.current?.focus({preventScroll:true}))
 }
 const explore:ExploreProps={app,v,brand,object,cats,items,mode:tab==='search'?'discover':'home',media,star,open,find:beginSearch,category:n=>{savePos();show('',true,true);set({exCat:n})},filter:()=>{savePos();set({exTab:'search',exSheet:true,exPC:cat,exPF:needle,exPS:sort,exPO:only,exOpen:{...d.exOpen,search:-1}})},saved,data:d,set,field:openSearch}
 const empties=(msg:string,desc:string,link:string,act:()=>void)=><div className="nb-empty"><Search size={31}/><h2>{msg}</h2><p>{desc}</p><Next go={act}>{link}</Next></div>
 const resultsVisible=Boolean(term.trim())||committed||count>0
 const mark=<span className="nb-logo"><Icon size={22}/>{brand}</span>
 const sectionTitle=preview?object+' 상세':tab==='home'?mark:tab==='search'?object+' 찾기':tab==='saved'?plan.store:tab==='recent'?'최근 본 '+object:tab==='tool'?plan.action:tab.startsWith('cat')?cats[which(tab)]:'내 정보'
 const nav=<WorkBar plan={plan} app={app} Icon={Icon} cats={cats} saved={saved} tab={tab} navigate={k=>{navigate(k);if(k==='search'&&!(d.exOpen?.search>=0))requestAnimationFrame(()=>input.current?.focus({preventScroll:true}))}}/>
 return <div className="nb-root" {...attrs} ref={layer} data-query={plan.field} data-area={tab} data-product={app} data-work={plan.tool}>
 <div className="nb-header">{(preview||tab!=='home')&&<button data-qa="back" className="nb-back" data-nb="back" aria-label="이전" onClick={back}><ArrowLeft size={20}/></button>}<b>{sectionTitle}</b>
 {!preview&&(tab==='saved'||tab==='recent')&&gridBtn}
 {tab!=='search'&&tab!=='home'&&!preview&&!plan.hasSearch&&<button className="xpl-qbtn" onClick={()=>beginSearch()} aria-label="검색"><Search size={18}/></button>}
 {!plan.order.includes('mine')&&<button className="xpl-mine" data-nav-key="mine" aria-pressed={tab==='mine'} onClick={()=>navigate('mine')} aria-label="내 정보"><UserRound size={19}/></button>}
 <button data-qa={tab==="home"&&!preview?"back":undefined} data-dismiss className="nb-close" aria-label="검색과 탭 체험 닫기" onClick={close}><X size={19}/></button></div>
 {tab==='search'&&!preview&&!plan.bottom&&<div className="nb-top">{find}{tool}</div>}
 <div className="nb-scroll" ref={ref}>
 {preview?<><section className="nb-photo">{media(preview.i)}{star(preview.i)}</section><small>{preview.cat} · 조회 {preview.views}회</small><h1>{preview.name}</h1><b className="nb-fact">{plan.facts[preview.i]}</b>
 <div className="nb-actions"><button aria-pressed={saved.includes(detail)} onClick={()=>choose(detail)}><Bookmark size={18} fill={saved.includes(detail)?'currentColor':'none'}/> {saved.includes(detail)?'저장됨':'저장하기'}</button><button onClick={()=>{savePos();show(preview.cat,true,true)}}>같은 분류 보기 <ArrowUpRight size={16}/></button></div>
 <h2>함께 둘러보기</h2>{list(items.filter(x=>x.i!==detail).slice(0,2),false)}</>:tab==='home'?<Panel {...explore}/>:tab==='tool'?<Work p={explore} plan={plan}/>:tab.startsWith('cat')?<><div className="j-row"><h3>{cats[which(tab)]} · 2개</h3>{gridBtn}</div>{list(items.filter(x=>x.i%3===which(tab)))}<h3>다른 분류</h3><div className="nb-tags">{cats.map((x,i)=>i!==which(tab)&&<button key={x} onClick={()=>explore.category(i)}>{x}<ChevronRight size={14}/></button>)}</div></>:tab==='search'?<>
 {resultsVisible?<>{options(cat,n=>set({exCat:n}))}{(needle!==-1||only)&&<div className="nb-pick">{needle>=0&&<button onClick={()=>set({exFacet:-1})}>{facet.options[needle].name} <X size={14}/></button>}{only&&<button onClick={()=>set({exOnly:false})}>저장만 <X size={14}/></button>}</div>}<div className="j-row"><h3 aria-live="polite">{committed?'검색 결과':'바로 찾기'} {matchList.length}개</h3><button aria-label="정렬 기준 전환" onClick={()=>set({exSort:(sort+1)%3})}><ArrowUpDown size={14}/> {['최신순','인기순','이름순'][sort]}</button></div>
 {matchList.length?list(matchList,committed&&grid):empties('찾는 항목이 없어요','검색어를 줄이거나 적용한 조건을 풀어 보세요.','조건 초기화',reset)}
 {matchList.length>0&&!committed&&<Next go={()=>show(term)}>결과 전체 보기</Next>}</>:<>
 <Panel {...explore}/>
 <section className="nb-recent"><div className="j-row"><h3>최근 검색</h3>{!!history.length&&<button onClick={()=>set({exHistory:[]})}>전체 삭제</button>}</div>
 {!history.length&&<small>최근 검색어가 없어요.</small>}{history.map(x=><div key={x}><button onClick={()=>show(x)}><Clock3 size={16}/>{x}</button><button aria-label={x+' 삭제'} onClick={()=>set({exHistory:history.filter(h=>x!==h)})}><X size={16}/></button></div>)}</section>
 <section className="nb-ideas"><h3>{facet.label}</h3>
 <div className="nb-pick">{facet.options.map((f,i)=><button key={i} onClick={()=>{show('',true,true);set({exFacet:i})}}>{f.name}</button>)}</div></section>
 {!!saved.length&&<div className="nb-lately"><button onClick={()=>navigate('saved')}>{plan.store}<ChevronRight size={16}/></button>
 <div>{saved.slice(0,3).map(n=><button key={n} onClick={()=>open(n)}>{media(n)}<b>{items[n].name}</b></button>)}</div></div>}
 </>}</>:tab==='mine'?<>
 <div className="nb-me"><div><UserRound size={34}/></div><h2>{d.alias||'다온'} 님</h2></div>
 <div className="nb-actions"><button onClick={()=>navigate('saved')}>저장 {saved.length}</button><button onClick={()=>navigate('recent')}>최근 {viewed.length}</button></div>
 <div className="j-card"><Line label="알림" go={()=>go('inbox')}/><Line label="화면 설정" go={()=>go('themeMode')}/><Line label="도움말" go={()=>go('help')}/></div></>:<>
 {!plan.order.includes("recent")&&<div className="nb-pick">{['저장한 항목','최근 본 항목'].map((n,i)=><button key={n} aria-pressed={i===(tab==='saved'?0:1)} onClick={()=>navigate(i?'recent':'saved')}>{n}</button>)}</div>}
 {(tab==='saved'?saved:viewed).length?<><div className="j-row"><span>총 {(tab==='saved'?saved:viewed).length}개</span>{tab==='recent'&&<button onClick={()=>set({exViewed:[]})}>기록 비우기</button>}</div>{list((tab==='saved'?saved:viewed).map(i=>items[i]))}</>:empties(tab==='saved'?'아직 저장한 항목이 없어요':'최근 기록이 없어요','마음에 드는 항목을 골라 보세요.','홈에서 찾기',()=>navigate('home'))}</>}
 </div>{tab==='search'&&!preview&&plan.bottom&&<div className="nb-top">{find}{tool}</div>}{nav}
 {sheet&&<div className="nb-sheet" onClick={e=>{if(e.currentTarget===e.target)set({exSheet:false})}}><div role="dialog" aria-modal="true" aria-label="검색 조건"><div className="j-row"><h2>검색 조건</h2><button data-qa="back" aria-label="검색 조건 닫기" onClick={()=>set({exSheet:false})}><X/></button></div><b>분류</b>{options(pendingCat,n=>set({exPC:n}))}<b>정렬</b><div className="nb-pick">{['최신순','인기순','이름순'].map((x,i)=><button key={x} onClick={()=>set({exPS:i})} aria-pressed={pendingSort===i}>{x}</button>)}</div>
 <b>{facet.label}</b><div className="nb-pick nb-facets">{facet.options.map((f,i)=><button key={i} aria-pressed={pendingFacet===i} onClick={()=>set({exPF:pendingFacet===i?-1:i})}>{f.name}</button>)}</div>
 <Line label="저장한 항목만"  selected={pendingOnly} go={()=>set({exPO:!pendingOnly})}/><div className="nb-apply"><button onClick={()=>set({exPC:-1,exPF:-1,exPS:0,exPO:false})}>초기화</button><Next id="applySearch" go={()=>set({exSheet:false,exCat:pendingCat,exFacet:pendingFacet,exSort:pendingSort,exOnly:pendingOnly,exCommit:true})}>{filter(term,pendingCat,pendingSort,pendingOnly,pendingFacet).length}개 보기</Next></div></div></div>}
 </div>
}
