import {Hero,Line,Next,Done,Choices,type PageProps} from './Journeys'
import {Check,Pause,TicketPercent,ReceiptText,CircleAlert,LockKeyhole,CreditCard,WalletCards,CalendarDays,RefreshCw,ShieldCheck,ArrowUpRight} from 'lucide-react'
import './commerce.css'
const won=(x:number)=>x.toLocaleString('ko-KR')+'원'
const methods=['모바일 카드 · 4210','간편결제 · 머니','잔액 부족 카드 · 6538']
const perks=['모든 콘텐츠 열기','오프라인 보관','기기 간 이어보기','새 콘텐츠 먼저 보기']
export function Commerce({page,v,brand,Icon,data:d,set,go,back,root,close,notify,charge}:PageProps){
 const yearly=d.year===true,period=yearly?'1년':'1개월',price=yearly?48000:5000
 const label=d.product||brand+' 플러스 · '+period,sum=d.sum??price,method=d.method??0,off=[0,Math.min(1000,Math.floor(sum/2)),Math.floor(sum/10)][d.discount||0],total=sum-off
 const start=()=>{set({sum:price,product:brand+' 플러스 · '+period,subscription:true});go('checkout')}
 const cost=<div className="jp-cost"><span>최종 결제 금액</span><strong>{won(total)}</strong></div>
 const next=(id:string)=>()=>go(id)
 const card=<div className="jp-pass"><div className="j-row"><b><Icon size={19}/> {brand}</b><span>PLUS</span></div><div><strong>{won(price)}</strong> / {period}</div><small>{yearly?'한 달에 4,000원 · 연간 결제':'매월 같은 날 결제'}</small></div>
 const rates=<Choices items={['월간','연간 · 20% 절약']} selected={+yearly} change={n=>set({year:n===1})}/>
 const plans=<div className="jp-options">{[false,true].map((y,i)=><button key={i} aria-pressed={yearly===y} onClick={()=>set({year:y})}><span>{y?'연간':'월간'}{y&&<small>20% 절약</small>}</span><strong>{y?'48,000원':'5,000원'}</strong><small>{y?'12개월마다':'1개월마다'}</small></button>)}</div>
 const details=<div className="jp-benefits">{perks.slice(0,3).map(x=><div key={x}><Check size={17}/>{x}</div>)}</div>
 const finish=()=>{if(charge){charge.complete();close()}else root(d.physical?'tracking':d.subscription?'member':'receipt')}
 const info=<div className="j-card"><Line label="상품" value={label}/><Line label="판매 금액" value={won(sum)}/>{!!off&&<Line label="할인" value={'−'+won(off)}/>}<Line label="결제 수단" value={methods[method]}/></div>
 switch(page){
 case 'plans':return <><Hero label={brand+' PLUS'}>더 자유롭게<br/>이용해 보세요</Hero>
 {v===0?<>{card}{rates}{details}</>:v===1?<>{plans}{details}</>:<>{details}{rates}{card}</>}
 <Line id="benefits" label="무료와 플러스 비교하기" go={next('benefits')}/>
 <div className="j-foot"><small className="j-sub">{period}마다 {won(price)}이 자동 결제돼요. 구독 관리에서 언제든 해지할 수 있어요.</small><Next go={start}>{won(price)}으로 시작하기</Next></div></>
 case 'benefits':return <><Hero Icon={Icon}>무엇이 달라질까요?</Hero><div className="jp-table">{['제공 기능','기본 콘텐츠',...perks].map((x,i)=><div key={x}><span>{x}</span><span>{i===0?'무료':i===1?'포함':'—'}</span><b>{i?'포함':'플러스'}</b></div>)}</div>{rates}<div className="j-foot"><Next go={start}>{period} 이용하기 · {won(price)}</Next></div></>
 case 'paywall':return <><div className="jp-gate"><Icon size={88} strokeWidth={1.3}/><LockKeyhole size={31}/></div><Hero label={brand+' PLUS'} caption="플러스 회원은 전체 내용을 열어보고 오프라인으로 저장할 수 있어요.">여기부터는<br/>플러스 전용이에요</Hero><div className="j-foot"><Next go={next('plans')}>이용권 보기</Next><Next muted go={back}>나중에 볼게요</Next></div></>
 case 'member':return <>{card}<h2>{d.ended?'해지 예약 중':d.paused?'일시정지 중':'플러스 이용 중'}</h2><div className="j-card"><Line label={d.ended?'이용 종료':d.paused?'이용 재개':'다음 결제'} value={d.paused?(d.pauseMonths||1)+'개월 후':(yearly?'12개월 후':'다음 달')+' 15일'} Icon={CalendarDays}/><Line label="결제 수단" value={methods[method]} go={next('method')}/><Line label="최근 결제 영수증" Icon={ReceiptText} go={next('receipt')}/></div>
 {d.ended||d.paused?<Next go={()=>{set({paused:false,ended:false});notify('정기 이용을 다시 시작했어요')}}>구독 다시 시작</Next>:<><Line label="잠시 쉬어가기" Icon={Pause} go={next('pausePlan')}/><Line label="구독 해지" go={next('endPlan')} danger/></>}</>
 case 'pausePlan':return <><Hero Icon={Pause} caption="쉬는 동안 이용료가 청구되지 않으며 기간이 끝나면 결제와 이용이 다시 시작돼요.">얼마나 쉴까요?</Hero><div className="j-card">{[1,2,3].map(n=><Line key={n} label={n+'개월'} go={()=>set({pauseMonths:n})} selected={(d.pauseMonths||1)===n}/>)}</div><div className="j-foot"><Next go={()=>{set({paused:true});root('member')}}>일시정지하기</Next></div></>
 case 'endPlan':return <><Hero>떠나는 이유를<br/>알려주실 수 있나요?</Hero><div className="j-card">{['이용료가 부담돼요','자주 사용하지 않아요','원하는 콘텐츠가 없어요','기타'].map((s,i)=><Line key={s} label={s} selected={i===d.leaveWhy} go={()=>set({leaveWhy:i})}/>)}</div><div className="j-foot"><Next go={next('cancelPlan')}>{d.leaveWhy==null?'건너뛰고 계속':'계속하기'}</Next></div></>
 case 'cancelPlan':return <><Hero Icon={CalendarDays} caption="이미 결제한 기간까지는 플러스를 계속 사용할 수 있어요. 이후부터 무료로 전환돼요.">다음 결제부터<br/>구독을 해지할까요?</Hero>{card}<Line label="환불도 필요하신가요?" go={next('refund')}/><div className="j-foot"><Next go={back} muted>돌아가기</Next><Next warn go={()=>{set({ended:true});root('ended')}}>해지 예약하기</Next></div></>
 case 'ended':return <Done title="해지를 예약했어요" caption="결제한 기간이 끝나면 추가 결제 없이 구독이 종료돼요."><Next go={()=>{set({ended:true});root('member')}}>구독 상태 확인</Next></Done>
 case 'renewFail':case 'payFail':return <Done Icon={CircleAlert} title={page==='renewFail'?'이용권 갱신이 멈췄어요':'결제가 승인되지 않았어요'} caption="잔액이 부족해요. 결제 수단을 바꿔도 선택한 상품은 그대로 남아 있어요.">{cost}<Next go={()=>{set({method:0,subscription:page==='renewFail'||d.subscription});go('checkout')}}>다른 카드로 다시 시도</Next><Next muted go={next('method')}>결제 수단 변경</Next></Done>
 case 'checkout':return <><div className="jp-title"><i><Icon size={27}/></i><div><small>{brand}</small><h2>{label}</h2></div></div>
 {d.physical&&<Line label={d.address||'기본 배송지'} desc={d.addressNote||'문 앞에 놓아주세요'} go={next('address')}/>}
 <div className="j-card"><Line label="주문 금액" value={won(sum)}/><Line label="쿠폰" id="coupon" Icon={TicketPercent} value={off?'−'+won(off):'선택하기'} go={next('coupon')}/></div>
 <div className="j-card"><Line label="결제 수단" Icon={CreditCard} desc={methods[method]} id="method" go={next('method')}/><Line label="결제 조건 확인" go={next('payConsent')}/></div>
 <div className="j-foot">{cost}<small className="j-sub">{d.subscription?period+'마다 자동 갱신돼요. ':''}버튼을 누르면 주문 조건에 동의해요. 실제 청구되지 않는 체험 결제예요.</small><Next id="pay" go={()=>root(method===2?'payFail':'paid')}>{won(total)} 결제하기</Next></div></>
 case 'method':return <><Hero Icon={WalletCards}>결제 수단을 선택하세요</Hero><div className="j-card">{methods.map((x,i)=><Line key={x} Icon={i===1?WalletCards:CreditCard} id={'method-'+i} label={x} desc={i===2?'결제 거절 상황 체험':undefined} selected={method===i} go={()=>set({method:i})}/>)}</div><div className="j-foot"><Next go={back}>선택 완료</Next></div></>
 case 'coupon':return <><Hero label="보유 쿠폰 2장">받을 수 있는 할인</Hero><div className="j-card">{['사용하지 않음','첫 주문 할인','멤버 전용'].map((x,i)=><Line key={x} Icon={TicketPercent} label={x} id={'coupon-'+i} value={['',won(Math.min(1000,Math.floor(sum/2))),'10%'][i]} selected={(d.discount||0)===i} go={()=>set({discount:i})}/>)}</div><div className="j-foot">{cost}<Next go={back}>적용하기</Next></div></>
 case 'payConsent':return <><Hero Icon={ShieldCheck}>주문 전 확인해 주세요</Hero>{info}<p>상품, 금액, 결제 수단을 확인했어요. {d.subscription?'현재 할인은 첫 회에만 적용되고 해지 전까지 정가로 갱신돼요. ':''}이 화면에서는 실제 금액을 청구하거나 결제 정보를 전송하지 않아요.</p><div className="j-foot"><Next go={back}>확인했어요</Next></div></>
 case 'paid':return <Done title="결제를 마쳤어요" caption={label}><div className="jp-paid">{won(total)}</div><Next id="finish" go={finish}>{charge?'발급 내역 열기':d.physical?'배송 조회':d.subscription?'구독 관리':'영수증 확인'}</Next>{(charge||d.physical||d.subscription)&&<Next muted go={next('receipt')}>영수증 보기</Next>}</Done>
 case 'receipt':if(d.flowApp&&!d.product&&!charge)return <Done Icon={ReceiptText} title="아직 결제 내역이 없어요" caption="이 시안에서 결제를 마치면 가장 최근 영수증이 여기에 표시돼요."><Next go={close}>돌아가기</Next></Done>
 return <><div className="jp-receipt"><ReceiptText/><h2>{brand} 결제 영수증</h2><small>주문번호 1221-0651 · 체험용</small>{info}{cost}</div><div className="j-foot">{charge?<Next id="finish" go={finish}>발급 내역 열기</Next>:<Next muted go={next('refund')}>환불 요청</Next>}<Next muted go={back}>돌아가기</Next></div></>
 case 'refund':return <><Hero Icon={RefreshCw}>환불 사유를 선택하세요</Hero><div className="j-card">{['실수로 결제했어요','중복으로 결제했어요','서비스 이용이 어려워요'].map((s,i)=><Line key={i} label={s} selected={(d.reason||0)===i} go={()=>set({reason:i})}/>)}</div><p className="j-note">선택한 이용권을 회수하고 원래 결제 수단으로 전액 환불해요.</p><div className="j-foot">{cost}<Next warn go={()=>root('refunded')}>환불 접수</Next></div></>
 default:return <Done Icon={ArrowUpRight} title="환불을 접수했어요" caption={methods[method]+'로 돌려드릴게요.'}>{cost}<Next go={close}>완료</Next></Done>
 }
}
