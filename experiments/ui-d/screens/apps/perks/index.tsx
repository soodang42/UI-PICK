import {FlowLink} from '../../account'
import {useLayoutEffect,useState,useRef,type CSSProperties} from 'react'
import {ArrowLeft,ChevronRight,Search,X,House,Utensils,CalendarDays,Ticket,History,ScanLine,AlertCircle,ArrowRight,AlarmClock,Check,Minus,Plus} from 'lucide-react'
import {MyEntry} from '../../account'
import {Art} from './Art'
import './perks.css'
import {Dish} from './Art'
export {Art} from './Art'
const steps=["요일 선택","식단 검색","소진 대안","알레르기 표시","가상 식권 주문","사용 또는 취소"]
export const specs=[
 {"id":"sj-perks-01","title":"오늘의 식탁","action":"오늘의 추천 메뉴 확인","layout":"아이보리 식탁과 큰 음식 일러스트","nav":"추천 메뉴와 검색 탭","theme":{"bg":"#fff8eb","surface":"#ffffff","ink":"#381f15","muted":"#815746","accent":"#c33f18","onAccent":"#ffffff","line":"#eedcca","font":"Pretendard, sans-serif","radius":"21px","gap":"14px","duration":"210ms"},steps},
 {"id":"sj-perks-02","title":"요일별 식단","action":"점심 메뉴를 날짜별로 확인","layout":"숫자 중심 달력과 매거진 목록","nav":"요일별 메뉴와 식권함","theme":{"bg":"#f9fcf7","surface":"#ffffff","ink":"#133f37","muted":"#5b7369","accent":"#116654","onAccent":"#ffffff","line":"#d4e2dd","font":"Pretendard, sans-serif","radius":"13px","gap":"14px","duration":"210ms"},steps},
 {"id":"sj-perks-03","title":"디지털 식권 상점","action":"남은 식권 수로 고르기","layout":"저녁색 식권과 절취선 그래픽","nav":"식권·식단·이용 내역","theme":{"bg":"#1b2f2e","surface":"#27403d","ink":"#fffbea","muted":"#bed6ce","accent":"#f8d878","onAccent":"#253c2c","line":"#45615b","font":"Pretendard, sans-serif","radius":"19px","gap":"14px","duration":"210ms"},steps}
]
const brands=["한끼 식당","점심표","식권상점"]
const titles={"home":"","search":"주간 식단 검색","detail":"메뉴 소개","order":"식권 주문","done":"주문 완료","tickets":"내 식권","ticket":"식권 상세","empty":"식권 소진","use":"식권 사용","cancel":"식권 취소","history":"주문 내역"}
type Page=keyof typeof titles

