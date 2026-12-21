import {BellRing,CalendarDays,CalendarX,Check,Clock,Home,MapPin,Minus,Package,PackageCheck,Plus,ShoppingBag,Ticket,Truck,Users} from 'lucide-react'
import {Hero,Line,Next,Choices,Done,type PageProps} from './Journeys'
import coast from './assets/scene3.webp'
import sea from './assets/scene0.webp'
import train from './assets/scene1.webp'
import bowl from './assets/clay1.webp'
import camera from './assets/product1.webp'
import orange from './assets/book1.webp'
import green from './assets/green1.webp'
import dog from './assets/dog0.webp'
import glass from './assets/glass6.webp'
import sky from './assets/glass7.webp'
import {Flower} from './apps/bouquet/Flower'
import {ProductArt,items} from './apps/basket/produce'
import './orders.css'

type Goods=[string,number,string,string,string,string]
const products:Record<string,Goods>={
 film:['포켓 필름 카메라',69000,camera,'실버','샴페인','블랙'],
 basket:['제주 감귤 꾸러미',12900,'fruit','소과','중과','대과'],
 bouquet:['제철 꽃다발',18900,'flower','로즈','라일락','데이지'],
 garden:['미니 화분 세트',22000,green,'기본','선물용','한정판'],
 book:['귤이 익는 집',14800,orange,'일반판','양장본','초판'],
 clay:['비취빛 찻그릇',29000,bowl,'소형','중형','대형'],
 walk:['산책 기록장',9900,dog,'크림','올리브','네이비'],
 tide:['노을빛 유리 장식',34000,glass,'소형','중형','대형'],
 vinyl:['밤바다 한정 음반',37000,sky,'블랙','퍼플','투명'],
 ramen:['공방 라멘 그릇',26000,bowl,'청자','비취','백자']
}
const visits:Record<string,string>={
 film:'카메라 픽업',rail:'열차 탑승',campus:'집중실 이용',sail:'요트 투어',book:'서점 방문',cinema:'독립 영화 상영',paddle:'패들보드 강습',court:'코트 이용',boulder:'클라이밍 입장',stage:'리허설 공간',ramen:'매장 식사',clay:'도예 수업',studio:'공방 방문',garden:'온실 투어',tide:'유리 공방',orbit:'밤하늘 관측',post:'우체국 방문'}
