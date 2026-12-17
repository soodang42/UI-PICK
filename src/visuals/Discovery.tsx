import {useEffect,useRef,useState} from 'react'
import type {PointerEvent,ReactNode} from 'react'
import {ArrowDownAZ, ArrowLeftRight, ArrowUpRight,Bookmark, Check, ChevronDown, ChevronLeft, ChevronRight, Clock3, Heart, Home, Image, Layers, MapPin, Maximize2, Minus, Plus, RotateCcw, Search, SlidersHorizontal, Star, Upload, X, ZoomIn} from 'lucide-react'
import type {Project} from '../types'
import {Art} from './Art'
import './discovery.css'

type Props={id:string;p:Project;title:ReactNode;compact?:boolean}
const terms={
  pet:['포근한 전체 미용','베어 컷','첫 위생 미용','보송한 목욕','프리미엄 스파','발바닥 케어'],
  book:['디자인의 이해','기초 미술','색채 디자인','타이포그래피','시각 문화','편집 디자인'],
  study:['아침 영어','회화 입문','토익 실전','책 읽는 저녁','뉴스 토론','영어 면접'],
  cafe:['카페 산책','바닐라 라테','동네 로스터리','바스크 치즈','핸드 드립','연남 테라스'],
  other:['첫 번째 컬렉션','일상의 기록','새로운 발견','주말 추천','오후의 풍경','오늘의 소식']
}
const details=['차분하고 편안한 분위기','부드럽고 동그란 인상','산뜻하고 자연스러운 느낌','가볍고 밝은 분위기','섬세한 부분을 강조한 구성','꼭 필요한 부분만 담은 구성']
const durations=[90,60,30,45,75,15]
const tariffs={pet:['45,000원','38,000원'],book:['12,000원','8,000원'],study:['참가비 무료','5,000원'],cafe:['5,500원','6,000원'],other:['기본','프리미엄']}
const cycle=(i:number)=>(i+6)%6
const toggle=(list:number[],i:number)=>list.includes(i)?list.filter(n=>n!==i):[...list,i]

function Viewer({p,active,close}:{p:Project;active:number;close:()=>void}){
  const dialog=useRef<HTMLDialogElement>(null)
  const [index,show]=useState(active)
  const [zoom,scale]=useState(1)
  const [pan,move]=useState({x:0,y:0})
  const start=useRef<{x:number;y:number}>({x:0,y:0})
  const reset=()=>{scale(1);move({x:0,y:0})}
  const change=(by:number)=>{reset();show(cycle(index+by))}
  useEffect(()=>{
    const element=dialog.current
    element?.showModal()
    return ()=>element?.close()
  },[])
  const drag=(e:PointerEvent<HTMLDivElement>)=>{
    if(!e.currentTarget.hasPointerCapture(e.pointerId)||zoom===1)return
    const limitX=e.currentTarget.clientWidth*(zoom-1)/2
    const limitY=e.currentTarget.clientHeight*(zoom-1)/2
    move({x:Math.min(limitX,Math.max(-limitX,e.clientX-start.current.x)),y:Math.min(limitY,Math.max(-limitY,e.clientY-start.current.y))})
  }
  return <dialog ref={dialog} className="vd-viewer" aria-label="작품 확대 보기" onCancel={close}
    onClick={e=>{e.stopPropagation();if(e.target===e.currentTarget)close()}}
    onKeyDown={e=>{if(e.key==='ArrowLeft')change(-1);if(e.key==='ArrowRight')change(1)}}>
    <div>
      <header>{terms[p.kind][index]}<button type="button" onClick={close} aria-label="확대 보기 닫기"><X/></button></header>
      <div className="vd-window" onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);start.current={x:e.clientX-pan.x,y:e.clientY-pan.y}}}
        onPointerMove={drag} onDoubleClick={()=>zoom===1?scale(2):reset()}>
        <div style={{transform:'translate('+pan.x+'px,'+pan.y+'px) scale('+zoom+')'}}><Art kind={p.kind} i={index}/></div>
      </div>
      <footer>
        <button type="button" onClick={()=>change(-1)} aria-label="이전 사진"><ChevronLeft/></button>
        <button type="button" disabled={zoom<=1} onClick={()=>{move({x:0,y:0});scale(zoom-.5)}} aria-label="축소"><Minus/></button>
        <button type="button" onClick={reset} aria-label="원래 크기">{Math.round(zoom*100)}%</button>
        <button type="button" onClick={()=>scale(zoom+.5)} disabled={zoom>=3} aria-label="확대"><Plus/></button>
        <button type="button" onClick={()=>change(1)} aria-label="다음 사진"><ChevronRight/></button>
      </footer>
    </div>
  </dialog>
}

