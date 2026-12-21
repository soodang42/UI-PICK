import {FlowLink} from '../../account'
import {useAppNav} from '../../AppNav'
import {useState,type CSSProperties,type ReactNode} from 'react'
import {ArrowLeft,ArrowRight,CarFront,Check,Circle,CircleCheck,CircleParking,ChevronRight,Clock3,Footprints,House,LocateFixed,MapPin,Minus,Plus,ReceiptText,SquareParking,TicketCheck,Wallet} from 'lucide-react'
import {MyEntry} from '../../account'
import {Plan,Coupe,TicketArt} from './Illustrations'
import './garage.css'
const font='Pretendard, sans-serif'
const palette=[
 {bg:'#F8FAFE',surface:'#FFFFFF',ink:'#17283C',muted:'#536579',accent:'#1554CD',onAccent:'#FFFFFF',line:'#DEE5F1',radius:'16px',font,gap:'16px',duration:'180ms'},
 {bg:'#141519',surface:'#212227',ink:'#FFFBF4',muted:'#BBBAC1',accent:'#FF9A58',onAccent:'#211F24',line:'#383A42',radius:'9px',font,gap:'14px',duration:'220ms'},
 {bg:'#F1F6EC',surface:'#FFFFFF',ink:'#153D34',muted:'#47665E',accent:'#006B53',onAccent:'#FFFFFF',line:'#D1E2D5',radius:'22px',font,gap:'18px',duration:'200ms'}
]
const steps=['이용 시간','입차 확인','주차 중','주차 연장','출차 정산','데모 결제','영수증']
export const specs=[
 {id:'sj-garage-01',title:'빈자리 지도',action:'지도에서 주차장 선택',layout:'동네 지도와 시간당 요금 마커, 하단 정보판',nav:'지도에서 후보 선택 후 상세 열기',theme:palette[0],steps:['지도 선택','구역 선택',...steps]},
 {id:'sj-garage-02',title:'차고의 밤',action:'주차장별로 빈 구역 골라 바로 입차',layout:'황혼의 자동차와 밝은 층별 자리 표시',nav:'주차장 전환과 자리 배치도',theme:palette[1],steps:['주차장 전환','주차면 선택',...steps]},
 {id:'sj-garage-03',title:'주차비 비교',action:'머무를 시간에 맞는 최저가순 정렬',layout:'이용 시간 다이얼과 비용 순위, 거리 안내',nav:'시간 증감, 비용과 거리 정렬',theme:palette[2],steps:['체류 시간 입력','요금 비교','주차면 선택',...steps]}
]
const lots=[
 {name:'연희길 공영',walk:3,rate:1400,block:[0,2,5,6,7,9,10],zone:'지하 1층',memo:'동문 진입 · 엘리베이터 옆'},
 {name:'숲길타워',walk:1,rate:1800,block:[1,2,3,4,5,7,10,11],zone:'지하 2층',memo:'북쪽 출입구 · 지하 상가 연결'},
 {name:'서쪽마당',walk:6,rate:950,block:[1,3,6],zone:'지상 1층',memo:'야외 주차장 · 후문 진입'}
]
const brands=['파킹포인트','오토베이','주차한눈']
const payment=['간편 결제','카드 •• 3206']
const fmt=(n:number)=>n.toLocaleString('ko-KR')+'원'
const hours=(minutes:number)=>[minutes>=60?Math.floor(minutes/60)+'시간':'',minutes%60?minutes%60+'분':''].filter(Boolean).join(' ')||'0분'
const stamp=(mins:number)=>String(Math.floor(mins/60)%24).padStart(2,'0')+':'+String(mins%60).padStart(2,'0')
const pos=(i:number)=>'ABC'[Math.floor(i/4)]+'0'+(i%4+1)
const slots=Array.from({length:12},(_,i)=>i)
const first=(lot:number)=>slots.find(i=>!lots[lot].block.includes(i))!
type Bill={id:number,lot:number,place:number,start:number,elapsed:number,period:number,method:number,fee:number}
type Phase='홈'|'주차장 정보'|'입차 확인'|'주차 중'|'시간 연장'|'출차 정산'|'이용 내역'|'영수증'
export function Art({v}:{v:number}){
 return v===0?<div className="grv-mapart"><Plan route={0}/><i><SquareParking size={39}/></i></div>:v===1?<Coupe/>:<TicketArt/>
}
export default function Garage({variant:v}:{variant:number,os:'ios'|'android',slot:any}){
 const [stack,move]=useState<Phase[]>(['홈']),[lot,pick]=useState(v),[place,spot]=useState(first(v)),[period,setPeriod]=useState(v===2?90:60),[distance,sort]=useState(false)
 const [active,park]=useState(false),[elapsed,tick]=useState(0),[extra,extend]=useState(30),[method,pay]=useState(0),[agree,accept]=useState(false)
 const [history,save]=useState<Bill[]>([]),[focus,select]=useState(0)
 const theme=Object.fromEntries(Object.entries(palette[v]).map(([k,x])=>['--grv-'+k,x])) as CSSProperties
 const page=stack.at(-1)!,go=(p:Phase)=>move(a=>[...a,p]),back=()=>move(a=>a.length>1?a.slice(0,-1):a),home=()=>move(['홈'])
 const site=lots[lot],ticket=history.find(t=>t.id===focus),last=history[0]
 const start=last?last.start+last.elapsed+15:1065,end=start+period
 const fee=(m:number,l=lot)=>lots[l].rate*Math.ceil(m/30)
 const charge=fee(Math.max(elapsed,period)),delta=period-elapsed
 function change(index:number){if(active)return;pick(index);spot(first(index))}
 function enter(){
  if(!agree||active||site.block.includes(place))return
  park(true);tick(0);accept(false);move(['홈','주차 중'])
 }
 function exit(){
  if(!agree||!active)return
  const id=history.length+1
  save([{id,lot,place,start,elapsed,period,method,fee:charge},...history]);select(id);park(false);accept(false);setPeriod(60);move(['홈','영수증'])
 }
 useAppNav({
   visible:['홈','이용 내역','주차 중'].includes(page),
   home:['주변 주차','내 차','요금 비교'][v],onHome:home,
   tabs:[
     {label:active?'주차 중':'주차 구역',icon:'car',active:page==='주차 중',go:()=>move(['홈',active?'주차 중':'주차장 정보'])},
     {label:'이용 내역',record:true,icon:'history',active:page==='이용 내역',go:()=>move(['홈','이용 내역'])}
   ],
   search:{hint:active?'주차 위치, 영수증 검색':'주차장, 구역, 영수증 검색',items:[
     ...(active?[{title:site.name+' · '+pos(place),detail:site.zone+' · '+stamp(end)+'까지',go:()=>move(['홈','주차 중'])}]:lots.map((l,i)=>({title:l.name,detail:l.zone+' · 도보 '+l.walk+'분 · 30분 '+fmt(l.rate),keywords:l.memo,go:()=>{if(i!==lot)change(i);move(['홈','주차장 정보'])}}))),
     ...history.map(r=>({title:'영수증 #00'+r.id+' · '+lots[r.lot].name,detail:pos(r.place)+' · '+fmt(r.fee),go:()=>{select(r.id);move(['홈','이용 내역','영수증'])}}))
   ]}
 })
 const nav=<div className="grv-header"><b className="grv-brand">{v===0?<CircleParking size={24}/>:v===1?<CarFront size={25}/>:<Wallet size={21}/>}{brands[v]}</b><MyEntry/></div>
 const primary=(s:string,onClick:()=>void,off=false,qa=false)=><button data-qa={qa?'start':undefined} className="grv-fill" onClick={onClick} disabled={off}>{s}<ArrowRight size={17}/></button>
 const secondary=(s:string,onClick:()=>void)=><button className="grv-alt" onClick={onClick}>{s}</button>
 const row=(s:string,x:string)=><div className="grv-row"><span>{s}</span><b>{x}</b></div>
 const siteTitle=<div className="grv-flex"><h2>{site.name}</h2><span className="grv-tag">{12-site.block.length}자리</span></div>
 const strip=<div className="grv-strip">{lots.map((x,i)=><button key={i} aria-pressed={lot===i} onClick={()=>change(i)}>{x.name}</button>)}</div>
 const grid=<div className="grv-spaces">{slots.map(i=><button aria-pressed={i===place} key={i} aria-label={pos(i)} disabled={site.block.includes(i)} onClick={()=>spot(i)}>{site.block.includes(i)?<CarFront size={22}/>:i===place?<><Check size={15}/>{pos(i)}</>:pos(i)}</button>)}</div>
 const duration=<div className="grv-duration"><button aria-label="30분 줄이기" disabled={period===30} onClick={()=>setPeriod(period-30)}><Minus size={21}/></button><b>{hours(period)}</b><button aria-label="30분 늘리기" disabled={period===240} onClick={()=>setPeriod(period+30)}><Plus size={21}/></button></div>
 const confirmation=(x:string)=><button onClick={()=>accept(!agree)} className="grv-row" role="checkbox" aria-checked={agree}>{agree?<CircleCheck size={23}/>:<Circle size={23}/>}{x}</button>
 const demo=<small className="grv-note">주차 데모 · 실제 위치 조회와 결제는 없어요.</small>
 const note=<div className="grv-noteBox">선택한 시간은 기본 이용료에 포함돼요. 초과 시 30분마다 {fmt(site.rate)}을 추가해요.</div>
 const reserve=()=>{accept(false);go('입차 확인')}
 const parked=<button className="grv-row" onClick={()=>go('주차 중')}><CarFront size={23}/><span><b>주차 중 · {site.name}</b><small>{site.zone} {pos(place)} · {stamp(end)}까지</small></span><ChevronRight size={18}/></button>
 let body:ReactNode,foot:ReactNode
 if(page==='홈'&&active){
  body=<div className="grv-main"><div className="grv-image"><Art v={v}/></div><h1>내 차를 주차했어요</h1>{parked}{demo}</div>
  foot=primary('주차 현황 보기',()=>go('주차 중'),false,true)
 }else if(page==='홈'&&v===0){
  body=<><div className="grv-map"><Plan route={lot}/><b><LocateFixed size={15}/>연희동 · 가상 지도</b>
  {lots.map((x,i)=><button onClick={()=>change(i)} aria-pressed={lot===i} key={i}><SquareParking size={15}/>{fmt(x.rate*2)}</button>)}
  <small>1시간 기준</small></div>
  <div className="grv-main grv-sheet">{siteTitle}<p>{site.zone} · {site.memo}</p>
   <div className="grv-stats"><span><Footprints size={18}/>도보 {site.walk}분</span><span><Clock3 size={17}/>30분 {fmt(site.rate)}</span></div>
  </div></>
  foot=primary('빈자리 보기',()=>go('주차장 정보'),false,true)
 }else if(page==='홈'&&v===1){
  body=<div className="grv-main grv-night"><div className="grv-auto"><span><small>나의 차량</small><h1>오렌지 쿠페</h1></span><Coupe/></div>
   {strip}{siteTitle}<p>{site.zone} · 30분 {fmt(site.rate)}</p>{grid}
   <div className="grv-flex"><small>선택한 자리　{pos(place)}</small><b>{fmt(fee(period))} / {hours(period)}</b></div></div>
  foot=primary('주차 시간 선택',reserve,false,true)
 }else if(page==='홈'){
   const ranked=[0,1,2].sort((a,b)=>distance?lots[a].walk-lots[b].walk:lots[a].rate-lots[b].rate)
   body=<div className="grv-main grv-comparison"><div className="grv-billHead"><h1>얼마나 머무세요?</h1><p>연희동 주차장 3곳 · 가상 요금</p><div><TicketArt/></div>{duration}</div>
   <div className="grv-order"><button aria-pressed={!distance} onClick={()=>sort(false)}>저렴한 순</button><button aria-pressed={distance} onClick={()=>sort(true)}>가까운 순</button></div>
   {ranked.map((i,j)=><button data-qa={j===0?'start':undefined} className="grv-compare" key={i} onClick={()=>{change(i);go('주차장 정보')}}><span><small>{j===0?(distance?'가장 가까워요':'가장 저렴해요'):lots[i].zone}</small><b>{lots[i].name}</b><small>도보 {lots[i].walk}분 · {12-lots[i].block.length}자리</small></span><b>{fmt(fee(period,i))}</b><ChevronRight size={16}/></button>)}</div>
 }else if(page==='주차장 정보'){
  body=<div className="grv-main">{siteTitle}<p>{site.memo}</p><div className="grv-info">{row('도보',site.walk+'분')}{row('주차 요금','30분당 '+fmt(site.rate))}</div>
   <FlowLink to="routeType" label="주차장 입구 길찾기" subject={site.name}/>
   <h2>{site.zone} · 주차면 선택</h2>{grid}<p>차량 아이콘이 없는 자리를 고를 수 있어요.</p></div>
  foot=primary(pos(place)+' 선택',reserve)
 }else if(page==='입차 확인'){
  body=<div className="grv-main"><h1>{site.name}</h1><p>{site.zone} · {pos(place)} · 오렌지 쿠페</p><h2 className="grv-sub">이용 시간</h2>{duration}
  <div className="grv-info">{row('입차',stamp(start))}{row('이용 종료',stamp(end))}{row('기본 이용료',fmt(fee(period)))}</div>{note}
  {confirmation('주차 요금과 이용 조건에 동의합니다.')}</div>
  foot=<>{primary('입차하기',enter,!agree)}{demo}</>
 }else if(page==='주차 중'){
  body=<div className="grv-main"><div className="grv-timer" style={{'--progress':Math.min(360,360*elapsed/period)+'deg'} as CSSProperties}><span><small>{delta>0?'남은 시간':delta===0?'이용 종료':'초과 시간'}</small><b>{hours(Math.abs(delta))}</b>{pos(place)}</span></div>
  {secondary('15분 지남',()=>tick(t=>t+15))}<p>데모 버튼으로 이용 시간을 넘길 수 있어요.</p>
  <div className="grv-info">{row(site.name,site.zone+' · '+pos(place))}{row('현재 시각',stamp(start+elapsed))}{row('이용 종료',stamp(end))}{row('정산 예정',fmt(charge))}</div>{note}</div>
  foot=<div className="grv-actions">{secondary('시간 연장',()=>{extend(30);go('시간 연장')})}{primary('출차하기',()=>{accept(false);go('출차 정산')})}</div>
 }else if(page==='시간 연장'){
  const next=Math.max(period,Math.ceil(elapsed/30)*30)
  body=<div className="grv-main"><h1>얼마 더 머무세요?</h1><p>{delta<0?'초과 이용료를 포함해 현재 정산액에서 연장해요.':stamp(end)+'부터 연장해요.'}</p>
   {[30,60,90].map(n=><button key={n} className="grv-pick" aria-pressed={extra===n} onClick={()=>extend(n)}><b>{hours(n)} 연장</b><span/><b>+{fmt(fee(n))}</b></button>)}
   <div className="grv-info">{row('종료 예정',stamp(start+next+extra))}{row('기존 요금',fmt(charge))}{row('연장 후 합계',fmt(fee(next+extra)))}</div></div>
  foot=primary('연장 확정',()=>{setPeriod(next+extra);back()})
 }else if(page==='출차 정산'){
  body=<div className="grv-main"><h1>{fmt(charge)}</h1><p>{site.name} · {pos(place)}</p>
   <div className="grv-info">{row('이용 시간',stamp(start)+' – '+stamp(start+elapsed))}{row('기본·연장 요금',fmt(fee(period)))}{row('초과 요금',fmt(charge-fee(period)))}</div>
   <h2>결제 수단</h2>{payment.map((x,i)=><button key={x} className="grv-pick" aria-pressed={method===i} onClick={()=>{pay(i);accept(false)}}><span>{x}</span>{method===i?<CircleCheck size={19}/>:<Circle size={19}/>}</button>)}
   {confirmation('정산 금액과 결제에 동의합니다.')}</div>
  foot=<>{primary('결제 후 출차',exit,!agree)}{demo}</>
 }else if(page==='이용 내역'){
  body=<div className="grv-main"><h1>주차 기록</h1>{active&&parked}
   {!active&&!history.length&&<div className="grv-center"><ReceiptText size={44}/><h2>아직 주차 기록이 없어요</h2></div>}
   {history.map(r=><button className="grv-row" key={r.id} onClick={()=>{select(r.id);go('영수증')}}><span><b>{lots[r.lot].name} · {pos(r.place)}</b><small>{stamp(r.start)} – {stamp(r.start+r.elapsed)} · 출차 완료</small></span>{fmt(r.fee)}<ChevronRight size={16}/></button>)}</div>
  foot=primary('홈으로',home)
 }else if(page==='영수증'&&ticket){
   const b=ticket
   body=<div className="grv-main"><div className="grv-center"><TicketCheck size={44}/><h1>출차 완료</h1><p>데모 정산 · #00{b.id}</p></div>
    <div className="grv-info">{row(lots[b.lot].name,pos(b.place))}{row('입차',stamp(b.start))}{row('출차',stamp(b.start+b.elapsed))}{row('기본·연장',hours(b.period))}{row('추가 시간',hours(Math.max(0,b.elapsed-b.period)))}{row(payment[b.method],fmt(b.fee))}</div>{demo}
    <FlowLink to="support" label="정산 내역 문의" subject={lots[b.lot].name+' · #00'+b.id+' · '+fmt(b.fee)}/></div>
   foot=primary('기록 확인',()=>move(['홈','이용 내역']))
 }
 return <div className={'grv-app grv-v'+v} style={theme}>{page==='홈'?nav:<div className="grv-bar"><button data-qa="back" aria-label="뒤로" onClick={back}><ArrowLeft size={21}/></button><b>{page}</b><button aria-label="처음으로" onClick={home}><House size={20}/></button></div>}
 <div key={page} className="grv-scroll">{body}</div>{foot&&<div className="grv-foot">{foot}</div>}</div>
}
