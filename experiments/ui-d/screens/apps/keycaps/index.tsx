import {useLayoutEffect,useRef,useState} from 'react'
import {ArrowDownWideNarrow,ArrowLeft,ArrowRight,Check,ChevronRight,CircleCheck,Columns2,Heart,Keyboard,Minus,Plus,ShoppingBag,X} from 'lucide-react'
import {MyEntry} from '../../account'
import {useAppNav} from '../../AppNav'
import {Board,Sample,Splash} from './Art'
import {catalog,edits,layouts,money,supports,type Layout,type SetInfo} from './products'
import './keycaps.css'
export {Art} from './Art'

const shared={font:'Pretendard, sans-serif',duration:'180ms',gap:'16px'}
const steps=['배열 선택','가격순 정렬','키캡 상세','호환 배열 확인','두 세트 비교','찜','장바구니']
export const specs=[
 {id:'sj-keycaps-01',title:'오늘의 키캡',action:'키캡 세트를 낮은 가격순으로 둘러보기',layout:'이달의 세트와 두 열의 상품 진열대',nav:'스토어와 비교',steps:['스토어',...steps],theme:{...shared,bg:'#FFFEFB',surface:'#FFFFFF',ink:'#30231F',muted:'#746761',line:'#EDE6DF',accent:'#C1411C',onAccent:'#FFFFFF',radius:'17px'}},
 {id:'sj-keycaps-02',title:'키보드 미리보기',action:'배열을 고르고 키캡 색을 바꿔 보기',layout:'배열별 키보드와 색상 견본',nav:'미리보기와 찜',steps:['키보드 미리보기',...steps],theme:{...shared,bg:'#111317',surface:'#202328',ink:'#F7F9FC',muted:'#A9B0BE',line:'#35383F',accent:'#CEFA66',onAccent:'#151C0A',radius:'10px'}},
 {id:'sj-keycaps-03',title:'내 배열에 맞는 키캡',action:'내 키보드와 호환되는 세트 비교하기',layout:'선택한 배열과 맞춤 추천 목록',nav:'맞춤 추천과 비교',steps:['맞춤 추천',...steps],theme:{...shared,bg:'#FAF8F1',surface:'#FFFDF9',ink:'#193A2C',muted:'#606C61',line:'#DADCCE',accent:'#235840',onAccent:'#FFFFFF',radius:'8px'}}
]
const pageTitles={home:'',detail:'키캡 상세',likes:'찜한 키캡',compare:'키캡 비교',bag:'장바구니'}
type Page=keyof typeof pageTitles
type Filter=Layout|'전체'
const brands=['키데이','SWITCH ON','키캡 서재']
const filters:Filter[]=['전체',...layouts]
const toggle=(items:SetInfo[],s:SetInfo)=>items.includes(s)?items.filter(i=>i!==s):[...items,s]
const chips=(s:SetInfo)=><span className="kc-chips" aria-label={s.swatches}>{s.colors.map(c=><i key={c} style={{background:c}}/>)}</span>

