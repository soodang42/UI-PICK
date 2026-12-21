import {FlowLink} from '../../account'
import {useAppNav} from '../../AppNav'
import {useState,useRef,useLayoutEffect,type CSSProperties} from 'react'
import {ArrowLeft,ArrowRight,Box,Check,ChevronRight,CircleCheck,Clock,DoorOpen,Eye,History,KeyRound,MapPin,Package,PackageCheck,RotateCcw,ScanLine,Truck,Wrench} from 'lucide-react'
import {MyEntry} from '../../account'
import {Art} from './Art'
import './locker.css'
export {Art} from './Art'
const base={font:'Pretendard, sans-serif',gap:'14px',duration:'200ms'}
const steps=['도착 내역','수령 코드 조회','문 열기','물품 수령','고장 접수','반품 신청과 보관']
export const specs=[
 {id:'sj-locker-01',title:'도착한 상자',action:'도착한 택배의 알림을 열기',layout:'포근한 종이 상자 일러스트와 도착 요약',nav:'수령과 반품 도구',steps,theme:{...base,bg:'#fff9ef',surface:'#ffffff',ink:'#3b261c',muted:'#795c50',accent:'#c14312',onAccent:'#ffffff',line:'#ecdfcf',radius:'22px'}},
 {id:'sj-locker-02',title:'보관함 위치판',action:'보관함에서 불이 켜진 칸 선택',layout:'점등된 무인 보관함과 접속 상태',nav:'보관함 직접 선택과 하단 도구',steps,theme:{...base,bg:'#111d26',surface:'#1f2f3b',ink:'#f2f9f7',muted:'#b1c5ca',accent:'#9af8d4',onAccent:'#112922',line:'#334958',radius:'12px'}},
 {id:'sj-locker-03',title:'수령 패스',action:'도착 물품의 모바일 수령증 확인',layout:'수령권과 배송 경로 타임라인',nav:'배송 내역과 부가 작업 목록',steps,theme:{...base,bg:'#f1f4fe',surface:'#ffffff',ink:'#14294b',muted:'#566c89',accent:'#224adb',onAccent:'#ffffff',line:'#d8e2f3',radius:'18px'}}
]
const titles={home:'',detail:'도착 내역',key:'수령 코드',gate:'문 열기',open:'수령 확인',done:'수령 완료',report:'고장 신고',receipt:'신고 접수',send:'반품 신청',reserve:'반품 예약',deposit:'반품 보관',sent:'반품 접수',history:'이용 내역'}
type Page=keyof typeof titles
const reasons=['문이 안 열려요','화면이 안 보여요','택배가 없어요','기타']
const items=['캔버스 가방','스테인리스 컵','면 티셔츠']
const brands=['받았어요','칸 스테이션','픽업패스']
export default function Locker({variant:v}:{variant:number,os:'ios'|'android',slot:any}){
 const style=Object.fromEntries(Object.entries(specs[v].theme).map(([k,t])=>['--ql-'+k,t])) as CSSProperties
 const [trail,path]=useState<Page[]>(['home']),[picked,setPicked]=useState(false),[reveal,show]=useState(false),[issue,choose]=useState(0),[note,write]=useState('')
 const [goods,setItem]=useState(0),[reason,why]=useState(0),[stage,change]=useState(0),[checked,check]=useState(false),[target,select]=useState(0)
 const [report,post]=useState(''),[reports,count]=useState(0),[log,record]=useState(['B-12 · 물품 도착|오늘 13:40 · 한빛택배','A-03 · 수령 완료|어제 18:12 · 산들배송'])
 const ref=useRef<HTMLDivElement>(null)
 const pg=trail.at(-1)!,status=picked?'수령 완료':'수령 대기',code='052 806'
 useLayoutEffect(()=>{ref.current?.scrollTo(0,0)},[pg])
 function go(p:Page){path(t=>[...t,p])}
 function replace(p:Page){path(['home',p])}
 function back(){if(pg==='history')locate(null);path(t=>t.slice(0,-1))}
 function home(){locate(null);path(['home'])}
 function logIt(text:string){record(t=>[text,...t])}
 function detail(){show(false);go('detail')}
 function fault(n=0){select(n);choose(0);write('');go('report')}
 function returns(){if(stage===0){setItem(picked?0:1);why(0)}go(stage===2?'sent':stage===1?'reserve':'send')}
 function reportFault(){
  const desc=(target===0?'B-12':'A-06')+' · '+reasons[issue]+(note.trim()?' · '+note.trim():'')
  count(reports+1);post(desc);logIt('고장 신고 접수|'+desc);replace('receipt')
 }
 const [logFocus,locate]=useState<string|null>(null)
 useAppNav({
   visible:pg==='home'||pg==='history',
   home:['택배','보관함','수령증'][v],onHome:()=>{locate(null);home()},
   tabs:[
     {label:'반품',icon:'route',go:returns},
     {label:'이용 내역',icon:'history',active:pg==='history',go:()=>{locate(null);replace('history')}}
   ],
   search:{hint:'보관함, 택배사, 송장 끝자리',items:[
     {title:'B-12 · '+status,detail:'한빛택배 · 송장 끝자리 3827',keywords:'은하마을 101동 지하 1층',go:detail},
     ...(stage?[{title:'반품함 A-06',detail:items[goods],go:returns}]:[]),
     ...log.map(entry=>({title:entry.split('|')[0],detail:entry.split('|')[1],go:()=>{locate(entry);replace('history')}}))
   ]}
 })
 const helper=<p className="ql-help">가상 보관함이에요. 실제 기기 제어나 접수는 이뤄지지 않아요.</p>
 const place=<span className="ql-place"><MapPin size={15}/> 은하마을 101동 · 지하 1층</span>
 const brand=<header><strong><Box size={23}/>{brands[v]}</strong><button data-my-record="" aria-label="이용 내역" onClick={()=>{locate(null);go('history')}}><History size={21}/></button><MyEntry/></header>
 const detailButton=<button className="ql-cta" data-qa="start" onClick={detail}>{picked?<><Check size={18}/>수령 내역 확인</>:<>도착한 택배 확인<ArrowRight size={19}/></>}</button>
 const tools=<div className="ql-tools"><button onClick={returns}><RotateCcw size={21}/><b>{['반품 신청','반품 예약 확인','반품 내역'][stage]}</b><ChevronRight size={15}/></button><button onClick={()=>fault()}><Wrench size={20}/><b>고장 신고</b><ChevronRight size={15}/></button></div>
 const timeline=<section className="ql-route">{[['오늘 09:10','배송 출발'],['오늘 13:40','보관함 도착'],[picked?'오늘':'대기 중',picked?'수령 완료':'물품 수령']].map(([when,text],i)=><div key={text} data-lit={i<2||picked}><span>{i===0?<Truck size={16}/>:i===1?<Package size={17}/>:<Check size={17}/>}</span><b>{text}</b><small>{when}</small></div>)}</section>
 const info=<section className="ql-card"><div className="ql-row"><b>한빛택배</b><small>송장 끝자리 3827</small></div><h2>은하마을 101동</h2><p>지하 1층 무인 보관함 · B-12</p>{!picked&&<p><Clock size={15}/>내일 오후 6시까지 수령</p>}</section>
 const retCard=<section className="ql-card"><div className="ql-row"><b>{items[goods]}</b><small>{['단순 변심','상품 불량','다른 상품 도착'][reason]}</small></div><h2>반품함 A-06</h2><p>은하마을 101동 · 지하 1층</p><p>한빛택배 · 내일 오전 수거 예정</p></section>
 const accept=<button className="ql-accept" aria-pressed={checked} onClick={()=>check(!checked)}><i>{checked&&<Check size={15}/>}</i>{pg==='open'?'물품을 꺼내고 문을 닫았어요':'반품 상자를 넣고 문을 닫았어요'}</button>
 function options(items:string[],n:number,choose:(i:number)=>void){return <div className="ql-options">{items.map((s,i)=><button key={s} aria-pressed={n===i} onClick={()=>choose(i)}>{s}</button>)}</div>}
 const cancel=<button className="ql-alt" onClick={back}>취소</button>
 const finish=<button className="ql-cta" onClick={home}>홈으로</button>
 return <div className={'ql-root ql-v'+v} style={style}>
 {pg!=='home'&&<header><button data-qa="back" aria-label="뒤로" onClick={back}><ArrowLeft size={22}/></button><b>{titles[pg]}</b></header>}
 <div className={'ql-page ql-'+pg} ref={ref}>
 {pg==='home'&&<>{brand}
 {v===0?<><div className="ql-present"><h1>{picked?'택배를 잘 받았어요':'택배가 도착했어요!'}</h1>{place}<Art v={0}/></div>
 <section className="ql-card ql-box"><div className="ql-row"><strong>B-12</strong><span><b>한빛택배 · 1개</b><small>{picked?status:'내일 오후 6시까지'}</small></span><PackageCheck size={26}/></div>{detailButton}</section>{tools}</>:v===1?
 <>{place}<div className="ql-signal"><div><small>{picked?'최근 이용한 칸':'내 택배가 있는 칸'}</small><h1>B-12</h1></div><b>{status}</b></div>
 <section className="ql-panel">{Array.from({length:16},(_,i)=>i===11?<button key={i} data-qa="start" onClick={detail}><PackageCheck size={26}/><b>B-12</b></button>:<span key={i}>{String(i+1).padStart(2,'0')}<i/></span>)}</section>
 <button className="ql-guide" onClick={detail}>{picked?'수령 기록 보기':'불이 켜진 칸을 눌러 수령하세요'}<ChevronRight size={16}/></button>{tools}</>:
 <><section className="ql-ticket"><div className="ql-row"><span><ScanLine size={20}/> MOBILE PASS</span><b>{status}</b></div><small>한빛택배 · 보관함</small><strong>B-12</strong>{place}<div className="ql-perf"/>{detailButton}</section>
 <h3>배송 현황</h3>{timeline}{tools}</>}
 {helper}</>}
 {pg==='detail'&&<><h1>{picked?'수령을 마쳤어요.':'보관함을 확인해요.'}</h1>{info}{timeline}
 <FlowLink to="routeType" label="보관함 위치 확인" subject="은하마을 101동 무인 보관함"/>
 {picked?finish:<button className="ql-cta" onClick={()=>{show(false);go('key')}}><KeyRound size={18}/>수령 코드 확인</button>}
 <button className="ql-alt" onClick={()=>fault()}>문제 신고</button></>}
 {pg==='key'&&<><h1>내 수령 코드</h1>{place}<div className="ql-code"><KeyRound size={35}/><small>B-12 · 가상 코드</small><strong>{reveal?code:'••• •••'}</strong><button onClick={()=>show(!reveal)}><Eye size={17}/>{reveal?'코드 가리기':'코드 보기'}</button></div>
 {helper}<button className="ql-cta" disabled={!reveal} onClick={()=>go('gate')}>문 열기</button>{cancel}</>}
 {pg==='gate'&&<><Art v={1}/><h1>B-12 문을 열까요?</h1>{place}<p>바로 앞에 있는 보관함 번호와 수령 코드를 확인하세요.</p>
 <button className="ql-cta" onClick={()=>{check(false);replace('open')}}>B-12 열기</button>{cancel}</>}
 {pg==='open'&&<><DoorOpen size={49}/><h1>B-12 문이 열렸어요.</h1><p>물품을 꺼낸 뒤 문을 닫아 주세요.</p>{info}{accept}
 <button className="ql-cta" disabled={!checked} onClick={()=>{setPicked(true);logIt('B-12 · 수령 완료|한빛택배 · 송장 끝자리 3827');replace('done')}}>수령 완료</button>
 <button className="ql-alt" onClick={()=>fault()}>고장 신고</button></>}
 {pg==='done'&&<><CircleCheck size={56}/><h1>잘 받았어요!</h1>{info}{finish}<button className="ql-alt" onClick={returns}>반품 관리</button></>}
 {pg==='report'&&<><h1>어떤 문제가 있나요?</h1><h3>보관함 번호</h3>{options(['B-12','A-06'],target,select)}<h3>증상</h3>{options(reasons,issue,choose)}
 <textarea rows={3} aria-label="상세 내용" value={note} placeholder="상황을 더 알려 주세요. 개인 정보는 빼 주세요." onChange={e=>write(e.target.value)}/>{helper}
 <button className="ql-cta" disabled={issue===3&&!note.trim()} onClick={reportFault}>신고 접수</button>{cancel}</>}
 {pg==='receipt'&&<><CircleCheck size={47}/><h1>신고를 접수했어요.</h1><section className="ql-card"><small>가상 접수 번호 L-{1000+reports}</small><h2>{report}</h2></section>{helper}<FlowLink to="support" label="신고 처리 문의" subject={'고장 신고 L-'+(1000+reports)}/>{finish}</>}
 {pg==='send'&&<><h1>어떤 물품을 보낼까요?</h1><h3>반품 가능한 물품</h3>{options(picked?items:items.slice(1),picked?goods:goods-1,n=>setItem(n+(picked?0:1)))}
 <h3>반품 사유</h3>{options(['단순 변심','상품 불량','다른 상품 도착'],reason,why)}{retCard}{helper}
 <button className="ql-cta" onClick={()=>{change(1);logIt('반품 예약|'+items[goods]+' · A-06');replace('reserve')}}>반품함 예약</button>{cancel}</>}
 {pg==='reserve'&&<><h1>반품함을 예약했어요.</h1>{retCard}<p>물품을 포장하고 보관함 앞에서 문을 열어 주세요.</p>
 <button className="ql-cta" onClick={()=>{check(false);go('deposit')}}>A-06 열기</button>
 <button className="ql-alt" onClick={home}>나중에 보관</button><button className="ql-alt" onClick={()=>{change(0);logIt('반품 예약 취소|'+items[goods]);home()}}>예약 취소</button></>}
 {pg==='deposit'&&<><DoorOpen size={47}/><h1>A-06에 넣어 주세요.</h1>{retCard}{accept}<button className="ql-cta" disabled={!checked} onClick={()=>{change(2);logIt('반품 보관 완료|'+items[goods]+' · A-06');replace('sent')}}>반품 보관 완료</button><button className="ql-alt" onClick={()=>fault(1)}>고장 신고</button></>}
 {pg==='sent'&&<><CircleCheck size={48}/><h1>반품 수거 대기 중</h1>{retCard}{helper}<FlowLink to="support" label="반품 수거 문의" subject={items[goods]+' · A-06'}/>{finish}</>}
 {pg==='history'&&<><h1>내 보관함 기록</h1>{logFocus&&<button className="ql-alt" onClick={()=>locate(null)}>전체 기록 보기</button>}{log.filter(item=>!logFocus||item===logFocus).map((entry,i)=><section className="ql-event" key={i}><History size={20}/><span><b>{entry.split('|')[0]}</b><small>{entry.slice(entry.indexOf('|')+1)}</small></span></section>)}{helper}{finish}</>}
 </div></div>
}
