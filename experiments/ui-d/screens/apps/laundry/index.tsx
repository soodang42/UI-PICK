import {FlowLink} from '../../account'
import {useAppNav} from '../../AppNav'
import {useState,type CSSProperties,type ReactNode} from 'react'
import {ArrowLeft,ArrowRight,Check,ChevronRight,Circle,CircleCheck,Clock3,House,MapPin,PackageCheck,PackageOpen,ReceiptText,Shirt,Truck,WashingMachine,Waves} from 'lucide-react'
import {MyEntry} from '../../account'
import {Clothes,Machine,Fold,Parcel} from './Objects'
import './laundry.css'

const font='Pretendard, sans-serif'
const palette=[
 {bg:'#F4FAFA',surface:'#FFFFFF',ink:'#132E35',muted:'#4D696B',accent:'#006A63',onAccent:'#FFFFFF',line:'#D8E7E8',radius:'19px',font,gap:'18px',duration:'200ms'},
 {bg:'#F9F6EE',surface:'#FFFDF8',ink:'#172940',muted:'#5D626A',accent:'#1B4269',onAccent:'#FFFFFF',line:'#D8D7CE',radius:'7px',font,gap:'15px',duration:'160ms'},
 {bg:'#17172D',surface:'#262641',ink:'#FCF9FF',muted:'#C1BFDD',accent:'#CAC2FF',onAccent:'#272054',line:'#39395E',radius:'17px',font,gap:'16px',duration:'220ms'}
]
const phases=['접수 완료','수거 완료','세탁 중','배송 중','배송 완료']
const steps=['수거 방법','주문 확인','데모 결제',...phases,'인수 확인']
export const specs=[
 {id:'sj-laundry-01',title:'보글보글',action:'문 앞에 맡길 옷 담기',layout:'민트색 세탁기와 일러스트, 당일 수거와 추천 세탁 묶음',nav:'대형 예약 버튼과 용도별 바로가기',theme:palette[0],steps:['세탁물 선택','수거 시간',...steps]},
 {id:'sj-laundry-02',title:'옷장의 가격표',action:'품목별 단가를 보며 수량 지정',layout:'동네 세탁소의 종이 가격표와 셔츠 스탬프',nav:'품목별 수량 조절과 고정 합계',theme:palette[1],steps:['품목별 단가','수량 선택',...steps]},
 {id:'sj-laundry-03',title:'저녁 수거편',action:'세탁물을 맡길 날짜부터 고르기',layout:'가로 일몰 풍경과 요일별 배송 시간표',nav:'일정 탭과 시간대별 수거편',theme:palette[2],steps:['수거 시각 선택','세탁물 선택',...steps]}
]
export function Art({v}:{v:number}){return v===0?<Machine/>:v===1?<Fold/>:<Parcel/>}
const brands=['보글보글','단정세탁','밤편']
const names=['와이셔츠','바지','재킷','이불','운동화']
const prices=[2700,5200,8200,15800,8900]
const options=['우리 집 · 성수동','회사 · 서교동','가족 집 · 망원동']
const pickup=['문 앞에 두기','경비실에 맡기기','기사님께 직접 전달']
const methods=['간편 결제','카드 •• 5839']
const days=['수','목','금','토','일','월','화']
const times=['17~19시','19~21시','21~23시']
const fmt=(n:number)=>n.toLocaleString('ko-KR')+'원'
const date=(d:number)=>'12월 '+(23+d)+'일 ('+days[d]+')'
const empty=()=>names.map(()=>0)
const total=(count:number[])=>count.reduce((a,b,i)=>a+b*prices[i],0)
const summary=(c:number[])=>c.flatMap((n,i)=>n?[names[i]+' '+n]:[]).join(' · ')
const cost=(amount:number)=>amount+(amount>=20000||amount===0?0:3000)
const hints=['선택한 수거 장소에 세탁물을 준비해 주세요.','세탁소에 도착했어요. 품목을 확인하고 있어요.','옷감에 맞춰 세탁하고 건조하고 있어요.','깨끗한 옷을 싣고 출발했어요.','수거한 곳으로 세탁물을 돌려드렸어요.']
const next=['수거 완료로 진행','세탁 시작으로 진행','배송 시작으로 진행','배송 완료로 진행','잘 받았어요']
type Phase='홈'|'세탁물 담기'|'수거 시간'|'맡기는 방법'|'주문 확인'|'내 세탁'|'진행 현황'|'수거 취소'
type Order={id:number,items:number[],day:number,slot:number,method:number,point:number,note:number,status:number}
export default function Laundry({variant:v}:{variant:number,os:'ios'|'android',slot:any}){
 const [stack,move]=useState<Phase[]>(['홈']),[items,pick]=useState<number[]>(empty),[day,setDay]=useState(0),[slot,setTime]=useState(1)
 const [point,locate]=useState(0),[note,message]=useState(0),[method,pay]=useState(0),[agree,accept]=useState(false)
 const [orders,save]=useState<Order[]>([]),[focus,select]=useState(0)
 const theme=Object.fromEntries(Object.entries(palette[v]).map(([k,x])=>['--lcu-'+k,x])) as CSSProperties
 const page=stack.at(-1)!,go=(p:Phase)=>move(a=>[...a,p]),back=()=>move(a=>a.length>1?a.slice(0,-1):a),home=()=>move(['홈'])
 const invoice=orders.find(t=>t.id===focus),open=orders.filter(t=>t.status>=0&&t.status<5),subtotal=total(items),count=items.reduce((a,b)=>a+b,0)
 const status=(n:number)=>n<0?'취소됨':n===5?'인수 완료':phases[n]
 const update=(status:number)=>save(orders.map(t=>t.id===focus?{...t,status}:t))
 const show=(id:number)=>{select(id);go('진행 현황')}
 function issue(){
  if(!agree||!subtotal)return
  const id=orders.length+1
  save([{id,items,day,slot,point,note,method,status:0},...orders]);select(id);pick(empty());accept(false);move(['홈','진행 현황'])
 }
 const nav=<div className="lcu-header"><b className="lcu-brand">{!v?<WashingMachine size={24}/>:v===1?<Shirt size={21}/>:<Waves size={24}/>}{brands[v]}</b><button data-my-record aria-label="내 세탁" onClick={()=>go('내 세탁')}><ReceiptText size={18}/>내 세탁{open.length?' '+open.length:''}</button><MyEntry/></div>
 const primary=(s:string,onClick:()=>void,off=false,qa=false)=><button data-qa={qa?'start':undefined} className="lcu-fill" onClick={onClick} disabled={off}>{s}<ArrowRight size={17}/></button>
 const secondary=(s:string,onClick:()=>void)=><button className="lcu-alt" onClick={onClick}>{s}</button>
 const row=(s:string,x:string)=><div className="lcu-row" key={s}><span>{s}</span><b>{x}</b></div>
 const [highlight,highlightItem]=useState(-1)
 const garmentOrder=names.map((_,i)=>i)
 if(page==='세탁물 담기'&&highlight>=0)garmentOrder.unshift(...garmentOrder.splice(highlight,1))
 useAppNav({
   visible:['홈','세탁물 담기','내 세탁'].includes(page),home:['세탁소','요금표','수거일'][v],onHome:home,
   tabs:[
     ...(v===1?[]:[{label:'요금표',icon:'list',active:page==='세탁물 담기',go:()=>{highlightItem(-1);move(['홈','세탁물 담기'])}}]),
     {label:'주문 내역',icon:'receipt',active:page==='내 세탁',go:()=>move(['홈','내 세탁'])}
   ],
   search:{hint:'세탁 품목, 가격 또는 주문 내역',items:[
     ...names.map((title,i)=>({title,detail:fmt(prices[i])+(items[i]?' · '+items[i]+'개 담음':''),keywords:String(prices[i]),
       go:()=>{highlightItem(i);move(['홈','세탁물 담기'])}})),
     ...orders.map(x=>({title:summary(x.items),detail:date(x.day)+' · '+status(x.status),keywords:options[x.point],go:()=>show(x.id)}))
   ]}
 })
 const rates=<div className="lcu-rates">{garmentOrder.map(i=><div className="lcu-row" key={i} style={page==='세탁물 담기'&&i===highlight?{background:'color-mix(in srgb,var(--lcu-accent) 10%,transparent)',borderRadius:12}:undefined}>
    <div className="lcu-garment"><Clothes index={i}/></div><span><b>{names[i]}</b><small>{fmt(prices[i])}</small></span>
    <div className="lcu-adjust">{[-1,0,1].map(n=>!n?<b key={n}>{items[i]}</b>:<button data-qa={v===1&&page==='홈'&&i===0&&n===1?'start':undefined} key={n} aria-label={names[i]+(n===1?' 추가':' 빼기')} disabled={items[i]+n<0||items[i]+n>9} onClick={()=>pick(items.map((q,j)=>j===i?q+n:q))}>{n===1?'+':'−'}</button>)}</div>
  </div>)}</div>
 const schedule=<><div className="lcu-dates">{days.slice(0,5).map((s,i)=><button aria-pressed={day===i} aria-label={date(i)} key={s} onClick={()=>setDay(i)}><small>{s}</small>{23+i}</button>)}</div>
 <div className="lcu-times">{times.map((s,i)=>{const full=(day+i*3)%5===0
 return <button key={s} data-qa={page==='홈'&&v===2&&i===1?'start':undefined} className="lcu-pick" disabled={full} onClick={()=>{setTime(i);go(page==='홈'?'세탁물 담기':'맡기는 방법')}}><Clock3 size={18}/><b>{s}</b><span/><small>{full?'마감':'수거 가능'}</small><ChevronRight size={16}/></button>})}</div></>
 const choose=(entries:string[],val:number,fn:(n:number)=>void)=><div>{entries.map((x,i)=><button aria-pressed={i===val} key={x} className="lcu-pick" onClick={()=>{fn(i);accept(false)}}><span>{x}</span>{i===val?<CircleCheck size={19}/>:<Circle size={19}/>}</button>)}</div>
 const details=(qty:number[],when:number,h:number,p:number,x:number,m:number)=><div className="lcu-info">
  {qty.map((n,i)=>n>0&&row(names[i]+' × '+n,fmt(prices[i]*n)))}{row('왕복 배송비',cost(total(qty))===total(qty)?'무료':'3,000원')}
  {row('합계',fmt(cost(total(qty))))}{row('수거',date(when)+' '+times[h])}{row('도착 예정',date(when+2))}{row('주소',options[p])}{row('요청',pickup[x])}{row('결제 수단',methods[m])}</div>
 const addMore=primary(count?count+'개 · '+fmt(subtotal)+' 담기':'세탁물을 추가해 주세요',()=>{accept(false);go(v===2?'맡기는 방법':'수거 시간')},!count)
 let body:ReactNode,foot:ReactNode
 if(page==='홈'&&!v){
  body=<><div className="lcu-hero"><h1>빨래는 문 앞에,<br/>여유는 내 곁에.</h1><div><Art v={0}/></div></div>
  <div className="lcu-main lcu-fresh"><div className="lcu-flex"><b><MapPin size={16}/>{options[point]}</b><small>2만 원 이상 무료 수거</small></div>{primary('세탁물 맡기기',()=>go('세탁물 담기'),false,true)}
  {open.length>0&&<button className="lcu-row" onClick={()=>show(open[0].id)}>최근 수거 · {status(open[0].status)}<ChevronRight size={16}/></button>}
  <h2 className="lcu-sub">자주 맡기는 세탁물</h2><div className="lcu-bundles">{[[3,0,0,0,0],[0,1,1,0,0],[0,0,0,1,0]].map((a,i)=><button key={i} onClick={()=>{pick(a);go('세탁물 담기')}}><Clothes index={[0,2,3][i]}/><b>{['셔츠 3장','정장 한 벌','이불 한 채'][i]}</b><small>{fmt(total(a))}</small></button>)}</div></div></>
 }else if(page==='홈'&&v===1){
  body=<div className="lcu-main lcu-catalog"><div className="lcu-cover"><span><small>CLOTHING CARE</small><h1>오늘의 세탁표</h1><p>맡길 옷을 한 벌씩 담아요.</p></span><Art v={1}/></div>{rates}<p>2만 원 미만은 왕복 배송비 3,000원이 더해져요.</p></div>
  foot=addMore
 }else if(page==='홈'){
  body=<><div className="lcu-sky"><p>12월 수거 일정</p><h1>언제 들를까요?</h1><Art v={2}/></div><div className="lcu-main lcu-pickup">{schedule}<div className="lcu-flex"><Truck size={18}/><b>배송 예정</b><span>{date(day+2)}</span></div></div></>
 }else if(page==='세탁물 담기'){
  body=<div className="lcu-main"><h1>어떤 옷을 맡길까요?</h1><p>품목별 9개까지 선택할 수 있어요.</p>{rates}<p>2만 원 미만은 왕복 배송비 3,000원이 더해져요.</p></div>
  foot=addMore
 }else if(page==='수거 시간'){
  body=<div className="lcu-main"><h1>언제 들를까요?</h1><p>12월 · 수거일에서 이틀 뒤에 배송해요.</p>{schedule}<div className="lcu-info">{row('도착 예정',date(day+2))}{row('세탁 금액',fmt(subtotal))}</div></div>
 }else if(page==='맡기는 방법'){
  body=<div className="lcu-main"><h1>어디로 갈까요?</h1><p>{date(day)}　{times[slot]} 수거</p><h2 className="lcu-sub">저장된 주소</h2>{choose(options,point,locate)}<h2 className="lcu-sub">수거 방법</h2>{choose(pickup,note,message)}</div>
  foot=primary('주문서 확인',()=>{accept(false);go('주문 확인')})
 }else if(page==='주문 확인'){
  body=<div className="lcu-main"><h2>{count}개 세탁 신청</h2>{details(items,day,slot,point,note,method)}<h2>결제 수단</h2>{choose(methods,method,pay)}
  <button className="lcu-row" role="checkbox" aria-checked={agree} onClick={()=>accept(!agree)}>{agree?<CircleCheck size={22}/>:<Circle size={22}/>}수거 요청과 결제에 동의합니다.</button></div>
  foot=<>{primary(fmt(cost(subtotal))+' 결제하기',issue,!agree)}<small className="lcu-note">주문 데모 · 실제 결제나 방문은 이루어지지 않아요.</small></>
 }else if(page==='내 세탁'){
  body=<div className="lcu-main"><h1>진행 중 {open.length}건</h1>{!orders.length?<div className="lcu-center"><PackageOpen size={47}/><h2>맡긴 세탁물이 없어요</h2></div>:orders.map(t=><button className="lcu-row" key={t.id} onClick={()=>show(t.id)}><span><b>{status(t.status)}</b><small>{date(t.day)} · {summary(t.items)}</small></span><ChevronRight size={17}/></button>)}</div>
  foot=primary('홈으로 가기',home)
 }else if(page==='진행 현황'&&invoice){
  const t=invoice,s=t.status
  body=<div className="lcu-main"><small>데모 주문　#00{t.id}</small>
  <h1>{status(s)}</h1><p>{s<0?'주문한 금액이 전액 취소됐어요.':s===5?'세탁물을 잘 받았다는 확인을 남겼어요.':hints[s]}</p>
  {s>=0&&<div className="lcu-route">{phases.map((x,i)=><div key={i} data-done={i<=s}><i>{s>=i?<Check size={14}/>:i+1}</i><small>{x}</small></div>)}</div>}
  {!s&&secondary('수거 취소',()=>go('수거 취소'))}
  {details(t.items,t.day,t.slot,t.point,t.note,t.method)}
  {s===5&&<FlowLink to="review" label="세탁 후기 남기기" subject={summary(t.items)}/>}
  <FlowLink to="support" label="이 주문에 대해 문의" subject={'세탁 #00'+t.id+' · '+summary(t.items)}/></div>
  foot=s>=0&&s<=4?<>{primary(next[s],()=>update(s+1))}<small className="lcu-note">데모 · 버튼으로 다음 과정을 확인하세요.</small></>:primary('내 세탁 보기',()=>move(['홈','내 세탁']))
 }else if(page==='수거 취소'&&invoice){
   body=<div className="lcu-main"><h1>수거 요청을 취소할까요?</h1><p>기사님이 방문하기 전에는 전액 취소할 수 있어요.</p><div className="lcu-info">{row('예약일',date(invoice.day))}{row('취소 금액',fmt(cost(total(invoice.items))))}</div></div>
   foot=<div className="lcu-actions">{secondary('주문 유지',back)}{primary('취소 확정',()=>{update(-1);back()})}</div>
 }
 return <div className={'lcu-app lcu-v'+v} style={theme}>{page==='홈'?nav:<div className="lcu-bar"><button data-qa="back" aria-label="뒤로" onClick={back}><ArrowLeft size={21}/></button><b>{page}</b><button aria-label="처음으로" onClick={home}><House size={20}/></button></div>}
 <div key={page+highlight} className="lcu-scroll">{body}</div>{foot&&<div className="lcu-foot">{foot}</div>}</div>
}
