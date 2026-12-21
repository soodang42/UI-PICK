import {useId} from 'react'
import {ArrowDownLeft,ArrowUpRight,Bell,BellOff,CalendarClock,Cat,Check,ChevronRight,Cherry,CirclePlus,Coins,CreditCard,Flower2,Gift,History,Landmark,ReceiptText,Search,Shell,Sparkles,Sun,WalletCards,type LucideIcon} from 'lucide-react'
import {Choices,Done,Hero,Line,Next,type PageProps} from './Journeys'
import './wallet.css'

type Entry={title:string,desc:string,when:string,change:number,balance:number}
const initial:Entry[]=[
 {title:'활동 보너스',desc:'참여 포인트 적립',when:'오늘 10:20',change:1500,balance:18400},
 {title:'수아에게 선물',desc:'포인트 선물',when:'어제 18:32',change:-1100,balance:16900},
 {title:'포인트 충전',desc:'가상 카드',when:'어제 13:10',change:10000,balance:18000}
]
const methods=['가상 카드','가상 계좌','가상 간편결제']
const mIcons=[CreditCard,Landmark,WalletCards]
const friends=['하늘','지오','단비','수아','유리','여름']
const people=[Sun,Cat,Shell,Cherry,Flower2,Sparkles]
const pts=(n:number)=>n.toLocaleString('ko-KR')+' P'
const delta=(n:number)=>(n<0?'−':'+')+pts(Math.abs(n))
function Token(){
 const id='wlt'+useId().replace(/[^a-zA-Z0-9]/g,'')
 return <svg viewBox="0 0 192 126" aria-hidden="true" className="wlt-token">
  <defs>
   <linearGradient id={id+'g'} x1="0" x2="1" y1=".25" y2=".72"><stop stopColor="#ffda68"/><stop offset=".31" stopColor="#fff5b8"/><stop offset=".68" stopColor="#ffba45"/><stop offset="1" stopColor="#ffde80"/></linearGradient>
   <linearGradient id={id+'b'} x1="0" x2="1"><stop stopColor="#b65715"/><stop offset=".32" stopColor="#e69629"/><stop offset=".69" stopColor="#bf6510"/><stop offset="1" stopColor="#ffb341"/></linearGradient>
   <g id={id+'c'}>
    <circle cy="6" r="43" fill={'url(#'+id+'b)'}/>
    <circle r="43" fill={'url(#'+id+'g)'}/>
    <circle r="35" fill="none" stroke="#9c5914" strokeOpacity=".35" strokeWidth="2"/>
    <path d="M-12 20V-19H3C24 -19 24 8 4 8H-3V20ZM-3 -11V0H3C11 0 11 -11 3 -11Z" fill="#b96619" fillRule="evenodd"/>
   </g>
  </defs>
  <ellipse cx="96" cy="110" rx="69" ry="7" fill="currentColor" opacity=".09"/>
  {[0,1,2].map(i=><use key={i} href={'#'+id+'c'} transform={'translate(60 '+(94-i*8)+') scale(.66 .34)'}/>)}
  <use href={'#'+id+'c'} transform="translate(110 58) rotate(18) scale(1.08)"/>
  <path d="M47 14Q47 27 60 27Q47 27 47 41Q47 27 34 27Q47 27 47 14ZM163 64Q163 74 173 74Q163 74 163 84Q163 74 153 74Q163 74 163 64Z" fill="#e69b34"/>
 </svg>
}
export function Wallet({page,v,brand,Icon,go,root,back,data:d,set,notify}:PageProps){
 const ledger:Entry[]=d.wltLog??initial
 const balance=ledger[0].balance,bonus:number=d.wltBonus??4000
 const charge:number=d.wltIn??5000,person:number=d.wltWho??0
 const gift:number=d.wltOut??(page==='notEnough'?balance+1600:1000)
 const method:number=d.wltMethod??0,filter:number=d.wltFilter??0
 const line:Entry=ledger[d.wltIndex??0]??ledger[0]
 const goWallet=()=>root('wallet'),cancel=<Next id="cancel" muted go={back}>취소</Next>
 const demo=<p className="j-note">가상 포인트로 체험해요. 실제 결제나 친구에게 전송되는 일은 없어요.</p>
 const home=<Next id="wallet" muted go={goWallet}>내 지갑으로</Next>
 const to=(target:string)=>()=>go(target)
 const start=(amount=5000,more=false)=>{set({wltIn:amount,wltReturn:more,wltOut:gift});go('topup')}
 const give=()=>{set({wltOut:1000,wltReturn:false});go('sendPoints')}
 const history=()=>{set({wltFilter:0});go('walletHistory')}
 const show=(index:number)=>{set({wltIndex:index});go('walletDetail')}
 const who=people[person]
 const toFriend=<div className="j-card"><Line label={friends[person]} desc="가상 친구" Icon={who} value="변경" go={()=>{set({wltSearch:'',wltFrom:true});go('pickRecipient')}}/></div>
 const selected=(n:number)=>{set({wltWho:n,wltSearch:''});if(d.wltFrom)back();else go('sendPoints')}
 const rows=(list:Entry[])=><div className="j-card">{list.map(item=><Line key={ledger.indexOf(item)} Icon={item.change<0?ArrowUpRight:ArrowDownLeft} label={item.title} desc={item.when} value={delta(item.change)} go={()=>show(ledger.indexOf(item))}/>)}</div>
 function commit(payment:boolean){
   const amount=payment?charge:-gift
   if(!payment&&gift>balance){go('notEnough');return}
   if(!Number.isInteger(amount)||amount===0)return
   const next:Entry={title:payment?'포인트 충전':friends[person]+'에게 선물',desc:payment?methods[method]:'포인트 선물',when:'이번 체험 · '+(ledger.length-2)+'번째',change:amount,balance:balance+amount}
   set({wltLog:[next,...ledger],wltBonus:payment?bonus:Math.max(0,bonus-gift),wltIndex:0})
   root(payment?'topupDone':'transferDone')
 }
 const action=(label:string,go:()=>void,Mark:LucideIcon)=><button onClick={go}><Mark size={20}/>{label}</button>
 const tools=<div className="wlt-actions">{action('충전',()=>start(),CirclePlus)}{action('선물',give,Gift)}{action('내역',history,History)}</div>
 const amount=<strong className="wlt-bal">{pts(balance)}</strong>
 const summary=<div className="wlt-summary"><span>충전 {pts(balance-bonus)}</span><span>보너스 {pts(bonus)}</span></div>
 const recent=<><div className="wlt-more"><h2>최근 내역</h2><button onClick={history}>전체 보기<ChevronRight size={15}/></button></div>{rows(ledger.slice(0,2))}</>
 const expiry=<Line Icon={CalendarClock} label="소멸 예정" value={pts(bonus)} go={to('expiredPoints')}/>
 const Short=({text,value}:{text:string,value:string})=><div className="wlt-short"><span>{text}</span><b>{value}</b></div>
 switch(page){
 case 'wallet':return <>
   {v===0?<><section className="wlt-card"><div><Icon size={20}/>{brand} <span>POINT</span></div><small>사용 가능한 잔액</small>{amount}{summary}</section>{tools}{expiry}{recent}</>:
    v===1?<><section className="wlt-book"><small>총 포인트</small>{amount}<div><span style={{width:balance?(balance-bonus)*100/balance+'%':'0%'}}/></div>{summary}</section>
      <div className="j-grid"><Next go={()=>start()}>충전하기</Next><Next muted go={give}>선물하기</Next></div>{recent}{expiry}</>:
     <><section className="wlt-vault"><Token/><small>나의 가상 지갑</small>{amount}{tools}</section><section className="j-card">{summary}{expiry}</section>{recent}</>}
   {demo}
 </>
 case 'topup':case 'sendPoints':{
   const incoming=page==='topup',n=incoming?charge:gift
   const edit=(x:number)=>set(incoming?{wltIn:x}:{wltOut:x})
   const input=<label className="wlt-input"><input type="text" inputMode="numeric" autoComplete="off" aria-label={incoming?'충전 포인트':'선물 포인트'} value={n||''} placeholder="0" onChange={e=>edit(Number(e.target.value.replace(/[^0-9]/g,'').slice(0,7)))}/> P</label>
   const numbers=incoming?[1000,5000,10000,20000]:[500,1000,3000,5000]
   const choices=v===1?<Choices items={numbers.map(pts)} selected={numbers.indexOf(n)} change={i=>edit(numbers[i])}/>:<div className="wlt-numbers">{numbers.map(k=><button key={k} aria-pressed={n===k} onClick={()=>edit(k)}>{pts(k)}</button>)}</div>
   const heading=<h1>{incoming?'얼마를 충전할까요?':'얼마를 선물할까요?'}</h1>
   return <>
    {v===2&&incoming&&<Token/>}{!incoming&&v===2&&toFriend}{heading}
    {!incoming&&v!==2&&toFriend}
    {v===1?<>{choices}{input}</>:<>{input}{choices}</>}
    <div className="j-card"><Short text="현재 잔액" value={pts(balance)}/>
     <Short text={incoming?'충전 후 잔액':gift>balance?'부족한 포인트':'선물 후 잔액'} value={pts(incoming?balance+charge:Math.abs(balance-gift))}/></div>
    {demo}
    <div className="j-foot"><Next disabled={n<=0} go={to(incoming?'funding':gift>balance?'notEnough':'sendConfirm')}>{incoming?'충전 수단 선택':gift>balance?'부족한 금액 확인':'선물 확인'}</Next>{cancel}</div>
   </>
 }
 case 'funding':return <>
   <Hero Icon={CreditCard} label="가상 충전">{pts(charge)} 충전</Hero>
   <p className="j-sub">체험용 수단 중 하나를 고르세요. 계좌나 카드 정보는 받지 않아요.</p>
   <div className={v===0?'wlt-funding':'j-card'}>{methods.map((methodName,i)=><Line key={i} label={methodName} Icon={mIcons[i]} selected={i===method} go={()=>set({wltMethod:i})}/>)}</div>
   <Short text="충전 후 잔액" value={pts(balance+charge)}/>
   <div className="j-foot"><Next disabled={charge<=0} go={()=>commit(true)}>가상 충전 완료하기</Next>{cancel}</div>
 </>
 case 'topupDone':case 'transferDone':{
   const top=page==='topupDone',matches=!!d.wltLog&&(ledger[0].change>0)===top
   const n=matches?Math.abs(ledger[0].change):top?charge:gift
   const after=matches?balance:balance+(top?n:-n)
   const leave=(target:string)=>{
    if(!matches){
     const done:Entry={title:top?'포인트 충전':friends[person]+'에게 선물',desc:top?methods[method]:'포인트 선물',change:top?n:-n,when:'가상 완료 내역',balance:after}
     set({wltLog:[done,...ledger],wltBonus:top?bonus:Math.max(0,bonus-n),wltIndex:0})
    }
    set({wltReturn:false});root(target)
   }
   return <Done Icon={top?Coins:Gift} title={pts(n)+(top?' 충전 완료':' 선물 완료')} caption={(top?methods[method]:friends[person]+'에게 가상 선물')+' · 남은 잔액 '+pts(after)}>
    {demo}
    {top&&d.wltReturn&&<Next go={()=>leave(gift>after?'notEnough':'sendConfirm')}>선물 계속하기</Next>}
    <Next id="detail" go={()=>leave('walletDetail')}>거래 상세 보기</Next>
    <Next id="wallet" muted go={()=>leave('wallet')}>내 지갑으로</Next>
   </Done>
 }
 case 'pickRecipient':{
   const q:string=d.wltSearch??'',ids=friends.map((_,i)=>i).filter(i=>friends[i].includes(q.trim()))
   return <><h1>누구에게 보낼까요?</h1><p className="j-sub">목록에 있는 가상 친구만 선택할 수 있어요.</p>
    <label className="wlt-search"><Search size={18}/><input aria-label="가상 친구 검색" value={q} placeholder="가상 친구 이름" onChange={e=>set({wltSearch:e.target.value})}/></label>
    {v===1?<div className="j-card">{ids.map(i=><Line key={i} Icon={people[i]} label={friends[i]} selected={i===person} go={()=>selected(i)}/>)}</div>:
    <div className="wlt-people">{ids.map(i=>{const Mark=people[i];return <button key={i} aria-pressed={i===person} onClick={()=>selected(i)}><i><Mark/></i>{friends[i]}{i===person&&<Check size={15}/>}</button>})}</div>}
    {!ids.length&&<Next muted go={()=>set({wltSearch:''})}>모두 보기</Next>}{cancel}
    </>
 }
 case 'sendConfirm':return <>
    <Hero label="가상 친구" Icon={who}>{friends[person]}에게<br/>{pts(gift)} 보낼까요?</Hero>
    <div className="j-card"><Short text="선물 전" value={pts(balance)}/><Short text="선물 후" value={pts(Math.max(0,balance-gift))}/></div>
    <p className="j-sub">보너스 포인트가 먼저 사용돼요. 실제 선물이나 알림은 전송되지 않아요.</p>
    <div className="j-foot"><Next disabled={!gift} go={()=>commit(false)}>가상 선물 보내기</Next><Next muted go={to('sendPoints')}>다시 정하기</Next>{home}</div>
 </>
 case 'notEnough':return <>
   <Hero Icon={Coins} label="잔액 부족">{pts(Math.max(0,gift-balance))} 더 필요해요.</Hero>
   <div className="j-card"><Short text="선물할 포인트" value={pts(gift)}/><Short text="현재 잔액" value={pts(balance)}/></div>
   <div className="j-foot"><Next go={()=>start(gift-balance,true)}>부족한 만큼 충전</Next>
   <Next muted go={()=>{set({wltOut:gift});go('sendPoints')}}>금액 바꾸기</Next>{home}</div>
 </>
 case 'walletHistory':{
   const list=ledger.filter(t=>filter===0||(filter===1?t.change>0:t.change<0))
   return <><div className="wlt-more"><h1>이용 내역</h1><b>{list.length}건</b></div>
    <Choices items={['전체','받은 포인트','보낸 포인트']} selected={filter} change={i=>set({wltFilter:i})}/>
    {rows(list)}{demo}{home}</>
 }
 case 'walletDetail':return <>
   <Hero Icon={ReceiptText} label={line.title}>{delta(line.change)}</Hero>
   <div className="j-card"><Short text="유형" value={line.desc}/><Short text="거래 시점" value={line.when}/><Short text="거래 전" value={pts(line.balance-line.change)}/><Short text="거래 후" value={pts(line.balance)}/></div>
   {demo}<div className="j-foot"><Next go={()=>{set({wltFilter:0});root('walletHistory')}}>전체 내역 보기</Next>{home}</div>
 </>
 case 'expiredPoints':return <>
   <Hero Icon={CalendarClock} label="30일 이내 소멸 예정" caption="선물할 때 소멸이 가까운 보너스부터 사용돼요.">{pts(bonus)}</Hero>
   <div className="j-card"><Line label="7일 뒤" value={pts(Math.max(0,bonus-2500))}/><Line label="30일 뒤" value={pts(Math.min(bonus,2500))}/></div>
   <Line label="체험용 알림" desc="기기에 알림이 전송되지 않아요." Icon={d.wltAlarm?Bell:BellOff} selected={!!d.wltAlarm} go={()=>{set({wltAlarm:!d.wltAlarm});notify(d.wltAlarm?'알림을 껐어요.':'가상 알림을 켰어요.')}}/>
   <div className="j-foot"><Next disabled={!bonus} go={()=>{set({wltOut:bonus});go('sendPoints')}}>보너스 선물하기</Next>{home}</div>
 </>
 }
}