const foods=[
 {name:'봄나물 비빔밥',side:'미역국 · 오이무침',tags:['달걀','대두'],cost:4900},
 {name:'돈가스 카레',side:'양배추 샐러드 · 피클',tags:['밀','우유'],cost:5600},
 {name:'그릴 치킨 샐러드',side:'곡물빵 · 과일',tags:['밀','달걀'],cost:5300},
 {name:'온천 달걀 우동',side:'유부초밥 · 단무지',tags:['달걀','밀','대두'],cost:4800}
]
const week=['월','화','수','목','금']
const menu=[0,1,2,3,3,1,2,0,0,2]
const time=(i:number)=>'12월 '+(21+Math.floor(i/2))+'일 ('+week[Math.floor(i/2)]+') · '+(i%2?'B':'A')+'코너'
const won=(n:number)=>n.toLocaleString('ko-KR')+'원'
type Order={id:number,food:number,count:number,status:'사용 가능'|'사용 완료'|'주문 취소'}
export default function Perks({variant:v}:{variant:number,os:'ios'|'android',slot:any}){
 const style=Object.fromEntries(Object.entries(specs[v].theme).map(([k,x])=>['--pkm-'+k,x])) as CSSProperties
 const [trail,path]=useState<Page[]>(['home']),pg=trail.at(-1)!,ref=useRef<HTMLDivElement>(null)
 useLayoutEffect(()=>{ref.current?.scrollTo(0,0)},[pg])
 const home=()=>path(['home']),back=()=>path(t=>t.slice(0,-1)),go=(page:Page)=>path(t=>[...t,page]),replace=(page:Page)=>path(['home',page])
 const finish=<button className="pkm-alt" onClick={home}>홈으로</button>
 const cancel=<button className="pkm-alt" onClick={back}>취소</button>
 const scroll=useRef<Record<string,number>>({})
 useLayoutEffect(()=>{const n=ref.current;if(!n)return
  n.scrollTop=scroll.current[pg]??0
  const remember=()=>{scroll.current[pg]=n.scrollTop}
  n.addEventListener('scroll',remember);return()=>n.removeEventListener('scroll',remember)
 },[pg])
 const tab=(p:Page,label:string,Icon:typeof Search)=><button aria-current={p===pg?'page':undefined} data-my-record={p==='history'?'':undefined} data-tab={p} onClick={()=>p===pg?ref.current?.scrollTo(0,0):p==='home'?home():replace(p)}><i><Icon size={20}/></i>{label}</button>
 const [q,query]=useState('')
 const find=<form className="pkm-find" onSubmit={e=>e.preventDefault()}><Search size={20}/><input aria-label="검색어" placeholder={'메뉴, 반찬, 표시 재료 검색'} value={q} onChange={e=>query(e.target.value)}/>{q&&<button type="button" aria-label="검색어 지우기" onClick={()=>query('')}><X size={17}/></button>}</form>
 const [day,pick]=useState(0),[id,choose]=useState(0),[qty,amount]=useState(1),[checked,toggle]=useState(false)
 const [ticket,select]=useState(0),[purchases,setPurchases]=useState<Order[]>([]),[only,stockOnly]=useState(false),[tag,focus]=useState('')
 const [stock,change]=useState([8,0,12,2,16,5,3,8,0,1])
 const food=foods[menu[id]],current=purchases.find(t=>t.id===ticket)
 const unused=purchases.filter(t=>t.status==='사용 가능')
 const sorted=[day*2,day*2+1].sort((a,b)=>Number(stock[a]===0)-Number(stock[b]===0))
 const matches=menu.map((n,i)=>i).filter(i=>{
  const f=foods[menu[i]]
  return (!only||stock[i])&&(!tag||f.tags.includes(tag))&&q.trim().split(/\s+/).every(s=>(f.name+' '+f.side+' '+time(i)+' '+f.tags.join(' ')).includes(s))
 })
 const tabs=<nav className="pkm-tabs" aria-label="식당 메뉴">{tab('home',v===1?'주간 메뉴':'홈',v===1?CalendarDays:House)}{tab('search','메뉴 검색',Search)}{tab('tickets','내 식권',Ticket)}{tab('history','주문 내역',History)}</nav>
 function detail(i:number){choose(i);amount(1);toggle(false);go(stock[i]?'detail':'empty')}
 function open(t:Order){select(t.id);go('ticket')}
 function buy(){
  if(!stock[id]||qty>stock[id]){replace('empty');return}
  const t:Order={id:105+purchases.length,food:id,count:qty,status:'사용 가능'}
  setPurchases([t,...purchases]);select(t.id);change(stock.map((n,i)=>i===id?n-qty:n));replace('done')
 }
 function finishOrder(status:Order['status']){
  if(!current||current.status!=='사용 가능')return
  if(status==='주문 취소')change(stock.map((n,i)=>i===current.food?n+current.count:n))
  setPurchases(purchases.map(t=>t.id===ticket?{...t,status}:t));replace('ticket')
 }
 const note=<p className="pkm-note">모든 메뉴와 재료 표시는 가상이에요. 실제 알레르기 판단에 쓰지 마세요. 결제는 이뤄지지 않아요.</p>
 const header=<header><strong><Utensils size={21}/>{brands[v]}</strong>
 <button aria-label="식단 검색" onClick={()=>go('search')}><Search size={21}/></button><MyEntry/></header>
 const days=<div className="pkm-days">{week.map((d,i)=><button key={d} onClick={()=>pick(i)} aria-pressed={day===i}><small>{d}</small><b>{21+i}</b></button>)}</div>
 const stamp=(i:number)=><em data-empty={!stock[i]}>{stock[i]?stock[i]+'장 남음':'소진'}</em>
 function row(i:number,first=false){const f=foods[menu[i]]
  return <button key={i} className="pkm-line" data-food={i} data-qa={first?'start':undefined} onClick={()=>detail(i)}><Dish n={menu[i]}/><span><small>{time(i)}</small><b>{f.name}</b><small>{won(f.cost)}</small></span>{stamp(i)}</button>
 }
 const tags=(i:number)=><div className="pkm-tag"><b><AlertCircle size={15}/>가상 알레르기 표시</b><span>{foods[menu[i]].tags.join(' · ')}</span></div>
 const hero=sorted[0],f=foods[menu[hero]]
 const main=<button className="pkm-main" data-qa="start" onClick={()=>detail(hero)}>메뉴 자세히<ArrowRight size={17}/></button>
 const code=current&&<section className="pkm-proof"><small>가상 식권 · #{current.id}</small><h1>{foods[menu[current.food]].name}</h1>
 <p>{time(current.food)}</p><div className="pkm-head"><h2>{current.count}인분</h2><b>{current.status}</b></div><i/><small>체험 전용 · 실제 사용 불가</small></section>
 return <div className={'pkm-root pkm-v'+v} style={style}>
 {pg!=='home'&&<header><button aria-label="뒤로" data-qa="back" onClick={back}><ArrowLeft size={22}/></button><b>{titles[pg]}</b></header>}
 <div ref={ref} className={'pkm-page pkm-'+pg}>
 {pg==='home'&&<>{header}
 {v===0?<><div className="pkm-head"><h1>오늘의 점심</h1><small>12월 21일 월요일</small></div>
 <div className="pkm-table"><Dish n={menu[hero]}/><div className="pkm-head"><h2>{f.name}</h2><b>{won(f.cost)}</b></div><small>{f.side}</small>{main}</div>{row(sorted[1])}</>:v===1?
 <><div className="pkm-head"><h1>12월 넷째 주</h1><small>점심 · 11:30 – 14:00</small></div>
 {days}<div className="pkm-menu">{sorted.map((s,i)=>row(s,i===0))}</div><button className="pkm-alt" onClick={()=>go('search')}><Search size={18}/>재료로 메뉴 찾기</button></>:<>
 <div className="pkm-head"><h1>이번 주 식권</h1><button onClick={()=>go('tickets')}>보유 {unused.length}건<ChevronRight size={15}/></button></div>
 {days}<div className="pkm-coupon"><div className="pkm-head"><b>{hero%2?'B':'A'}코너 · 점심</b>{stamp(hero)}</div>
 <div className="pkm-choice"><Dish n={menu[hero]}/><span><h2>{f.name}</h2><b>{won(f.cost)}</b></span></div><i/>{main}</div>
 {row(sorted[1])}</>}{note}</>}
 {pg==='search'&&<>{find}<small>표시된 재료로 찾기 · 가상 정보</small>
 <div className="pkm-quick">{['달걀','우유','대두','밀'].map(k=><button key={k} aria-pressed={tag===k} onClick={()=>focus(tag===k?'':k)}>{k}</button>)}<button aria-pressed={only} onClick={()=>stockOnly(!only)}>남은 메뉴</button></div>
 <div className="pkm-head"><h2 aria-live="polite">결과 {matches.length}개</h2><button onClick={()=>{query('');focus('');stockOnly(false)}}>조건 초기화</button></div>
 {matches.length?<div className="pkm-group">{matches.map(i=>row(i))}</div>:<p>일치하는 메뉴가 없어요. 재료나 검색어를 바꿔 보세요.</p>}{note}</>}
 {pg==='detail'&&<><Dish n={menu[id]}/><div className="pkm-head"><h1>{food.name}</h1>{stamp(id)}</div><p>{food.side}</p>
 <section className="pkm-card"><b>{time(id)}</b><div className="pkm-row"><AlarmClock size={17}/>11:30 – 14:00</div>{tags(id)}</section>{note}
 <button className="pkm-main" onClick={()=>go('order')}>{won(food.cost)} · 식권 주문</button>{cancel}</>}
 {pg==='empty'&&<><Dish n={menu[id]}/><h1>식권이 소진됐어요.</h1><p>{food.name} · {time(id)}</p><h2>대신 가능한 메뉴</h2>
 {stock.some(Boolean)?row(stock[id^1]?id^1:stock.findIndex(n=>n>0)):<p>이번 주 식권이 모두 소진됐어요.</p>}{finish}</>}
 {pg==='order'&&<><h1>{food.name}</h1><small>{time(id)}</small><section className="pkm-card">
 <div className="pkm-head"><b>수량</b><div className="pkm-counter"><button aria-label="수량 줄이기" disabled={qty<=1} onClick={()=>amount(qty-1)}><Minus size={17}/></button>{qty}<button aria-label="수량 늘리기" disabled={qty>=stock[id]} onClick={()=>amount(qty+1)}><Plus size={17}/></button></div></div>
 {tags(id)}<div className="pkm-head"><b>가상 합계</b><h2>{won(qty*food.cost)}</h2></div></section>
 {note}<button className="pkm-agree" aria-pressed={checked} onClick={()=>toggle(!checked)}><i>{checked&&<Check size={16}/>}</i>모의 주문임을 확인했어요</button>
 <button className="pkm-main" disabled={!checked} onClick={buy}>가상 식권 발급</button>{cancel}</>}
 {pg==='done'&&<><h1>주문을 마쳤어요.</h1>{code}<button className="pkm-main" onClick={()=>replace('tickets')}>내 식권 보기</button>{finish}</>}
 {(pg==='history'||pg==='tickets')&&<><h1>{pg==='tickets'?'사용 가능한 식권':'주문 내역'}</h1>
 <FlowLink to="stamps" label="방문 스탬프와 음료 교환"/>
 {(pg==='tickets'?unused:purchases).map(t=><button key={t.id} className="pkm-line" onClick={()=>open(t)}><Dish n={menu[t.food]}/><span><small>#{t.id} · {time(t.food)}</small><b>{foods[menu[t.food]].name} {t.count}인분</b><small>{t.status} · {won(t.count*foods[menu[t.food]].cost)}</small></span><ChevronRight size={18}/></button>)}
 {!(pg==='tickets'?unused:purchases).length&&<><Art v={2}/><p>아직 식권이 없어요.</p><button className="pkm-main" onClick={()=>go('search')}>메뉴 찾기</button></>}{note}</>}
 {pg==='ticket'&&current&&<>{code}{current.status==='사용 완료'&&<FlowLink to="review" label="오늘 식단에 별점 남기기" subject={foods[menu[current.food]].name}/>} {current.status==='사용 가능'&&<><button className="pkm-main" onClick={()=>go('use')}><ScanLine size={19}/>식권 사용</button><button className="pkm-alt" onClick={()=>go('cancel')}>주문 취소</button></>}{finish}</>}
 {(pg==='use'||pg==='cancel')&&<><h1>{pg==='use'?'식권을 사용할까요?':'주문을 취소할까요?'}</h1>{code}{note}
 <button className="pkm-main" onClick={()=>finishOrder(pg==='use'?'사용 완료':'주문 취소')}>{pg==='use'?'가상 사용 확정':'주문 취소 확정'}</button>{cancel}</>}
 </div>{['home','search','tickets','history'].includes(pg)&&tabs}</div>
}
