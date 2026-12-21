import {useId,type ReactNode} from 'react'
import type {ExploreProps} from './ExploreTypes'
import {explorePlan} from './explore-config'
import coast from './assets/scene0.webp'
import {
 Search,ArrowUpRight,ArrowRight,ChevronRight,Check,SlidersHorizontal,
 Train,Utensils,BedDouble,BookOpen,House,Footprints,Car,Gauge,Wrench,MessageCircle,Users,MessagesSquare,
 Sunrise,Sunset,Repeat2,Package,Grid2X2,ReceiptText,FileText,Image,Shirt,Truck,WashingMachine,
 PawPrint,Pill,Dog,Wind,Sun,CloudSun,Droplets,CalendarDays,BottleWine,Recycle,Leaf,Apple,Wheat,
 Armchair,Lamp,Archive as Cabinet,Video,Camera,Play,Scissors,Ticket,Luggage as Baggage,Plane,
 Coffee,CupSoda,Soup,Salad,Flower,ShoppingBag,Bean,MapPin,Plus,Minus,Ruler,Bookmark
} from 'lucide-react'
import {ProductArt,items as produce} from './apps/basket/produce'
import {Ascent,Runner,Universe} from './apps/mission/art'
import {Face} from './apps/circle/Face'
import {Paper} from './apps/scanner/Art'
import {ObjectArt,Streets} from './apps/shelf/Art'
import {Pup} from './apps/ward/Art'
import {Sample} from './apps/sortit/Art'
import {pics} from './apps/petcam/Art'
import {Dish} from './apps/perks/Art'
import {Linen} from './apps/sky/Art'
import {Motif} from './apps/stitch/Art'
import cam0 from './assets/product0.webp'
import cam1 from './assets/product1.webp'
import cam2 from './assets/product2.webp'
import cam3 from './assets/product3.webp'
import './explore-life.css'

const shelves:Record<string,[string,...(typeof Search)[]]>={
 basket:['무엇을 담을까요?',Leaf,Apple,Wheat],split:['어디에 쓴 돈인가요?',Train,Utensils,BedDouble],
 mission:['미션 종류',BookOpen,House,Footprints],car:['차량 관리 항목',Car,Gauge,Wrench],
 circle:['대화에서 찾기',Users,MessagesSquare,MessageCircle],crew:['근무 구분',Sunrise,Sunset,Repeat2],
 laundry:['어떤 서비스가 필요하세요?',WashingMachine,Shirt,Truck],locker:['택배 보관 기록',Package,Grid2X2,ReceiptText],
 scanner:['문서 형태',ReceiptText,FileText,Image],shelf:['가구 종류',Armchair,Lamp,Cabinet],
 ward:['돌봄 기록',Dog,Footprints,Pill],sortit:['무엇을 배출하세요?',BottleWine,Recycle,CalendarDays],
 petcam:['두부의 활동',House,PawPrint,Video],perks:['메뉴 분류',Salad,Utensils,Soup],
 sky:['건조 조건',Wind,Sun,Shirt],stitch:['만들고 싶은 도안',Flower,ShoppingBag,Bean],
 kiosk:['어떤 음료를 찾으세요?',Coffee,CupSoda,Sun],tailor:['수선할 옷',Scissors,Ruler,Shirt],
 cardcase:['짐 종류',Shirt,Ticket,Baggage],resale:['카메라 종류',Camera,Grid2X2,Bookmark]
}
const all=[0,1,2,3,4,5]
const money=(n:number)=>n.toLocaleString('ko-KR')+'원'
const rank=(n:number)=>String(n+1).padStart(2,'0')