export default function App({variant:v,os}:{variant:number,os:'ios'|'android',slot:any}){
 const [page,setPage]=useState<Page>('home')
 const [layout,filter]=useState<Filter>(v===2?'텐키리스':v===1?'75%':'전체')
 const [cheap,setCheap]=useState(false)
 const [selected,select]=useState(edits[v][0])
 const [detail,setDetail]=useState(selected)
 const [likes,like]=useState<SetInfo[]>([])
 const [pair,compare]=useState<SetInfo[]>([])
 const [bag,setBag]=useState<Record<string,number>>({})
 const [mounted,showBoard]=useState(false)
 const scroller=useRef<HTMLDivElement>(null)
 const stack=useRef<{page:Page,y:number,detail:SetInfo,mounted:boolean}[]>([])
 const restore=useRef(0)
 function go(next:Page){
  if(page===next)return
  stack.current.push({page,y:scroller.current?.scrollTop??0,detail,mounted})
  restore.current=0
  setPage(next)
 }
 function back(){
  const last=stack.current.pop()
  restore.current=last?.y??0
  if(last?.page==='detail'){
   setDetail(last.detail)
   showBoard(last.mounted)
  }
  setPage(last?.page??'home')
 }
 function tab(next:Page){
  stack.current=[]
  restore.current=0
  scroller.current?.scrollTo(0,0)
  setPage(next)
 }
 const home=()=>tab('home')
 useLayoutEffect(()=>{if(scroller.current)scroller.current.scrollTop=restore.current},[page])
 function open(s:SetInfo){
  setDetail(s)
  showBoard(false)
  go('detail')
 }
 const matches=(s:SetInfo)=>layout==='전체'||s.fits.includes(layout)
 const listed=edits[v].filter(matches)
 if(cheap)listed.sort((a,b)=>a.price-b.price)
 const preview=matches(selected)?selected:listed[0]
 const featured=matches(catalog[2])?catalog[2]:listed[0]
 const toBoard=(s:SetInfo)=>layout!=='전체'&&s.fits.includes(layout)?layout:s.fits.includes('75%')?'75%':s.fits[0]
 const cart=catalog.filter(s=>bag[s.name]>0)
 const count=cart.reduce((n,s)=>n+bag[s.name],0)
 const total=cart.reduce((n,s)=>n+s.price*bag[s.name],0)
 const quantity=(s:SetInfo,n:number)=>setBag(current=>({...current,[s.name]:n}))

 useAppNav({
  visible:['home','likes','compare'].includes(page),home:['스토어','미리보기','추천'][v],onHome:home,
  tabs:[
   {label:'찜',icon:'heart',qa:'likes',active:page==='likes',go:()=>tab('likes')},
   {label:'비교',icon:'compare',qa:'compare-tab',active:page==='compare',go:()=>tab('compare')}
  ],
  search:{hint:'키캡 이름, 색상, 배열',items:edits[v].map(s=>({
   title:s.name,detail:money(s.price)+' · '+supports(s),keywords:[s.swatches,...s.fits,s.material,s.profile,s.keys+'키'].join(' '),
   preview:()=><Sample item={s} solo/>,go:()=>open(s)
  }))}
 })
 const heart=(s:SetInfo)=><button data-qa="like" className="kc-like" aria-label={s.name+' 찜'} aria-pressed={likes.includes(s)} onClick={()=>like(toggle(likes,s))}>
  <Heart size={20} fill={likes.includes(s)?'currentColor':'none'}/>
 </button>
 const pick=(s:SetInfo)=><button data-qa="compare" className="kc-pick" aria-label={s.name+' 비교'} aria-pressed={pair.includes(s)}
  disabled={!pair.includes(s)&&pair.length===2} onClick={()=>compare(toggle(pair,s))}>
  {pair.includes(s)?<Check size={15}/>:<Plus size={15}/>}비교
 </button>
 const bagButton=<button className="kc-bag" aria-label={'장바구니 '+count+'개'} data-my-record="" onClick={()=>go('bag')}>
  <ShoppingBag size={22} strokeWidth={1.8}/>{count>0&&<sup>{count}</sup>}</button>
 const header=<header className="kc-mast">
  {page==='home'?<><b><i aria-hidden/>{brands[v]}</b><aside>{bagButton}<MyEntry/></aside></>:
   <><button data-qa="back" aria-label="이전 화면" onClick={back}><ArrowLeft size={22}/></button>
    <strong>{pageTitles[page]}</strong>{page==='bag'?<span/>:bagButton}</>}
 </header>
 const choices=<div className="kc-filters" role="group" aria-label="키보드 배열">
  {filters.map(l=><button key={l} data-layout={l} aria-pressed={layout===l} onClick={()=>filter(l)}>{l}</button>)}
 </div>
 const sort=<button className="kc-sort" data-qa="sort" aria-pressed={cheap} onClick={()=>setCheap(!cheap)}>
  {cheap?<Check size={15}/>:<ArrowDownWideNarrow size={16}/>}낮은 가격순
 </button>
 const price=(s:SetInfo)=><strong data-price={s.price}>{money(s.price)}</strong>
 const catalogTitle=<div className="kc-line kc-heading">
  <h2>{layout==='전체'?'키캡 세트':layout+' 호환'} <em>{listed.length}</em></h2>{sort}
 </div>
 const match=(s:SetInfo)=>layout==='전체'?supports(s):matches(s)?layout+' 호환':layout+' 미지원'
 const picture=(s:SetInfo,solo=false)=><span className="kc-photo" style={{backgroundColor:s.background}}><Sample item={s} solo={solo}/></span>
 const grid=(items:SetInfo[])=><div className="kc-grid">
  {items.map(s=><article key={s.name} data-set={s.name}>
   <button className="kc-open" data-qa="open" onClick={()=>open(s)}>
    {picture(s)}<b>{s.name}</b><small>{match(s)}</small>{price(s)}
   </button>
   {heart(s)}{pick(s)}
  </article>)}
 </div>
 const list=(items:SetInfo[])=><div className="kc-list">
  {items.map(s=><article key={s.name} data-set={s.name}>
   <button className="kc-open" data-qa="open" onClick={()=>open(s)}>
    {picture(s,v===1)}
    <span><b>{s.name}</b>{chips(s)}
     <small>{layout!=='전체'&&matches(s)?<CircleCheck size={14}/>:null}{match(s)}</small>
     {price(s)}
    </span>
   </button>
   <aside>{heart(s)}{pick(s)}</aside>
  </article>)}
 </div>
 const storefront=<>
  <button className="kc-splash" data-qa="start" onClick={()=>open(featured)}>
   <span><small>이달의 키캡</small><b>{featured.name}</b><span>{money(featured.price)} · {featured.keys}키</span><em>자세히 보기 <ArrowRight size={15}/></em></span>
   <span><Splash item={featured}/></span>
  </button>
  <h2 className="kc-label">키보드 배열</h2>{choices}
  {catalogTitle}{grid(listed)}
 </>
 const studio=<>
  <h1>키보드 미리보기</h1>
  {choices}
  <div className="kc-stage">
   <div className="kc-screen">
    <Board item={preview} layout={toBoard(preview)}/>
   </div>
   <div className="kc-palettes" role="group" aria-label="색 조합 미리보기">
    {listed.map(s=><button key={s.name} data-preview={s.name} aria-label={s.name+' 색상 적용'} aria-pressed={s===preview} onClick={()=>select(s)}>{chips(s)}</button>)}
   </div>
   <div className="kc-current">
    <button data-qa="start" onClick={()=>open(preview)}><span><b>{preview.name}</b><small>{toBoard(preview)} · {preview.profile} · {preview.keys}키</small></span><strong>{money(preview.price)}</strong><ChevronRight size={18}/></button>
    {heart(preview)}
   </div>
  </div>
  {catalogTitle}{list(listed)}
 </>
 const shortlist=<>
  <div className="kc-portrait">
   <div><small>내 키보드 배열</small><h1>{layout==='전체'?'모든 배열':layout}</h1>
   <span>{layout==='전체'?'키캡 세트 '+listed.length+'종':listed.length+'개 세트가 맞아요'}</span></div>
   <div><Splash item={listed[0]}/></div>
  </div>
  {choices}
  <div className="kc-line kc-heading"><h2>{layout==='전체'?'전체 키캡':'내 배열에 맞는 키캡'}</h2>{sort}</div>
  {list(listed)}
 </>
 const specsForDetail=[
  ['색상',detail.swatches],['호환 배열',detail.fits.join(' · ')],['재질 · 각인',detail.material],
  ['높이 형태',detail.profile+' 프로파일'],['구성',detail.keys+'키 세트 · 키보드 별도']
 ]
 const detailPage=<>
  <button className={'kc-detail-photo'+(mounted?' kc-mounted':'')} style={{backgroundColor:detail.background}}
   data-qa="preview" onClick={()=>showBoard(!mounted)} aria-pressed={mounted}>
   {mounted?<Board item={detail} layout={toBoard(detail)}/>:<Sample item={detail}/>}
   <span><Keyboard size={16}/>{mounted?'키캡 확대':toBoard(detail)+' 장착 보기'}</span>
  </button>
  <div className="kc-line kc-name"><h1>{detail.name}</h1>{heart(detail)}</div>
  <div className="kc-line kc-value">{price(detail)}{pick(detail)}</div>
  {layout!=='전체'&&<div className="kc-fit" data-fit={matches(detail)}>{matches(detail)?<CircleCheck size={18}/>:<X size={18}/>}{match(detail)}</div>}
  <dl className="kc-info">{specsForDetail.map(([label,text])=><div key={label}><dt>{label}</dt><dd>{text}</dd></div>)}</dl>
  <p>일반 높이의 MX 십자축과 표준 ANSI 배열 기준이에요. 스페이스바와 오른쪽 Shift 키 길이를 확인해 주세요.</p>
  <footer><button className="kc-main" data-qa="add" onClick={()=>{quantity(detail,(bag[detail.name]||0)+1);go('bag')}}><ShoppingBag size={19}/>장바구니 담기</button></footer>
 </>
 function empty(kind:'bag'|'likes'){
  return <div className="kc-empty">{kind==='bag'?<ShoppingBag/>:<Heart/>}<h2>{kind==='bag'?'장바구니가 비어 있어요':'아직 찜한 키캡이 없어요'}</h2>
   <button className="kc-main" onClick={home}>키캡 둘러보기<ArrowRight size={16}/></button></div>
 }
 const bagPage=cart.length?<>{cart.map(s=><article key={s.name} className="kc-cart-row">
  <button className="kc-open" onClick={()=>open(s)}>{picture(s,true)}<span><b>{s.name}</b><small>{s.keys}키 · {s.profile}</small>{price(s)}</span></button>
  <button className="kc-remove" data-qa="remove" aria-label={s.name+' 삭제'} onClick={()=>quantity(s,0)}><X size={19}/></button>
  <div className="kc-qty">
   <button aria-label={s.name+' 수량 줄이기'} disabled={bag[s.name]===1} onClick={()=>quantity(s,bag[s.name]-1)}><Minus size={16}/></button>
   {bag[s.name]}<button aria-label={s.name+' 수량 늘리기'} onClick={()=>quantity(s,bag[s.name]+1)}><Plus size={16}/></button>
  </div></article>)}
  <div className="kc-line kc-total" aria-live="polite">총 {count}세트 <strong>{money(total)}</strong></div>
  <footer><button className="kc-main" onClick={home}>계속 쇼핑하기<ArrowRight size={16}/></button></footer>
 </>:empty('bag')
 const pairPage=pair.length!==2?<><h2>{pair.length?'한 세트를 더 골라 주세요':'두 세트를 골라 비교해 보세요'}</h2>
  <p>{layout==='전체'?'모든 배열':layout+' 호환'} · {listed.length}개 세트</p>
  {list(Array.from(new Set([...pair,...listed])))}</>:<>
  <div className="kc-versus">{pair.map(s=><article key={s.name}>
   <button className="kc-open" onClick={()=>open(s)}>{picture(s)}<b>{s.name}</b>{price(s)}</button>
   <button className="kc-remove" aria-label={s.name+' 비교 취소'} onClick={()=>compare(toggle(pair,s))}><X size={18}/></button>
  </article>)}</div>
  <p className="kc-diff">{pair[0].price<pair[1].price?pair[0].name:pair[1].name} 세트가 {money(Math.abs(pair[0].price-pair[1].price))} 더 저렴해요.</p>
  <table className="kc-table" aria-label="세트별 색상 및 배열 호환 여부">
   <thead><tr><th>세트</th>{pair.map(s=><th key={s.name}>{s.name}</th>)}</tr></thead>
   <tbody>
    <tr><th>색상</th>{pair.map(s=><td key={s.name}>{chips(s)}<small>{s.swatches}</small></td>)}</tr>
    {layouts.map(l=><tr key={l} data-chosen={layout===l}><th>{l}</th>{pair.map(s=><td key={s.name}>{s.fits.includes(l)?<b><Check size={14}/>호환</b>:'미지원'}</td>)}</tr>)}
    <tr><th>구성</th>{pair.map(s=><td key={s.name}>{s.keys}키 · {s.profile}</td>)}</tr>
    <tr><th>재질</th>{pair.map(s=><td key={s.name}>{s.material}</td>)}</tr>
   </tbody>
  </table>
  <button className="kc-clear" onClick={()=>compare([])}>다시 고르기</button>
 </>
 return <div className={'kc-app kc-v'+v} data-system={os}>
  <div ref={scroller} className="kc-body" data-page={page}>
   {header}
   {page==='home'?[storefront,studio,shortlist][v]:page==='detail'?detailPage:
    page==='bag'?bagPage:page==='compare'?pairPage:likes.length?grid(likes):empty('likes')}
  </div>
  {pair.length>0&&(page==='home'||page==='likes')&&<div className="kc-bar">
   <button aria-label="비교 선택 해제" onClick={()=>compare([])}><X size={20}/></button>
   <button data-qa="compare-open" onClick={()=>go('compare')}><Columns2 size={18}/>{pair.length===2?'두 세트 비교하기':'한 세트 더 고르기'} · {pair.length}/2</button>
  </div>}
 </div>
}
