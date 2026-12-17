import {useSyncExternalStore,type CSSProperties} from 'react'
import {Bike,Check,ChevronRight,Clock3,Heart,Minus,Plus,RotateCcw,Search,Star,X} from 'lucide-react'
import type {El,Project} from '../types'
import {categories,current,dispatch,initial,isDeliveryPlan,results,stages,subscribe,summary,won} from './deliveryModel'
import './delivery.css'

const blocks=new Set(['search-bar','list','grid','pro-products','pro-gallery','pro-chips','pro-range','pro-love',
  'pro-quantity','order-review','pro-checkout','pro-steps','accordion'])
export function isDeliveryBlock(p:Project,el?:El){
  return !!el&&el.action==='demo'&&blocks.has(el.type)&&isDeliveryPlan(p.planning)
}

function Dish({art}:{art:string}){
  return <svg viewBox="0 0 88 88" aria-hidden="true" className={'dl-dish dl-'+art}>
    <circle cx="44" cy="47" r="34" fill="#6f290f" opacity=".12"/>
    <circle cx="44" cy="44" r="34" fill="#fffdf6"/>
    {art==='pizza'?<>
      <circle cx="44" cy="44" r="29" fill="#ba5523"/>
      <circle cx="44" cy="43" r="28" fill="#ed9c41"/>
      <circle cx="44" cy="43" r="23" fill="#dc4c26"/>
      <circle cx="44" cy="43" r="21" fill="#ffda75"/>
      {[0,60,120,180,240,300].map(n=><g key={n} transform={'rotate('+n+' 44 43)'}>
        <circle cx="43" cy="29" r="5" fill="#d65334"/><path d="M48 35q8 1 6 6q-6-1-6-6" fill="#448859"/>
        <path d="M44 43l14-24" stroke="#a15723" opacity=".42" strokeWidth="1.5"/>
      </g>)}
    </>:art==='burger'?<>
      <rect x="20" y="53" width="48" height="12" rx="6" fill="#cd6c27"/>
      <rect x="19" y="50" width="50" height="11" rx="5" fill="#f5ac44"/>
      <rect x="17" y="43" width="54" height="12" rx="6" fill="#73321c"/>
      <path d="M18 42l37 11 15-11z" fill="#ffcd27"/>
      <rect x="18" y="36" width="52" height="9" rx="5" fill="#e94e30"/>
      <path d="M18 39q5-6 10 0t10 0t10 0t10 0t12 0" stroke="#64a344" strokeWidth="6" strokeLinecap="round" fill="none"/>
      <path d="M19 35c-1-25 51-25 50 0z" fill="#efa037"/>
      <path d="M33 27l2-1m5-3h2m4 5l2 1m3-4l2 1m5 4h2" stroke="#fff2b8" strokeWidth="2" strokeLinecap="round"/>
    </>:<>
      <circle cx="44" cy="44" r="28" fill="#93c454"/>
      {[0,40,80,120,160,200,240,280,320].map(n=><ellipse key={n} cx="42" cy="24" rx="6" ry="10" transform={'rotate('+n+' 44 44)'} fill={n%80?'#5b9a58':'#c4d960'}/>)}
      <path d="M34 61a20 20 0 0 0 23-30l-9 7a10 10 0 0 1-11 14z" fill="#ffefb5"/>
      {[0,1,2].map(i=><g key={i} transform={'translate('+i*8+' 0) rotate(-28 37 39)'}>
        <rect x="26" y="28" width="9" height="25" rx="2" fill="#ff865c"/><path d="M26 36l9-4m-9 15l9-4" stroke="#ffceb0" strokeWidth="2"/>
      </g>)}
      <circle cx="55" cy="57" r="6" fill="#df4828"/><circle cx="61" cy="49" r="4" fill="#fc672c"/>
    </>}
  </svg>
}