// Keep the kiosk's hand-drawn takeaway cups, with the catalogue's own item order.
function Cup({i,hot=false}:{i:number,hot?:boolean}){
 const k='eycup'+useId().replaceAll(':',''),g=(j:number)=>'url(#'+k+j+')'
 const dark=['#8B4E2E','#331D1A','#9B502A','#F59C15','#457234'][i]
 const milk=['#FFF2D7','#A05225','#F3E0BE','#F7DC44','#DCE7B3'][i]
 return <svg width="100%" height="100%" viewBox="0 0 224 224" aria-hidden>
 <defs>
 <clipPath id={k+'cup'}><path d="M49 53H175L161 191Q113 208 63 191Z"/></clipPath>
 {[[milk,dark,dark],[dark,milk,milk],['#FFFEF6','#FFFAEB','#D9BCA3'],['#96674D','#653A27','#28170B']].map(([x,y,z],j)=><linearGradient id={k+j} key={j} x1="0" y1="0" x2=".1" y2="1"><stop stopColor={x}/><stop offset=".5" stopColor={y}/><stop offset="1" stopColor={z}/></linearGradient>)}
 <linearGradient id={k+4}><stop stopColor="white" stopOpacity=".62"/><stop offset=".17" stopColor="white" stopOpacity=".04"/><stop offset=".79" stopColor="#411500" stopOpacity="0"/><stop offset="1" stopColor="#391B0D" stopOpacity=".3"/></linearGradient>
 </defs>
 <ellipse cx="116" cy="200" rx="72" ry="11" fill="#532813" opacity=".12"/>
 <g clipPath={'url(#'+k+'cup)'}>
 <rect x={36} y={40} width={149} height={169} fill={g(1)}/>
 <path d="M25 64H178V93Q132 90 138 141Q121 153 105 111T52 128Z" fill={g(0)} opacity=".65"/>
 {Array.from({length:38},(_,n)=><circle key={n} cx={55+n*31%112} cy={63+n*43%133} r={n%3+.6} fill={i===3?'#D67E04':'#FFE5BC'} opacity=".4"/>)}
 {i===3&&<g transform="translate(135 142) rotate(-15)"><circle r="31" fill="#FFC923" stroke="#FFF4C1" strokeWidth={4}/>{[0,60,120,180,240,300].map(x=><path d="M0 0V29" key={x} stroke="#FFF9D9" strokeWidth={2.5} transform={'rotate('+x+')'}/>)}</g>}
 {hot&&<rect width={200} height={220} fill={g(3)}/>}
 <rect x={40} y={40} width={150} height={170} fill={g(4)}/>
 <path d="M63 71L74 178M160 66L153 141" stroke="white" strokeWidth={4} opacity=".4" strokeLinecap="round"/>
 </g>
 <ellipse cx={112} cy={53} rx={65} ry={19} fill={i===0?g(2):g(0)} stroke="#FFFAE8" strokeWidth={2}/>
 {hot?<><path d="M49 52L56 34Q104 18 170 35L175 52Z" fill="#4C3224"/><ellipse cx="112" cy="35" rx="57" ry="13" fill={g(3)}/></>:i===0?<g>
 <path d="M48 51Q48 36 70 33Q70 18 98 22Q123 8 141 26Q162 28 162 38Q193 53 151 61Q101 73 48 51" fill={g(2)}/>
 {Array.from({length:38},(_,n)=><circle key={n} cx={80+n*39%64} cy={25+n*71%32} r={n%3+.5} fill="#82572A" opacity=".61"/>)}
 </g>:Array.from({length:6},(_,n)=><rect key={n} x={63+n*17} y={35+n%2*10} width={22} height={16} rx={4} transform={'rotate('+((n%3-1)*24)+' '+(71+n*17)+' 44)'} fill="#FFFFFA" stroke="#FFFFFA" opacity=".55"/>)}
 <circle cx="111" cy="133" r="26" fill={['#BA3920','#18593D','#4A305C','#175E53','#CA3024'][i]}/>
 <path d="M96 137Q113 114 126 137M96 143Q113 122 126 143" fill="none" stroke="#FFF7DF" strokeLinecap="round" strokeWidth="3"/>
 </svg>
}

const fruit=(i:number)=>i===1?<svg viewBox="0 0 100 100"><path d="M52 29Q44 12 56 4" stroke="#592c24" strokeWidth="5" fill="none" strokeLinecap="round"/><path d="M51 20Q60 1 83 11Q76 33 51 20Z" fill="#74aa33"/><path d="M50 27C5 5 3 72 33 90Q40 94 50 88Q66 97 75 84C100 44 86 13 50 27" fill="#d33520"/><path d="M27 36Q20 42 21 56" fill="none" stroke="#ffb790" strokeWidth="5" strokeLinecap="round"/></svg>:i===2||i===5?<svg viewBox="0 0 100 100"><path d="M11 37L44 16L90 34V69L54 86L11 68Z" fill="#ebc49c"/><path d="M11 37L44 16L90 34L55 54Z" fill={i===2?'#fffdf5':'#cea27e'}/><path d="M55 54L90 34V69L54 86Z" fill="#caa477"/><path d="M11 51L54 69L90 50V67L54 85L11 67Z" fill={i===2?'#608f6b':'#b06226'}/></svg>:<ProductArt product={produce[[5,11,0,3,0][i]]}/>
const avatar=(i:number)=><Face n={[2,4,2,1,6,1][i]}/>
const docs=(i:number)=><Paper n={[0,2,1][i%3]}/>
const image=(i:number)=><ObjectArt n={[0,1,2,3,1,2][i]}/>
const sample=(i:number)=>i%3===2?<CalendarDays size={39}/>:<Sample n={[0,1,0,0,3][i]}/>
const photo=(i:number)=><img src={pics[[3,1,0,3,2,0][i]]} alt=""/>
const dish=(i:number)=><Dish n={[0,1,3,0,2,3][i]}/>
const fabric=(i:number)=><svg width="100%" height="100%" viewBox="-60 -15 120 130"><Linen i={i===2?0:1}/></svg>
const motif=(i:number)=><Motif v={i%3}/>
const cup=(i:number)=><Cup i={[0,3,1,2,1,4][i]} hot={i===2||i===5}/>
const camera=(i:number)=><img src={[cam0,cam1,cam3,cam0,cam2,cam3][i]} alt=""/>

// The same visual travels from a home card into its search hit and detail.
export function lifePicture(app:string,i:number,v:number):ReactNode | null {
 if(i<0||i>5||!Number.isInteger(i))return null
 if(app==='petcam')return photo(i)
 if(app==='resale')return camera(i)
 if(app==='sortit'&&i%3===2||app==='sky'&&i%3!==2)return null
 const art:Record<string,(n:number)=>ReactNode>={basket:fruit,circle:avatar,scanner:docs,shelf:image,sortit:sample,perks:dish,sky:fabric,stitch:motif,kiosk:cup}
 const draw=art[app]
 if(!draw)return null
 return <span className={'ey-visual ey-visual-'+app+' ey-visual-v'+v} aria-hidden>{draw(i)}</span>
}

