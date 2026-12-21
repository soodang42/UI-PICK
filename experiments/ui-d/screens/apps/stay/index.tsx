import {FlowLink} from '../../account'
import {useState,type CSSProperties,type ReactNode} from 'react'
import {ArrowLeft,ArrowRight,BedDouble,CalendarDays,Check,ChevronLeft,ChevronRight,Circle,CircleCheck,Heart,House,KeyRound,MapPin,Minus,Plus,Search,SlidersHorizontal,Sun,Ticket,TreePine,Waves,X,Columns2} from 'lucide-react'
import {MyEntry} from '../../account'
import {Room,views} from './Room'
import './stay.css'

const font='Pretendard, sans-serif'
const palette=[
 {bg:'#FBF9F4',surface:'#FFFFFF',ink:'#222F35',muted:'#586564',accent:'#204C5A',onAccent:'#FFFFFF',line:'#E2E1D7',radius:'8px',font,gap:'18px',duration:'220ms'},
 {bg:'#FFF4EA',surface:'#FFFCF8',ink:'#3C211D',muted:'#765C54',accent:'#AD3F26',onAccent:'#FFFFFF',line:'#EAD9CC',radius:'21px',font,gap:'17px',duration:'180ms'},
 {bg:'#EFF4F1',surface:'#FFFFFF',ink:'#122D28',muted:'#586960',accent:'#186243',onAccent:'#FFFFFF',line:'#D3E1D8',radius:'17px',font,gap:'15px',duration:'200ms'}
]
const steps=['객실 등급','연박 요금','예약 확인','데모 결제','체크인','체크아웃']
export const specs=[
 {id:'sj-stay-01',title:'바다에 머물다',action:'여행 화보에서 숙소 살펴보기',layout:'한 공간씩 넘기는 대형 객실 화보와 여행 수첩',nav:'추천·검색·찜·내 여행 하단 탭과 검색 도구',theme:palette[0],steps:['숙소 선택','날짜와 인원',...steps]},
 {id:'sj-stay-02',title:'쉼표 달력',action:'떠날 수 있는 날짜부터 선택',layout:'일몰의 숙소와 머무는 날을 잇는 예약 달력',nav:'날짜 선택과 여행지 검색 탭, 요금 비교',theme:palette[1],steps:['체크인 날짜','연박 기간','숙소 비교',...steps]},
 {id:'sj-stay-03',title:'초록길 스테이',action:'숙소 이름·지역을 검색해 객실 비교',layout:'지역 선택과 객실 카드, 금액과 평점, 찜 필터',nav:'통합 검색창과 비교·찜·내 여행 탭',theme:palette[2],steps:['검색','찜','인원 조절',...steps]}
]
const brands=['머무름','햇살스테이','초록길']
const names=['바람의 집','꽃담 별채','숲마루']
const towns=['제주 구좌','통영 미륵도','강원 평창']
const types=['바다','골목','숲']
const slogans=['등대가 보이는 아침','분홍 꽃이 피는 골목','고요한 숲 한가운데']
const costs=[113000,89000,105000]
const stars=['4.97','4.88','4.93']
const intro=['바람에 들리는 파도 소리. 창을 열면 유채꽃과 푸른 수평선이 눈앞에 펼쳐져요.','따뜻한 흙벽과 아치 창이 있는 집이에요. 꽃이 핀 골목을 따라 항구로 산책해 보세요.','저녁이면 숲에 등을 밝히는 오두막이에요. 나무 그늘 아래 마련한 작은 마루에서 차를 즐겨요.']
const tiers=['스탠다드','스위트','독채']
const rooms=['퀸 침대 1개 · 샤워실','퀸 침대 2개 · 티 테이블','침실 3개 · 거실과 주방']
const priceAdd=[0,52000,134000]
const payment=['간편 결제','카드 •• 5573']
const wk=['월','화','수','목','금','토','일']
const fmt=(n:number)=>n.toLocaleString('ko-KR')+'원'
const seq=(n:number)=>Array.from({length:n},(_,i)=>i)
const day=(n:number)=>'1월 '+n+'일 ('+wk[(n+3)%7]+')'
const date=(n:number,k:number)=>'1월 '+n+'일 – '+(n+k)+'일 · '+k+'박'
const weekend=(n:number)=>(n+3)%7===4||(n+3)%7===5
const partial=(hotel:number,n:number,t:number,head:number)=>costs[hotel]+priceAdd[t]+(weekend(n)?24000:0)+Math.max(0,head-2)*10000
const sum=(h:number,n:number,t:number,head:number,nights:number)=>seq(nights).reduce((a,b)=>a+partial(h,n+b,t,head),0)
type Trip={id:number,h:number,n:number,t:number,head:number,nights:number,method:number,status:number}
type Phase='홈'|'숙소 찾기'|'숙소 소개'|'날짜와 인원'|'객실 고르기'|'예약 확인'|'내 여행'|'예약 상세'|'예약 취소'|'체크인'|'객실 열쇠'|'보관함'|'숙소 비교'
const status=['예약 확정','투숙 중','체크아웃 완료','예약 취소됨']
export function Art({v}:{v:number}){
 return <div className={'stz-art stz-art'+v}>{v===0?<Room n={0}/>:v===1?<><img alt="" src={views[1]}/><i><Sun size={23}/></i></>:<><img src={views[2]} alt=""/><Room n={2}/></>}</div>
}
export default function Stay({variant:v}:{variant:number,os:'ios'|'android',slot:any}){
 const [stack,move]=useState<Phase[]>(['홈']),[h,pick]=useState(v),[n,checkin]=useState(6),[nights,sleep]=useState(2),[head,size]=useState(2),[t,grade]=useState(0)
 const [query,search]=useState(''),[filter,filterBy]=useState(0),[liked,like]=useState<number[]>([2]),[method,pay]=useState(0),[agree,accept]=useState(false)
 const [ordering,sort]=useState(0),[area,region]=useState(0),[expanded,expand]=useState(false),[empty,hideSold]=useState(false)
 const [history,save]=useState<Trip[]>([]),[focus,select]=useState(0)
 const theme=Object.fromEntries(Object.entries(palette[v]).map(([k,x])=>['--stz-'+k,x])) as CSSProperties
 const page=stack.at(-1)!,go=(p:Phase)=>move(a=>[...a,p]),back=()=>move(a=>a.length>1?a.slice(0,-1):a),home=()=>move(['홈'])
 const stay=history.find(r=>r.id===focus),total=sum(h,n,t,head,nights)
 const min=Math.ceil(head/2)-1
 const sold=(i:number,g:number)=>history.some(x=>x.h===i&&x.t===g&&x.n<n+nights&&n<x.n+x.nights&&x.status<2)
 const roomFor=(i:number)=>seq(3).find(g=>g>=min&&!sold(i,g))
 const price=(i:number)=>roomFor(i)===undefined?Infinity:sum(i,n,roomFor(i)!,head,nights)
 const found=page==='보관함'?liked:[2,0,1].filter(i=>(!area||i+1===area)&&(!filter||filter===i+1)&&(!empty||roomFor(i)!==undefined)&&query.trim().split(/\s+/).every(word=>[names[i],towns[i],types[i],slogans[i],intro[i]].join('').replaceAll(' ','').includes(word))).sort((a,b)=>ordering===1?price(a)-price(b):ordering===2?Number(stars[b])-Number(stars[a]):0)
 const chips=[area,filter,ordering,Number(empty)].filter(Boolean).length
 function clear(){search('');filterBy(0);sort(0);region(0);hideSold(false)}
 function book(){
   if(!agree||sold(h,t)||t<min)return
   const id=history.length+1
   save([{id,h,n,t,head,nights,method,status:0},...history]);select(id);accept(false);move(['홈','예약 상세'])
 }
 function update(status:number){
   save(history.map(x=>x.id===focus?{...x,status}:x))
   move(['홈',status===1?'객실 열쇠':'예약 상세'])
 }
 function inspect(i:number){pick(i);go('숙소 소개')}
 function explore(){move(v===2?['홈']:['홈','숙소 찾기'])}
 function next(){
   grade(roomFor(h)??min);accept(false);go('객실 고르기')
 }
 const row=(title:string,value:string)=><div className="stz-row"><span>{title}</span><b>{value}</b></div>
 const primary=(s:string,onClick:()=>void,off=false,qa=false)=><button className="stz-fill" onClick={onClick} disabled={off} data-qa={qa?'start':undefined}>{s}<ArrowRight size={17}/></button>
 const alt=(s:string,onClick:()=>void)=><button className="stz-alt" onClick={onClick}>{s}</button>
 const nav=<div className="stz-header"><b className="stz-brand">{v===0?<Waves size={23}/>:v===1?<Sun size={22}/>:<TreePine size={22}/>}{brands[v]}</b>
   {v===0?<button className="stz-tool" onClick={explore}><Search size={17}/><span style={{overflow:'hidden',textOverflow:'ellipsis'}}>{query||'어디로 갈까요?'}</span></button>:v===2?<button className="stz-tool" onClick={()=>go('날짜와 인원')}><CalendarDays size={17}/>여행 일정</button>:<button className="stz-tool" onClick={()=>go('숙소 비교')}><Columns2 size={17}/>숙소 비교</button>}<MyEntry/></div>
 const navSteps:Phase[]=v===2?['홈','숙소 비교','보관함','내 여행']:['홈','숙소 찾기','보관함','내 여행']
 const tabs=<nav className="stz-tabs" aria-label="숙소 탐색">{navSteps.map((x,i)=>{
   const Icon=[v===0?Waves:v===1?CalendarDays:Search,v===2?Columns2:Search,Heart,Ticket][i]
   return <button data-my-record={x==='내 여행'||undefined} aria-pressed={page===x} key={x} onClick={()=>move(i?['홈',x]:['홈'])}><Icon size={19}/>{[[ '추천','일정','검색'][v],v===2?'비교':'검색','찜','내 여행'][i]}</button>
 })}</nav>
 const counter=(s:string,num:number,fn:(n:number)=>void,max:number,u:string)=><div className="stz-row"><b>{s}</b><div className="stz-counter"><button aria-label={s+' 줄이기'} disabled={num<=1} onClick={()=>fn(num-1)}><Minus size={17}/></button><b>{num+u}</b><button aria-label={s+' 늘리기'} disabled={num>=max} onClick={()=>fn(num+1)}><Plus size={17}/></button></div></div>
 const fav=(i:number)=><button className="stz-heart" aria-label={names[i]+' 찜'} aria-pressed={liked.includes(i)} onClick={()=>like(liked.includes(i)?liked.filter(x=>x!==i):[i,...liked])}><Heart size={19} fill={liked.includes(i)?'currentColor':'none'}/></button>
 const calendar=<><div className="stz-flex"><b>2027년 1월</b><small>체크인 선택</small></div><div className="stz-calendar">{wk.map(x=><small key={x}>{x}</small>)}{seq(4).map(i=><i key={'blank'+i}/>)}{seq(17).map(i=>i+1).map(i=><button key={i} aria-pressed={n===i} aria-label={day(i)} data-in={i>n&&i<n+nights} disabled={i>14} onClick={()=>checkin(i)}>{i}</button>)}</div>
 {counter('숙박',nights,sleep,3,'박')}{counter('인원',head,size,6,'명')}<p>체크인 {day(n)} · 체크아웃 {day(n+nights)}</p></>
 const results=<>{found.map((i,j)=>{
   const g=roomFor(i)
   return <div key={i} className="stz-result"><button onClick={()=>inspect(i)} data-qa={v===2&&page==='홈'&&!j?'start':undefined}><div><Room n={i} grade={g}/></div>
   <div><small>{towns[i]} · ★ {stars[i]}</small><h2>{names[i]}</h2><p>{g!==undefined?tiers[g]+' · '+head+'명':'선택 일정 마감'}</p><strong>{g===undefined?'다른 날짜 선택':nights+'박 '+fmt(sum(i,n,g,head,nights))}</strong></div></button>{fav(i)}</div>
 })}{!found.length&&<div className="stz-center"><BedDouble size={34}/><h2>{page==='보관함'?'아직 찜한 곳이 없어요':'조건에 맞는 곳이 없어요'}</h2><p>{page==='보관함'?'좋아하는 숙소에서 하트를 눌러 보세요.':'검색어나 여행지를 바꿔 보세요.'}</p>{alt('전체 숙소',()=>{clear();explore()})}</div>}</>
 const criteria=<button className="stz-row" onClick={()=>go('날짜와 인원')}><CalendarDays size={18}/><span>{date(n,nights)} · {head}명</span>변경<ChevronRight size={15}/></button>
 const searchRow=<div className="stz-find"><label><Search size={19}/><input type="search" placeholder="숙소 이름이나 여행지 검색" aria-label="숙소 검색" value={query} onChange={e=>search(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'&&!e.nativeEvent.isComposing)e.currentTarget.blur()}}/>{query&&<button aria-label="검색어 지우기" onClick={()=>search('')}><X size={16}/></button>}</label><button className="stz-filter" aria-expanded={expanded} onClick={()=>expand(!expanded)}><SlidersHorizontal size={18}/>필터{chips||''}</button></div>
 const criteriaPanel=expanded&&<div className="stz-options">
   <div className="stz-flex"><b>지역</b><button className="stz-link" onClick={clear}>검색 조건 초기화</button></div>
   <div className="stz-filters">{['전국','제주','통영','강원'].map((x,i)=><button key={x} aria-pressed={area===i} onClick={()=>region(i)}>{x}</button>)}</div>
   <div className="stz-filters">{['추천순','낮은 가격','높은 평점'].map((x,i)=><button key={x} aria-pressed={ordering===i} onClick={()=>sort(i)}>{x}</button>)}</div>
   <button className="stz-row" role="checkbox" aria-checked={empty} onClick={()=>hideSold(!empty)}>{empty?<CircleCheck size={19}/>:<Circle size={19}/>}예약 가능한 곳만</button>
   {primary(found.length+'곳 보기',()=>expand(false))}</div>
 const receipt=(i:number,a:number,b:number,c:number,d:number)=><div className="stz-info">{row(names[i],tiers[b]+' · '+c+'명')}{row('체크인',day(a)+' 15시')}{row('체크아웃',day(a+d)+' 11시')}{seq(d).map(j=><div key={j}>{row(day(a+j)+(weekend(a+j)?' 주말':''),fmt(partial(i,a+j,b,c)))}</div>)}{row(d+'박 합계',fmt(sum(i,a,b,c,d)))}</div>
 let body:ReactNode,foot:ReactNode
 if(page==='홈'&&v===0){
   body=<div className="stz-main stz-cover"><div className="stz-flex"><small>머무름 추천　0{h+1} / 03</small>{fav(h)}</div>
   <h1>{slogans[h]}</h1><button data-qa="start" className="stz-scene" onClick={()=>inspect(h)}><Room n={h}/></button>
   <div className="stz-pager"><button aria-label="이전 공간" onClick={()=>pick((h+2)%3)}><ChevronLeft/></button>
    <span><b>{names[h]}</b><small>{towns[h]} · 1박 {fmt(costs[h])}부터</small></span>
    <button aria-label="다음 공간" onClick={()=>pick((h+1)%3)}><ChevronRight/></button></div>
   <button className="stz-row" onClick={explore}>여행지 검색<MapPin size={17}/></button></div>
   foot=primary('이 공간 둘러보기',()=>inspect(h))
 }else if(page==='홈'&&v===1){
   body=<div className="stz-main stz-sun"><div><span><h1>햇살 아래<br/>며칠간 쉴까요?</h1><p>1월 초에 떠나는 여행</p></span><div><Art v={1}/></div></div>{calendar}</div>
   foot=primary(nights+'박 · '+head+'명 숙소 찾기',explore,false,true)
 }else if(page==='보관함'){
   body=<div className="stz-main stz-list"><h1>찜한 숙소 {liked.length}곳</h1>{criteria}{results}</div>
 }else if(page==='숙소 비교'){
   body=<div className="stz-main stz-list"><h1>같은 날짜로 비교</h1><p>선택한 인원이 머물 수 있는 가장 저렴한 객실을 골랐어요.</p>{criteria}
    {seq(3).sort((a,b)=>price(a)-price(b)).map((i,j)=><button key={i} className="stz-compare" onClick={()=>inspect(i)}>
     <span><b>{names[i]} · {stars[i]}</b><small>{towns[i]} · {roomFor(i)===undefined?'마감':tiers[roomFor(i)!]}</small></span><strong>{roomFor(i)===undefined?'마감':fmt(price(i))}</strong><ChevronRight size={15}/></button>)}</div>
 }else if(page==='홈'||page==='숙소 찾기'){
   body=<div className="stz-main stz-list">{v===1&&<h2 className="stz-query">어디로 떠나세요?</h2>}{searchRow}{criteriaPanel}
   <div className="stz-filters">{['전체',...types].map((x,i)=><button key={i} aria-pressed={i===filter} onClick={()=>filterBy(i)}>{x}</button>)}{v!==2&&<button onClick={()=>go('숙소 비교')}><Columns2 size={15}/>비교</button>}</div>
   {criteria}{results}</div>
 }else if(page==='숙소 소개'){
   body=<><div className="stz-view"><Room n={h} grade={roomFor(h)??0}/></div><div className="stz-main"><div className="stz-flex"><h1>{names[h]}</h1>{fav(h)}</div><p>{towns[h]} · ★ {stars[h]}</p>
    <FlowLink to="reviews" label="숙박 후기" subject={names[h]}/>
    <FlowLink to="talk" label="숙소에 문의하기" subject={names[h]+' · 호스트'}/>
    <h2 className="stz-sub">{slogans[h]}</h2><p>{intro[h]}</p>{row('체크인 · 체크아웃','15시 · 11시')}{row('1박 기본가',fmt(costs[h])+'부터')}<p>1월 1~14일 입실 · 최대 3박 가능</p></div></>
   foot=primary('날짜와 인원 선택',()=>go('날짜와 인원'))
 }else if(page==='날짜와 인원'){
   const previous=stack.at(-2)
   const isFind=previous!=='숙소 소개'
   body=<div className="stz-main">{calendar}<h2 className="stz-sub">추가 요금</h2><p>금·토 1박에 24,000원, 3인부터 1인 1박에 10,000원이 더해져요.</p></div>
   foot=primary(isFind?'검색에 적용':'객실 고르기',isFind?back:next)
 }else if(page==='객실 고르기'){
   body=<div className="stz-main"><h1>{names[h]}</h1><p>{date(n,nights)} · {head}명</p>
   {tiers.map((x,i)=><button key={i} className="stz-pick" disabled={sold(h,i)||i<min} aria-pressed={t===i} onClick={()=>grade(i)}><span><b>{x}</b><small>{rooms[i]} · 최대 {(i+1)*2}명</small><strong>{sold(h,i)?'예약 마감':i<min?'인원 초과':nights+'박 '+fmt(sum(h,n,i,head,nights))}</strong></span>{t===i?<CircleCheck size={20}/>:<Circle size={20}/>}</button>)}
   {sold(h,t)?<p>다른 날짜를 선택해 주세요.</p>:receipt(h,n,t,head,nights)}</div>
   foot=primary('예약서 보기',()=>{accept(false);go('예약 확인')},sold(h,t))
 }else if(page==='예약 확인'){
   body=<div className="stz-main"><h2>{slogans[h]}</h2>{receipt(h,n,t,head,nights)}
    <h2>결제 수단</h2>{payment.map((x,i)=><button key={i} className="stz-pick" aria-pressed={method===i} onClick={()=>{pay(i);accept(false)}}>{x}</button>)}
    <button role="checkbox" aria-checked={agree} className="stz-row" onClick={()=>accept(!agree)}>{agree?<CircleCheck size={21}/>:<Circle size={21}/>}숙박 일정과 요금에 동의합니다.</button></div>
   foot=<>{primary(fmt(total)+' 예약하기',book,!agree)}<small className="stz-note">예약 데모 · 실제 결제와 숙박은 제공하지 않아요.</small></>
 }else if(page==='내 여행'){
   body=<div className="stz-main"><h1>나의 예약 {history.length}</h1>{!history.length&&<div className="stz-center"><Ticket size={44}/><h2>아직 예약이 없어요</h2></div>}
   {history.map(x=><button className="stz-row" key={x.id} onClick={()=>{select(x.id);go('예약 상세')}}><span><b>{names[x.h]}</b><small>{date(x.n,x.nights)}</small></span>{status[x.status]}<ChevronRight size={16}/></button>)}</div>
   foot=primary('여행 찾기',home)
 }else if(page==='예약 상세'&&stay){
   const a=stay
   body=<div className="stz-main"><h1>{status[a.status]}</h1><p>데모 예약 #00{a.id} · {payment[a.method]}</p>{receipt(a.h,a.n,a.t,a.head,a.nights)}
    {a.status<2&&<FlowLink to="routeType" label="숙소 가는 길" subject={names[a.h]}/>}
    {a.status===2&&<FlowLink to="review" label="숙박 후기 작성" subject={names[a.h]}/>}
    {!a.status&&alt('예약 취소',()=>go('예약 취소'))}</div>
   foot=!a.status?primary('체크인하기',()=>go('체크인')):a.status===1?primary('내 열쇠 보기',()=>go('객실 열쇠')):primary('내 여행 보기',()=>move(['홈','내 여행']))
 }else if(page==='예약 취소'&&stay){
   body=<div className="stz-main"><h1>여행을 취소할까요?</h1><p>체크인 전에는 전액 취소돼요.</p>{row('취소 금액',fmt(sum(stay.h,stay.n,stay.t,stay.head,stay.nights)))}</div>
   foot=<div className="stz-actions">{alt('예약 유지',back)}{primary('취소 확정',()=>update(3))}</div>
 }else if(page==='체크인'&&stay){
   body=<div className="stz-main"><h1>체크인할까요?</h1><p>예약한 날짜에 도착한 것으로 진행해요.</p>{receipt(stay.h,stay.n,stay.t,stay.head,stay.nights)}<p>체크인 후에는 예약을 취소할 수 없어요.</p></div>
   foot=primary('객실 열쇠 받기',()=>update(1))
 }else if(page==='객실 열쇠'&&stay){
   body=<div className="stz-main"><div className="stz-key"><KeyRound size={32}/><h1>{names[stay.h]}</h1><b>{(stay.h+1)*100+stay.t+1}호</b><span>체크아웃　{day(stay.n+stay.nights)} 11시</span></div><p>체크인 완료 · 실제 출입 기능은 없어요.</p></div>
   foot=primary('체크아웃',()=>update(2))
 }
 return <div className={'stz-app stz-v'+v} style={theme}>{page==='홈'?nav:<div className="stz-bar"><button data-qa="back" aria-label="뒤로" onClick={back}><ArrowLeft size={21}/></button><b>{page}</b><button aria-label="처음으로" onClick={home}><House size={20}/></button></div>}
 <div key={page} className="stz-scroll">{body}</div>{foot&&<div className="stz-foot">{foot}</div>}{navSteps.includes(page)&&tabs}</div>
}
