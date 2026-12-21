import {FlowLink} from '../../account'
import {useAppNav} from '../../AppNav'
import {useState,useRef,useLayoutEffect,type CSSProperties} from 'react'
import {ArrowLeft,ArrowUp,ArrowUpRight,Armchair,CalendarDays,Check,ChevronRight,Heart,History,MapPin,MessagesSquare,Star,Truck} from 'lucide-react'
import {MyEntry} from '../../account'
import {ObjectArt,Streets} from './Art'
import './shelf.css'
export {Art} from './Art'
const base={font:'Pretendard, sans-serif',gap:'15px',duration:'220ms'}
const steps=['가구 선택','상태와 운반 방법','나눔 채팅','약속 조율','수령 완료','후기 작성']
export const specs=[
 {id:'sj-shelf-01',title:'다음 주인의 방',action:'추천 가구의 상태와 크기 살펴보기',layout:'가구가 놓인 방과 나눔 이야기',nav:'편집숍과 채팅 내역',theme:{...base,bg:'#fff8ed',surface:'#fffdf8',ink:'#3e251c',muted:'#785b4b',accent:'#aa3519',onAccent:'#fff7e8',line:'#efdfcb',radius:'19px'},steps},
 {id:'sj-shelf-02',title:'가구 색인',action:'가구 종류와 사진을 비교해 고르기',layout:'컬러별 정사각형 가구 도감',nav:'품목 필터와 찜 보관함',theme:{...base,bg:'#fafbf6',surface:'#ffffff',ink:'#192d24',muted:'#576b60',accent:'#22513e',onAccent:'#ffffff',line:'#d8e2db',radius:'13px'},steps},
 {id:'sj-shelf-03',title:'이웃 지도',action:'가까운 나눔 위치와 거리를 보고 선택',layout:'공원 중심의 동네 지도와 위치 카드',nav:'지도 핀과 하단 나눔 목록',theme:{...base,bg:'#f2f7fd',surface:'#ffffff',ink:'#152846',muted:'#576786',accent:'#315ecd',onAccent:'#ffffff',line:'#dce3ee',radius:'24px'},steps}
]
const inventory=[
 {name:'월넛 라운지체어',seller:'노을',dist:180,cat:'의자',place:'공원 동문',size:'68 × 74 × 82 cm',condition:'등받이에 작은 사용감이 있어요. 단단한 원목이라 흔들림은 없어요.',move:'분리할 수 없어요. 차량으로 두 분이 옮겨 주세요.'},
 {name:'크림 테이블 조명',seller:'우디',dist:350,cat:'조명',place:'도서관 입구',size:'35 × 35 × 48 cm',condition:'조명 갓에 작은 주름이 있어요. 전구를 함께 드려요.',move:'가벼워서 장바구니에 넣어 갈 수 있어요.'},
 {name:'원목 미니 수납장',seller:'여울',dist:570,cat:'수납',place:'중앙 광장',size:'82 × 38 × 55 cm',condition:'상판에 컵 자국이 남아 있어요. 경첩은 교체했어요.',move:'무게가 16kg이에요. 카트나 차를 준비해 주세요.'},
 {name:'올리브 스툴',seller:'새봄',dist:700,cat:'의자',place:'시장 정문',size:'42 × 42 × 45 cm',condition:'패브릭은 세탁했어요. 나무 다리에 잔기스가 있어요.',move:'3kg으로 혼자 옮길 수 있어요.'}
]
const paints=['#f5e3c5','#e0e9dc','#f4dace','#e2e3ed']
type Deal={posts:string[],day:string,time:string,complete:boolean,stars:number,comment:string}
const blank:Deal={posts:[],day:'',time:'',complete:false,stars:0,comment:''}
const empty=()=>inventory.map(()=>({...blank}))
function date(i:number){const d=new Date();d.setDate(d.getDate()+i+1);return (d.getMonth()+1)+'월 '+d.getDate()+'일 ('+'일월화수목금토'[d.getDay()]+')'}
const heads={home:'',detail:'나눔 상세',all:'동네 가구',liked:'찜한 가구',history:'나눔 내역',chat:'거래 채팅',meet:'약속 정하기',agreed:'약속 확인',cancel:'약속 취소',done:'나눔 완료',review:'후기 쓰기',saved:'남긴 후기'}
type Page=keyof typeof heads
export default function Shelf({variant:v}:{variant:number,os:'ios'|'android',slot:any}){
 const style=Object.fromEntries(Object.entries(specs[v].theme).map(([k,t])=>['--sh-'+k,t])) as CSSProperties
 const [index,pick]=useState(0),[fav,like]=useState([1]),[trail,path]=useState<Page[]>(['home']),[filter,choose]=useState('전체')
 const [deals,commit]=useState(empty),[text,type]=useState(''),[day,select]=useState(date(0)),[time,slot]=useState('14:00')
 const [stars,rate]=useState(0),[comment,write]=useState('')
 const page=trail.at(-1)!,product=inventory[index],deal=deals[index],box=useRef<HTMLDivElement>(null),chat=useRef<HTMLDivElement>(null)
 const patch=(update:Partial<Deal>)=>commit(deals.map((d,i)=>i===index?{...d,...update}:d))
 const push=(p:Page)=>path(x=>[...x,p])
 const back=()=>path(x=>x.slice(0,-1))
 const home=()=>path(['home'])
 const detail=(i:number,p:Page='detail')=>{pick(i);type('');push(p)}
 const status=(i:number)=>deals[i].complete?'나눔 완료':deals[i].day?'약속 확정':deals[i].posts.length?'채팅 중':'무료 나눔'
 function arrange(){select(deal.day||date(0));slot(deal.time||'14:00');push('meet')}
 function confirm(){patch({day,time,posts:[...deal.posts,day+' '+time+' · 약속 확정']});path(['home','agreed'])}
 function send(){if(text.trim()){patch({posts:[...deal.posts,text.trim()]});type('')}}
 function review(){rate(deal.stars);write(deal.comment);push('review')}
 useLayoutEffect(()=>{box.current?.scrollTo(0,0);if(chat.current)chat.current.scrollTop=chat.current.scrollHeight},[page,deal.posts.length])
 const header=<header><strong><Armchair/>{['건네는 방','나눔 선반','가까이'][v]}</strong>
  <button data-my-record="" aria-label="거래 기록" onClick={()=>push('history')}><History size={20}/></button><button aria-label="찜 보관함" onClick={()=>push('liked')}><Heart size={20}/></button><MyEntry/></header>
 const guide=<small className="sh-guide">가상 이웃과의 나눔이에요. 실제 거래나 전송은 없어요.</small>
 const likeButton=(i:number)=><button className="sh-like" aria-pressed={fav.includes(i)} aria-label={inventory[i].name+' 찜'} onClick={()=>like(fav.includes(i)?fav.filter(n=>n!==i):[...fav,i])}><Heart size={18} fill={fav.includes(i)?'currentColor':'none'}/></button>
 const row=(i:number,record=false)=><button key={i} className="sh-line" onClick={()=>detail(i,record?(deals[i].complete?(deals[i].stars?'saved':'done'):deals[i].day?'agreed':'chat'):'detail')}>
  <i style={{background:paints[i]}}><ObjectArt n={i}/></i>
  <span>{inventory[i].name}<small>{status(i)} · {record&&deals[i].day?deals[i].day+' '+deals[i].time:inventory[i].dist+'m'}</small></span><ChevronRight size={17}/>
 </button>
 const a=<><h2>다음 방을 기다리는<br/>한 사람의 의자.</h2><button className="sh-poster" data-qa="start" onClick={()=>detail(0)}>
  <div><ObjectArt n={0}/></div><span>{inventory[0].name}<small>노을 님 · 180m · {status(0)}</small></span><ArrowUpRight size={22}/>
 </button><h3>함께 놓으면 좋은 가구</h3><div className="sh-scroll">{row(1)}{row(2)}{row(3)}</div></>
 const ids=[0,1,2,3]
 const filtered=ids.filter(i=>filter==='전체'||inventory[i].cat===filter)
 const b=<><h2>우리 동네 가구 <em>{filtered.length}</em></h2>
  <div className="sh-cats">{['전체','의자','조명','수납'].map(s=><button key={s} aria-pressed={filter===s} onClick={()=>choose(s)}>{s}</button>)}</div>
  <div className="sh-grid sh-scroll">{filtered.map((i,k)=><section key={i}><button className="sh-tile" data-qa={k?'':'start'} onClick={()=>detail(i)}>
   <div style={{background:paints[i]}}><ObjectArt n={i}/></div>{inventory[i].name}<small>{inventory[i].dist}m · {status(i)}</small></button>{likeButton(i)}</section>)}</div></>
 const c=<><h2>걸어서 만나는 이웃</h2><div className="sh-street"><Streets/>{ids.map(i=><button key={i} aria-label={inventory[i].name} className={'sh-p'+i} aria-pressed={i===index} onClick={()=>pick(i)}>
   <ObjectArt n={i}/><b>{inventory[i].dist}m</b></button>)}</div>
  <button className="sh-place" data-qa="start" onClick={()=>detail(index)}><span><small><MapPin size={15}/>{product.place} · {product.dist}m</small>{product.name}<small>{product.seller} 님 · {status(index)}</small></span><ArrowUpRight size={20}/></button></>
 const active=ids.filter(i=>deals[i].posts.length)
 const preview=<div className="sh-line sh-product"><i style={{background:paints[index]}}><ObjectArt n={index}/></i><span>{product.name}<small>{product.seller} 님 · {status(index)}</small></span>{likeButton(index)}</div>
 const checkin=<section className="sh-card"><p><CalendarDays size={18}/>{deal.day} {deal.time}</p><p><MapPin size={18}/>{product.place}</p><p><Truck size={18}/>{product.move}</p></section>
 useAppNav({
   visible:['home','all','liked','history'].includes(page),home:['추천','동네','지도'][v],onHome:home,
   tabs:[
     {label:v===0?'가구':'전체 가구',icon:'list',active:page==='all',go:()=>path(['home','all'])},
     {label:'찜',icon:'heart',active:page==='liked',go:()=>path(['home','liked'])},
     {label:v===0?'내역':'나눔 내역',icon:'history',active:page==='history',go:()=>path(['home','history'])}
   ],my:false,
   search:{hint:'가구 이름, 이웃, 거래 장소',items:inventory.map((item,i)=>({
     preview:()=><ObjectArt n={i}/>,title:item.name,detail:item.place+' · '+item.dist+'m · '+status(i),keywords:item.cat+' '+item.seller+' '+item.condition,
     go:()=>detail(i)
   }))}
 })
 return <div ref={box} className={'sh-root sh-'+v} style={style}>
  {page==='home'?<div className="sh-home">{header}{[a,b,c][v]}{guide}</div>:<div className={'sh-page'+(page==='chat'?' sh-chat':'')}>
   <header><button data-qa="back" aria-label="뒤로" onClick={back}><ArrowLeft size={21}/></button><strong>{heads[page]}</strong></header>
   {page==='all'||page==='history'||page==='liked'?<>
     {(page==='all'?ids:page==='history'?active:fav).map(i=>row(i,page==='history'))}
     {((page==='history'&&!active.length)||(page==='liked'&&!fav.length))&&<p>아직 {heads[page]}가 없어요.</p>}
     <button className="sh-link" onClick={home}>홈으로</button></>:<>
    {page==='detail'?<>
     <div className="sh-hero" style={{background:paints[index]}}><ObjectArt n={index}/></div>{preview}
     <p>{product.condition}</p><section className="sh-card"><p><Armchair size={18}/>{product.size}</p><p><Truck size={18}/>{product.move}</p><p><MapPin size={18}/>{product.place} · {product.dist}m</p></section>
     <FlowLink to="placeInfo" label="수령 장소 확인" subject={product.place}/>
     {guide}<button className="sh-main" onClick={()=>push(deal.complete?(deal.stars?'saved':'done'):'chat')}><MessagesSquare size={18}/>{deal.complete?'완료 내역':'나눔 채팅'}</button>
    </>:<>{preview}
     {page==='chat'?<>
      {guide}<div className="sh-scroll" ref={chat}>
       <p>{product.seller} · {product.place}에서 직접 가져가시면 돼요.</p>
       {deal.posts.map((s,j)=><div className="sh-sent" key={j}>{s}</div>)}
      </div>
      <form onSubmit={e=>{e.preventDefault();send()}}><input value={text} onChange={e=>type(e.target.value)} aria-label="메시지" placeholder="메시지 입력"/><button disabled={!text.trim()} aria-label="전송"><ArrowUp size={21}/></button></form>
      <FlowLink to="support" label="거래 문제 문의" subject={product.name+' 나눔'}/>
      <button className="sh-main" onClick={()=>deal.day?push('agreed'):arrange()}><CalendarDays size={19}/>{deal.day?'약속 보기':'약속 잡기'}</button>
     </>:page==='meet'?<>
      <h3>직접 만날 날짜</h3>{[0,1,2].map(d=><button className="sh-option" key={d} onClick={()=>select(date(d))} aria-pressed={date(d)===day}>{date(d)}{date(d)===day&&<Check size={17}/>}</button>)}
      <h3>이웃이 가능한 시간</h3><div className="sh-cats">{['11:00','14:00','17:00','19:00'].map(t=><button key={t} aria-pressed={time===t} onClick={()=>slot(t)}>{t}</button>)}</div>
      <p><MapPin size={18}/>{product.place}</p>
      <button className="sh-main" onClick={confirm}>약속 확정</button><button className="sh-link" onClick={back}>취소</button>
     </>:page==='agreed'?<>
      {checkin}<FlowLink to="routeType" label="약속 장소로 길찾기" subject={product.place}/><button className="sh-main" onClick={()=>push('done')}>가구 수령 확인</button>
      <button className="sh-link" onClick={arrange}>시간 변경</button><button className="sh-link" onClick={()=>push('chat')}>나눔 채팅</button><button className="sh-link" onClick={()=>push('cancel')}>약속 취소</button>
     </>:page==='cancel'?<>
      <h2>약속을 취소할까요?</h2><p>대화는 나눔 내역에 남아요.</p><button className="sh-main" onClick={()=>{patch({day:'',time:'',posts:[...deal.posts,'약속 취소']});path(['home','history'])}}>약속 취소 확정</button><button className="sh-link" onClick={back}>유지하기</button>
     </>:page==='done'&&!deal.complete?<>
      <h2>직접 받으셨나요?</h2>{checkin}
      <button className="sh-main" onClick={()=>{patch({complete:true});path(['home','done'])}}>나눔 완료하기</button><button className="sh-link" onClick={back}>아직 받지 않았어요</button>
     </>:page==='review'?<>
      <h2>이웃과의 만남은 어땠나요?</h2>
      <div className="sh-rating">{[1,2,3,4,5].map(n=><button aria-label={n+'점'} key={n} onClick={()=>rate(n)}><Star fill={n<=stars?'currentColor':'none'}/></button>)}</div>
      <textarea aria-label="후기" value={comment} onChange={e=>write(e.target.value)} placeholder="고마웠던 점을 적어 주세요."/>
      <button className="sh-main" disabled={!stars||!comment.trim()} onClick={()=>{patch({stars,comment:comment.trim()});path(['home','saved'])}}>후기 저장</button><button className="sh-link" onClick={back}>취소</button>
     </>:<>
      <h2>{deal.stars?deal.stars+'점 · 이웃에게 남긴 후기':'나눔이 완료됐어요.'}</h2>
      {deal.comment&&<p className="sh-card">{deal.comment}</p>}{guide}
      <button className="sh-main" onClick={review}>{deal.stars?'후기 수정':'후기 쓰기'}</button>
      <button className="sh-link" onClick={home}>홈으로</button>
     </>}
    </>}
   </>}
  </div>}
 </div>
}
