import {FlowLink} from '../../account'
import {useAppNav} from '../../AppNav'
import {useState,type CSSProperties,type ReactNode} from 'react'
import {ArrowLeft,ArrowRight,CheckCircle2,Circle,ChevronRight,Flower2,House,MapPin,PackageOpen,Truck,X} from 'lucide-react'
import {MyEntry} from '../../account'
import {Flower} from './Flower'
import './flowers.css'
const font='Pretendard, sans-serif'
const themes=[
 {bg:'#FFF7EF',surface:'#FFFDF9',ink:'#362729',muted:'#775C5F',accent:'#A23843',onAccent:'#FFFFFF',line:'#EADAD6',radius:'34px',font,gap:'17px',duration:'240ms'},
 {bg:'#F6F7F0',surface:'#FFFFFF',ink:'#15382C',muted:'#52685D',accent:'#185C43',onAccent:'#FFFFFF',line:'#D8E1D5',radius:'10px',font,gap:'14px',duration:'170ms'},
 {bg:'#FCFAFF',surface:'#FFFFFF',ink:'#342646',muted:'#6A607C',accent:'#6843A0',onAccent:'#FFFFFF',line:'#E3DBF1',radius:'17px',font,gap:'16px',duration:'210ms'}]
const steps=['꽃 구성과 크기','배송 간격과 날짜','주소 선택','주문·데모 결제','배송 관리','다음 회차 건너뛰기']
export const specs=[
 {id:'sj-bouquet-01',title:'꽃 한 아름',action:'이달의 꽃다발을 고르고 정기 배송 시작',nav:'꽃다발 넘기기와 구독 버튼',layout:'꽃다발 중심의 여백이 넉넉한 화보',theme:themes[0],steps},
 {id:'sj-bouquet-02',title:'꽃시장',action:'꽃송이 목록에서 어울리는 구성 고르기',nav:'계열별 필터와 상품 목록',layout:'품종별 견본과 꽃말, 가격을 담은 목록',theme:themes[1],steps},
 {id:'sj-bouquet-03',title:'꽃 달력',action:'배송받을 수요일부터 지정하기',nav:'달력 직접 선택과 하단 옵션',layout:'식물 세밀화와 배송일 달력',theme:themes[2],steps:['첫 배송일 선택',...steps]}]
const flowers=[
 {name:'살구빛 장미',trait:'은은한 향과 겹겹이 핀 꽃잎',price:18900,tint:'#FCE1DF'},
 {name:'햇살 금잔화',trait:'창가를 환하게 밝히는 노란 빛',price:16900,tint:'#F8EAC6'},
 {name:'보랏빛 리시안셔스',trait:'차분하고 부드러운 보라색',price:20900,tint:'#ECE1FB'},
 {name:'우윳빛 마거리트',trait:'작은 꽃다발에 담은 순백의 봄',price:17900,tint:'#E6EAD5'}]
