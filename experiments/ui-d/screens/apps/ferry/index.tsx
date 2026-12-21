import {FlowLink} from '../../account'
import {useAppNav} from '../../AppNav'
import {useState,useEffect} from 'react'
import {ArrowLeft,ArrowRight,Bike as Icon,Check,ChevronRight,History,KeyRound,Lock,MapPin,Navigation,Pause,Play,Route} from 'lucide-react'
import {MyEntry} from '../../account'
import {Art,City,pins} from './Art'
import './ferry.css'
export {Art}
const shared={font:'Pretendard, sans-serif',duration:'200ms',gap:'14px'}
const steps=['대여소와 목적지','이용 요금','잠금 해제','경로 이동','반납','이용 기록']
export const specs=[
 {id:'sj-ferry-01',title:'우리 동네 자전거',action:'주변 대여소를 지도에서 선택',layout:'공원과 강이 있는 동네 지도와 대여소 시트',nav:'지도 핀과 대여 카드',steps:['대여소 지도',...steps],theme:{...shared,bg:'#FCFCF6',ink:'#192C21',surface:'#EDF1E8',muted:'#526456',accent:'#183923',onAccent:'#C3FD80',line:'#D4E2D7',radius:'19px'}},
 {id:'sj-ferry-02',title:'한 대 바로 타기',action:'눈앞에 있는 자전거 번호 입력',layout:'자전거 도면과 기기 번호 입력판',nav:'번호 선택과 잠금 해제',steps:['기기 선택',...steps],theme:{...shared,bg:'#17201E',ink:'#F9F8F0',surface:'#283430',muted:'#BFCAC5',accent:'#FFD454',onAccent:'#191F1D',line:'#475652',radius:'12px'}},
 {id:'sj-ferry-03',title:'노을길 산책',action:'시간별 추천 자전거길에서 경로 고르기',layout:'풍경 삽화와 예상 요금을 담은 경로 목록',nav:'추천 노선 선택',steps:['노선 둘러보기',...steps],theme:{...shared,bg:'#F4F0FF',ink:'#31244E',surface:'#FFFFFF',muted:'#67597D',accent:'#48308C',onAccent:'#FFFFFF',line:'#DDD3F2',radius:'18px'}}
]
const hubs=['숲길공원','한빛역','강변광장']
const distances=[130,280,440]
const racks=[[1058,1063,1072,1078],[2043,2054,2072],[3077,3099]]
const tracks=[{title:'공원 지름길',km:1.4,min:8},{title:'벚나무 산책로',km:3.2,min:19},{title:'강변 노을길',km:2.5,min:14}]
const money=(min:number)=>(500+Math.max(0,min-5)*80).toLocaleString('ko-KR')+'원'
type Page='home'|'route'|'open'|'ride'|'return'|'records'
type Trip={id:number,a:number,b:number,n:number,min:number}
const labels={home:'',route:'이용 경로',open:'잠금 해제',ride:'이동 중',return:'반납 확인',records:'이용 기록'}
export default function App({variant:v,os}:{variant:number,os:'ios'|'android',slot:any}){
 const [page,go]=useState<Page>('home'),[stock,save]=useState(racks)
 const [a,A]=useState(0),[b,B]=useState(1),[bike,N]=useState(racks[0][0]),[code,type]=useState('1058')
 const [min,time]=useState(0),[moving,move]=useState(false),[history,log]=useState<Trip[]>([]),[done,msg]=useState(false)
 const i=a+b-1,t=tracks[i],arrived=min>=t.min
 const at=stock.findIndex(s=>s.includes(+code))
 const free=(x:number)=>stock[x].length<6,ok=!!stock[a].length&&stock[a].includes(bike)&&free(b)
 const dest=(x:number)=>hubs.findIndex((_,j)=>j!==x&&free(j))
 const change=(x:number)=>{A(x);if(b===x||!free(b))B(dest(x));N(stock[x][0])}
 const start=()=>{if(v===1){if(at===-1)return;change(at);N(+code)}go('route')}
 const choose=(x:number,y:number)=>{A(x);B(y);N(stock[x][0]);go('route')}
 const home=()=>{go('home');msg(false);move(false);time(0);const x=stock.findIndex(s=>s.length>0);A(x);B(dest(x));N(stock[x][0]);type(String(stock[x][0]))}
 const back=()=>{if(page==='home'||page==='records')home();else if(page==='return')go('ride');else if(page==='open')go('route');else if(page==='ride')move(!moving);else go('home')}
 useEffect(()=>{
  if(page!=='ride'||!moving||arrived)return
  const handle=window.setTimeout(()=>time(x=>Math.min(x+1,t.min)),1000)
  return()=>clearTimeout(handle)
 },[page,moving,min,t.min])
 const submit=()=>{
  if(!ok||!arrived)return
  save(stock.map((s,j)=>j===a?s.filter(x=>x!==bike):j===b?[bike,...s]:s))
  log([{a,b,n:bike,min,id:history.length+1},...history]);msg(true);go('records')
 }
 useAppNav({
   visible:page==='home'||page==='route'||page==='records',
   home:['대여 지도','번호 입력','코스'][v],onHome:()=>{if(done)home();else go('home')},
   tabs:[
     {label:'이용 경로',icon:'route',active:page==='route',go:()=>{
       if(!stock[a].includes(bike)){const x=stock.findIndex(s=>s.length>0);change(x);type(String(stock[x][0]))}
       msg(false);go('route')
     }},
     {label:'이용 기록',icon:'history',active:page==='records',go:()=>go('records')}
   ],
   search:{hint:'대여소, 코스, 자전거 번호 찾기',items:[
     ...hubs.flatMap((title,i)=>stock[i].length?[{title,detail:'대여 가능 '+stock[i].length+'대 · '+distances[i]+'m',go:()=>{msg(false);change(i);type(String(stock[i][0]));go('route')}}]:[]),
     ...tracks.flatMap((track,j)=>{
       const x=j===2?1:0,y=j===0?1:2
       return [[x,y],[y,x]].filter(([u,z])=>stock[u].length&&free(z)).map(([u,z])=>({title:track.title,detail:hubs[u]+' → '+hubs[z]+' · '+track.min+'분',go:()=>{msg(false);type(String(stock[u][0]));choose(u,z)}}))
     }),
     ...stock.flatMap((ids,i)=>ids.map(id=>({title:'자전거 #'+id,detail:hubs[i]+' 대여소',go:()=>{msg(false);change(i);N(id);type(String(id));go('route')}})))
   ]}
 })
 const board=(r:Trip)=><div className="vxb-panel">
  <div className="vxb-row"><span>{hubs[r.a]} → {hubs[r.b]}</span><b>{money(r.min)}</b></div>
  <div className="vxb-row"><small>#{r.n}　·　{r.min}분　·　{tracks[r.a+r.b-1].km} km</small><small>반납 완료</small></div>
 </div>
 const starts=<div className="vxb-pick">{hubs.map((x,j)=><button disabled={!stock[j].length} key={j} aria-pressed={a===j} onClick={()=>change(j)}>{x}<small>{stock[j].length}대</small></button>)}</div>
 const details=<div className="vxb-panel">
  <div className="vxb-row"><small>출발</small><b>{hubs[a]} · #{bike}</b></div>
  <div className="vxb-row"><small>도착</small><b>{hubs[b]} · {6-stock[b].length}자리</b></div>
  <div className="vxb-row"><small>{t.km} km · {t.min}분</small><strong>{money(t.min)}</strong></div>
 </div>
 const travel=page==='ride'||page==='return'
 return <div className={'vxb-app vxb-v'+v} data-system={os}><div className="vxb-body" key={page}>
 {page==='home'?<>
  <header><b><Icon size={25}/>{['바퀴','PEDAL.','돌아봄'][v]}</b><aside><button data-my-record="" onClick={()=>go('records')}><History size={16}/>이용 기록</button><MyEntry/></aside></header>
  {v===0?<><div className="vxb-map">
   <City active/>
   {pins.map(([x,y],j)=><button key={j} aria-pressed={a===j} aria-label={hubs[j]+' 선택'} style={{left:x/3.2+'%',top:y/2.6+'%'}} onClick={()=>change(j)}>
    <Icon size={17}/>{stock[j].length}<span>{hubs[j]}</span></button>)}
   <i>가상 위치</i>
  </div>
  <div className="vxb-info">
   <div className="vxb-row"><h1>{hubs[a]}</h1><b><Navigation size={16}/> {distances[a]} m</b></div>
   <p>대여 가능 {stock[a].length}대　·　반납 가능 {6-stock[a].length}자리</p>
   {starts}
  </div>
  </>:v===1?<>
   <div className="vxb-row"><h1>바로 타기</h1><span className="vxb-chip">CITY BIKE</span></div>
   <div className="vxb-bike"><Art v={1}/></div>
   <label className="vxb-label">자전거 번호<input value={code} onChange={e=>type(e.target.value.replace(/[^0-9]/g,'').slice(0,4))} inputMode="numeric" onFocus={e=>e.currentTarget.select()} placeholder="숫자 4자리"/></label>
   <p>{at!==-1?hubs[at]+'에서 빌릴 수 있어요.':code.length===4?'등록되지 않은 번호예요. 아래에서 선택하세요.':'가까운 자전거를 눌러도 돼요.'}</p>
   <div className="vxb-numbers">{stock.flat().slice(0,6).map(x=><button key={x} onClick={()=>type(''+x)} aria-pressed={x===+code}>#{x}</button>)}</div>
  </>:<>
   <div className="vxb-banner"><Art v={2}/><span><Route size={15}/>　오늘의 자전거길</span></div>
   <div className="vxb-row"><h1>가볍게 한 바퀴</h1><small>예상 요금</small></div>
   <div className="vxb-choices">{tracks.map((x,j)=>{
    const u=j===2?1:0,z=j===0?1:2,reverse=!stock[u].length||!free(z)
    const left=reverse?z:u,right=reverse?u:z
    return <button key={j} disabled={!stock[left].length||!free(right)} onClick={()=>choose(left,right)}>
     <i>{x.min}<small>분</small></i><span><b>{x.title}</b><small>{hubs[left]} → {hubs[right]}</small></span>
     {money(x.min)}<ChevronRight size={16}/></button>
   })}</div>
  </>}
  <footer><button className="vxb-main" data-qa="start" onClick={start} disabled={v===1?at===-1:false}>{(v===1&&at===-1)?'번호를 선택해 주세요':v===0?'대여 경로 정하기':v===1?'이 자전거 선택':'직접 경로 만들기'}<ArrowRight size={18}/></button></footer>
 </>:<>
  <header className="vxb-nav">{page==='ride'?<span/>:<button data-qa="back" aria-label="이전 화면" onClick={back}><ArrowLeft size={21}/></button>}<b>{labels[page]}</b></header>
  {(page==='route'||travel)&&<div className="vxb-route"><City active route={[a,b,travel?min/t.min:0]}/><span><MapPin size={16}/> {t.title} · {t.km} km</span></div>}
  {page==='route'&&<>
   <h2>빌리는 곳</h2>{starts}
   {stock[a].length>0&&<div className="vxb-numbers">{stock[a].map(n=><button key={n} aria-pressed={n===bike} onClick={()=>N(n)}>#{n}</button>)}</div>}
   <h2>반납할 곳</h2>
   <div className="vxb-pick">{hubs.map((x,j)=>a!==j&&<button key={j} disabled={!free(j)} aria-pressed={b===j} onClick={()=>B(j)}>{x}<small>{6-stock[j].length}자리</small></button>)}</div>
   <div className="vxb-row"><span>예상 {t.min}분</span><strong>{money(t.min)}</strong></div>
   <FlowLink to="routeType" label="반납소까지 길찾기" subject={hubs[b]+' 반납소'}/>
   <p>기본 5분 500원, 이후 1분마다 80원이에요.</p>
   <footer><button data-qa="open" className="vxb-main" disabled={!ok} onClick={()=>go('open')}>이 경로로 빌리기</button></footer>
  </>}
  {page==='open'&&<>
   <div className="vxb-lock"><Lock size={38}/></div><h1>#{bike} 잠금을 풀까요?</h1>
   {details}<p>잠금을 풀면 이동이 시작돼요. 이 화면은 가상 주행으로 실제 기기 연결이나 요금 결제가 없어요.</p>
   <footer><button className="vxb-main" data-qa="unlock" onClick={()=>{time(0);move(true);go('ride')}}><KeyRound size={18}/>잠금 해제</button></footer>
  </>}
  {page==='ride'&&<>
   <div className="vxb-row"><h1>{arrived?'도착했어요':hubs[b]+'까지'}</h1><b>{arrived?hubs[b]:t.min-min+'분'}</b></div>
   <div className="vxb-progress"><i style={{width:min/t.min*100+'%'}}/></div>
   <div className="vxb-panel">
    <div className="vxb-row"><small>이동 거리</small><b>{(t.km*min/t.min).toFixed(1)} km</b></div>
    <div className="vxb-row"><small>이용 시간</small><b>{min}분</b></div>
    <div className="vxb-row"><small>현재 요금</small><strong>{money(min)}</strong></div>
   </div>
   <p>가상 주행 · 1초가 1분으로 흘러요.</p>
   {!arrived&&<div className="vxb-row">
    <button onClick={()=>move(!moving)}>{moving?<Pause size={18}/>:<Play size={18}/>}{moving?'일시 정지':'계속 이동'}</button>
    <button data-qa="arrive" onClick={()=>time(t.min)}>도착까지 이동<ChevronRight size={16}/></button>
   </div>}
   <footer><button className="vxb-main" data-qa="return" disabled={!arrived} onClick={()=>go('return')}>{arrived?'여기에 반납하기':'도착하면 반납할 수 있어요'}</button></footer>
  </>}
  {page==='return'&&<>
   <h1>{hubs[b]}에 반납할까요?</h1>{details}<p>자전거를 잠그면 이동이 끝나고 기록이 남아요.</p>
   <footer><button data-qa="lock" className="vxb-main" onClick={submit}><Lock size={19}/>잠그고 반납</button></footer>
  </>}
  {page==='records'&&<>
   {done&&<div className="vxb-row"><h1>반납을 마쳤어요</h1><Check size={22}/></div>}
   {history.length?history.map(x=><article key={x.id}>{board(x)}<FlowLink to="support" label="이용 요금 문의" subject={'자전거 #'+x.n+' · '+x.min+'분'}/></article>):<div className="vxb-empty"><Icon size={42}/><h2>첫 자전거를 빌려 보세요</h2><p>반납한 뒤 이곳에서 시간과 요금을 확인할 수 있어요.</p></div>}
   <footer><button data-qa="home" className="vxb-main" onClick={home}>홈으로</button></footer>
  </>}
 </>}
 </div></div>
}