export function Delivery({p,el,live}:{p:Project;el:El;live:boolean}){
  const state=useSyncExternalStore(subscribe,()=>live?current(p.id):initial,()=>initial)
  const send=(choice:Parameters<typeof dispatch>[1])=>{if(live)dispatch(p.id,choice)}
  const {dish,total,subtotal,fee}=summary(state)
  const {stage,count}=state
  const items=results(state),type=el.type
  const style={'--dl-accent':el.style?.bg||p.design.accent,color:el.style?.color,backgroundColor:el.style?.bg,
    fontFamily:el.style?.font,fontSize:el.style?.size,borderRadius:el.style?.radius} as CSSProperties
  const summaryCard=<div className="dl-summary"><Dish art={dish.art}/><span><b>{dish.name}</b>
    <small>{dish.store} · {won(dish.price)}</small></span>
    <strong>{count}개</strong></div>
  const prices=<div className="dl-cost">
    <span>메뉴 금액 <b>{won(subtotal)}</b></span>
    <span>배달비 <b>{fee?won(fee):'무료'}</b></span>
    <strong>합계 <b>{won(total)}</b></strong>
  </div>
  const chips=<div className="dl-chips">{categories.map(category=>
    <button key={category} type="button" aria-pressed={category===state.category} onClick={()=>send({type:'category',category})}>{category}</button>
  )}</div>
  const restaurants=(limit:number)=><div className="dl-menu">
    {items.slice(0,limit).map(m=><button type="button" key={m.i} aria-pressed={m.i===state.dish&&!!count} disabled={!!stage}
      onClick={()=>send({type:'choose',index:m.i})}>
      <Dish art={m.art}/>
      <span><b>{m.name}</b><small>{m.store} <Star size={11} fill="#ffb437" color="#ffb437"/> {m.score}</small>
        <strong>{won(m.price)} · {m.time}분</strong></span>
      {m.i===state.dish&&count?<Check size={18}/>:<ChevronRight size={17}/>}
    </button>)}
    {!items.length&&<button className="dl-clear" type="button" onClick={()=>send({type:'clear'})}>
      <RotateCcw size={15}/> 조건에 맞는 메뉴가 없어요. 전체 보기
    </button>}
  </div>
  const place=<button type="button" className="dl-button" disabled={!count||!!stage} onClick={()=>send({type:'place'})}>
    {stage?stages[stage]:count?won(total)+' 주문 체험하기':'먼저 메뉴를 골라 주세요'}
  </button>
  let content
  if(type==='search-bar'){
    content=<>
      <label className="dl-find"><Search size={17}/><input aria-label={el.label} placeholder="메뉴나 가게 이름으로 검색" type="search"
        value={state.query} onChange={e=>send({type:'query',text:e.target.value})}/>
        {!!state.query&&<button type="button" aria-label="검색 지우기" onClick={()=>send({type:'clear'})}><X size={14}/></button>}</label>
      {chips}{restaurants(2)}
    </>
  }else if(type==='pro-chips')content=<>{chips}<small role="status">조건에 맞는 메뉴 {items.length}개</small></>
  else if(type==='pro-range')content=<div className="dl-chips"><button type="button" aria-pressed={state.fast} onClick={()=>send({type:'fast'})}>
    <Clock3 size={14}/> 25분 안에 도착 · {items.length}개</button></div>
  else if(type==='pro-love')content=<button type="button" className="dl-like" aria-pressed={state.likes.includes(state.dish)}
    onClick={()=>send({type:'like'})}><Heart size={16} fill={state.likes.includes(state.dish)?'currentColor':'none'}/> {dish.name} 찜 · {state.likes.length}</button>
  else if(type==='pro-quantity')content=<>
    {summaryCard}
    <div className="dl-quantity"><small>2만 원부터 무료 배달</small>
      <button type="button" aria-label="한 개 빼기" disabled={!count||!!stage} onClick={()=>send({type:'count',change:-1})}><Minus size={15}/></button>
      <b aria-live="polite">{count}</b>
      <button type="button" aria-label="한 개 더 담기" disabled={count>=9||!!stage} onClick={()=>send({type:'count',change:1})}><Plus size={15}/></button>
    </div>{prices}
  </>
  else if(type==='order-review'||type==='pro-checkout')content=<>{summaryCard}{prices}{place}<small>시연용 주문으로 실제 결제나 배달은 없어요.</small></>
  else if(type==='pro-steps')content=<>
    <div className="dl-tracking" role="status"><Bike size={25}/><b>{stages[stage]}</b>
      {stage>0&&stage<4&&<span>약 {Math.floor(dish.time*(4-stage)/3)}분 남음</span>}</div>
    <div className="dl-track">{stages.slice(1).map((s,i)=><span key={s} data-reached={i<stage}>{s}</span>)}</div>
    {stage?<button type="button" className="dl-button" onClick={()=>send({type:stage===4?'again':'advance'})}>{stage===4?'다시 체험하기':stages[stage+1]+' 단계로'}</button>:place}
  </>
  else if(type==='accordion')content=<details><summary>{dish.store} · 가게 정보</summary><small>{dish.name} · 약 {dish.time}분 · 별점 {dish.score}</small></details>
  else content=<>{restaurants(6)}<small>{stage?'주문한 메뉴는 배달을 마친 뒤 바꿀 수 있어요.':'한 번에 메뉴 한 종류를 선택할 수 있어요.'}</small></>
  return <div className="dl-wrap" style={style} data-pattern={type}>
    <strong>{el.label}</strong>{content}
  </div>
}
