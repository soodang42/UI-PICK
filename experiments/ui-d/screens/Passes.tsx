import {Hero,Line,Done,Next,Choices,type PageProps} from './Journeys'
import {ScanLine,Clock3,BadgeCheck,Ticket,RefreshCcw,TriangleAlert,Gift,Check,CalendarDays} from 'lucide-react'
import './passes.css'
const tags=['사용 가능','사용 완료','기간 만료']
export function Passes({Icon,brand,v,notify,go,root,close,back,set,page,data:d}:PageProps){
 const rail=d.flowApp==='rail',venue=({cinema:'관람권',boulder:'클라이밍 입장권',rail:'승차권'} as Record<string,string>)[d.flowApp]||'이용권'
 const parts=(d.flowSubject||d.ticketName||'').split(' · ')
 const used=!!d.used,count=d.reward?0:d.stamped?8:7,filter=d.ticketFilter||0
 const to=(k:string)=>()=>go(k)
 const mark=<div className="pt-qr" aria-label="실제 입장에 사용할 수 없는 예시 코드">{Array.from({length:441},(_,i)=>{
 const x=i%21,y=Math.floor(i/21),sx=x<7?x:x-14,sy=y<7?y:y-14
 const on=sx>=0&&sy>=0&&!(x>=14&&y>=14)?sx*sy===0||sx===6||sy===6||Math.max(Math.abs(sx-3),Math.abs(sy-3))<=1:Math.sin(i*17+(d.serial||0))>.12
 return <i key={i} style={{opacity:+on}}/>})}</div>
 const ticket=<div className="pt-ticket"><div className="j-row"><b><Icon size={18}/> {brand}</b><small>ADMIT ONE</small></div><div className="pt-code-title"><small>{parts[1]||(d.flowApp?venue:'12.21 · 19:30')}</small><h1>{parts[0]||(d.flowApp?brand:'저녁 상영회')}</h1><p>{parts.slice(2).join(' · ')||(d.flowApp?'1인 · '+venue:'2관 · F열 08번 · 1명')}</p></div>{page==='ticketCode'?mark:<div className="pt-code"/>}<div className="j-row"><small>체험용 · 1206 912{(d.serial||0)%10}</small><span>{tags[used?1:filter]}</span></div></div>
 const stamps=<div className="pt-stamps">{Array.from({length:8},(_,i)=><b key={i} className={i<count?'pt-on':''}>{i<count?<Icon size={23}/>:i===7?<Gift size={22}/>:i+1}</b>)}</div>
 switch(page){
 case 'passes':return <><Hero label={brand}>내 이용권</Hero><Choices items={tags} selected={filter} change={i=>set({ticketFilter:i})}/>
 {filter===0&&used?<p className="j-note">남아 있는 이용권이 없어요.</p>:<><button className="pt-open" onClick={to(['ticketCode','alreadyUsed','invalidTicket'][filter])}>{ticket}</button><Next go={to(['ticketCode','alreadyUsed','invalidTicket'][filter])}>{filter?'상세 보기':'입장 코드 열기'}</Next></>}
 <Line label="방문 스탬프" Icon={Gift} value={count+' / 8'} go={to('stamps')}/></>
 case 'ticketCode':return <>{ticket}<Line label="입장 코드 새로고침" desc="실제 입장에 사용할 수 없어요." Icon={RefreshCcw} go={()=>{set({serial:(d.serial||0)+1});notify('입장 코드를 새로 만들었어요')}}/><div className="j-foot"><Next go={to(used?'alreadyUsed':'scanTicket')}>{rail?'검표 확인':'입장 확인'}</Next></div></>
 case 'scanTicket':return <><Hero Icon={ScanLine} caption="체험용 확인 버튼을 누르면 이용권이 사용 처리돼요.">{rail?'승차권을 확인할까요?':'입장할 준비가 됐나요?'}</Hero>{ticket}<div className="j-foot"><Next go={()=>{set({used:true,ticketFilter:1});root('ticketDone')}}>{rail?'검표 처리':'입장 처리'}</Next><Next muted go={to('scanError')}>인식 실패 체험</Next></div></>
 case 'scanError':case 'alreadyUsed':case 'invalidTicket':{const error=page==='scanError',past=page==='alreadyUsed'
 return <Done Icon={error?TriangleAlert:past?BadgeCheck:Clock3} title={error?'코드를 읽을 수 없어요':past?'이미 사용한 이용권이에요':'사용 기한이 지났어요'} caption={error?'화면을 밝게 한 뒤 새 코드를 보여주세요.':past?'12월 21일 오후 7시 18분에 입장했어요.':'12월 20일에 만료된 이용권이에요.'}><Next go={error?()=>{set({serial:(d.serial||0)+1});root('ticketCode')}:()=>{set({ticketFilter:0});root('passes')}}>{error?'새 코드 받기':'사용 가능한 이용권'}</Next><Next muted go={to('help')}>도움 요청</Next></Done>}
 case 'ticketDone':return <Done title={rail?'검표를 마쳤어요':'입장을 확인했어요'} caption={d.flowSubject||d.ticketName||brand}>{!rail&&<Next go={to('stamps')}>방문 스탬프 받기</Next>}<Next muted go={close}>닫기</Next></Done>
 case 'stamps':return <><Hero Icon={Gift} label={brand+' 리워드'}>{count===8?'한 장을 다 채웠어요':count+'개 모았어요'}</Hero>{stamps}<p className="j-note">여덟 번 방문하면 음료 한 잔을 드려요. 확인한 방문마다 한 번씩 적립할 수 있어요.</p><div className="j-foot">{count===7?<Next go={()=>{set({stamped:true});notify('마지막 스탬프를 받았어요')}}>오늘 방문 적립하기</Next>:count===8?<Next go={to('reward')}>선물 받기</Next>:<Next go={to('rewardDone')}>교환 내역 보기</Next>}</div></>
 case 'reward':return <><Hero Icon={Gift}>원하는 음료를 골라주세요</Hero><div className="j-card">{['아메리카노','복숭아 아이스티','탄산수'].map((x,i)=><Line key={x} label={x} selected={i===(d.drink||0)} go={()=>set({drink:i})}/>)}</div><div className="j-foot"><small>스탬프 8개가 차감돼요. 실제 교환되지 않아요.</small><Next go={()=>{set({reward:true});root('rewardDone')}}>교환하기</Next></div></>
 default:return <Done title="교환을 마쳤어요" caption={['아메리카노','복숭아 아이스티','탄산수'][d.drink||0]+' 한 잔 · 스탬프 8개 사용'}><Next go={()=>{set({reward:true});root('stamps')}}>스탬프 카드 보기</Next><Next muted go={close}>닫기</Next></Done>
 }
}