const places=['우리 집','사무실','가족 집']
const locality=['성수동','연남동','서교동']
const notes=['문 앞에 놓아 주세요','도착하면 알려 주세요','경비실에 맡겨 주세요','직접 받을게요']
const days=['1.6 수','1.7 목','1.8 금','1.9 토','1.10 일','1.11 월','1.12 화']
const times=['10:00','11:30','14:00','15:30','17:00','18:30']
const names=['생각과 달라요','파손되었어요','다른 물건이 왔어요']
const available=[4,0,3,2,0,4]
const won=(sum:number)=>sum.toLocaleString('ko-KR')+'원'
type Pass={day:number,hour:number,head:number}
const initial:Pass={day:2,hour:2,head:1}
const count=(n:number)=>Array.from({length:n},(_,i)=>i)
function Stepper({n,update,max,title}:{n:number,update:(x:number)=>void,max:number,title:string}){
 return <div className="jor-count"><button aria-label={title+' 줄이기'} disabled={n<=1} onClick={()=>update(n-1)}><Minus size={17}/></button><b>{n}</b><button aria-label={title+' 늘리기'} disabled={n>=max} onClick={()=>update(n+1)}><Plus size={17}/></button></div>
}
function Banner({src,v,title,tag}:{src:string,v:number,title:string,tag:string}){
 const art=src==='fruit'?<ProductArt product={items[0]}/>:src==='flower'?<Flower/>:<img alt="" src={src}/>
 return <div className={'jor-visual jor-v'+v}>
  <div className={'jor-pic'+(src===camera||['fruit','flower'].includes(src)?' jor-contain':'')}>{art}</div>
  <div className="jor-text"><small>{tag}</small><h1>{title}</h1></div>
 </div>
}
function calendar(pos:number,choose:(d:number)=>void,v:number){
 return <div className="jor-dates">{days.map((x,i)=><button key={x} aria-pressed={i===pos} onClick={()=>choose(i)}>
  <small>{x.split(' ')[1]}</small><b>{x.split(' ')[0].slice(2)}</b>{v!==1&&<i/>}
 </button>)}</div>
}
export function Orders(p:PageProps){
 const {page,v,app,brand,go,back,root,data:d,set,notify}=p
 const [name,price,pic,...choices]=products[app]??['여행 기록 엽서',7800,coast,'기본','선물용','한정판'] as Goods
 const visit=d.flowSubject||visits[app]||brand+' 방문'
 const photo=app==='film'?camera:app==='rail'?train:['sail','paddle'].includes(app)?sea:['clay','studio','ramen'].includes(app)?bowl:['book','post'].includes(app)?orange:['cinema','orbit'].includes(app)?sky:app==='tide'?glass:coast
 const total=(i:number,n:number)=>(price+i*2000)*n
 const q:number=d.ordCount??1, opt:number=d.ordOption??0, sum=total(opt,q)
 const packed:{item:number,qty:number}[]=d.ordLines??(page==='cart'?[{item:0,qty:1}]:[])
 const cartTotal=packed.reduce((a,b)=>a+total(b.item,b.qty),0)
 const basketTitle=packed.map(x=>choices[x.item]+' '+x.qty+'개').join(', ')
 const loc:number=d.ordLoc??0,note:number=d.ordNote??0,reason:number=d.ordReason??0
 const parcelName=d.ordName??(({locker:'보관 중인 소포',laundry:'세탁 완료 의류',tailor:'수선 의뢰품'} as Record<string,string>)[app]||name)
 const address=places[loc]+' · '+locality[loc]
 const slot:Pass=d.ticketDraft??initial, saved:Pass=d.ticketSaved??initial
 const dayText=(b:Pass)=>days[b.day]+' · '+times[b.hour]+' · '+b.head+'명'
 const isCancelled=!!d.ticketCancelled
 const body=(title:string,caption:string)=><Hero Icon={v===1?undefined:p.Icon} label={brand} caption={caption}>{title}</Hero>
 const goods=(label:string,pill:string)=><Banner v={v} src={pic} title={label} tag={pill}/>
 const location=<div className="j-card"><Line label={address} Icon={MapPin} go={()=>go('address')}/><Line label={notes[note]} Icon={Truck} go={()=>go('addressNote')}/></div>
 const record=(b:Pass)=><div className="j-card"><Line label="예약일" value={'2027. '+days[b.day]} Icon={CalendarDays}/><Line label="이용 시각" value={times[b.hour]} Icon={Clock}/><Line label="인원" value={b.head+'명'} Icon={Users}/></div>
 const step=(data:Partial<Pass>)=>set({ticketDraft:{...slot,...data}})
 function chooseDay(day:number){
  const h=available[slot.hour]>=slot.head?slot.hour:0
  step({day,hour:h})
 }
 function subscribe(){set({ticketWait:!d.ticketWait});notify(d.ticketWait?'알림을 취소했어요.':'빈자리 알림을 등록했어요.')}
 function selectSlot(i:number){
  step({hour:i,head:Math.min(slot.head,available[i]||4)})
  if(!available[i])go('sold')
 }
 function updateCart(lines:typeof packed){
  set({ordLines:lines})
  if(!lines.length)root('emptyCart')
 }
 function checkout(){
   const product=name+' · '+basketTitle
   set({product,sum:cartTotal,physical:true,address,addressNote:notes[note],ordName:product})
   go('checkout')
 }
 const mini=(src:string,title:string,description:string)=> <div className="jor-summary"><div>{src==='fruit'?<ProductArt product={items[0]}/>:src==='flower'?<Flower/>:<img src={src} alt=""/>}</div><span><b>{title}</b><small>{description}</small></span></div>
 switch(page){
 case 'product':
  return <>{goods(name,brand+' · 매장 추천')}<div className="jor-price"><b>{won(price)}</b><small>배송비 포함</small></div>
   <div className="j-card"><Line label="발송 예정" desc="평일 오후 2시 전 주문 시 당일 출고" Icon={Truck}/><Line label="수량 및 구성" value={choices[opt]+' · '+q+'개'} Icon={ShoppingBag} go={()=>go('stock')}/></div>
   <div className="j-note">결제와 배송은 화면에서만 진행됩니다.</div>
   <div className="j-foot"><Next go={()=>go('stock')}>옵션 고르기</Next><Next muted go={()=>go(packed.length?'cart':'emptyCart')}>장바구니 보기</Next></div></>
 case 'stock':
  return <>{mini(pic,name,brand)}<h2>어떤 구성이 좋으세요?</h2><div className="j-card">{choices.map((x,i)=><Line key={x} label={x} value={i===2?'품절':won(total(i,1))} selected={i===opt} go={()=>i===2?go('out'):set({ordOption:i})}/>)}</div>
   <div className="j-row"><b>수량</b><Stepper n={q} max={6} title="수량" update={n=>set({ordCount:n})}/></div>
   <p className="j-sub">구성별 최대 6개까지 담을 수 있어요.</p>
   <div className="j-foot"><Next go={()=>{
    const x=packed.find(t=>t.item===opt)
    const quantity=q+(x?.qty??0)
    if(quantity>6){notify('같은 구성이 이미 담겼어요. 수량을 조정해 주세요.');return}
    updateCart(x?packed.map(t=>t.item===opt?{...t,qty:quantity}:t):[...packed,{item:opt,qty:q}]);set({ordCount:1});go('cart')
   }}>{won(sum)} · 장바구니 담기</Next><Next muted go={()=>go(packed.length?'cart':'emptyCart')}>담긴 상품 확인</Next></div></>
 case 'out':
  return <Done title="잠시 품절이에요" caption={name+' · '+choices[2]+' 재입고 소식을 기다리거나 다른 구성을 골라 보세요.'} Icon={Package}>{mini(pic,name,choices[2])}
  <Next go={()=>{set({ordBell:!d.ordBell});notify(d.ordBell?'알림을 해제했어요.':'재입고 알림을 등록했어요.')}}>{d.ordBell?'재입고 알림 해제':'재입고 알림 받기'}</Next><Next muted go={()=>go('stock')}>다른 구성 보기</Next></Done>
 case 'cart':
  if(packed.length)return <>
   <Hero label={brand} Icon={ShoppingBag}>상품 {packed.reduce((s,x)=>s+x.qty,0)}개</Hero>
   {packed.map((line,i)=><div className="j-card jor-cart" key={line.item}>{mini(pic,name,choices[line.item]+' · '+won(total(line.item,line.qty)))}
   <div className="j-row"><Stepper n={line.qty} max={6} title={choices[line.item]+' 수량'} update={qty=>updateCart(packed.map((x,k)=>k===i?{...x,qty}:x))}/><button className="jor-remove" onClick={()=>updateCart(packed.filter((_,j)=>j!==i))}>삭제</button></div></div>)}
   {location}<div className="j-row"><b>결제 금액</b><strong>{won(cartTotal)}</strong></div>
   <div className="j-foot"><Next go={checkout}>주문하러 가기</Next><Next muted go={()=>go('product')}>더 담기</Next></div></>
 case 'emptyCart':
  return <Done title="장바구니가 비었어요" caption="마음에 드는 상품을 다시 담아 보세요." Icon={ShoppingBag}><Next go={()=>{set({ordLines:[]});root('product')}}>상품 찾아보기</Next></Done>
 case 'address':
  return <>{body('받을 곳을 골라 주세요','저장된 배송지만 사용합니다.')}<div className="j-card">{places.map((x,i)=><Line key={x} label={x} desc={locality[i]} Icon={i===0?Home:MapPin} selected={(d.ordTemp??loc)===i} go={()=>set({ordTemp:i})}/>)}</div>
  <div className="j-foot"><Next go={()=>{const n=d.ordTemp??loc;set({ordLoc:n,address:places[n]+' · '+locality[n],ordTemp:null});notify('배송지를 저장했어요.');back()}}>배송지 저장</Next></div></>
 case 'addressNote':
  return <>{body('어떻게 받을까요?',address)}<div className="j-card">{notes.map((n,i)=><Line key={n} label={n} selected={(d.noteTemp??note)===i} go={()=>set({noteTemp:i})}/>)}</div>
  <div className="j-foot"><Next go={()=>{const n=d.noteTemp??note;set({ordNote:n,addressNote:notes[n],noteTemp:null});notify('요청 사항을 반영했어요.');back()}}>요청 사항 저장</Next></div></>
 case 'tracking':{
  const rank=d.ordStage??1
  const route=['상품 준비','배송 중','배송 완료']
  return <>
   <Hero label="데모 운송장 · 20261221" Icon={Truck} caption={address}>{d.returnDone?'반품 수거 예정':route[rank]}</Hero>
   {mini(pic,parcelName,notes[note])}
   <div className="jor-rail">{route.map((s,k)=><div data-on={rank>=k} key={s}><i>{rank>=k?<Check size={14}/>:k+1}</i><b>{s}</b></div>)}</div>
   <div className="j-card">{route.slice(0,rank+1).map((x,i)=><Line key={x} label={x} value={['09:00','12:40','16:30'][i]} desc={['작업장 출고 준비',locality[loc]+' 배송 센터','물품 전달 완료'][i]}/>)}</div>
   <div className="j-foot">{!d.returnDone&&rank<2?<Next go={()=>set({ordStage:2})}>배송 완료로 진행</Next>:<Next go={()=>go(d.returnDone?'pickup':'returnItem')}>{d.returnDone?'수거 접수 확인':'반품 신청'}</Next>}</div></>
 }
 case 'returnItem':
  return <>{body('반품 사유를 선택해 주세요',parcelName)}<div className="j-card">{names.map((x,i)=><Line key={x} label={x} selected={i===reason} go={()=>set({ordReason:i})}/>)}</div>
  <div className="j-card"><Line label="수거 장소" value={address} Icon={MapPin}/><Line label="수거비" value={reason?'무료':'3,000원'}/></div>
  <p className="j-sub">접수 후 다음 평일에 방문합니다. 실제 수거나 환불은 발생하지 않아요.</p>
  <div className="j-foot"><Next go={()=>{set({returnDone:true,ordStage:2});root('pickup')}}>수거 접수하기</Next><Next muted go={back}>그만두기</Next></div></>
 case 'pickup':
  return <Done title="수거가 접수됐어요" caption="방문 전까지 상품을 포장해 주세요. 이 접수는 데모입니다." Icon={PackageCheck}>
   <div className="j-card"><Line label="접수 번호" value="DEMO-212"/><Line label="반품 사유" value={names[reason]}/><Line label="수거 장소" value={address}/></div>
   <Next go={()=>{set({returnDone:true,ordStage:2});root('tracking')}}>배송 내역 보기</Next><Next muted go={()=>{set({returnDone:false,ordStage:2});root('tracking');notify('반품 요청을 취소했어요.')}}>수거 요청 취소</Next>
  </Done>
 case 'date':
  return <><Banner src={photo} v={v} title={visit} tag={brand}/><div className="j-row"><h2>2027년 1월</h2><small className="j-sub">방문일 선택</small></div>{calendar(slot.day,chooseDay,v)}
   <div className="j-note">예약 가능한 7일간의 일정입니다. 실제 예약은 진행되지 않아요.</div>
   <div className="j-foot"><Next go={()=>go('slot')}>{days[slot.day]} · 시간 선택</Next><Next muted go={()=>go('bookings')}>예약 내역 보기</Next></div></>
 case 'slot':
 case 'changeBooking':{
  const change=page==='changeBooking'
  return <>{change?<Hero label="현재 예약" Icon={CalendarDays} caption={dayText(saved)}>새 일정 고르기</Hero>:<div className="j-row"><h1>{days[slot.day]}요일</h1><button className="jor-edit" onClick={()=>go('date')}>날짜 바꾸기</button></div>}
   {change&&calendar(slot.day,chooseDay,v)}
   <div className="j-row"><h2>이용 시각</h2><small className="j-sub">마감 시 빈자리 알림 가능</small></div>
   <div className="jor-times">{times.map((t,i)=><button key={t} aria-pressed={i===slot.hour} onClick={()=>selectSlot(i)}><b>{t}</b><small>{available[i]?'잔여 '+available[i]+'명':'마감'}</small></button>)}</div>
   <div className="j-row"><div><b>이용 인원</b><p className="j-sub">시간별 잔여 인원 이내</p></div><Stepper title="인원" n={slot.head} max={available[slot.hour]} update={head=>step({head})}/></div>
   <div className="j-foot">{change?<Next disabled={!available[slot.hour]||dayText(slot)===dayText(saved)} go={()=>{set({ticketSaved:slot,ticketCancelled:false,ticketFilter:0});root('pass');notify('일정을 변경했어요.')}}>변경 확정</Next>:<Next disabled={!available[slot.hour]} go={()=>go('confirmBooking')}>예약 확인</Next>}
   {change&&<Next muted go={()=>{set({ticketDraft:saved});back()}}>이전 일정 유지</Next>}</div></>
 }
 case 'sold':{
  const hour=available[slot.hour]?1:slot.hour
  return <Done Icon={CalendarX} title="이 시간은 마감됐어요" caption={days[slot.day]+'요일 '+times[hour]+' · '+visit}>
    <div className="j-card"><Line label="다른 시간" desc={times[hour+1]+' · '+available[hour+1]+'명 가능'} go={()=>{set({ticketDraft:{...slot,hour:hour+1,head:Math.min(available[hour+1],slot.head)}});go('slot')}}/></div>
    <Next go={()=>{set({waitDay:slot.day,waitHour:hour});go('waitlist')}}>빈자리 알림 받기</Next><Next muted go={()=>{step({hour:0});go('slot')}}>전체 시간 보기</Next>
   </Done>
 }
 case 'waitlist':{
  const waitingFor=days[d.waitDay??slot.day]+'요일 '+times[d.waitHour??1]
  return <>{body('빈자리가 나면 알려드려요',visit)}<div className="j-card"><Line label="알림 일정" Icon={Clock} value={waitingFor}/><Line label="필요 인원" value={slot.head+'명'} Icon={Users}/></div>
   <div className="j-note">{d.ticketWait?'빈자리 알림을 기다리는 중이에요.':'알림 신청만으로 예약되지는 않아요.'} 실제 알림은 발송하지 않습니다.</div>
   <div className="j-foot"><Next go={subscribe}>{d.ticketWait?'알림 취소':'알림 신청'}</Next><Next muted go={()=>{step({hour:0});go('date')}}>다른 일정 찾기</Next></div></>
 }
 case 'confirmBooking':{
  const timeOK=available[slot.hour]>=slot.head
  return <>{body('이대로 예약할까요?',visit)}{record(slot)}<div className="j-note">일정은 예약 내역에서 바꾸거나 취소할 수 있어요. 예약은 데모입니다.</div>
   <div className="j-foot"><Next go={()=>{if(!timeOK){go('sold');return}set({ticketSaved:slot,ticketCancelled:false,ticketFilter:0});root('pass')}}>{timeOK?'예약 확정':'마감 일정 확인'}</Next><Next muted go={()=>go('slot')}>시간 다시 선택</Next></div></>
 }
 case 'pass':
  if(isCancelled)return <Done title="취소한 예약입니다" caption="이 이용권은 사용할 수 없어요." Icon={CalendarX}><Next go={()=>root('date')}>새로 예약하기</Next></Done>
  return <>
   <div className="jor-pass"><Banner v={v} src={photo} title={visit} tag={brand}/><div className="jor-code"><b>{dayText(saved)}</b><i/><small>DEMO · 0173 · 실제 입장 불가</small></div></div>
   <div className="j-card"><Line label="일정 변경" Icon={CalendarDays} go={()=>{set({ticketDraft:saved});go('changeBooking')}}/><Line label="예약 취소" danger Icon={CalendarX} go={()=>go('cancelBooking')}/></div>
   <div className="j-foot"><Next go={()=>root('bookings')}>예약 내역</Next></div></>
 case 'bookings':
  return <><Hero label={brand} Icon={Ticket}>예약 내역</Hero><Choices items={['예정','취소']} selected={d.ticketFilter??Number(isCancelled)} change={ticketFilter=>set({ticketFilter})}/>
    {(d.ticketFilter??Number(isCancelled))===Number(isCancelled)?<>
     <div className="j-card"><Line label={visit} value={isCancelled?'취소됨':'예약 확정'} desc={dayText(saved)} go={isCancelled?undefined:()=>go('pass')}/></div>
     {!isCancelled&&<div className="j-grid"><Next muted go={()=>{set({ticketDraft:saved});go('changeBooking')}}>일정 변경</Next><Next muted go={()=>go('cancelBooking')}>예약 취소</Next></div>}
    </>:<div className="j-note">해당하는 내역이 없어요.</div>}
    {d.ticketWait&&<Line label="빈자리 알림 대기 중" Icon={BellRing} go={()=>go('waitlist')}/>}
    <div className="j-foot"><Next go={()=>{set({ticketDraft:initial,ticketFilter:null});go('date')}}>예약 일정 보기</Next></div></>
 case 'cancelBooking':
   return <><Hero label={visit} Icon={CalendarX} caption="취소 후에는 같은 자리를 다시 선택하지 못할 수 있어요.">예약을 취소할까요?</Hero>
    {record(saved)}<h2>취소 사유</h2><Choices items={['일정 변경','인원 변경','기타']} selected={d.ticketReason??0} change={ticketReason=>set({ticketReason})}/>
    <div className="j-foot"><Next go={()=>{set({ticketCancelled:true,ticketFilter:1});root('bookings');notify('예약을 취소했어요.')}} warn>취소 확정</Next>
    <Next go={()=>root('pass')} muted>예약 유지</Next></div></>
 default:return <Next go={back}>이전 화면</Next>
 }
}