const address=[['집','성수동 · 공동현관 앞'],['일터','합정동 · 1층 데스크'],['선물 받는 곳','연남동 · 경비실']]
const pay=['간편결제','카드 •• 3105']
const size=['한 줌','한 아름']
const weekDays=[6,13,20,27]
const cost=(f:number,s:number)=>flowers[f].price+s*8000
const money=(n:number)=>n.toLocaleString('ko-KR')+'원'
const date=(d:number)=>{const x=new Date(Date.UTC(2027,0,d));return (x.getUTCMonth()+1)+'월 '+x.getUTCDate()+'일 수요일'}
type View='홈'|'꽃 정하기'|'배송지 선택'|'주문 확인'|'배송 관리'|'한 번 쉬기'|'주문 완료'|'해지 확인'
type Order={flower:number,day:number,addr:number,big:number,interval:number,method:number}
export function Art({v}:{v:number}){
 return <div className={'fbr-art fbr-img'+v}>{v===0?<Flower/>:v===1?[1,3,0,2].map(i=><Flower mode={1} kind={i} key={i}/>):<Flower kind={2} mode={2}/>}</div>
}
export default function Bouquet({variant:v}:{variant:number,os:'ios'|'android',slot:any}){
 const [stack,move]=useState<View[]>(['홈']),[draft,edit]=useState<Order>({flower:v,day:v===2?13:6,addr:0,big:0,interval:14,method:0})
 const [order,save]=useState<Order|null>(null),[skip,delay]=useState(false),[ok,accept]=useState(false),[filter,narrow]=useState(0),[note,say]=useState('')
 const theme=Object.fromEntries(Object.entries(themes[v]).map(([k,x])=>['--fbr-'+k,x])) as CSSProperties
 const page=stack.at(-1)!,go=(p:View)=>{say('');move(a=>[...a,p])},home=()=>{move(['홈']);say('')}
 const back=()=>{move(a=>a.slice(0,-1));say('')}
 const set=(o:Partial<Order>)=>{edit(q=>({...q,...o}));accept(false)}
 const f=flowers[draft.flower],next=order?order.day+(skip?order.interval:0):draft.day,total=money(cost(draft.flower,draft.big))
 function start(i=draft.flower){if(order){go('배송 관리');return}set({flower:i});go('꽃 정하기')}
 function choose(p:View){move(['홈',p]);say('')}
 function confirm(){
   if(order){save({...order,addr:draft.addr});choose('배송 관리');say('새 배송지로 변경했어요.');return}
   if(page==='배송지 선택'){go('주문 확인');return}
   if(!ok)return
   save(draft);delay(false);choose('주문 완료')
 }
 const primary=(s:string,onClick:()=>void,off=false,first=false)=><button className="fbr-fill" data-qa={first?'start':undefined} onClick={onClick} disabled={off}>{s}<ArrowRight size={17}/></button>
 const alt=(s:string,onClick:()=>void)=><button className="fbr-alt" onClick={onClick}>{s}</button>
 const chip=(label:string,active:boolean,onClick:()=>void)=><button key={label} aria-pressed={active} onClick={onClick}>{label}</button>
 const row=(label:string,value:string)=><div className="fbr-row"><span>{label}</span><b>{value}</b></div>
 const choice=(label:string,sub:string,is:boolean,onClick:()=>void)=><button key={label} className="fbr-pick" onClick={onClick} aria-pressed={is}>{is?<CheckCircle2 size={21}/>:<Circle size={21}/>}<span><b>{label}</b><small>{sub}</small></span></button>
 const header=<div className="fbr-header"><b className="fbr-brand"><Flower2 size={23}/>{['꽃담','오후 꽃시장','수요일의 꽃'][v]}</b><button data-my-record aria-label="배송 관리" onClick={()=>go('배송 관리')}><Truck size={18}/>배송 관리</button><MyEntry/></div>
 const overview=(q:Order)=><div className="fbr-order"><Flower mode={1} kind={q.flower}/><div><b>{flowers[q.flower].name}</b><p>{size[q.big]} · {q.interval/7}주마다</p></div></div>
 const days=<div className="fbr-chips">{weekDays.map(d=>chip('1/'+d,d===draft.day,()=>set({day:d})))}</div>
 const title=order?'내 배송 보기':'정기 배송 시작하기'
 useAppNav({
   visible:page==='홈'||page==='배송 관리',home:['꽃다발','꽃시장','달력'][v],onHome:home,
   tabs:[{label:'내 배송',icon:'calendar',active:page==='배송 관리',go:()=>choose('배송 관리')}],
   search:order?undefined:{hint:'꽃 이름, 색상 또는 가격',items:flowers.map((x,i)=>({
     preview:()=><Flower mode={1} kind={i}/>,title:x.name,detail:x.trait+' · '+money(x.price),keywords:(i<2?'따뜻한 색 ':'차분한 색 ')+x.price,
     go:()=>start(i)
   }))}
 })
 let content:ReactNode,foot:ReactNode
 if(page==='홈'){
  if(v===0){
    content=<div className="fbr-intro"><small>1 월 의　꽃</small><h1>{f.name}</h1><p>{f.trait}</p>
     <button data-qa="start" aria-label="꽃다발 고르기" onClick={()=>start()}><Flower key={draft.flower} kind={draft.flower}/></button>
     <div className="fbr-options">{flowers.map((q,i)=><button key={q.name} aria-label={q.name} aria-pressed={i===draft.flower} onClick={()=>set({flower:i})}><Flower mode={1} kind={i}/></button>)}</div>
     <small>배송비 포함 · 한 번에 {money(f.price)}부터</small></div>
    foot=primary(title,()=>start())
  }else if(v===1){
    content=<div className="fbr-main fbr-shop"><h1>어떤 꽃을 보낼까요?</h1><div className="fbr-chips">{['전체','따뜻한 색','차분한 색'].map((a,i)=>chip(a,filter===i,()=>narrow(i)))}</div>
    {flowers.map((q,i)=>(!filter||filter===(i<2?1:2))&&<button className="fbr-stock" key={i} onClick={()=>start(i)} data-qa={i===0?'start':undefined}><span style={{background:q.tint}}><Flower mode={1} kind={i}/></span><div><b>{q.name}</b><small>{q.trait}</small><strong>{money(q.price)}부터</strong></div><ChevronRight size={16}/></button>)}
    <p>매주 수요일에 보내드려요. 배송비 포함 가격이에요.</p></div>
  }else{
    content=<div className="fbr-month"><div className="fbr-paint"><Flower kind={2} mode={2}/></div>
     <h1>꽃이 오는 날을 골라요.</h1><div className="fbr-calendar"><h2>2027년 1월</h2><div>{'일월화수목금토'.split('').map(d=><small key={d}>{d}</small>)}{[0,1,2,3,4].map(i=><span key={'blank'+i}/>)}{Array.from({length:31},(_,i)=>i+1).map(d=>weekDays.includes(d)?<button key={d} data-qa={d===6?'start':undefined} aria-label={date(d)} aria-pressed={draft.day===d} onClick={()=>{set({day:d});start()}}>{d}</button>:<span key={d}>{d}</span>)}</div></div></div>
    foot=primary(order?title:'1월 '+draft.day+'일 꽃 고르기',()=>start())
  }
 }else if(page==='꽃 정하기'){
   content=<div className="fbr-main">{overview(draft)}
    <div className="fbr-options">{flowers.map((q,i)=><button key={i} aria-pressed={draft.flower===i} aria-label={q.name} onClick={()=>set({flower:i})}><Flower mode={1} kind={i}/></button>)}</div>
    <h2 className="fbr-sub">다발 크기</h2>{size.map((s,i)=>choice(s,(i?'10~12송이':'5~6송이')+' · '+money(cost(draft.flower,i)),i===draft.big,()=>set({big:i})))}
    <h2 className="fbr-sub">배송 주기</h2><div className="fbr-chips">{[7,14,28].map(i=>chip(i/7+'주마다',i===draft.interval,()=>set({interval:i})))}</div>
    <h2 className="fbr-sub">첫 배송일</h2>{days}
    <FlowLink to="reviews" label="꽃다발 후기 보기" subject={flowers[draft.flower].name}/></div>
   foot=primary(total+' · 배송지 선택',()=>go('배송지 선택'))
 }else if(page==='배송지 선택'){
   content=<div className="fbr-main"><h1>어디로 보내드릴까요?</h1><p>저장된 배송지 중 선택하세요.</p>
    <h2 className="fbr-sub">배송지</h2>{address.map(([s,t],i)=>choice(s,t,i===draft.addr,()=>set({addr:i})))}
    <div className="fbr-info">{row('첫 배송',date(next))}</div></div>
   foot=primary(order?'배송지 변경':'주문 확인',confirm)
 }else if(page==='주문 확인'){
   content=<div className="fbr-main">{overview(draft)}<div className="fbr-info">
    {row('첫 배송',date(draft.day))}{row('받는 곳',address[draft.addr][1])}{row('배송비','무료')}{row('회당 결제',total)}</div>
    <h2>결제 수단</h2><div className="fbr-chips">{pay.map((s,i)=>chip(s,draft.method===i,()=>set({method:i})))}</div>
    <button className="fbr-pick" role="checkbox" aria-checked={ok} onClick={()=>accept(!ok)}>{ok?<CheckCircle2/>:<Circle/>}<span>{draft.interval/7}주마다 {total} 정기결제에 동의합니다.</span></button></div>
   foot=<>{primary(total+' 결제하기',confirm,!ok)}<span className="fbr-note">결제 데모 · 실제 배송과 청구는 없어요.</span></>
 }else if(page==='주문 완료'){
   content=<div className="fbr-main"><div className="fbr-center"><CheckCircle2 size={46}/><h1>첫 꽃다발을 준비할게요.</h1><p>데모 주문 · {date(draft.day)} 도착 예정</p></div>{overview(draft)}<div className="fbr-info">{row(pay[draft.method],total)}{row('배송지',address[draft.addr][1])}</div></div>
   foot=primary('배송 일정 보기',()=>choose('배송 관리'))
 }else if(page==='배송 관리'){
  if(!order)content=<div className="fbr-main"><div className="fbr-center"><PackageOpen size={45}/><h1>예정된 배송이 없어요.</h1><p>{note||'마음에 드는 꽃을 골라 주세요.'}</p></div>{alt('꽃 고르기',home)}</div>
  else content=<div className="fbr-main"><small>정기 배송 · 데모</small><h1>{date(next)}</h1><p>{note||(skip?'첫 회차는 쉬어 가요.':'다음 꽃다발을 보낼 날이에요.')}</p>
    {overview(order)}<div className="fbr-info">{row('배송지',address[order.addr][1])}{row('회당 금액',money(cost(order.flower,order.big)))}{row('그다음 배송',date(next+order.interval))}</div>
    {skip?alt('건너뛰기 취소',()=>{delay(false);say('처음 날짜로 돌아왔어요.')}):alt('한 번 건너뛰기',()=>go('한 번 쉬기'))}
    <button className="fbr-row" onClick={()=>{edit(order);go('배송지 선택')}}><MapPin size={18}/>배송지 변경<ChevronRight size={16}/></button>
    <FlowLink to="support" label="정기 배송 문의" subject={flowers[order.flower].name+' · '+date(next)}/>
    <button className="fbr-row" onClick={()=>go('해지 확인')}><X size={18}/>정기 배송 해지<ChevronRight size={16}/></button></div>
 }else if(order){
  const cancel=page==='해지 확인'
  content=<div className="fbr-main"><h1>{cancel?'정기 배송을 끝낼까요?':'이번 배송만 쉴까요?'}</h1>
   <p>{cancel?'앞으로 예정된 모든 배송을 취소해요.':date(order.day)+' 배송과 결제가 한 번 빠져요.'}</p><div className="fbr-info">{row('변경 후',cancel?'배송 없음':date(order.day+order.interval))}</div></div>
  foot=<div className="fbr-actions">{alt('유지하기',back)}{primary(cancel?'해지 확정':'한 번 쉬기',()=>{if(cancel){save(null);delay(false);accept(false);move(['홈','배송 관리']);say('정기 배송을 해지했어요.')}else{delay(true);back()}})}</div>
 }
 return <div className={'fbr-app fbr-v'+v} style={theme}>{page==='홈'?header:<div className="fbr-bar"><button aria-label="뒤로" data-qa="back" onClick={back}><ArrowLeft size={21}/></button><b>{page}</b><button aria-label="처음으로" onClick={home}><House size={21}/></button></div>}
  <div key={page} className="fbr-scroll">{content}</div>{foot&&<div className="fbr-foot">{foot}</div>}</div>
}
