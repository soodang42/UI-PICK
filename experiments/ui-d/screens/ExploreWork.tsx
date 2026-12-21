import {Armchair,Anchor,Bell,Bike,CalendarClock,CheckCheck,CloudSun,Coffee,Disc3,DoorOpen,Dumbbell,Feather,Flower2,KeyRound,Leaf,Mail,MailOpen,Map,MessageCircle,MessagesSquare,Mic,Mountain,Moon,Music,Package,PanelTop,Receipt,Shirt,Snowflake,Sun,Ticket,Train,TreePine,Utensils,Video,Waves,Wind,Wrench,Camera,Archive,FileText,CalendarCheck,Footprints,Timer,PackageCheck,Truck,Headphones,Focus,BookMarked,Radio,Volume2} from 'lucide-react'
import {ArrowDown,ArrowUp,Bookmark,BookOpen,CalendarDays,Check,ChevronRight,Clock3,Columns2,FolderOpen,Frame,Grid2x2,Heart,Layers3,ListChecks,ListMusic,MapPin,Minus,Palette,Plus,Route,Search,ShoppingBasket,UserRound,Users,Wallet,Waypoints,X,type LucideIcon} from 'lucide-react'
import type {ExploreProps} from './ExploreTypes'
import type {ExplorePlan,Tool} from './explore-config'
import './explore-work.css'
const icons:Record<Tool,LucideIcon>={pair:Columns2,board:Waypoints,trip:Route,queue:ListMusic,tray:Frame,swatch:Palette,tick:ListChecks,calendar:CalendarDays,index:Grid2x2,sum:ShoppingBasket,people:Users,stack:Layers3}
const subjects:Record<string,LucideIcon>={
 '중형':Camera,'공연장':Mic,'공원':TreePine,'유약':Palette,'흙':Layers3,'집중 중':Timer,'자연':Leaf,'소설':BookOpen,'승강기':DoorOpen,'식물':Leaf,'겹염색':Layers3,'포스터':PanelTop,'달':Moon,'등대':Sun,'항구':Anchor,'해변':Waves,'유리 작품':Frame,'음악':Headphones,'상의':Shirt,'슬랩':Mountain,'직통':Train,'식비':Utensils,'예약':CalendarClock,'보낸 편지':MailOpen,'받은 편지':Mail,'라멘':Utensils,'재즈':Disc3,'계절 꽃':Flower2,'소모품':Wrench,'성부':Music,'합주':Mic,'드라마':Video,'친구':Users,'채팅방':MessagesSquare,'메시지':MessageCircle,'실내':DoorOpen,'교대':CalendarClock,'대여소':Bike,'코스':Map,'이용권':Ticket,'옷 관리':Shirt,'수거와 배송':Truck,'보관함':Archive,'수령증':PackageCheck,'열쇠':KeyRound,'동굴':Mountain,'에티오피아':Coffee,'3km':Footprints,'일안':Camera,'한정판':Frame,'영수증':Receipt,'수납':Package,'구도':Focus,'야간 경기':Moon,'좌석':Armchair,'유리공예':Frame,'모집 일정':CalendarDays,'인증 기록':CalendarCheck,'산책':Footprints,'알림':Bell,'종류별 재질':Layers3,'지역 일정':CalendarClock,'빛마루실':Sun,'양식':Utensils,'날씨':CloudSun,'옷감':Shirt,'소품':ShoppingBasket,'모자':Bookmark,'깃털':Feather,'울음소리':Volume2,'3박자':Music,'아이스':Snowflake,'재킷':Shirt,'바지':Shirt,'여행 서류':FileText,'휴대품':Package
}
export function WorkBar({plan,app,Icon,cats,saved,tab,navigate}:{plan:ExplorePlan,app:string,Icon:LucideIcon,cats:string[],saved:number[],tab:string,navigate:(k:string)=>void}){
 const {dock,home,store,tool,action,order}=plan
 const mapping:Record<string,[string,LucideIcon]>={home:[home,Icon],saved:[store,/찜|좋아|관심|위시/.test(store)?Heart:/함|서재/.test(store)?FolderOpen:Bookmark],tool:[action,app==='split'?Wallet:icons[tool]],search:['검색',Search],recent:['최근',Clock3],mine:['나',UserRound]}
 const current=order.includes(tab)?tab:tab==='recent'?'saved':'home'
 return <nav className={'xpl-nav xpl-'+dock} data-dock={dock} aria-label="앱 주요 메뉴">{order.map((k,i)=>{
 const topic=cats[Number(k.slice(-1))], [t,M]=mapping[k]||[topic,subjects[topic]||Grid2x2]
 const selected=current===k
 return <button aria-label={t} key={k} data-nav-key={k} aria-current={selected?'page':undefined} onClick={()=>navigate(k)}><span className="xpl-symbol"><M strokeWidth={selected?2.4:1.8} size={21}/><small>{(i+1).toString().padStart(2,'0')}</small>{k==='saved'&&saved.length>0&&<em>{saved.length}</em>}</span><span className="xpl-word">{t}</span></button>})}</nav>
}
const palettes:Record<string,string[]>={tide:['#1a42a7','#4584a4','#ef9839','#65ac96','#e4be79','#20334d'],dye:['#223f6f','#c28b49','#69856d','#ce7e7b','#626266','#df863b'],press:['#eb5b27','#202966','#91336f','#262329','#187673','#1a68b6']}
export function Work({p,plan}:{p:ExploreProps,plan:ExplorePlan}){
 const {app,items,data:d,set,cats,media,open,star}=p
 const {tool,action,facts}=plan
 const checked:number[]=d.dockDone??[],toggle=(n:number)=>set({dockDone:checked.includes(n)?checked.filter(i=>i!==n):[...checked,n]})
 const ids:number[]=d.dockIds??(tool==='trip'?[0,1]:[0,1,2])
 const add=(n:number)=>set({dockIds:ids.includes(n)?ids.filter(i=>i!==n):[...ids,n]})
 const move=(k:number,step:number)=>{const arr=ids.slice();arr.splice(k+step,0,...arr.splice(k,1));set({dockIds:arr})}
 const options=(slots=true)=><div className="xpl-options">{items.map(({name,i})=><button key={i} onClick={()=>add(i)} aria-pressed={ids.includes(i)}>{slots&&<span>{media(i)}</span>}{name}{ids.includes(i)?<Check size={14}/>:<Plus size={14}/>}</button>)}</div>
 const label=(n:number)=><span className="xpl-label"><b>{items[n].name}</b><small>{facts[n]}</small></span>
 const hit=(n:number)=><button className="xpl-hit" onClick={()=>open(n)}><span className="xpl-thumb">{media(n)}</span>{label(n)}</button>
 const line=(n:number)=><section key={n} className="xpl-line">{hit(n)}{star(n)}</section>
 if(tool==='sum'){
 const values:number[]=d.dockAmounts??[1,1,0,0,0,0]
 const change=(i:number,k:number)=>set({dockAmounts:values.map((n,j)=>i===j?Math.max(0,Math.min(99,n+k)):n)})
 const total=values.reduce((s,n,i)=>s+n*Number(facts[i].replace(/\D/g,'')),0)
 return <><div className="xpl-total"><small>{app==='split'?'선택 지출':'담은 수량'} · {values.reduce((s,n)=>s+n,0)}{app==='split'?'건':'개'}</small><b aria-live="polite">{total.toLocaleString('ko-KR')}원</b></div>
 {app==='split'&&<div className="xpl-row"><div className="nb-pick">{[2,3,4,5].map(n=><button key={n} aria-pressed={(d.splitBy??3)===n} onClick={()=>set({splitBy:n})}>{n}명</button>)}</div><b>인당 약 {Math.round(total/(d.splitBy??3)).toLocaleString('ko-KR')}원</b></div>}
 <div className="xpl-lines">{items.map(({i,name})=><section key={i} className="xpl-line">{hit(i)}{app==='split'?<button className="xpl-ck" aria-label={name+' 포함'} aria-pressed={!!values[i]} onClick={()=>change(i,values[i]?-1:1)}><Check size={16}/></button>:<div className="xpl-step"><button aria-label={name+' 줄이기'} onClick={()=>change(i,-1)} disabled={!values[i]}><Minus size={14}/></button><b>{values[i]}</b><button aria-label={name+' 추가'} onClick={()=>change(i,1)} disabled={values[i]===99}><Plus size={14}/></button></div>}</section>)}</div></>
 }
 if(tool==='pair'){
 const pair:number[]=d.dockPair??[0,1],side=d.dockSide??1
 const pick=(n:number)=>{if(pair.includes(n)){set({dockSide:pair.indexOf(n)});return}
 set({dockPair:pair.map((x,k)=>k===side?n:x)})}
 return <><div className="xpl-pair">{pair.map((n,k)=><button key={k} aria-pressed={k===side} onClick={()=>set({dockSide:k})}><span>{media(n)}</span><small>{items[n].cat}</small><b>{items[n].name}</b><em>{facts[n]}</em></button>)}</div>
 <div className="xpl-row"><h3>{side?'오른쪽':'왼쪽'} 항목 바꾸기</h3><button onClick={()=>set({dockPair:[...pair].reverse()})}>서로 바꾸기</button></div>
 <div className="xpl-options">{items.map(({name,i})=><button key={i} onClick={()=>pick(i)} aria-pressed={pair.includes(i)}><span>{media(i)}</span>{name}{pair.includes(i)&&<Check size={14}/>}</button>)}</div>
 <button className="j-next" onClick={()=>open(pair[side])}>선택한 항목 자세히 보기 <ChevronRight size={17}/></button></>
 }
 if(tool==='queue'||tool==='trip'){
 const travel=tool==='trip'
 return <><div className="xpl-row"><h3>{travel?'방문 순서':'다음 순서'} · {ids.length}</h3><button disabled={ids.length<2} onClick={()=>set({dockIds:[...ids].reverse()})}>순서 뒤집기</button></div>
 <div className={'xpl-lines'+(travel?' xpl-route':'')}>{ids.map((n,k)=><section key={n} className="xpl-line">{travel&&<b className="xpl-stop">{k+1}</b>}{hit(n)}<div className="xpl-step">{[-1,1].map(delta=><button key={delta} aria-label={items[n].name+(delta===1?' 아래로':' 위로')} disabled={k+delta<0||k+delta>=ids.length} onClick={()=>move(k,delta)}>{delta===1?<ArrowDown size={16}/>:<ArrowUp size={16}/>}</button>)}<button aria-label={items[n].name+' 제외'} onClick={()=>add(n)}><X size={15}/></button></div></section>)}{!ids.length&&<p>아래에서 추가할 항목을 눌러 보세요.</p>}</div>
 <h3>{travel?'경유지 선택':'목록에 추가'}</h3>{options(false)}</>
 }
 if(tool==='swatch'||tool==='tray'||tool==='stack'){
 const colors=palettes[app]
 return <><div className={'xpl-artboard xpl-'+tool}>{ids.map((n,k)=><button key={n} aria-label={items[n].name+' 자세히 보기'} onClick={()=>open(n)} style={colors?{backgroundColor:colors[n]}:{}}>{!colors&&media(n)}{colors&&<small>{colors[n].toUpperCase()}</small>}</button>)}{!ids.length&&<p>아래 항목을 골라 채워 보세요.</p>}</div><div className="xpl-row"><h3>{action} · {ids.length}</h3><button onClick={()=>set({dockIds:ids.length?[]:[0,1,2]})}>{ids.length?'모두 빼기':'기본 조합'}</button></div>{options()}
 {ids.length>0&&<div className="xpl-lines">{ids.map(line)}</div>}</>
 }
 if(tool==='calendar'){
 const days=[...'월화수목금토일'],day=d.dockDay??days.indexOf(facts[0][0])
 const matches=items.filter(({i})=>facts[i][0]===days[day])
 return <><div className="xpl-row"><h2>이번 주</h2><small>관심 일정 {checked.length}개</small></div>
 <div className="xpl-days">{days.map((t,i)=><button key={i} aria-pressed={i===day} onClick={()=>set({dockDay:i})}>{t}<small>{facts.some(f=>f[0]===t)?'●':'·'}</small></button>)}</div>
 <h3>{days[day]}요일 · {matches.length}개</h3>
 {matches.map(({i,name})=><div className="xpl-line" key={i}>{hit(i)}<button className="xpl-select" aria-pressed={checked.includes(i)} onClick={()=>toggle(i)}>{checked.includes(i)?'빼기':'담기'}</button></div>)}
 {!matches.length&&<p>이날은 일정이 없어요.</p>}<h3>담아 둔 일정</h3>{checked.length?checked.map(line):<small>요일을 고른 다음 원하는 일정을 담아 보세요.</small>}</>
 }
 if(tool==='board'||tool==='tick'){
 const done=checked.length
 return <><div className="xpl-total"><small>{action}</small><b>{done} / {items.length}</b><span className="xpl-track"><i style={{width:done/items.length*100+'%'}}/></span></div>
 <div className="xpl-row"><h3>{done===items.length?'모두 마쳤어요':'남은 항목 '+(items.length-done)+'개'}</h3><button onClick={()=>set({dockDone:[]})}>표시 지우기</button></div>
 <div className={'xpl-lines xpl-'+tool}>{items.map(({i,name})=><section className="xpl-line" key={i}><button aria-label={name+' 완료'} className="xpl-ck" onClick={()=>toggle(i)} aria-pressed={checked.includes(i)}><Check size={17}/></button>{hit(i)}</section>)}</div></>
 }
 return <>{cats.map((c,i)=><div key={c} className={'xpl-lines xpl-'+tool}><h3>{c}</h3>{[i,i+3].map(line)}</div>)}</>
}
