import {Check,Heart,Minus,Plus,Clock3,MapPin,Star,ArrowRight,RotateCcw} from 'lucide-react'
import {Food,RoadMap} from './Graphics'
import {currency,products,replace,stores,toggle} from './state'
import type {Story} from './state'
type Props=Story&{v:number;title:string;kind:string}

export function Local({kind,title,s,set,place,count,cost,total,fee,v}:Props){
  const select=(i:number)=>set({place:i})
  const heading=<strong className="mo-title">{title}</strong>
  if(kind==='map'){
    const map=<RoadMap active={s.place} choose={select}/>
    const picks=<div className="mo-picks">{stores.map(({name,distance,signature},i)=>
      <button key={name} aria-pressed={s.place===i} onClick={()=>select(i)}><Food i={i}/><span><b>{name}</b>
        {v!==2&&<small>{signature}</small>}</span><small>{distance}</small></button>)}</div>
    return <>{v!==1&&map}<div className="mo-line">{heading}<small>가까운 순 · 3곳</small></div>{v===1&&<div key={s.place} className="mo-feature"><Food i={s.place}/>
      <div><small>{place.distance} · {place.street}</small><b>{place.name}</b><span>{place.signature}</span></div></div>}
      {v===1?map:picks}{v===1&&<div className="mo-dots">{stores.map(({name},i)=><button key={i} aria-pressed={i===s.place} onClick={()=>select(i)}>{name}</button>)}</div>}</>
  }
  if(kind==='place'){
    const favorite=s.favorites.includes(s.place)
    const details=<div className="mo-details">
      <span><Clock3 size={16}/><b>{place.opening}</b></span>
      <span><MapPin size={16}/><b>{place.street} · {place.distance}</b></span></div>
    return <><div className="mo-display"><Food i={s.place}/>{v===1&&<span>LOCAL<br/>BAKERY</span>}
      <button aria-label="즐겨찾기" aria-pressed={favorite} onClick={()=>set({favorites:toggle(s.favorites,s.place)})}><Heart size={17} fill={favorite?'currentColor':'none'}/></button></div>
      <div className="mo-line"><b className="mo-big">{place.name}</b><span className="mo-rating"><Star size={14} fill="#ffbc32" color="#ffbc32"/> 4.{9-s.place}</span></div>
      {v===2&&details}<section>{heading}<p>{place.description}</p></section>{v!==2&&details}
    </>
  }
  const stepper=(i:number)=>{
    const n=s.quantity[i]
    const change=(d:number)=>set({quantity:replace(s.quantity,i,n+d)})
    return <div className="mo-stepper"><button disabled={!n} aria-label={products[i].title+' 빼기'} onClick={()=>change(-1)}><Minus size={13}/></button>
      <b>{n}</b><button disabled={n>=20} aria-label={products[i].title+' 담기'} onClick={()=>change(1)}><Plus size={13}/></button></div>
  }
  const items=<div className="mo-items">{products.map(({title:name,detail,price},i)=>
    <div key={name}><Food i={i}/><div><b>{name}</b>{kind==='menu'&&v!==2&&<small>{detail}</small>}<em>{currency(price)}</em></div>{stepper(i)}</div>)}</div>
  if(kind==='menu')return <><div className="mo-line">{heading}<small>{place.name}</small></div>{items}
    <div className="mo-sum"><ShoppingLabel n={count}/><b>{currency(cost)}</b></div></>
  if(kind==='cart'){
    const sum=<div className="mo-bill"><div className="mo-line"><span>메뉴 {count}개</span><span>{currency(cost)}</span></div>
      <div className="mo-line"><span>{s.pickup?'방문 포장':'배달비'}</span><span>{currency(fee)}</span></div>
      <div className="mo-line"><b>예상 금액</b><b>{currency(total)}</b></div></div>
    const method=<div className="mo-line">{heading}<div className="mo-tabs">{['배달','포장'].map((name,i)=><button key={name} aria-pressed={s.pickup===!!i} onClick={()=>set({pickup:!!i})}>{name}</button>)}</div></div>
    return <>{v===2&&sum}{v!==1&&method}{items}{v===1&&method}{v!==2&&sum}<small className="mo-center">체험용 주문으로 실제 결제되지 않아요.</small></>
  }
  const steps=['주문 접수','메뉴 준비',s.pickup?'포장 완료':'배달 중','수령 완료']
  const bar=<div className="mo-trackbar">{steps.map((step,i)=><button key={step} aria-pressed={s.stage>=i} onClick={()=>set({stage:i})}>
    <span>{s.stage>=i?<Check size={14}/>:i+1}</span><b>{step}</b></button>)}</div>
  const status=<div className="mo-line"><div><small>{place.name} · {s.pickup?'포장':'배달'} 체험</small><b key={s.stage} className="mo-big">{s.stage===0?title:['','열심히 만들고 있어요',s.pickup?'포장을 마쳤어요':'곧 도착해요','맛있게 드세요!'][s.stage]}</b></div></div>
  const advance=<button className="mo-secondary" onClick={()=>set({stage:(s.stage+1)%4})}>{s.stage===3?<>다시 체험하기<RotateCcw size={14}/></>:<>다음 상태 보기 <ArrowRight size={14}/></>}</button>
  return <>{v!==0&&status}{v===1?<div className="mo-pack"><Food i={Math.max(0,s.quantity.findIndex(q=>q>0))}/><b>{steps[s.stage]}</b></div>:
    <RoadMap active={s.place} progress={s.stage}/>}{v===0&&status}{bar}{advance}</>
}
function ShoppingLabel({n}:{n:number}){return <span>담은 메뉴 · {n}개</span>}