export function ExploreLife(p:ExploreProps){
 const {app,v,mode,items,open,star,find,category,media,cats,data,set}=p
 if(!shelves[app])return <>{p.field}</>
 const [label,...icons]=shelves[app], {facts}=explorePlan(app,v)
 const Icon=(n:number,size=21)=>{const I=icons[n%3];return <I size={size} strokeWidth={1.8}/>}
 const head=(s:string,right?:ReactNode)=><div className="ey-head"><h2>{s}</h2>{right}</div>
 const name=(i:number)=>items[i].name
 const scope='ey-'+app+'-'+v
 const state=(key:string,init:any)=>data[scope+key]??init
 const update=(key:string,value:any)=>set({[scope+key]:value})
 const sub=(s:ReactNode)=><span className="ey-sub">{s}</span>
 const go=(i:number,children:ReactNode,cls='ey-inline')=><button className={cls} data-nb="item" key={i} onClick={()=>open(i)}>{children}</button>
 const query=(text:string,style='pill')=><button data-nb="open" aria-label={p.object+' 검색 열기'} className={'ey-find ey-'+style} onClick={()=>find()}><Search size={style==='lead'?24:19}/><span>{text}</span>{style==='lead'||style==='line'?<ArrowUpRight size={18}/>:null}</button>
 const settings=<button className="ey-tool" aria-label="검색 조건" onClick={p.filter}><SlidersHorizontal size={18}/></button>
 const tags=(labels=cats,cls='')=><div className={'ey-cats '+cls}>{labels.map((s,k)=><button key={k} onClick={()=>category(k)}>{Icon(k,17)}<span>{s}</span></button>)}</div>
 const keywords=(words:string[])=><div className="ey-words">{words.map(w=><button key={w} onClick={()=>find(w)}>#{w}</button>)}</div>
 const cover=(node:ReactNode,cls='')=><span className={'ey-pic '+cls}>{node}</span>
 const tabs=(titles:string[],key='sel',cls='',init=0)=><div className={'ey-seg '+cls}>{titles.map((text,j)=><button key={j} aria-pressed={state(key,init)===j} onClick={()=>update(key,j)}>{text}</button>)}</div>
 const filtered=(key='sel')=>all.filter(i=>!state(key,0)||i%3===state(key,0)-1)
 const mark=(t:string)=><span className="ey-mark">{t}</span>
 const rows=(idx:number[],desc:(i:number)=>ReactNode=()=>null,pic:(i:number)=>ReactNode=i=>Icon(i),cls='',end:(i:number)=>ReactNode=i=>star(i))=><div className={'ey-rows '+cls}>{idx.map(i=><div key={i}>{go(i,<>{cover(pic(i))}<span><b>{name(i)}</b>{sub(desc(i))}</span></>,'ey-hit')}{end(i)}</div>)}</div>
 const tiles=(idx:number[],pic:(i:number)=>ReactNode,desc:(i:number)=>ReactNode=i=>items[i].cat,cls='')=><div className={'ey-tiles '+cls}>{idx.map(i=><section key={i}>{go(i,<>{cover(pic(i))}<b>{name(i)}</b>{sub(desc(i))}</>,'ey-tile')}{star(i)}</section>)}</div>
 const frame=(children:ReactNode)=><div className={'ey-life ey-'+app+' ey-v'+v}>{children}</div>
 const bar=(n:number)=><div className="ey-meter"><i style={{width:n+'%'}}/></div>
 const blob=(title:string,meta:string,image:ReactNode,id:number,cls='')=>go(id,<><span>{sub(meta)}<strong>{title}</strong><ArrowRight size={20}/></span>{cover(image)}</>,'ey-spot '+cls)
 const words:Record<string,string>={basket:'두부 사과 감귤',split:'점심 기차표 호텔',mission:'노트 조깅 물',car:'필터 엔진오일 점검',circle:'유나 산책 책',crew:'목요일 토요일 교대',laundry:'이불 재킷 수거',locker:'반품함 보관함 수령',scanner:'전시 내역서 인쇄',shelf:'스툴 조명 원목',ward:'산책 급식 알림',sortit:'페트병 주스병 초록동',petcam:'낮잠 렌즈 산책',perks:'우동 카레 치킨',sky:'셔츠 햇볕 수건',stitch:'코스터 네트백 모자',kiosk:'라떼 아메리카노 유자',tailor:'기장 어깨 안감',cardcase:'여권 충전기 세면',resale:'트윈 일안 포켓'}
 if(mode==='discover'){
 const seeds=words[app].split(' ')
 const group=Object.keys(shelves).indexOf(app)
 return frame(<>{head(label)}{(v+group)%3===0?<>{tags(cats,'ey-bins')}{keywords(seeds)}</>:(v+group)%3===1?<div className="ey-short">{cats.map((x,i)=><div key={i}><button onClick={()=>category(i)}>{Icon(i,17)}{x}</button><button onClick={()=>find(seeds[i])}>{seeds[i]} <ArrowUpRight size={15}/></button></div>)}</div>:<>{tags(cats,'ey-light')}<div className="ey-shortcut">{seeds.map((word,i)=><button onClick={()=>find(word)} key={word}><b>{rank(i)}</b>{word}</button>)}</div></>}</>)
 }
 const sel:number=state('sel',0)
 if(app==='basket'){
 const price=facts.map(f=>Number(f.replace(/\D/g,''))),counts:number[]=data.dockAmounts??[1,1,0,0,0,0]
 const cost=counts.reduce((s,n,i)=>s+n*price[i],0)
 const list=<div className="ey-quantity">{filtered().map(i=><section key={i}>{go(i,<>{cover(fruit(i))}<span>{name(i)}{sub(money(price[i]))}</span></>,'ey-hit')}<div>{[-1,1].map(n=><button key={n} disabled={counts[i]+n<0||counts[i]+n>99} aria-label={name(i)+(n>0?' 추가':' 빼기')} onClick={()=>set({dockAmounts:counts.map((k,j)=>i===j?k+n:k)})}>{n<0?<Minus size={15}/>:<Plus size={15}/>}</button>)}<b>{counts[i]}</b></div></section>)}</div>
 return frame(v===0?<><div className="ey-paper">{sub('OUR GROCERIES')}{head('이번 주 장보기',mark(money(cost)))}{query('장볼 품목을 찾아보세요','line')}{tabs(['모두',...cats])}{list}<div className="ey-code"/></div></>:v===1?<>{blob('오늘의 과일','제주에서 온 한 상자',fruit(4),4)}{query('과일, 채소, 식료품')}{tags()}{tiles(all,fruit,i=>money(price[i]))}</>:<><div className="ey-panel"><span>장보기 예상 금액</span><strong>{money(cost)}</strong>{bar(Math.min(100,cost/500))}{sub(cost>50000?money(cost-50000)+' 초과':'예산 5만원 중 '+money(50000-cost)+' 남음')}</div>{query('예산에 맞는 품목 찾기','box')}{head('담은 수량',mark(counts.reduce((a,b)=>a+b,0)+'개'))}{list}</>)
 }
 if(app==='split'){
 const amounts=facts.map(f=>Number(f.replace(/\D/g,'')))
 const days=['첫날','첫날','첫날','둘째 날','둘째 날','둘째 날']
 const orders=all.filter(i=>!sel||days[i]===days[(sel-1)*3])
 const sum=orders.reduce((n,i)=>n+amounts[i],0)
 const ledger=rows(orders,i=>days[i]+' · '+items[i].cat,i=>v===2?rank(i):Icon(i),'ey-ledger',i=>go(i,money(amounts[i])))
 return frame(v===0?<>{go(2,<><img src={coast} alt=""/><span>친구들과의 여행 · {data.splitBy??3}명<strong>{money(sum)}</strong></span></>,'ey-scape')}{query('숙소, 교통비 내역 검색','line')}{tabs(['여행 전체','첫날','둘째 날'])}{ledger}</>:v===1?<>{head('여행 지출',settings)}{query('지출명이나 항목을 입력하세요')}<div className="ey-sum"><i style={{background:'conic-gradient(#b9f48d '+Math.round(orders.filter(i=>i%3===2).reduce((a,i)=>a+amounts[i],0)/sum*100)+'%,#a497fa 0 '+Math.round((1-orders.filter(i=>i%3===1).reduce((a,i)=>a+amounts[i],0)/sum)*100)+'%,#fbaa7d 0)'}}/><span>{sub('셋이 함께 쓴 돈')}<strong>{money(sum)}</strong></span></div>{tabs(['전체','첫날','둘째 날'],'sel','ey-rule')}{ledger}</>:<><div className="ey-paper">{sub('TRIP · 2 NIGHTS')}<h1>함께 쓴 영수증</h1>{query('영수증 검색','line')}{ledger}<div className="ey-head">합계 <b>{money(sum)}</b></div><div className="ey-code"/></div>{tags()}</>)
 }
 if(app==='mission'){
 const done:number[]=data.dockDone??[]
 const art=v===0?<Ascent fraction={done.length/6}/>:v===1?<Runner index={done.length}/>:<Universe ratio={done.length/6}/>
 const list=rows(all.filter(i=>!sel||done.includes(i)===(sel===2)),i=>facts[i],i=>Icon(i),'ey-todo',i=><button aria-label={name(i)+' 완료 표시'} className="ey-tick" aria-pressed={done.includes(i)} onClick={()=>set({dockDone:done.includes(i)?done.filter(n=>n!==i):[...done,i]})}><Check size={16}/></button>)
 const progress=<div className="ey-head"><h1>{['등반','레이스','궤도'][v]} 미션</h1>{mark(done.length+' / 6 달성')}</div>
 return frame(<>{v===0?<>{query('미션 검색')}{cover(art,'ey-route')}{progress}</>:v===1?<>{progress}{cover(art,'ey-route')}{query('오늘 달성할 미션 찾기','dark')}</>:<><div className="ey-orbit">{cover(art,'ey-route')}{progress}{query('미션 찾기','glass')}</div></>}{tabs(['모든 미션','진행 중','달성'],'sel','ey-rule')}{(sel===1&&done.length===6||sel===2&&!done.length)?<div className="ey-rest">{sel===1?'모든 미션을 달성했어요.':'미션을 마치면 여기에 모여요.'}<button onClick={()=>update('sel',0)}>전체 보기 <ArrowRight size={15}/></button></div>:list}</>)
 }
 if(app==='car'){
 const notes=['가솔린 · 자동',facts[1],'다음 교환 25,000 km','3월 16일 정기 점검',facts[4],'2주 후 예정']
 return frame(v===0?<>{blob('우리 집 승용차','최근 운행 12 km',media(0),0)}{query('정비 항목, 점검 기록')}{head('다음 정비까지',go(4,facts[4]+' ›'))}{rows([2,5,3,1],i=>notes[i])}</>:v===1?<>{head('주행 리포트',settings)}{go(1,<div className="ey-dial"><strong>{facts[1].split(' ')[0]}</strong>{sub('누적 거리 · km')}</div>,'ey-arc')}{query('거리 또는 소모품 검색','line')}{tags()}{rows([4,2,5],i=>notes[i])}</>:<>{query('차량 관리 내역 검색','box')}{head('정비 수첩',mark('총 6건'))}{tabs(['전체',...cats],'sel','ey-rule')}{rows(filtered(),i=>notes[i],i=>rank(i),'ey-numbered')}{blob('실내 필터 교환','다가오는 일정',media(2),5)}</>)
 }
 if(app==='circle'){
 const times=['오후 3:12','오후 2:44','오후 1:36','오전 11:03','어제','금요일']
 const msg=['토요일에 산책 어때?','오늘은 공원 동문에서 봐요','유나 · 보낸 메시지','사진 3장을 보냈어요.','분갈이할 때가 됐나 봐요.','지수 · 받은 메시지']
 const people=<div className="ey-people">{[0,3,1,4].map(i=>go(i,<>{cover(avatar(i))}<span>{name(i)}</span></>))}</div>
 const chats=rows(filtered(),i=>msg[i],avatar,'ey-chats',i=>go(i,<>{sub(times[i])}{[0,1].includes(i)&&<i>{i+1}</i>}</>,'ey-when'))
 return frame(v===0?<>{head('대화',mark('새 메시지 3'))}{query('친구, 채팅방, 메시지 검색')}{people}{tabs(['전체','친구','채팅방','메시지'],'sel','ey-rule')}{chats}</>:v===1?<>{query('누구와 나눈 대화인가요?','line')}{head('지금 누구와 이야기할까요?')}<div className="ey-orb">{people}{cover(<Face n={0}/>)}</div>{head('최근 대화',settings)}{chats}</>:<>{head('우리 모임')}{query('모임 이름이나 대화 내용','sheet')}{go(1,<>{cover(<img src={pics[1]} alt=""/>)}<span>토리 산책단{mark('산책 친구 8명')}</span></>,'ey-group')}{go(4,<>{cover(avatar(4))}초록 수집가<ChevronRight size={17}/></>,'ey-inline ey-smallgroup')}{head('친구와 나눈 이야기')}{rows([0,3,2,5],i=>msg[i],avatar,'ey-chats')}</>)
 }
 if(app==='crew'){
 const times=facts
 const days=[1,2,0,3,4,5],n=days[state('day',2)]
 const week=<div className="ey-week">{days.map((i,j)=><button key={i} aria-pressed={n===i} onClick={()=>update('day',j)}>{'화수목금토일'[j]}<b>{22+j}</b></button>)}</div>
 return frame(v===0?<>{head('12월 근무표',settings)}{week}{blob(name(n),times[n],media(n),n)}{query('요일이나 교대 요청 찾기','box')}{rows(days.filter(i=>i!==n),i=>times[i])}</>:v===1?<>{query('근무 시간대 검색','line')}{head('시간대별 배치')}{tabs(['오픈','마감','교대'])}<div className="ey-shifts">{[sel,sel+3].map((i,k)=>go(i,<span>{sub(name(i))}<b>{times[i].split(' · ')[0]}</b>{times[i].split(' · ')[1]}</span>,'ey-shift'+k))}</div>{head('이번 주 다른 근무')}{rows(days.filter(i=>i%3!==sel),i=>times[i])}</>:<>{query('교대 신청과 근무일 검색')}{blob('교대함','기다리는 교대 요청 2건',media(2),2)}{rows([2,5],i=>times[i],i=>Icon(i),'ey-separated')}{head('확정한 근무')}{rows([1,0,3,4],i=>times[i])}</>)
 }
 if(app==='laundry'){
 const cost=['12,000원부터','2,500원','오늘 22시','5,000원','9,000원','내일 18시']
 const products=rows(filtered(),i=>items[i].cat,i=>Icon(i),'ey-ledger',i=>go(i,cost[i]))
 return frame(v===0?<>{head('세탁 맡기기')}{query('어떤 빨래를 맡기세요?')}{blob('이불도 보송하게',cost[0],media(0),0)}{tags()}{rows([1,3,4],i=>cost[i])}</>:v===1?<>{query('세탁 품목별 가격','line')}{head('서비스 가격표')}{tabs(['모든 품목','생활','옷 관리','배송'],'sel','ey-rule')}{products}{keywords(['이불','재킷','운동화'])}</>:<>{go(2,<>{cover(media(2))}<span>오늘 22시<strong>문 앞 수거</strong></span></>,'ey-poster')}{query('수거와 배송 방법 검색','box')}{rows([2,5],i=>cost[i])}{head('맡길 수 있는 옷')}{tags()}</>)
 }
 if(app==='locker'){
 const info=['오늘 12:10 · 1개','1층 중앙 출입구','오후 2:20','오늘 09:24 · 1개','반품 대기','오후 6:00']
 const boxes=<div className="ey-lockers">{['B-10','B-11','B-12','A-04','A-05','A-06'].map((x,j)=>j%3===2?go(j===2?1:4,<><Package size={21}/>{x}</>,'ey-active'): <span key={x}>{x}</span>)}</div>
 return frame(v===0?<>{query('택배사, 보관함 번호')}{blob('보관 중인 택배','오늘 도착 2개',media(0),0)}{head('도착 알림')}{rows([0,3],i=>info[i])}{tags()}</>:v===1?<>{head('보관 위치',mark('1층'))}{query('보관함 번호 검색','line')}{boxes}{rows([1,4],i=>info[i])}{tags()}</>:<>{query('수령증 또는 배송 기록')}{go(2,<>{sub('수령 완료 · 오늘 14:20')}<strong>오늘의 수령증</strong><div className="ey-code"/>{sub('보관함 B-12 · 수령 내역 보기')}</>,'ey-ticket')}{tabs(['전체',...cats])}{rows(filtered(),i=>info[i])}</>)
 }
 if(app==='scanner'){
 const meta=(i:number)=>['오늘 · 1쪽','오늘 · 2쪽','어제 · 1쪽','화요일 · 1쪽','월요일 · 3쪽','금요일 · 1쪽'][i]
 return frame(v===0?<>{query('문서 제목으로 찾기','box')}{head('최근 스캔',settings)}{tiles([0,1],docs,meta,'ey-docs')}{head('이전 문서')}{rows([2,3,4,5],meta,docs)}</>:v===1?<>{head('내 문서함')}{query('문서 이름, 종류','line')}<div className="ey-folders">{cats.map((c,i)=><button key={c} onClick={()=>category(i)}>{Icon(i,25)}<b>{c}</b>2개</button>)}</div>{head('열어 본 문서')}{rows([4,1,0,3],meta,docs)}</>:<>{query('보관한 문서 검색')}{tabs(['전체',...cats],'sel','ey-rule')}{tiles(filtered(),docs,meta,'ey-docs ey-stack')}</>)
 }
 if(app==='shelf'){
 const distance=(i:number)=>[180,350,570,700,780,980][i]+'m'
 return frame(v===0?<>{query('가구 이름으로 찾기','line')}{go(0,<>{cover(image(0))}<span>가까운 이웃의 나눔<strong>{name(0)}</strong></span></>,'ey-poster')}{tags()}{tiles([1,2,3,4],image,distance)}</>:v===1?<>{head('나눔 가구',settings)}{tabs(['전체',...cats],'sel','ey-rule')}{query('의자, 조명, 수납장 검색','box')}{tiles(filtered(),image,i=>distance(i)+' · 나눔')}</>:<>{query('동네 가구 검색')}{<div className="ey-map"><Streets/>{[0,1,2].map(i=>go(i,<><MapPin size={14}/>{distance(i)}</>,'ey-pin'))}</div>}{head('가까운 순')}{rows(all,distance,image)}</>)
 }
 if(app==='ward'){
 const time=facts.map(f=>f.slice(-5)),assignee=['민지','하윤','나','민지','하윤','나']
 const schedule=all.slice().sort((a,b)=>time[a].localeCompare(time[b]))
 const agenda=(ids:number[])=>rows(ids,i=>assignee[i]+' 담당',i=>time[i],'ey-time')
 return frame(v===0?<>{blob('두부의 아침 급식','오늘 07:30 · 민지',<Pup/>,0)}{query('두부의 돌봄 기록 검색')}{head('오늘 할 일')}{agenda(schedule)}</>:v===1?<>{query('급식, 산책, 알림 검색','line')}{blob('우리 집 두부','가족이 함께 돌봐요',<img src={pics[3]} alt=""/>,0)}{head('담당자별 일정')}{tabs(['가족 전체','민지','하윤','나'])}{agenda(schedule.filter(i=>!sel||assignee[i]===['','민지','하윤','나'][sel]))}{tags()}</>:<><div className="ey-panel">{sub('다음 돌봄')}<strong>{time[2]}</strong>{go(2,<><Pill size={18}/>오후 복약 알림<ChevronRight size={17}/></>)}</div>{query('저녁 일정 검색','box')}{tags()}{head('저녁 시간표')}{agenda(schedule.slice(2))}</>)
 }
 if(app==='sortit'){
 return frame(v===0?<><div className="ey-lens">{cover(media(0))}<h1>어디에 버릴까요?</h1>{query('버릴 물건 이름','sheet')}</div>{keywords(['생수병','캔','유리'])}{head('자주 찾는 품목')}{tiles([0,1,3,4],sample)}</>:v===1?<>{head('소재별 배출법')}{query('페트병, 주스병, 우유 팩','line')}{tiles([0,1,3,4],sample,i=>['페트','금속 · 종이팩','','페트','유리'][i])}{tags()}</>:<>{query('지역이나 배출 품목 찾기')}{tabs(['초록동','별빛동'])}{blob(name(sel?5:2),facts[sel?5:2].split(' · ')[1],media(2),sel?5:2)}{head('분리배출 방법')}{rows([0,1,3,4],i=>items[i].cat,sample)}</>)
 }
 if(app==='petcam'){
 const at=(i:number)=>facts[i].slice(-5)
 const n=state('scene',0)
 const film=<div className="ey-reel">{[0,1,2,4].map(i=><button key={i} onClick={()=>update('scene',i)} aria-pressed={n===i}>{photo(i)}{at(i)}</button>)}</div>
 return frame(v===0?<>{query('장면이나 활동 찾기','box')}{go(n,<>{photo(n)}<span><Play fill="currentColor" size={15}/>{at(n)} · {name(n)}</span></>,'ey-view')}{film}{head('활동 모아 보기')}{tags()}{rows([1,3],at,photo)}</>:v===1?<>{head('두부의 사진첩',settings)}{query('장면 검색','line')}{tabs(['전체',...cats])}{tiles(filtered(),photo,at,'ey-album')}</>:<>{head('오늘의 움직임')}{query('낮잠, 산책, 움직임')}<div className="ey-motion">{[4,1,0,3,2,5].map((i,j)=><button key={i} aria-pressed={n===i} onClick={()=>update('scene',i)}><i style={{height:[31,72,19,58,84,15][j]}}/>{at(i)}</button>)}</div>{blob(name(n),at(n)+' · '+items[n].cat,photo(n),n)}{rows([1,2,5],at,photo)}</>)
 }
 if(app==='perks'){
 const cost=(i:number)=>facts[i]
 const days=[0,1,5,4,3],day=days[sel]
 return frame(v===0?<>{query('오늘은 어떤 메뉴를 찾으세요?')}{go(0,<>{cover(dish(0))}<span>오늘의 한 끼<strong>{name(0)}</strong>{cost(0)}</span></>,'ey-poster')}{tags()}{rows([1,2,4],cost,dish)}</>:v===1?<>{head('이번 주 점심',sub('11:30 – 14:00'))}{tabs(['월','화','수','목','금'],'sel','ey-days')}{query('주간 식단 검색','line')}{blob(name(day),cost(day)+' · '+['월','화','수','목','금'][sel]+'요일 메뉴',dish(day),day)}{head('다른 날 식단')}{rows(days.filter(i=>i!==day),cost,dish)}</>:<>{query('식권 찾기','box')}{head('메뉴별 식권')}{tags()}{tiles(all,dish,cost,'ey-stubs')}</>)
 }
 if(app==='sky'){
 const hours=['08시','10시','12시','14시','16시'],temps=[18,21,23,24,22],d=state('hour',2)
 const weather=<div className="ey-weather">{hours.map((x,i)=><button key={x} aria-pressed={i===d} onClick={()=>update('hour',i)}>{x}{i===0||i===4?<CloudSun size={23}/>:<Sun size={23}/>}<b>{temps[i]}°</b></button>)}</div>
 return frame(v===0?<><div className="ey-skycard">{sub('햇살 좋은 '+hours[d])}<strong>{temps[d]}°</strong>{cover(media(0))}{query('건조 시간과 옷감 검색','sheet')}</div>{weather}{head('오늘 빨래하기')}{rows([0,3,4],i=>items[i].cat)}</>:v===1?<>{query('건조 조건 검색','line')}{blob(hours[d]+' · '+temps[d]+'°','시간별 햇볕',media(1),1)}{weather}<div className="ey-columns">{go(4,<><Droplets size={21}/>습도<strong>{[60,51,45,42,52][d]}%</strong></>)}{go(4,<><Wind size={21}/>바람<strong>{[2,3,2,4,2][d]} m/s</strong></>)}</div>{rows([1,4,0],i=>items[i].cat)}</>:<>{head('어떤 빨래가 있나요?')}{query('옷감이나 날씨 검색','sheet')}{tiles([2,5],fabric,i=>i===2?'얇은 면':'두꺼운 면')}{head('시간대 고르기')}{weather}{go(d<2?0:3,<><Sun size={18}/>{name(d<2?0:3)}<ArrowRight size={17}/></>)}</>)
 }
 if(app==='stitch'){
 const size=(i:number)=>['코바늘 5호','코바늘 6호','대바늘 5mm','코바늘 4호','코바늘 6호','대바늘 6mm'][i]
 return frame(v===0?<>{query('어떤 도안을 뜰까요?')}{go(0,<>{cover(motif(0))}<span>봄맞이 소품<strong>{name(0)}</strong></span></>,'ey-poster')}{tags()}{tiles([1,2,4,5],motif,size)}</>:v===1?<>{head('도안 노트',settings)}{query('패턴 이름 찾기','line')}{go(1,<><span className="ey-pattern">{motif(1)}</span><span>{sub('뜨고 있는 도안')}<strong>{name(1)}</strong>{size(1)}</span></>,'ey-crochet')}{tabs(['전체',...cats],'sel','ey-rule')}{rows(filtered(),size,motif,'ey-large')}</>:<>{head('어떤 실이 남았나요?')}{query('뜨개 도안 검색','box')}<label className="ey-yarn">{head('남은 실 길이',mark(state('yarn',180)+'m'))}<input type="range" min="85" max="400" step="5" value={state('yarn',180)} onChange={e=>update('yarn',Number(e.currentTarget.value))}/></label>{head('이 실로 만들 수 있어요')}{rows(all.filter(i=>Number(facts[i].replace(/\D/g,''))<=state('yarn',180)),i=>facts[i],motif,'ey-separated')}</>)
 }
 if(app==='kiosk'){
 const price=(i:number)=>facts[i]
 return frame(v===0?<>{query('음료 이름 검색')}{go(0,<>{cover(cup(0))}<span>이달의 음료<strong>솔티 크림 라떼</strong>{price(0)}</span></>,'ey-poster')}{tags()}{rows([1,2,3,4,5],price,cup)}</>:v===1?<>{head('음료 고르기',settings)}{query('메뉴에서 찾기','line')}{tabs(['전체','라떼','아이스','따뜻하게'],'sel','ey-rule')}{tiles(filtered(),cup,price)}</>:<>{query('픽업 메뉴 검색','dark')}{head('빠른 주문',mark('포장'))}<div className="ey-kiosk-menu">{tags(cats,'ey-side')}<div>{all.map(i=>go(i,<>{cover(cup(i))}<span>{name(i)}{sub(price(i))}</span><ChevronRight size={15}/></>))}</div></div></>)
 }
 if(app==='tailor'){
 const rate=(i:number)=>money([35000,12000,15000,45000,9000,14000][i])+'부터'
 const ruler=<div className="ey-ruler">{Array.from({length:9},(_,i)=><span key={i}>{i}</span>)}</div>
 return frame(v===0?<>{query('옷 이름이나 수선 부위')}{head('수선할 옷을 골라 보세요')}{tabs(cats)}{blob(name(sel),rate(sel),media(sel),sel)}{head('같은 옷, 다른 수선')}{rows([sel+3],rate)}{ruler}</>:v===1?<>{query('기장, 밑단, 소매 검색','line')}{blob('기장 수선','바지, 소매 길이 맞춤',media(1),1)}{ruler}{rows([1,4,5],rate,i=>media(i),'ey-large')}{tags()}</>:<>{head('수선 가격표',settings)}{query('세부 항목 검색','box')}{tabs(['전체',...cats],'sel','ey-rule')}{rows(filtered(),i=>items[i].cat,media,'ey-separated ey-rate',i=>go(i,rate(i)))}</>)
 }
 if(app==='cardcase'){
 const packed:number[]=data.dockDone??[]
 const weight=facts.map(f=>Number(f.replace(/\D/g,''))),total=packed.reduce((a,i)=>a+weight[i],0)
 const check=rows(filtered(),i=>weight[i]+'g',i=>Icon(i),'ey-todo',i=><button className="ey-tick" aria-label={name(i)+' 챙김'} aria-pressed={packed.includes(i)} onClick={()=>set({dockDone:packed.includes(i)?packed.filter(j=>j!==i):[...packed,i]})}><Check size={16}/></button>)
 return frame(v===0?<>{blob('여행 전날','준비물 '+packed.length+' / 6개',media(0),4)}{query('준비물 빠르게 검색')}{tabs(['전체',...cats])}{check}</>:v===1?<>{query('여권, 항공권, 충전기','line')}<div className="ey-paper">{sub(<><Plane size={17}/> SEOUL — JEJU</>)}<h1>출발 전 확인</h1>{check}<div className="ey-code"/></div>{tags()}</>:<><div className="ey-panel">{sub('기내 가방 · 7kg 기준')}<strong>{(total/1000).toFixed(2)} kg</strong>{bar(total/70)}</div>{query('가방 속 물건 찾기','box')}{head('체크리스트',mark(packed.length+' / 6'))}{check}</>)
 }
 if(app==='resale'){
 const amount=facts.map(f=>Number(f.replace(/\D/g,'')))
 const price=(i:number)=>money(amount[i])
 const caps=[1000000,50000,70000,90000]
 const selected=all.filter(i=>amount[i]<=caps[sel])
 return frame(v===0?<>{query('필름 카메라 검색','line')}{go(0,<>{cover(camera(0))}<span>마감 임박<strong>실버 리플렉스</strong>현재가 {price(0)}</span></>,'ey-poster')}{tags()}{tiles([1,2,4,5],camera,price)}</>:v===1?<>{head('경매 진행 중',mark('6대'))}{query('기종, 모델 검색','box')}{tabs(['전체',...cats],'sel','ey-rule')}{tiles(filtered(),camera,price,'ey-deck')}</>:<>{query('카메라 이름 검색')}{head('예산 안에서 찾기',settings)}{tabs(['전체','5만 이하','7만 이하','9만 이하'])}{head('현재 입찰가',sub(selected.length+'대'))}{tiles(selected,camera,price)}</>)
 }
 return frame(p.field)
}
