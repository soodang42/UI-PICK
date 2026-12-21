import {Bike,Check,CheckCircle2,ChevronRight,Clock,House,MapPin,Minus,Plus,ReceiptText,ShoppingBag,Soup,Store,Trash2} from 'lucide-react'
import {Choices,Done,Hero,Line,Next,type PageProps} from './Journeys'
import {Bowl,Shop,outlets} from './apps/ramen/art'
import './delivery.css'

type Dish={kind:number,soft:number,extra:number[],qty:number}
type Cart={shop:number,items:Dish[]}
type Order=Cart&{id:number,how:number,loc:number,note:number,status:number,claim?:string}
const rates=[11000,12000,10500]
const times=[24,31,19]
const fees=[1900,1000,2700]
const branches=['모퉁이 면옥','하루라멘','저녁식당']
const labels=['차슈 2장','반숙 달걀','한입 교자 3개']
const notes=['문 앞에 놓기','도착 시 알려주기','직접 받기']
const prices=[2000,1000,3500]
const firm=['보통','단단하게','부드럽게']
const addrs=['우리 집 · 물결동','회사 · 새봄동','학교 · 청운동']
const stage=['접수','준비 중','배달 중','전달 완료','취소됨']
const routes=['ticketFood','preparing','rider','delivered']
const name=(i:number)=>outlets[i].menu+' 라멘'
const fmt=(n:number)=>n.toLocaleString('ko-KR')+'원'
const detail=(a:Dish)=>[firm[a.soft],...a.extra.map(i=>labels[i])].join(' · ')
const amount=(a:Dish)=>a.qty*(rates[a.kind]+a.extra.reduce((s,i)=>s+prices[i],0))
const subtotal=(a:Cart)=>a.items.reduce((s,x)=>s+amount(x),0)
const total=(a:Order)=>subtotal(a)+(a.how?0:fees[a.shop])
const size=(a:Cart)=>a.items.reduce((s,x)=>s+x.qty,0)
const sample=(i:number):Dish=>({kind:i,soft:0,extra:[],qty:1})
const example=(i:number):Order=>({id:10,shop:i,items:[sample(i)],how:0,loc:0,note:0,status:3})
const shopName=(i:number)=>branches[i]+' · '+outlets[i].name
function Counter({qty,change}:{qty:number,change:(n:number)=>void}){
 return <div className="jde-count"><button disabled={qty<=1} onClick={()=>change(qty-1)} aria-label="수량 줄이기"><Minus size={16}/></button><b>{qty}</b><button disabled={qty>=9} onClick={()=>change(qty+1)} aria-label="수량 늘리기"><Plus size={16}/></button></div>
}
function Rider({collect=false}:{collect?:boolean}){
 return <svg width="100%" viewBox="0 0 330 164" role="img" aria-label={collect?'음식점 포장':'배달 차량 이동'}>
 <rect width={330} height={164} fill="#E9F0DC" rx="20"/>
 <path d="M0 0H93Q35 59 69 164H22Q-16 86 48 0Z" fill="#ABDAEC"/>
 {[0,1,2].map(j=><g transform={'translate('+(92+j*78)+' 11)'} key={j}>
 <rect width="68" height="57" rx="6" fill="#D8DDC9"/>
 <path d="M7 6H33V33H7ZM38 6H61V33H38ZM7 39H61V49H7Z" fill="#C8CAB5"/>
 <rect y="70" x="7" width="49" height="72" fill="#D7DFC4" rx="7"/></g>)}
 <path d="M0 84H330M149 0V164M263 0V164" stroke="white" strokeWidth="14"/>
 <path d="M39 83H262V119" stroke="#086254" strokeWidth={5} strokeDasharray="6 4" fill="none"/>
 <g transform="translate(6 25)"><Shop idx={1}/></g>
 {!collect&&<g transform="translate(169 69)" strokeLinecap="round">
 {[-16,16].map(x=><circle key={x} cx={x} cy="13" r="9" fill="#FFF9EA" stroke="#202A3D" strokeWidth="5"/>)}
 <path d="M-16 11Q-8 -15 5 -5L16 11Z" fill="#F6653D"/><rect x="-27" y="-25" width="20" height="24" fill="#067A69" rx="4"/>
 <circle cx="2" cy="-25" r="9" fill="#FDDEBD"/><path d="M-8 -25Q-5 -44 12 -29L11 -25Z" fill="#F2823C"/><path d="M-3 -16L-7 -5L-1 -2M-2 -17L6 -10H15" fill="none" stroke="#134347" strokeWidth="6"/>
 </g>}
 <circle cx="263" cy="118" r="13" fill="#B34925" stroke="white" strokeWidth="4"/>
 </svg>
}
export function Delivery({v,page,go,root,back,close,notify,data:d,set}:PageProps){
 const sort:number=d.mealSort??0,shop:number=d.mealShop??v
 const sorted=[0,1,2].sort((a,b)=>sort===1?times[a]-times[b]:sort===2?fees[a]-fees[b]:((a-v+3)%3)-((b-v+3)%3))
 const cart:Cart=d.mealCart??{shop,items:['foodOrder','basketFood'].includes(page)?[sample(shop)]:[]}
 const dish:Dish=d.mealLine??sample(shop)
 const orders:Order[]=d.mealOrders??[example(v)]
 const selected:Order=orders.find(x=>x.id===d.mealTarget)??example(shop)
 const delivery:Order={...cart,id:(orders[0]?.id??10)+1,how:d.mealHow??0,note:d.mealNote??0,loc:d.mealAddress??0,status:0}
 const count=size(cart)
 const extra=dish.extra
 const index:number=d.mealEdit??-1
 const different=!!count&&shop!==cart.shop
 const active=orders.find(x=>x.status<3)
 const itemDesc=(o:Order)=>o.items.map(q=>name(q.kind)+' × '+q.qty).join(', ')
 const selectedItem:number=d.mealAbsent??0, reason:number=d.mealReason??0
 function change(q:Partial<Dish>){set({mealLine:{...dish,...q},mealReplace:false})}
 function target(o:Order,path:string){set({mealTarget:o.id,mealAbsent:0,mealReason:0,mealReplace:false});go(path)}
 function choose(i:number){set({mealShop:i,mealReplace:false,mealEdit:-1,mealLine:sample(i)});go('restaurant')}
 function begin(x:Dish,edit=-1){set({mealLine:x,mealShop:edit>=0?cart.shop:shop,mealEdit:edit,mealReplace:false});go('menu')}
 function save(){
   if(different&&!d.mealReplace){set({mealReplace:true});return}
   const items=different?[dish]:index>=0?cart.items.map((x,i)=>i===index?dish:x):[...cart.items,dish]
   set({mealCart:{shop,items},mealEdit:-1,mealReplace:false});root('basketFood')
 }
 function update(i:number,qty:number){set({mealCart:{...cart,items:qty===0?cart.items.filter((_,j)=>i!==j):cart.items.map((x,j)=>i===j?{...x,qty}:x)}})}
 function checkout(){if(!count||active)return;set({mealOrders:[delivery,...orders],mealTarget:delivery.id,mealCart:{shop,items:[]},mealReason:0,mealAbsent:0,mealCancel:false});root('ticketFood')}
 function advance(status:number,claim?:string){
  const o={...selected,status,...(claim!==undefined?{claim}:{})}
  set({mealOrders:[o,...orders.filter(x=>x.id!==o.id)],mealTarget:o.id,mealCancel:false})
  root(routes[status]??'pastFood')
 }
 function repeat(){
  if(count&&!d.mealReplace){set({mealReplace:true});return}
  set({mealCart:{shop:selected.shop,items:selected.items},mealShop:selected.shop,mealHow:selected.how,mealNote:selected.note,mealAddress:selected.loc,mealEdit:-1,mealReplace:false});root('basketFood')
 }
 const row=(label:string,value:string)=><div className="jde-line"><span>{label}</span><b>{value}</b></div>
 const tiny=(idx:number)=><span className="jde-tiny"><Bowl idx={idx}/></span>
 const note=<div className="j-note">데모 주문이에요. 결제, 음식 준비, 실제 배송은 이루어지지 않아요.</div>
 const orderCard=(a:Order)=><div className="j-card jde-receipt"><h3>{shopName(a.shop)}</h3>{a.items.map((x,i)=><div key={i}>{row(name(x.kind)+' × '+x.qty,fmt(amount(x)))}<small className="j-sub">{detail(x)}</small></div>)}{row(a.how?'포장':'배달비',a.how?'무료':fmt(fees[a.shop]))}{row('예상 금액',fmt(total(a)))}</div>
 const details=(a:Order)=><div className="j-card"><Line label={a.how?'방문 포장':addrs[a.loc]} desc={a.how?outlets[a.shop].address:notes[a.note]} Icon={a.how?Store:House} value={a.how?'약 15분':times[a.shop]+'분 예상'}/></div>
 const cartBtn=<Next go={()=>{set({mealCart:cart});go('basketFood')}} muted>장바구니 보기 · {count}개</Next>
 const sorting=<Choices items={['추천순','가까운 순','배달비순']} selected={sort} change={mealSort=>set({mealSort})}/>
 const status=(a:Order)=>a.status===3&&a.how?'포장 수령':stage[a.status]
 function listEntry(i:number,show=false){
   const c=outlets[i]
   return <button className={'jde-cafe'+(show?' jde-lead':'')} key={i} onClick={()=>choose(i)}>
    <div style={{background:c.pale}}>{show?<Bowl idx={i}/>:<Shop idx={i}/>}</div>
    <span><small>★ {['4.9','4.8','4.7'][i]} · {times[i]}분</small><b>{branches[i]}</b><small>{c.name} · 배달 {fmt(fees[i])}</small></span><ChevronRight size={18}/></button>
 }
 switch(page){
  case 'eat':{
    const quick=<div className="j-row"><h1>오늘은 라멘</h1><button className="jde-pill" onClick={()=>go('pastFood')}><ReceiptText size={16}/>주문 내역</button></div>
    return <>{v===0?<>{quick}{sorting}{sorted.map((i,n)=>listEntry(i,!n))}</>:v===1?<>{quick}<p className="j-sub">우리 동네 라멘집 3곳을 모았어요.</p>{sorting}<div className="j-card">{sorted.map(i=>listEntry(i))}</div></>:<>{listEntry(sorted[0],true)}{quick}{sorting}{sorted.slice(1).map(i=>listEntry(i))}</>}
     {active&&<div className="j-card"><Line label={status(active)} desc={itemDesc(active)} go={()=>target(active,routes[active.status])}/></div>}{cartBtn}</>
  }
  case 'restaurant':{
   const menu=[shop,(shop+1)%3,(shop+2)%3]
   return <><div className="jde-menuhead"><Shop idx={shop}/><div><h1>{branches[shop]}</h1><p className="j-sub">{outlets[shop].name} · 배달 {times[shop]}분</p></div></div>
    <div className="j-row"><h2>한 그릇 메뉴</h2><button className="jde-pill" onClick={()=>go('eat')}>다른 가게</button></div>
    <div className="jde-menu">{menu.map(i=><button key={i} onClick={()=>begin(sample(i))}>{tiny(i)}<span><b>{name(i)}</b><small>{['뽀얀 사골 육수','매콤한 된장 육수','맑은 간장 육수'][i]}</small><strong>{fmt(rates[i])}</strong></span><Plus size={18}/></button>)}</div>
    <div className="j-foot">{cartBtn}</div></>
  }
  case 'menu':
    return <><div className="jde-meal" style={{background:outlets[dish.kind].pale}}><Bowl idx={dish.kind}/></div>
     <div className="j-row"><h1>{name(dish.kind)}</h1><b>{fmt(rates[dish.kind])}</b></div>
     <h2>면 익힘</h2><Choices items={firm} selected={dish.soft} change={soft=>change({soft})}/>
     <h2>더 담을까요?</h2><div className="j-card">{labels.map((x,i)=><Line key={x} label={x} value={'+'+fmt(prices[i])} selected={extra.includes(i)} go={()=>change({extra:extra.includes(i)?extra.filter(n=>n!==i):[...extra,i]})}/>)}</div>
     <div className="j-row"><h3>수량</h3><Counter qty={dish.qty} change={qty=>change({qty})}/></div>
     {different&&d.mealReplace&&<div className="j-note">다른 가게 음식이 담겨 있어요. 장바구니를 비우고 바꿀까요?</div>}
     <div className="j-foot"><Next go={save}>{different&&d.mealReplace?'기존 메뉴 비우고 담기':fmt(amount(dish))+(index<0?' 담기':' 변경')}</Next>
     {different&&d.mealReplace&&<Next muted go={back}>그대로 두기</Next>}</div></>
  case 'basketFood':
   if(!count)return <Done title="장바구니가 비었어요" caption="뜨끈한 한 그릇을 골라 보세요." Icon={ShoppingBag}><Next go={()=>root('eat')}>가게 둘러보기</Next></Done>
   return <><h1>{branches[cart.shop]}</h1>
    {cart.items.map((x,i)=><div key={i} className="j-card jde-basket">
      <button onClick={()=>begin(x,i)}>{tiny(x.kind)}<span><b>{name(x.kind)}</b><small>{detail(x)}</small></span><ChevronRight size={17}/></button>
      <div className="j-row"><Counter qty={x.qty} change={n=>update(i,n)}/><b>{fmt(amount(x))}</b><button aria-label={name(x.kind)+' 삭제'} onClick={()=>update(i,0)}><Trash2 size={18}/></button></div></div>)}
    <Next muted go={()=>{set({mealCart:cart});choose(cart.shop)}}>다른 메뉴 더 담기</Next>
    <div className="j-foot">{row('메뉴 금액',fmt(subtotal(cart)))}<Next go={()=>{set({mealCart:cart});go('foodOrder')}}>배달과 포장 선택</Next></div></>
  case 'foodOrder':
   if(!count)return <Done Icon={ShoppingBag} title="담긴 음식이 없어요" caption="메뉴를 고른 후 주문해 주세요."><Next go={()=>root('eat')}>가게 보기</Next></Done>
   return <><h1>어떻게 받으세요?</h1><Choices items={['배달','포장']} selected={delivery.how} change={mealHow=>set({mealHow})}/>
   {delivery.how?details(delivery):<><h2>저장된 주소</h2><Choices items={['집','회사','학교']} selected={delivery.loc} change={mealAddress=>set({mealAddress})}/><p className="j-sub">{addrs[delivery.loc]}</p>
    <div className="j-card">{notes.map((x,i)=><Line key={x} label={x} selected={delivery.note===i} go={()=>set({mealNote:i})}/>)}</div></>}
   {orderCard(delivery)}{note}
   <div className="j-foot">{active?<Next go={()=>target(active,routes[active.status])}>받기 전 주문 확인</Next>:<Next go={checkout}>데모 주문하기</Next>}</div></>
  case 'ticketFood':
  case 'preparing':
  case 'rider':{
   const step=routes.indexOf(page),self=!!selected.how
   const next=step===1&&self?3:step+1
   const headline=['주문을 받았어요','한 그릇을 준비하고 있어요','거의 다 왔어요'][step]
   const cta=['조리 시작으로 진행',self?'포장 수령 완료':'배달 시작으로 진행','도착 확인'][step]
   return <>{step===2?<Rider/>:<Hero label={'데모 주문 #'+selected.id} Icon={step?Soup:CheckCircle2} caption={shopName(selected.shop)}>{headline}</Hero>}
    {step===2&&<h1>{headline}</h1>}<div className="jde-track">{stage.slice(0,4).map((x,i)=>self&&i===2?null:<div data-on={i<=step} key={i}><i>{i<=step?<Check size={15}/>:i+1}</i><small>{i===3&&self?'포장 수령':x}</small></div>)}</div>
    {details(selected)}{orderCard(selected)}
    <div className="j-foot">{step===0&&d.mealCancel?<><p>접수한 주문을 취소할까요?</p><Next warn go={()=>advance(4)}>취소 확정</Next><Next muted go={()=>set({mealCancel:false})}>주문 유지</Next></>:<>
    <Next go={()=>advance(next)}>{cta}</Next>{step===0&&<Next muted go={()=>set({mealCancel:true})}>주문 취소</Next>}</>}</div></>
  }
  case 'delivered':
   return <><Hero Icon={selected.how?ShoppingBag:House} label={'데모 주문 #'+selected.id} caption={selected.how?'매장에서 직접 받았어요.':addrs[selected.loc]+' · '+notes[selected.note]}>{selected.how?'포장을 받았어요':'배달이 도착했어요'}</Hero>
   {orderCard(selected)}{selected.claim&&<div className="j-note">문의 접수 · {selected.claim}</div>}
   <div className="j-foot"><Next go={()=>root('pastFood')}>지난 주문 보기</Next>{!selected.claim&&<Next muted go={()=>go('missing')}>메뉴 누락 문의</Next>}</div></>
  case 'missing':{
   const parts=selected.items.flatMap(x=>[name(x.kind),...x.extra.map(i=>labels[i])]),why=['받지 못했어요','다른 메뉴가 왔어요','수량이 적어요']
   return <><h1>무엇이 빠졌나요?</h1><div className="j-card">{parts.map((x,i)=><Line key={i} label={x} selected={i===selectedItem} go={()=>set({mealAbsent:i})}/>)}</div>
    <h2>어떤 문제가 있었나요?</h2><Choices items={why} selected={reason} change={mealReason=>set({mealReason})}/>
    <div className="j-note">데모에서만 접수합니다. 가게로 내용이 전송되지 않아요.</div>
    <div className="j-foot"><Next go={()=>{advance(3,(parts[selectedItem]??parts[0])+' · '+why[reason]);notify('누락 문의를 기록했어요.')}}>문의 접수</Next><Next muted go={back}>그만두기</Next></div></>
  }
  case 'pastFood':
    return <><div className="j-row"><h1>주문 기록</h1><span>{orders.length}건</span></div>
    {orders.map(a=><div className="j-card jde-history" key={a.id}><div className="jde-historyTop">{tiny(a.shop)}<span><small>{status(a)} · #{a.id}</small><b>{branches[a.shop]}</b><small>{itemDesc(a)}</small></span></div>
    {a.status>=3?<div className="j-grid">{a.status===3&&<Next muted go={()=>target(a,'delivered')}>상세 보기</Next>}<Next muted go={()=>target(a,'orderAgain')}>다시 주문</Next></div>:<Next muted go={()=>target(a,routes[a.status])}>진행 상황</Next>}</div>)}
    <div className="j-foot"><Next go={()=>root('eat')}>가게 둘러보기</Next></div></>
  case 'orderAgain':
    return <><h1>같은 메뉴를 담을까요?</h1><p className="j-sub">이전 옵션과 수량까지 그대로 담겨요.</p>{orderCard(selected)}
    {!!count&&d.mealReplace&&<div className="j-note">지금 담긴 메뉴가 있어요. 이전 주문으로 바꿀까요?</div>}
    <div className="j-foot"><Next go={repeat}>{count&&d.mealReplace?'장바구니 바꾸기':'장바구니 담기'}</Next><Next muted go={back}>돌아가기</Next></div></>
  default:return <Next go={close}>화면 닫기</Next>
 }
}
