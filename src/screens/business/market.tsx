import {ArrowLeftRight,Box,Check,Coins,MapPinned,PackageCheck,Pencil,RefreshCw,ShieldCheck,Truck} from 'lucide-react'
import type {Props,Book} from './model'
import {meetingPlaces,money,order} from './model'
import {MapArt,Visual} from './art'

export function Sell({state,update}:Props){
 const draft=state.draft
 const edit=(next:Partial<Book>)=>update({draft:{...draft,...next}})
 return <div className="bx-form bx-sale">
  <div className="bx-sale-cover">
   <Visual kind="market" i={draft.cover}/>
   <div>
    <b>예시 표지 {draft.cover+1} / 4</b>
    <button onClick={()=>edit({cover:(draft.cover+1)%4})}><RefreshCw size={13}/>다른 표지</button>
   </div>
  </div>
  <label>책 제목<span><input maxLength={18} placeholder="예시 책 제목" value={draft.name} onChange={e=>edit({name:e.target.value})}/><Pencil size={14}/></span></label>
  <label>판매 가격<span><input inputMode="numeric" value={draft.price?draft.price.toLocaleString('ko-KR'):''} onChange={e=>edit({price:Number(e.target.value.replace(/\D/g,'').slice(0,7))})} placeholder="예시 금액"/>원</span></label>
  <div className="bx-level"><b>책 상태</b>
   <div className="bx-choices">{['최상','상','중'].map(c=><button key={c} aria-pressed={draft.condition===c} onClick={()=>edit({condition:c})}>{c}</button>)}</div>
  </div>
  <small className="bx-hint"><ShieldCheck size={14}/>예시만 넣어 보세요. 외부에 게시되지 않아요.</small>
 </div>
}
function Product({book}:{book:Book}){
 return <div className="bx-context">
  <Visual kind="market" i={book.cover}/>
  <span><small>상태 {book.condition} · 중고책</small><b>{book.name}</b><strong>{money(book.price)}</strong></span>
 </div>
}
export function Delivery({p,state,update}:Props){
 const {product,ship}=order(p,state)
 const allow=p.kind!=='book'||p.rules.shipping
 return <>
  <Product book={product}/>
  <div className="bx-method">
   <button aria-pressed={!ship} onClick={()=>update({method:0})}><MapPinned size={21}/><span><b>직거래</b><small>수수료 없음</small></span></button>
   <button aria-pressed={ship} disabled={!allow} onClick={()=>update({method:1})}><Truck size={21}/><span><b>택배</b><small>{allow?'+3,200원':'이용 불가'}</small></span></button>
  </div>
  {ship?<div className="bx-shipping">
    <Box size={42} strokeWidth={1.5}/>
    <span><b>도서 전용 안전 포장</b><small>발송 후 2~3일 소요 예상</small></span>
    <small>배송은 시연용이에요. 실제 주소는 받지 않아요.</small>
   </div>:<div className="bx-meeting">
    <div className="bx-block-label"><b>만날 장소</b><button onClick={()=>update({place:(state.place+1)%meetingPlaces.length})}><ArrowLeftRight size={13}/>장소 변경</button></div>
    <button aria-label={'직거래 위치 변경 · '+meetingPlaces[state.place]} onClick={()=>update({place:(state.place+1)%meetingPlaces.length})}>
     <MapArt place={state.place}/><b><MapPinned size={14}/>{meetingPlaces[state.place]}</b>
    </button>
   </div>}
 </>
}
export function Checkout({state,p,update,go}:Props){
 const {product,ship,delivery,discount,total}=order(p,state)
 return <div className="bx-receipt">
  <Product book={product}/>
  <button className="bx-where" onClick={()=>go('app-delivery')}>
   <PackageCheck size={17}/><span>{ship?'택배 · 안전 포장':'직거래 · '+meetingPlaces[state.place]}</span><b>변경</b>
  </button>
  <div className="bx-summary">
   <div><span>상품 금액</span><b>{money(product.price)}</b></div>
   <div><span>배송비</span><b>{delivery?money(delivery):'없음'}</b></div>
   <button aria-pressed={state.points} onClick={()=>update({points:!state.points})}>
    <Coins size={15}/><span>{state.points?'예시 포인트 적용':'1,000P 사용하기'}</span>
    {state.points&&<b>−{money(discount)}</b>}<i><Check size={12}/></i>
   </button>
   <div className="bx-total"><span>합계</span><strong>{money(total)}</strong></div>
  </div>
  <small className="bx-hint"><ShieldCheck size={14}/>시연용 주문으로 실제 결제는 없어요.</small>
 </div>
}
