import {FlowLink} from '../../account'
import {useAppNav} from '../../AppNav'
import React,{useState} from 'react'
import {ArrowRight,ArrowLeft,MapPin,Minus,Plus,Ticket,Utensils,BellRing,Check,Users,ChevronRight,Soup,Clock} from 'lucide-react'
import {MyEntry} from '../../account'
import {Bowl,Shop,outlets} from './art'
import './style.css'
const common={font:'Pretendard, sans-serif',gap:'14px',duration:'220ms'}
const steps=['매장과 인원 확인','모의 대기표 발급','대기 순서 확인','호출과 입장 또는 취소','내 대기표']
export const specs=[
 {id:'sj-ramen-01',title:'한 그릇',action:'라멘을 보고 지점을 바꾸기',layout:'계절 메뉴판과 대기 현황',nav:'지점별 메뉴 전환',
 theme:{...common,bg:'#FFF1D9',surface:'#FFE4BF',ink:'#421F17',muted:'#825A48',accent:'#B53316',onAccent:'#FFFFFF',line:'#EBC9AC',radius:'16px'},steps:['메뉴 선택',...steps]},
 {id:'sj-ramen-02',title:'골목의 가게',action:'현재 줄이 짧은 매장 고르기',layout:'가게 외관별 지도식 색인',nav:'예상 시간순 또는 기본순',
 theme:{...common,bg:'#F4F3E5',surface:'#FFFFFF',ink:'#143E32',muted:'#5D7066',accent:'#106147',onAccent:'#FFFFFF',line:'#D6DDD1',radius:'20px'},steps:['매장 정렬',...steps]},
 {id:'sj-ramen-03',title:'식권 발매소',action:'함께 먹을 인원을 먼저 정하기',layout:'회전 인원 다이얼과 절취 식권',nav:'인원과 매장 선택',
 theme:{...common,bg:'#231F1B',surface:'#37322D',ink:'#FFF3DE',muted:'#D6C7B4',accent:'#FFAD4A',onAccent:'#211611',line:'#554E42',radius:'6px'},steps:['인원 조절',...steps]},
]
type Pass={index:number;people:number;left:number;no:number;status:'wait'|'done'|'void'}
const titles={home:'',order:'대기 신청',mine:'내 대기표',cancel:'대기 취소'}
export default function App({variant:v,os}:{variant:number;os:'ios'|'android';slot:any}){
 const [page,to]=useState<keyof typeof titles>('home')
 const [idx,select]=useState(0),[count,set]=useState(2),[sort,order]=useState(false)
 const [passes,put]=useState<Pass[]>([])
 const latest=passes[0],active=latest?.status==='wait'
 const shop=outlets[idx]
 const style=Object.fromEntries(Object.entries(specs[v].theme).map(([k,val])=>['--ui-'+(k==='onAccent'?'on-accent':k),val]))
 function open(i:number){select(i);to(active?'mine':'order')}
 function issue(){if(active)return;put([{index:idx,people:count,left:shop.line,no:shop.no+passes.filter(p=>p.index===idx).length,status:'wait'},...passes]);to('mine')}
 function change(p:Partial<Pass>){put([{...latest,...p},...passes.slice(1)])}
 const head=<header className="ra-row"><b>{v===0?'면옥':v===1?'골목면집':'NOODLE  /  09'}</b><button data-my-record="" onClick={()=>to('mine')}><Ticket size={18}/>{active?'대기 중':'내 대기표'}</button><MyEntry style={{minHeight:34}}/></header>
 const tabs=<div className="ra-tabs">{outlets.map((a,k)=><button data-shop={k} key={k} aria-pressed={idx===k} onClick={()=>select(k)}>{a.name}</button>)}</div>
 const people=<div className="ra-count"><button aria-label="한 명 줄이기" disabled={count===1} onClick={()=>set(count-1)}><Minus/></button><b>{count}명</b><button aria-label="한 명 추가" disabled={count===6} onClick={()=>set(count+1)}><Plus/></button></div>
 const cta=<button className="ra-action" data-qa="start" onClick={()=>open(idx)}>{active?'내 대기표 보기':'줄 서기'}<ArrowRight size={21}/></button>
 useAppNav({
   visible:page==='home'||page==='mine',
   home:['라멘','가게','인원'][v],onHome:()=>to('home'),
   tabs:[{label:'대기표',icon:'ticket',active:page==='mine',go:()=>to('mine')}],
   search:{hint:'지점, 라멘 이름 또는 동네',items:outlets.map((a,i)=>({
     preview:()=><Bowl idx={i}/>,title:a.name,keywords:a.address+' '+a.yen,detail:a.menu+' 라멘 · 대기 '+a.line+'팀',
     go:()=>open(i)
   }))}
 })
 return <div className={'ra-app ra-v'+v} style={style} data-os={os}><div className={'ra-body ra-'+page} key={page}>
 {page==='home'?<>
  {head}
  {v===0?<><section className="ra-menu">
   <small>오늘의 한 그릇</small><h1>{shop.menu} 라멘</h1>
   <Bowl idx={idx}/><b>{shop.yen}</b>
  </section>
  {tabs}
  <div className="ra-address"><MapPin size={15}/>{shop.address}</div>
  <div className="ra-row ra-info"><span>내 앞에 <b>{shop.line}팀</b></span><span>예상 대기 <b>{shop.line*5}분</b></span></div>{cta}
  </>:v===1?<><div className="ra-intro"><span><MapPin size={16}/> 서울 · 라멘 전문점</span><h1>오늘은 어느 골목에서<br/>한 끼 할까요?</h1><Soup size={58}/></div>
   <div className="ra-row ra-sort"><strong>영업 중인 매장 3</strong><button aria-pressed={sort} onClick={()=>order(!sort)}><Clock size={15}/>{sort?'기본순':'대기 짧은 순'}</button></div>
   {(sort?[1,0,2]:[0,1,2]).map(k=><button className="ra-store" data-qa={k===0?'start':undefined} key={k} onClick={()=>open(k)}>
    <Shop idx={k}/><div><b>{outlets[k].name}</b><small>{outlets[k].menu} 라멘</small><strong>{outlets[k].line}팀 · 약 {outlets[k].line*5}분</strong></div><ChevronRight size={20}/></button>)}
  <p>매장에서 대기할 인원을 선택해 주세요.</p>
  </>:<>
   <div className="ra-ticket">
    <div className="ra-row"><span>TABLE PASS</span><Utensils size={22}/><b>麺</b></div>
    <h1>몇 분이신가요?</h1>
    {people}
    <div className="ra-seats">{[1,2,3,4,5,6].map(k=><button key={k} aria-pressed={count===k} aria-label={k+'명 선택'} onClick={()=>set(k)}><i className={count>=k?'ra-on':''}/>{k}</button>)}</div>
    <div className="ra-cut"/>
    <div className="ra-row"><b>{shop.name}</b><span>앞에 {shop.line}팀　약 {shop.line*5}분</span></div><div className="ra-code"/><div className="ra-ticket-address">{shop.menu} 라멘 · {shop.address}</div>
   </div>
   <div className="ra-row"><strong>매장 선택</strong><span>서울  /  03</span></div>
   {tabs}{cta}
  </>}
 </>:<>
 <header className="ra-row"><button data-qa="back" aria-label="뒤로" onClick={()=>to(page==='cancel'?'mine':'home')}><ArrowLeft size={21}/></button><strong>{titles[page]}</strong><span style={{width:32}}/></header>
 {page==='order'?<>
  <div className="ra-branch"><Shop idx={idx}/><div><h2>{shop.name}</h2><p>{shop.address}</p></div></div>
  {tabs}
  <FlowLink to="routeType" label="매장 길찾기" subject={shop.name}/>
  <div className="ra-row ra-headcount"><b>인원</b><span>최대 6명</span></div>{people}
  <div className="ra-row"><b>{shop.line}팀 대기 중</b><strong>약 {shop.line*5}분</strong></div>
  <p>실제 매장에 접수되지 않는 체험용 대기표예요. 호출도 이 화면에서만 진행돼요.</p>
  <button data-qa="issue" className="ra-action" onClick={issue}>체험 대기표 받기 <Ticket size={21}/></button>
 </>:page==='cancel'?<>
   <h1>대기를 취소할까요?</h1>
   <p>{outlets[latest.index].name} · {latest.no}번 · {latest.people}명</p>
   <p>취소 후 다시 신청하면 새 번호를 받게 돼요.</p>
   <button data-qa="confirm" className="ra-action" onClick={()=>{change({status:'void'});to('mine')}}>대기 취소하기</button>
   <button className="ra-light" onClick={()=>to('mine')}>계속 기다리기</button>
 </>:<>
  {active?<><section className="ra-pass">
    <div className="ra-row"><b>{outlets[latest.index].name}</b><span><Users size={16}/> {latest.people}명</span></div>
    <div className="ra-digits">{latest.no}<small>번</small></div>
    <h2 role="status">{latest.left?'앞에 '+latest.left+'팀 남았어요':'입장할 차례예요!'}</h2>
    <div className="ra-meter"><div style={{width:(100-100*latest.left/(outlets[latest.index].line+1))+'%'}}/></div>
    <p>{latest.left?'예상 대기 약 '+latest.left*5+'분':'카운터에 번호를 알려 주세요.'}</p>
   </section>
   {latest.left?<><p>체험 모드에서 한 팀씩 입장시켜 보세요.</p><button className="ra-action" data-qa="next" onClick={()=>change({left:latest.left-1})}><BellRing size={20}/>{latest.left===1?'내 번호 호출하기':'다음 팀 입장'}</button></>:<button className="ra-action" data-qa="enter" onClick={()=>change({status:'done'})}>입장 완료 <Check/></button>}
   <FlowLink to="permissions" label="호출 알림 권한 확인" subject={outlets[latest.index].name}/>
   <button className="ra-light" data-qa="cancel" onClick={()=>to('cancel')}>대기 취소</button>
   </>:<div className="ra-no"><Ticket size={34}/><h2>{latest?latest.status==='done'?'입장했어요':'대기를 취소했어요':'대기표가 없어요'}</h2><button className="ra-light" onClick={()=>to('home')}>매장 보러 가기 <ArrowRight size={17}/></button></div>}
  {latest?.status==='done'&&<FlowLink to="review" label="방문 후기 남기기" subject={outlets[latest.index].name}/>}
  {passes.some(p=>p.status!=='wait')&&<h2>대기 이력</h2>}
  {passes.filter(p=>p.status!=='wait').map((p,i)=><div className="ra-row ra-old" key={i}><b>{outlets[p.index].name} · {p.no}번</b><span>{p.people}명 · {p.status==='done'?'입장 완료':'취소'}</span></div>)}
 </>}
 </>}
 </div></div>
}