export function Discovery({id,p,title,compact}:Props){
  const data=terms[p.kind]
  const [current,select]=useState(0)
  const [open,setOpen]=useState(false)
  const [view,zoom]=useState<number|null>(null)
  const [chosen,pick]=useState<number[]>([0])
  const [draft,update]=useState<number[]>([0])
  const [level,setLevel]=useState(48)
  const [input,type]=useState('')
  const [past,save]=useState(data.slice(1,3))
  const [low,min]=useState(15),[high,max]=useState(75)
  const [result,provide]=useState('')
  const active=cycle(current)
  const names=tariffs[p.kind]
  const gallery=(i:number)=><Art kind={p.kind} i={i}/>
  const card=(body:ReactNode)=><div className="vx-surface vd-box">{body}{view!==null&&<Viewer p={p} active={view} close={()=>zoom(null)}/>}</div>
  const tag=(other?:ReactNode)=><div className="vd-tag">{title}{other}</div>
  const flip=()=>setOpen(!open)
  const arrows=<span className="vd-arrows"><button type="button" onClick={()=>select(cycle(active-1))} aria-label="이전 항목"><ChevronLeft size={15}/></button>
    <button type="button" onClick={()=>select(cycle(active+1))} aria-label="다음 항목"><ChevronRight size={15}/></button></span>
  if(id==='gallery')return card(<>{tag(<small>06</small>)}
    <div className="vd-masonry">{data.map((name,i)=><button key={i} type="button" aria-label={name+' 크게 보기'} onClick={()=>zoom(i)}>
      {gallery(i)}<Maximize2 size={13}/>
    </button>)}</div></>)
  if(id==='comparison')return card(<>
    {tag(<span className="vd-both"><button type="button" onClick={()=>setLevel(100)}>전</button><button type="button" onClick={()=>setLevel(0)}>후</button></span>)}
    <div className="vd-splitter">
      {gallery(1)}
      <div style={{clipPath:'inset(0 '+(100-level)+'% 0 0)'}}><Art kind={p.kind} i={1} before/></div>
      <span style={{left:level+'%'}}><ArrowLeftRight size={16}/></span>
      <input type="range" min="0" max="100" aria-label="전후 사진 경계" value={level} onChange={e=>setLevel(+e.target.value)}/>
    </div></>)
  if(id==='zoom')return card(<button type="button" className="vd-zoom" onClick={()=>zoom(0)}>
    {gallery(0)}<span>{title}<ZoomIn size={16}/></span>
  </button>)
  if(id==='thumbnails')return card(<>
    {tag(arrows)}
    <div className="vd-ribbon">{[0,1,2].map(n=><button type="button" key={n} onClick={()=>zoom(cycle(n+active))} aria-label={data[cycle(n+active)]}>
      {gallery(cycle(n+active))}
    </button>)}</div>
    <div className="vd-pips">{data.map((_,i)=><i key={i} data-now={i===active}/>)}</div></>)
  if(id==='magazine')return card(<>
    {tag(<small>ISSUE 0{active+1}</small>)}
    <button type="button" className="vd-feature" onClick={()=>zoom(active)}>
      {gallery(active)}<span><b>{data[active]}</b><small>{details[active]}</small><ArrowUpRight size={16}/></span>
    </button>
    <button type="button" className="vd-next" onClick={()=>select(cycle(active+1))}><b>다음</b>{data[cycle(active+1)]}<ChevronRight size={14}/></button>
  </>)
  if(id==='products')return card(<>
    {tag(<small>관심 {chosen.length}</small>)}
    <div className="vd-products">{[0,1].map(i=><button type="button" key={i} onClick={()=>pick(toggle(chosen,i))} aria-pressed={chosen.includes(i)}>
      {gallery(i)}<Heart size={14} fill={chosen.includes(i)?'currentColor':'none'}/><small>{data[i]}</small><b>{names[i]}</b>
    </button>)}</div>
  </>)
  if(id==='map-list')return card(<>
    {tag(<small>예시 지도</small>)}
    <div className="vd-mini-map">{['연남점','성수점','마포점'].map((store,i)=><button key={i} type="button" aria-label={store+' 위치'} aria-pressed={active===i} onClick={()=>select(i)}>
      <MapPin size={26} fill="currentColor"/><b>{i+1}</b></button>)}</div>
    <div className="vd-locations">{['연남점','성수점','마포점'].map((store,i)=><button key={i} type="button" onClick={()=>select(i)} aria-pressed={active===i}>
      {i+1}. {store}{active===i&&<Check size={13}/>}</button>)}</div>
  </>)
  if(id==='compare-table')return card(<>
    {tag(<Layers size={15}/>)}
    <div className="vd-matrix"><span>비교 항목</span>{[0,1].map(i=><button key={i} type="button" aria-pressed={i===current} onClick={()=>select(i)}>
      {i===current&&<Check size={13}/>}{data[i]}</button>)}
      {[[p.kind==='study'?'참가비':'가격',...names],['소요 시간','90분','60분'],['선택','기본','추가']].map(row=><div key={row[0]}>{row.map((txt,i)=><span key={i} data-mark={i-1===active}>{txt}</span>)}</div>)}
    </div>
  </>)
  if(id==='flip')return card(<button type="button" className="vd-flip" aria-pressed={open} onClick={flip}>
    <span><span>{gallery(0)}{title}</span><span><b>{data[0]}</b>{details[0]}<strong>{names[0]}</strong></span></span>
    <RotateCcw size={16}/>
  </button>)
  if(id==='suggest'||id==='recent'){
    const recent=id==='recent'
    const results=data.filter(n=>n.replace(/\s/g,'').includes(input.trim().replace(/\s/g,'')))
    const run=(text:string)=>{
      if(!text.trim())return
      const value=text.trim()
      type(value);provide(value)
      save([value,...past.filter(v=>v!==value)].slice(0,4))
    }
    const rows=recent?past:results.slice(0,3)
    return card(<>
      {tag(recent&&past.length>0&&<button type="button" onClick={()=>save([])}>모두 지우기</button>)}
      <div className="vd-query">
        <input aria-label="검색어" placeholder={data[0]} value={input} maxLength={40} onChange={e=>{type(e.target.value);provide('')}} onKeyDown={e=>{if(e.key==='Enter'&&!e.nativeEvent.isComposing)run(input)}}/>
        {input&&<button type="button" onClick={()=>{type('');provide('')}} aria-label="검색어 지우기"><X size={14}/></button>}
        <button type="button" aria-label="검색 실행" onClick={()=>run(input||data[0])}><Search size={16}/></button>
      </div>
      {result&&<small role="status">‘{result}’ 검색 결과 {results.length}개</small>}
      {rows.map(name=><div className="vd-search-row" key={name}>
        <button type="button" onClick={()=>run(name)}>{recent?<Clock3 size={14}/>:<Search size={14}/>}{name}</button>
        {recent&&<button type="button" aria-label={name+' 기록 삭제'} onClick={()=>save(past.filter(n=>n!==name))}><X size={14}/></button>}
      </div>)}
      {!rows.length&&<small>{recent?'이 화면에서 단어를 검색하면 기록돼요.':'검색 결과가 없어요. 짧은 단어로 찾아보세요.'}</small>}
    </>)
  }
  if(id==='filter-sheet'){
    const filters=['오늘','이번 주','오전','오후','온라인','방문']
    return card(<>
      {tag(<button type="button" className="vd-filter-trigger" aria-expanded={open} onClick={()=>{update(chosen);setOpen(true)}}><SlidersHorizontal size={14}/>필터</button>)}
      <div className="vd-current">{chosen.map(i=><button key={i} type="button" onClick={()=>pick(chosen.filter(n=>n!==i))}>{filters[i]}<X size={12}/></button>)}{!chosen.length&&<small>전체 조건</small>}</div>
      {open&&<div className="vd-sheet"><b>조건을 골라 주세요</b>
        <div>{filters.map((filter,i)=><button type="button" key={i} aria-pressed={draft.includes(i)} onClick={()=>update(toggle(draft,i))}>{filter}</button>)}</div>
        <footer><button type="button" onClick={flip}>취소</button><button type="button" onClick={()=>{pick(draft);setOpen(false)}}>{draft.length}개 적용</button></footer>
      </div>}
    </>)
  }
  if(id==='range')return card(<>
    {tag(<small>{low}분 ~ {high}분</small>)}
    <div className="vd-histogram">{[2,4,6,3,5,8,7,11,9,7,4,5,2,3,2,1].map((h,i)=><i key={i} style={{height:h*3,opacity:low<=i*6&&high>=i*6?1:.24}}/>)}</div>
    <div className="vd-handles"><i style={{left:low/90*100+'%',right:(90-high)/90*100+'%'}}/>
      <input aria-label="최소 시간" type="range" min="0" max="90" step="5" value={low} onChange={e=>min(Math.min(high-10,+e.target.value))}/>
      <input aria-label="최대 시간" type="range" min="0" max="90" step="5" value={high} onChange={e=>max(Math.max(low+10,+e.target.value))}/>
    </div>
    <small role="status">조건에 맞는 항목 {durations.filter(d=>d>=low&&d<=high).length}개</small>
  </>)
  if(id==='sort'){
    const sorted=data.map((name,i)=>({name,i,minutes:durations[i]})).sort((a,b)=>current===0?a.i-b.i:current===1?a.minutes-b.minutes:a.name.localeCompare(b.name,'ko'))
    return card(<>
      {tag(<label className="vd-sort"><ArrowDownAZ size={15}/><select aria-label="정렬 방식" value={current} onChange={e=>select(+e.target.value)}><option value="0">기본순</option><option value="1">짧은 순</option><option value="2">가나다순</option></select></label>)}
      {sorted.slice(0,3).map(n=><div key={n.name} className="vd-sort-row">{gallery(n.i)}{n.name}<small>{n.minutes}분</small></div>)}
    </>)
  }
  if(id==='scroll-tabs'||id==='rail'){
    const rail=id==='rail'
    const tabs=rail?[title,'저장','검색']:[title,'오늘','이번 주','이번 달','추천','저장']
    const icons=[Home,Bookmark,Search]
    return card(<div className={rail?'vd-rail':'vd-tabs'}>
      <div>{tabs.map((tab,i)=>{
        const Symbol=icons[i]
        return <button type="button" key={i} aria-pressed={active===i} onClick={e=>{
          select(i)
          if(!rail){
            const button=e.currentTarget
            const scroller=button.parentElement!
            scroller.scrollLeft+=button.getBoundingClientRect().left-scroller.getBoundingClientRect().left-(scroller.clientWidth-button.offsetWidth)/2
          }
        }}>{rail&&<Symbol size={15}/>}{tab}</button>
      })}</div>
      <div>{gallery(active)}<b>{data[active]}</b></div>
    </div>)
  }
  if(id==='split'){
    const options=[title,'목록에 담기','임시 저장']
    return card(<>
      <div className="vd-split"><button type="button" onClick={()=>{provide('done');setOpen(false)}}>{result&&<Check size={16}/>}{options[active]}</button>
        <button type="button" aria-expanded={open} aria-label="다른 동작" onClick={flip}><ChevronDown size={17}/></button>
      </div>
      {open&&<div className="vd-options">{options.map((name,i)=><button type="button" key={i} onClick={()=>{select(i);provide('');setOpen(false)}}>{name}{i===active&&<Check size={15}/>}</button>)}</div>}
    </>)
  }
  return card(<div className="vd-fab">
    <span>{result||title}</span>
    {open&&[Image,Upload,Star].map((Symbol,i)=>{
      const option=['사진 보기','첨부 선택','관심 추가'][i]
      return <button type="button" key={i} aria-label={option} onClick={()=>{provide(option+' 선택됨');setOpen(false)}}><Symbol size={17}/></button>
    })}
    <button type="button" aria-expanded={open} aria-label="바로가기 펼치기" onClick={flip}><Plus size={22}/></button>
  </div>)
}
