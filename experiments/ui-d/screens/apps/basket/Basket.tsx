import {FlowLink} from '../../account'
import {useAppNav} from '../../AppNav'
import {MyEntry} from '../../account'; import {useLayoutEffect,useRef,useState} from 'react'
import type {CSSProperties} from 'react'
import {ArrowLeft,ArrowRight,Check,ChevronRight,Clock3,Minus,Pencil,Plus,ReceiptText,Search,ShoppingBasket,SlidersHorizontal,Trash2,Undo2,Users,X} from 'lucide-react'
import {items,people,categories,Face,Logo,ProductArt} from './produce'
import type {Product} from './produce'
import './basket.css'
const font='Pretendard, sans-serif'
const themes=[
  {bg:'#F7E9D9',surface:'#FFFEF9',ink:'#302720',muted:'#73685E',accent:'#BE411E',onAccent:'#FFFFFF',line:'#DFD3C3',radius:'13px',font,gap:'15px',duration:'190ms'},
  {bg:'#FBFAF4',surface:'#FFFFFF',ink:'#18382D',muted:'#556E62',accent:'#145642',onAccent:'#FFFFFF',line:'#DBE3D9',radius:'20px',font,gap:'14px',duration:'220ms'},
  {bg:'#F2F2FA',surface:'#FFFFFF',ink:'#22233C',muted:'#67677E',accent:'#5444CD',onAccent:'#FFFFFF',line:'#DDDDEB',radius:'18px',font,gap:'16px',duration:'230ms'}
]
export const specs=[
  {id:'sj-basket-01',title:'한 장의 장보기',action:'영수증에서 산 물건을 바로 체크하기',layout:'종이 영수증에 인쇄한 품목과 절취선 아래 예상 합계',nav:'하단 추가와 가족 기록 버튼',theme:themes[0],steps:['장보기 영수증','구매 체크·취소','품목 검색','수량·담당자 설정','예산 조정','가족 기록']},
  {id:'sj-basket-02',title:'싱싱한 진열대',action:'매대에서 원하는 물건 수량 조절하기',layout:'식료품 그림이 있는 두 줄 진열대',nav:'상단 분류와 아래 바구니',theme:themes[1],steps:['상품 진열대','검색·분류','수량 조절','내 바구니','가족 분담','예산·구매 취소']},
  {id:'sj-basket-03',title:'함께 쓰는 지갑',action:'가족별 예상 금액을 보고 담당자 바꾸기',layout:'가족별 금액을 합친 반원 그래프와 개인별 목록',nav:'가족 필터와 지출 도구',theme:themes[2],steps:['예산별 현황','가족 선택','분담 변경','장보기 검색','예산 점검','구매 확인·취소']}
]
type Line=Product&{owner:number,qty:number,bought:boolean}
type Change={who:number,reason:string}
type Data={rows:Line[],limit:number,events:Change[]}
type Route='main'|'cart'|'search'|'edit'|'people'|'budget'|'assign'
type Trail={page:Route,offset:number}
type Props={variant:number,os:'ios'|'android',slot:any}
const starting:Data={
  rows:[0,1,4,2,3].map((id,i)=>({...items[id],qty:i===1?2:1,owner:[0,1,2,0,1][i],bought:i===2})),
  limit:40000,
  events:[{who:2,reason:'달걀 구매 완료'},{who:1,reason:'목장 우유 2개로 변경'},{who:0,reason:'주말 장보기 시작'}]
}
const cost=(row:Line)=>row.qty*row.price
const sum=(rows:Line[])=>rows.reduce((a,r)=>a+cost(r),0)
const short=(n:number)=>n.toLocaleString('ko-KR')
const won=(n:number)=>short(n)+'원'
const nameKey=(s:string)=>s.toLowerCase().normalize('NFKC').replace(/\s/g,'')
const whole=(s:string,max:number)=>/^\d+$/.test(s)&&+s>0&&+s<=max
function Faces(){return <span className="bt-stack">{people.map((p,i)=><Face key={p.name} who={i}/>)}</span>}
function Gauge({bills,budget,select,who}:{bills:number[],budget:number,select:(p:number)=>void,who:number}){
  const all=bills.reduce((a,b)=>a+b,0)
  const remaining=budget-all
  const size=Math.max(budget,all)
  let offset=0
  const arcs=bills.map((amount,i)=>{
    const start=offset/size*Math.PI
    offset+=amount
    const end=offset/size*Math.PI
    const gap=Math.min(.029,(end-start)/4)
    const a=start+(i?gap:0),b=end-(end<Math.PI?gap:0)
    return !!amount&&<path key={i} d={'M'+(155-Math.cos(a)*122)+' '+(144-Math.sin(a)*122)+' A122 122 0 0 1 '+(155-Math.cos(b)*122)+' '+(144-Math.sin(b)*122)}
      stroke={people[i].color} strokeWidth="23" opacity={who<0||who===i?1:.42} style={{cursor:'pointer'}} onClick={()=>select(i===who?-1:i)}/>
  })
  return <div className="bt-gauge">
    <svg viewBox="0 0 310 160" aria-hidden fill="none">
      <path d="M33 144 A122 122 0 0 1 277 144" stroke="#E9EAF4" strokeWidth="23"/>
      {arcs}
      {Array.from({length:25},(_,i)=><path key={i} transform={'rotate('+i*7.5+' 155 144)'} d={'M12 144h'+(i%4===0?'6':'3')} stroke="#ADADBD" strokeWidth={i%4===0?1.6:1}/>)}
    </svg>
    <div><span>{remaining<0?'예산 초과':'예상 잔액'}</span><strong className={remaining<0?'bt-danger':''} style={{fontSize:Math.abs(remaining)>=1e7?'20px':undefined}}>{short(Math.abs(remaining))}<small>원</small></strong></div>
  </div>
}
export default function Basket({variant}:Props){
  const [data,put]=useState<Data>(starting),[undo,remember]=useState<Data|null>(null)
  const [route,page]=useState<Route>('main'),trail=useRef<Trail[]>([])
  const scroller=useRef<HTMLDivElement>(null),offset=useRef(0),swipe=useRef(0),lastSwipe=useRef(0)
  const [actor,act]=useState(0),[filter,view]=useState(-1)
  const [term,search]=useState(''),[category,choose]=useState(0)
  const [draft,change]=useState<Line>(starting.rows[0]),[manual,custom]=useState(false)
  const [name,rename]=useState(''),[price,setPrice]=useState(''),[limit,setLimit]=useState('')
  const [warning,warn]=useState<'remove'|'discard'|null>(null)
  const [message,show]=useState('')
  const {rows,limit:budget,events}=data,expected=sum(rows)
  const purchased=rows.filter(r=>r.bought),actual=sum(purchased),left=budget-expected
  const bills=people.map((_,i)=>sum(rows.filter(r=>r.owner===i)))
  const match=(k:string)=>rows.find(r=>r.key===k)
  const before=match(draft.key),inputName=name.trim()
  const title=manual?inputName:draft.name
  const amount=manual?+price:draft.price
  const duplicate=manual&&[...items,...rows].some(r=>r.key!==draft.key&&nameKey(r.name)===nameKey(inputName))
  const priceOK=!manual||whole(price,9999999)
  const editOK=priceOK&&!duplicate&&!!title
  const estimate=expected-(before?cost(before):0)+(priceOK?amount*draft.qty:0)
  const dirty=route==='budget'?limit!==String(budget):route==='edit'&&(
    draft.owner!==(before?.owner??defaultActor())||draft.qty!==(before?.qty??1)||
    manual&&(price!==(before?String(before.price):'')||inputName!==(before?.name??term.trim())))
  const filtered=rows.filter(r=>filter===-1||r.owner===filter)
  function defaultActor(){return variant===2&&filter>=0?filter:actor}
  useLayoutEffect(()=>{
    if(scroller.current)scroller.current.scrollTop=offset.current
  },[route])
  function go(p:Route){
    trail.current.push({page:route,offset:scroller.current?.scrollTop||0})
    offset.current=0;page(p);show('');remember(null)
    if(p==='search')search('')
    if(p==='budget')setLimit(String(budget))
  }
  function pop(){
    const prev=trail.current.pop()??{page:'main' as const,offset:0}
    offset.current=prev.offset
    page(prev.page);warn(null);show('');remember(null)
  }
  function back(){if(dirty)warn('discard');else pop()}
  function mutate(next:Line[],reason:string,nextLimit=budget){
    remember(data)
    put({rows:next,limit:nextLimit,events:[{who:actor,reason},...events]})
    show(reason)
  }
  function purchase(row:Line){
    mutate(rows.map(r=>r===row?{...r,bought:!r.bought}:r),row.name+(row.bought?' 구매 취소':' 구매 완료'))
  }
  function adjust(item:Product,by:number){
    const found=match(item.key)
    if(!found){
      if(by>0)mutate([...rows,{...item,owner:defaultActor(),bought:false,qty:1}],item.name+' 담음')
      return
    }
    if(found.bought){edit(found);return}
    const qty=found.qty+by
    if(qty<0||qty>99)return
    mutate(qty?rows.map(r=>r===found?{...r,qty}:r):rows.filter(r=>r!==found),item.name+(qty?' '+qty+'개로 변경':' 뺌'))
  }
  function edit(item?:Product){
    const found=item&&match(item.key)
    const m=!item||item.key.startsWith('custom-')
    const base=item??{key:'custom-'+events.length,name:term.trim(),unit:'개',price:0,category:0,alias:'',tint:'#F3E4D2'}
    const d=found??{...base,qty:1,owner:defaultActor(),bought:false}
    change(d);rename(d.name);setPrice(d.price?String(d.price):'');custom(m);go('edit')
  }
  function save(){
    if(!editOK)return
    const next={...draft,name:title,price:amount}
    const fromSearch=trail.current.at(-1)?.page==='search'
    pop()
    if(fromSearch)pop()
    if(variant===2&&filter!==-1&&next.owner!==filter)view(-1)
    mutate(before?rows.map(r=>r.key===draft.key?next:r):[...rows,next],
      before&&before.owner!==next.owner?title+' 담당 변경 · '+people[next.owner].name:title+' '+next.qty+'개 '+(before?'저장':'담음'))
  }
  function remove(){
    pop()
    mutate(rows.filter(r=>r.key!==draft.key),draft.name+' 뺌')
  }
  const toast=message&&<div className="bt-toast">
    <span role="status">{message}</span>
    {undo&&<button onClick={()=>{put(undo);remember(null);show('이전 상태로 되돌렸어요.')}}><Undo2 size={15}/>되돌리기</button>}
    <button aria-label="알림 닫기" onClick={()=>show('')}><X size={16}/></button>
  </div>
  const family=<div className="bt-family-tools"><button data-my-record className="bt-family" aria-label="가족 공유 체험" onClick={()=>go('people')}><Faces/><span>{actor?people[actor].name+'로 체험':'공유 체험'}</span></button><MyEntry/></div>
  const add=<button className="bt-primary" onClick={()=>go('search')}><Plus size={19}/>물건 추가</button>
  const priceLine=<button className="bt-total" onClick={()=>go('budget')} aria-label="예산 조절">
    <span>예상 합계 <b>{won(expected)}</b></span>
    <span className={left<0?'bt-danger':''}>{left<0?won(-left)+' 초과':'예산 '+won(budget)}<Pencil size={14}/></span>
  </button>
  function step(item:Product){
    const row=match(item.key)
    if(row?.bought)return <button className="bt-purchased" onClick={()=>purchase(row)} aria-label={item.name+' 구매 취소'}><Check size={14}/>구매함</button>
    return <div className={'bt-step'+(!row?' bt-single':'')}>
      {row&&<><button aria-label={item.name+' 하나 빼기'} onClick={()=>adjust(item,-1)}><Minus size={17}/></button><b>{row.qty}</b></>}
      <button data-qa={item.key==='tangerine'?'start':undefined} aria-label={item.name+' 하나 담기'} disabled={row?.qty===99} onClick={()=>adjust(item,1)}><Plus size={17}/>{!row&&'담기'}</button>
    </div>
  }
  function line(row:Line,receipt=false){
    const who=people[row.owner]
    return <div className={'bt-line'+(row.bought?' bt-complete':'')} key={row.key}
      onTouchStart={e=>{swipe.current=e.touches[0].clientX}}
      onTouchEnd={e=>{if(receipt&&Math.abs(e.changedTouches[0].clientX-swipe.current)>62){lastSwipe.current=Date.now();purchase(row)}}}>
      <button className="bt-tick" aria-label={row.name+(row.bought?' 구매 취소':' 구매 완료')} aria-pressed={row.bought}
        data-qa={receipt&&row===rows[0]?'start':undefined}
        onClick={()=>{if(Date.now()-lastSwipe.current>300)purchase(row)}}><span>{row.bought&&<Check size={15} strokeWidth={3}/>}</span></button>
      <button className="bt-meta" aria-label={row.name+' 수정'} onClick={()=>edit(row)}>
        {!receipt&&<span className="bt-thumb" style={{background:row.tint}}><ProductArt product={row}/></span>}
        <span className="bt-desc"><b>{row.name}</b><small>{row.unit} × {row.qty}</small></span>
        <strong>{won(cost(row))}</strong>
        {receipt?<span className="bt-owner" style={{background:who.face}}>{who.name}</span>:<Face who={row.owner}/>}
      </button>
    </div>
  }
  const empty=<div className="bt-empty"><ShoppingBasket size={24}/><p>{rows.length&&filter>=0?'맡은 물건이 없어요.':'장볼 물건을 담아 보세요.'}</p>
    {rows.length>0&&filter>=0&&<button onClick={()=>view(-1)}>전체 보기</button>}</div>
  const receipt=<>
    <header className="bt-head"><strong><Logo/>한 장 마켓</strong>{family}</header>
    <div className="bt-scroll" ref={scroller}>
      <div className="bt-paper">
        <div className="bt-banner"><div><em>OUR GROCERIES</em><h1>주말 장보기</h1></div>
          <div className="bt-seal"><small>구매 완료</small><b>{purchased.length} / {rows.length}</b></div></div>
        <div className="bt-headline"><span>품목</span><span>예상 금액</span><span>담당</span></div>
        {rows.length?rows.map(r=>line(r,true)):empty}
        <div className="bt-tear"/>
        {priceLine}
        <div className="bt-barcode" aria-hidden/>
      </div>
    </div>
    {toast}
    <footer className="bt-controls">
      <button className="bt-secondary" onClick={()=>go('assign')}><Users size={19}/>가족 분담</button>
      {add}
    </footer>
  </>
  const onShelf=category?items.filter(x=>x.category===category):items.slice(0,4)
  const market=<>
    <header className="bt-head"><strong><Logo/>싱싱마켓</strong>{family}</header>
    <div className="bt-shelf-tools">
      <button className="bt-search" aria-label="어떤 물건을 담을까요?" onClick={()=>go('search')}><Search size={19}/>{!message&&'어떤 물건을 담을까요?'}</button>
      {toast}
    </div>
    <div className="bt-tags">{categories.map((c,i)=><button key={c} aria-pressed={category===i} onClick={()=>{choose(i);if(scroller.current)scroller.current.scrollTop=0}}>{c}</button>)}</div>
    <div className="bt-scroll bt-shelves" ref={scroller}>
      <div className="bt-grid">
        {onShelf.map(r=><div className="bt-card" key={r.key}>
          <button className="bt-product" aria-label={r.name+' 상세'} onClick={()=>edit(r)}>
            <span className="bt-display" style={{background:r.tint}}><ProductArt product={r}/></span>
            <span className="bt-prodname"><b>{r.name}</b><small>{r.unit}</small></span>
            <strong>{won(r.price)}</strong>
          </button>
          {step(r)}
        </div>)}
      </div>
    </div>
    <footer className="bt-dock"><button onClick={()=>go('cart')} aria-label="바구니 보기">
      <ShoppingBasket size={22}/><span>바구니 <b>{rows.length}</b></span><strong>{won(expected)}</strong><ArrowRight size={19}/>
    </button></footer>
  </>
  const wallet=<>
    <header className="bt-head"><strong>우리 집 지갑</strong>{family}</header>
    <div className="bt-scroll" ref={scroller}>
      <div className="bt-panel">
        <button className="bt-cap" aria-label="예산 조절" onClick={()=>go('budget')}>주말 예산 {won(budget)} <Pencil size={13}/></button>
        <Gauge bills={bills} budget={budget} who={filter} select={view}/>
        <div className="bt-profiles">{people.map((p,i)=><button key={p.name} aria-pressed={filter===i}
          aria-label={p.name+' 품목 필터'} onClick={()=>view(i===filter?-1:i)}>
          <span><i style={{background:p.color}}/>{p.name}</span><b>{won(bills[i])}</b>
        </button>)}</div>
      </div>
      <div className="bt-section">
        <h2>{filter===-1?'함께 살 물건':people[filter].name+' 담당'} <em>{filtered.length}</em></h2>
        <button data-qa="start" onClick={()=>go('assign')}><SlidersHorizontal size={15}/>분담 바꾸기</button>
      </div>
      <div className="bt-group">{filtered.length?filtered.map(r=>line(r)):empty}</div>
    </div>
    {toast}
    <footer className="bt-controls">
      <button className="bt-secondary" onClick={()=>go('cart')}><ReceiptText size={18}/>전체 내역</button>
      {add}
    </footer>
  </>
  const cart=<>
    <div className="bt-scroll bt-pad" ref={scroller}>
      <div className="bt-units">
        {priceLine}
        <p>{left>=0?'예산에서 '+won(left)+' 남아요.':'예산을 '+won(-left)+' 넘었어요.'}</p>
        <div className="bt-meter"><span style={{width:Math.min(100,expected/budget*100)+'%'}}/></div>
        <div className="bt-spent"><b>구매 완료 {purchased.length} / {rows.length}</b><b>{won(actual)}</b></div>
      </div>
      <div className="bt-section"><h2>모든 물건</h2><button onClick={()=>go('people')}><Clock3 size={15}/>공유 기록</button></div>
      <div className="bt-group">{rows.length?rows.map(r=>line(r)):empty}</div>
    </div>{toast}
    <footer className="bt-controls">
      <button className="bt-secondary" onClick={()=>go('assign')}><Users size={18}/>가족 분담</button>{add}
    </footer>
  </>
  const results=[...items,...rows.filter(r=>r.key.startsWith('custom-'))].filter(r=>nameKey(r.name+r.alias).includes(nameKey(term)))
  const lookup=<>
    <div className="bt-lookup">
      <label><Search size={19}/><input type="search" placeholder="이름으로 검색" value={term} aria-label="물건 검색" onChange={e=>{search(e.target.value);if(scroller.current)scroller.current.scrollTop=0}}/></label>
    </div>
    <div className="bt-scroll bt-pad" ref={scroller}>
      <h2>{term?'검색 결과':'자주 사는 물건'} <em>{results.length}</em></h2>
      {!results.length&&<p>목록에 없는 물건은 이름과 가격을 직접 적어 담을 수 있어요.</p>}
      {results.map(item=><button key={item.key} className="bt-result" onClick={()=>edit(item)} aria-label={item.name+' 선택'}>
        <span className="bt-thumb" style={{background:item.tint}}><ProductArt product={item}/></span>
        <span className="bt-desc"><b>{item.name}</b><small>{item.unit} · {won(item.price)}</small></span>
        {match(item.key)?<span className="bt-has">{match(item.key)!.qty}개 담음</span>:<Plus size={19}/>}
      </button>)}
    </div>{toast}
    <footer className="bt-controls"><button className="bt-primary" onClick={()=>edit()}><Pencil size={18}/>물건 직접 적기</button></footer>
  </>
  const editor=route==='edit'&&<>
    <div className="bt-scroll bt-pad" ref={scroller}>
      {manual?<div className="bt-form">
        <label>물건 이름<input placeholder="이름을 적어 주세요" value={name} onChange={e=>rename(e.target.value)}/></label>
        {duplicate&&<p role="alert">같은 이름의 물건이 있어요. 검색 결과에서 선택해 주세요.</p>}
        <label>개당 가격 (원)<input inputMode="numeric" placeholder="예상 가격" value={price} onChange={e=>setPrice(e.target.value)}/></label>
        {!priceOK&&price!==''&&<p role="alert">1원부터 9,999,999원까지 숫자로 적어 주세요.</p>}
      </div>:<div className="bt-over">
        <span style={{background:draft.tint}}><ProductArt product={draft}/></span>
        <div><h2>{title}</h2><p>{draft.unit} · {won(amount)}</p></div>
      </div>}
      <div className="bt-spent"><h3>수량</h3><div className="bt-step">
        <button aria-label="수량 줄이기" disabled={draft.qty<=1} onClick={()=>change({...draft,qty:draft.qty-1})}><Minus size={17}/></button>
        <b>{draft.qty}</b>
        <button aria-label="수량 늘리기" disabled={draft.qty>=99} onClick={()=>change({...draft,qty:draft.qty+1})}><Plus size={17}/></button>
      </div></div>
      <h3>누가 살까요?</h3>
      <div className="bt-party">{people.map((p,i)=><button key={p.name} onClick={()=>change({...draft,owner:i})} aria-pressed={draft.owner===i}>
        <Face who={i}/>{p.name}</button>)}</div>
      <div className="bt-units">
        <div className="bt-spent"><span>이 물건 합계</span><b>{priceOK?won(amount*draft.qty):'가격 입력 전'}</b></div>
        <div className="bt-spent"><span>바구니 예상 합계</span><b>{priceOK?won(estimate):'—'}</b></div>
        {priceOK&&estimate>budget&&<p className="bt-danger">예산보다 {won(estimate-budget)} 많아요.</p>}
      </div>
      {before&&<button className="bt-delete" onClick={()=>warn('remove')}><Trash2 size={16}/>바구니에서 빼기</button>}
    </div>
    <footer className="bt-controls"><button className="bt-primary" disabled={!editOK} onClick={save}>{before?'변경 저장':'바구니에 담기'}<Check size={18}/></button></footer>
  </>
  const allocation=route==='assign'&&<>
    <div className="bt-scroll bt-pad" ref={scroller}>
      <h2>장보기 나누기</h2>
      <p>물건마다 살 사람을 눌러 지정해요.</p>
      <div className="bt-profiles bt-summary">{people.map((p,i)=><div key={p.name}><Face who={i}/><span>{p.name}</span><b>{won(bills[i])}</b></div>)}</div>
      {rows.length?rows.map(r=><div className="bt-job" key={r.key}>
        <span className="bt-desc"><b>{r.name}</b><small>{r.bought?'구매 완료':r.qty+'개'} · {won(cost(r))}</small></span>
        <div>{people.map((p,i)=><button key={p.name} disabled={r.owner===i} aria-label={r.name+' 담당 '+p.name}
          aria-pressed={r.owner===i} onClick={()=>{
            view(-1)
            mutate(rows.map(row=>r===row?{...r,owner:i}:row),r.name+' 담당 · '+p.name)
          }}>{p.name}</button>)}</div>
      </div>):empty}
    </div>{toast}
    <footer className="bt-controls"><button className="bt-primary" onClick={pop}>완료</button></footer>
  </>
  const finance=route==='budget'&&<>
    <div className="bt-scroll bt-pad" ref={scroller}>
      <h2>얼마까지 쓸까요?</h2>
      <div className="bt-form">
        <label>장보기 예산 (원)<input inputMode="numeric" value={limit} onChange={e=>setLimit(e.target.value)}/></label>
      </div>
      <div className="bt-increment">{[-5000,5000,10000].map(step=><button key={step} disabled={!whole(limit,99999999)||+limit+step<=0||+limit+step>99999999} onClick={()=>setLimit(String(+limit+step))}>{step>0?'+':''}{won(step)}</button>)}</div>
      <div className="bt-units">
        <div className="bt-spent"><span>이미 산 물건</span><b>{won(actual)}</b></div>
        <div className="bt-spent"><span>앞으로 살 물건</span><b>{won(expected-actual)}</b></div>
        <div className="bt-spent"><span>예상 합계</span><b>{won(expected)}</b></div>
      </div>
      <p className={expected>+limit?'bt-danger':''}>{whole(limit,99999999)?expected>+limit?'예산보다 '+won(expected-Number(limit))+' 많아요.':'예상 잔액은 '+won(Number(limit)-expected)+'이에요.':'1원부터 99,999,999원까지 숫자로 적어 주세요.'}</p>
    </div>
    <footer className="bt-controls"><button className="bt-primary" disabled={!whole(limit,99999999)} onClick={()=>{pop();mutate(rows,'예산 '+won(+limit)+'으로 변경',+limit)}}>예산 저장<Check size={18}/></button></footer>
  </>
  const roles=route==='people'&&<>
    <div className="bt-scroll bt-pad" ref={scroller}>
      <h2>가족으로 참여해 보기</h2>
      <p>한 기기에서 가족의 역할을 바꿔 보세요. 실제 가족에게 전송되지 않아요.</p>
      <div className="bt-party">{people.map((p,i)=><button key={p.name} aria-pressed={actor===i} onClick={()=>act(i)}><Face who={i}/>{p.name}</button>)}</div>
      <div style={{display:'flex',gap:8,flexWrap:'wrap'}}><FlowLink to="talk" label="가족 대화" subject="우리 집 장보기"/><FlowLink to="teamInvite" label="멤버 초대" subject="우리 집 장보기"/></div>
      <div className="bt-section"><h3>가족이 남긴 기록</h3><button onClick={()=>go('assign')}>담당 보기<ChevronRight size={15}/></button></div>
      {events.map((e,i)=><div className="bt-event" key={events.length-i}><Face who={e.who}/><div><b>{people[e.who].name}</b><p>{e.reason}</p></div></div>)}
    </div>
    <footer className="bt-controls"><button className="bt-primary" onClick={pop}>{people[actor].name} 역할로 체험하기<ArrowRight size={18}/></button></footer>
  </>
  function selectRoot(p:'main'|'cart'|'people'|'search'){
    if(route===p)return
    const start=route==='main'?scroller.current?.scrollTop||0:trail.current[0]?.offset||0
    trail.current=p==='main'?[]:[{page:'main',offset:start}]
    offset.current=p==='main'?start:0
    page(p);show('');remember(null)
  }
  useAppNav({
    visible:!warning&&['main','cart','people','search'].includes(route),
    home:['장보기','마켓','지갑'][variant],onHome:()=>selectRoot('main'),
    tabs:[
      {label:'상품 검색',icon:'search',active:route==='search',go:()=>selectRoot('search')},
      {label:variant===2?'전체 품목':'바구니',icon:variant===2?'receipt':'bag',active:route==='cart',go:()=>selectRoot('cart')},
      {label:'가족 기록',icon:'users',active:route==='people',go:()=>selectRoot('people')}
    ]
  })
  const styles=Object.fromEntries(Object.entries(themes[variant]).map(([k,v])=>['--bt-'+k,v])) as CSSProperties
  return <div className={'bt-root bt-app'+variant} style={styles}>
    <div className="bt-page" inert={!!warning} key={route}>
      {route==='main'?[receipt,market,wallet][variant]:<>
        <header className="bt-nav">
          <button aria-label="뒤로" data-qa="back" className="bt-icon" onClick={back}><ArrowLeft size={20}/></button>
          <b>{{cart:'우리 바구니',search:'물건 찾기',edit:before?'물건 수정':'물건 담기',people:'가족 공유 체험',budget:'예산 조절',assign:'가족 분담'}[route]}</b>
          <span/>
        </header>
        {({cart,search:lookup,edit:editor,people:roles,budget:finance,assign:allocation})[route]}
      </>}
    </div>
    {warning&&<div className="bt-shade" onKeyDown={e=>{if(e.key==='Escape')warn(null)}}>
      <section role="alertdialog" aria-label="변경 확인" aria-modal="true">
        <h2>{warning==='remove'?'바구니에서 뺄까요?':'수정한 내용을 버릴까요?'}</h2>
        <p>{warning==='remove'?draft.name+' '+draft.qty+'개를 목록에서 지워요.':'저장하지 않은 내용은 사라져요.'}</p>
        <button className="bt-primary" onClick={warning==='remove'?remove:pop}>{warning==='remove'?'빼기':'저장하지 않고 나가기'}</button>
        <button className="bt-secondary" autoFocus onClick={()=>warn(null)}>계속 편집</button>
      </section>
    </div>}
  </div>
}
