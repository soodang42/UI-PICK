import type {ReactNode} from 'react'
import {explorePlan} from './explore-config'
import type {ExploreProps} from './ExploreTypes'
import {CalendarDays,Sun,Minus,Plus,Users,Star,ArrowRight,ArrowUpRight,Search,SlidersHorizontal,ChevronRight,MapPin,Video,Clock3,Armchair,Route,ParkingCircle,Flag,TrainFront,PawPrint,MapPinned,Ticket,Bike,ChevronLeft,Anchor,Camera,Footprints,BookOpen,Navigation,Wind,Music,Mic2,Landmark,Compass} from 'lucide-react'
import {Bowl,Shop} from './apps/ramen/art'
import {Compass as Dial,Chart,SailPrint} from './apps/sail/art'
import {Park} from './apps/walk/map'
import {Track} from './apps/rally/Art'
import {Plan,Coupe,TicketArt} from './apps/garage/Illustrations'
import {Field} from './apps/court/Art'
import {Floor} from './apps/stage/floor'
import {Station,Profile} from './apps/route/draw'
import {Room} from './apps/stay/Room'
import {Item as LostItem,RailMap} from './apps/lost/Art'
import p0 from './assets/product0.webp'
import p1 from './assets/product1.webp'
import p2 from './assets/product2.webp'
import p3 from './assets/product3.webp'
import d0 from './assets/dog0.webp'
import d1 from './assets/dog1.webp'
import d2 from './assets/dog2.webp'
import c0 from './assets/cam0.webp'
import c1 from './assets/cam1.webp'
import c2 from './assets/cam2.webp'
import c3 from './assets/cam3.webp'
import c4 from './assets/cam4.webp'
import c5 from './assets/cam5.webp'
import s0 from './assets/scene0.webp'
import s1 from './assets/scene1.webp'
import s2 from './assets/scene2.webp'
import s3 from './assets/scene3.webp'
import garden from './assets/green0.webp'
import shore from './assets/glass4.webp'
import moon from './assets/glass7.webp'
import clay from './assets/clay0.webp'
import book from './assets/book2.webp'
import print from './assets/book1.webp'
import glass from './assets/glass6.webp'
import retriever from './assets/dog3.webp'
import './explore-local.css'

const cams=[c0,c1,c2,c3,c4,c5], gear=[p1,p2,p3,p0,p2,p3], scenes=[s1,s3,s2,s0,shore,garden]
const sequence=[0,1,2],six=[0,1,2,3,4,5]
const captions:Record<string,[string,string,string[]]>={
 film:['기종이나 필름 종류 검색','필름 크기로 좁히기',['가벼운 카메라','중형 필름','즉석 인화']],
 stage:['공간 이름으로 검색','필요한 공간',['합주할 곳','녹음할 곳','무대가 있는 곳']],
 walk:['공원, 숲길, 강변 검색','두부와 걷기 좋은 곳',['공원 한 바퀴','그늘진 숲길','물가 산책']],
 campus:['스터디방 이름이나 상태 검색','어느 방에 들어갈까요?',['참여 가능한 방','집중하고 있는 방','쉬고 있는 방']],
 route:['도착지, 승강기, 쉼터 검색','이동 조건으로 찾기',['완만한 경사','승강기 이용','중간에 쉬기']],
 sail:['섬이나 항구 이름 검색','항해 목적지',['등대까지','섬으로','항구로']],
 rail:['출발역, 도착역, 경유지 검색','어떻게 이동할까요?',['한 번에','갈아타기','관광 열차']],
 ramen:['메뉴나 가게 이름 검색','먹고 싶은 한 그릇',['라멘','우동','덮밥']],
 court:['테니스장, 실내 코트 검색','코트 환경',['공원 코트','실내 코트','클레이 코트']],
 ferry:['대여소나 자전거길 검색','자전거 찾기',['가까운 대여소','빌릴 자전거','추천 자전거길']],
 garage:['주차장이나 이용권 검색','주차 조건',['지하 주차','야외 주차','시간 이용권']],
 lost:['물건 이름, 색, 발견한 역 검색','무엇을 잃어버렸나요?',['전자기기','열쇠','지갑·우산']],
 paddle:['섬, 포구, 투어 이름 검색','마음에 드는 물길',['잔잔한 섬','동굴 탐험','노을 포구']],
 rally:['러닝 크루, 거리 검색','뛰고 싶은 거리',['5km','3km','10km']],
 stadium:['구장, 경기, 좌석 검색','관람 기록 찾기',['낮 경기','야간 경기','좌석별 시야']],
 stay:['지역이나 숙소 검색','어디에서 쉬고 싶나요?',['바다 앞','조용한 골목','숲속']],
 studio:['수업 이름이나 재료 검색','오늘의 공방',['흙을 빚고','빛을 엮고','종이에 찍고']],
 shelter:['좌석 번호, 열람실, 창가 검색','열람실 선택',['빛마루실','고요실','노트북실']],
 volunteer:['지역 봉사, 활동 이름 검색','활동 둘러보기',['환경 봉사','모집 일정','시간 인증']],
 cinema:['영화 제목, 장르 검색','지금 끌리는 장르',['드라마','다큐멘터리','로맨스']]
}
function Dish({k}:{k:number}){
 if(k===0)return <Bowl idx={k}/>
 return <svg viewBox="-154 -120 308 240" aria-label={k===1?'붓카케 우동':'연어 덮밥'} role="img">
  <ellipse rx="111" ry="108" cy="8" fill="#21170919"/>
  <circle r="111" fill="#f9f6eb" stroke="#bcb6a6" strokeWidth="1.5"/>
  <circle r="104" stroke="#2d476d" strokeWidth="3" strokeDasharray="3 4" fill="none"/>
  <circle r="96" fill={k===1?'#ad6531':'#eee5ce'} stroke="#ddd3bb" strokeWidth="6"/>
  {k===1?<>
   {Array.from({length:14},(_,j)=><ellipse key={j} transform={'rotate('+j*23+')'} cx={15+j%3*5} rx="52" ry={36+j%5*4} stroke={['#f4dc96','#ffebbd','#efcf8f'][j%3]} strokeWidth="8" fill="none"/>)}
   <circle cx="-46" cy="-12" r="32" fill="#f8f6e9"/><circle cx="-48" cy="-17" r="21" fill="#fa9b0d"/><ellipse cx="-55" cy="-25" rx="6" ry="4" fill="#ffdb6d"/>
   <g transform="rotate(32) translate(24 -65)"><path d="M-28 0A28 28 0 0 0 28 0Z" fill="#faa719" stroke="#f2bf2c" strokeWidth="4"/>{[-15,0,15].map(x=><path key={x} d={'M0 0L'+x+' 21'} stroke="#ffe4a5" strokeWidth="2"/>)}</g>
   {Array.from({length:17},(_,j)=><circle key={j} cx={30+Math.sin(j*4)*18} cy={6+Math.cos(j*9)*18} r={3+j%4} stroke={j%2?'#7db142':'#396633'} strokeWidth="3" fill="#ccdf81"/>)}
  </>:<>
   {Array.from({length:80},(_,j)=><ellipse key={j} transform={'rotate('+j*27+')'} cx={58+j%10*3} rx="4" ry="1.5" fill="#fff8e6"/>)}
   {Array.from({length:10},(_,j)=><g key={j} transform={'rotate('+j*36+') translate(-12 -49) rotate(26)'}><rect x="-22" y="-33" width="44" height="66" fill={j%2?'#f77844':'#e95730'} rx="9"/>{[0,1,2].map(x=><path key={x} d={'M-21 '+(-21+x*18)+'q24 14 41 -2'} stroke="#ffb088" fill="none" strokeWidth="4"/>)}</g>)}
   <g transform="rotate(40)"><path d="M0 -43Q-38 0 0 39Q39 0 0 -43Z" fill="#376c38"/><path d="M0 -38V42" stroke="#b0c75d" strokeWidth="3"/></g><circle r="17" fill="#ffbb2d"/>
  </>}
  <path d="M52 20L152 -66 M49 19L144 -74" stroke="#542f1e" strokeLinecap="round" strokeWidth="5"/>
 </svg>
}
function MapView({n,select,kind}:{n:number,select:(i:number)=>void,kind:string}){
 const green=kind==='walk',metro=kind==='route'
 const pts=[[58,124],[154,52],[261,94]]
 return <div className={'el-map el-map-'+kind}>
 {green?<Park precise/>:kind==='garage'?<Plan route={n}/>:<svg viewBox="0 0 320 190" preserveAspectRatio="none" aria-hidden="true">
 <rect width="320" height="190" fill={green?'#e7efc5':metro?'#e7edf6':'#f2eadf'}/>
 <path d="M-23 97Q40 24 95 54T135 26L108 -23H-40Z M183 190Q203 100 279 128L363 88V219Z" fill={green?'#b0d790':'#c1dfb2'}/>
 <path d="M-25 165C105 222 91 94 202 98S282 60 333 60" stroke="#9fcfea" strokeWidth="29" fill="none"/>
 <g stroke="#fff" strokeWidth="5" fill="none">{[9,66,120,182,251,300].map(x=><path key={x} d={'M'+x+' -22l52 254'}/>)}
 <path d="M-10 55L340 1M-10 132L335 45M-16 200L341 115" strokeWidth="8"/></g>
 <g fill="#79ac76">{[0,1,2,3,4,5,6,7].map(k=><circle key={k} cx={k<4?18+k*17:143+k*22} cy={k<4?19+k%3*10:151+k%3*12} r={k%2?7:11}/>)}</g>
 <path d={green?'M58 124Q20 35 83 30T154 52Q250 13 261 94T178 153Q81 173 58 124Z':'M58 124L43 81L154 52L166 89L245 67L261 94'} stroke={metro?'#3652da':green?'#f77f43':'#163c48'} strokeWidth="5" fill="none" strokeLinecap="round" strokeLinejoin="round" strokeDasharray={green?'7 9':undefined}/>
 {metro&&pts.map(([x,y],i)=><circle key={i} cx={x} cy={y} r="9" stroke="#193454" strokeWidth="3" fill="white"/>)}
 </svg>}
 {pts.map(([x,y],i)=><button key={i} style={{left:x/3.2+'%',top:y/1.9+'%'}} aria-pressed={n===i} onClick={()=>select(i)}>{kind==='garage'?['P1','P2','P3'][i]:kind==='ferry'?<Bike size={19}/>:kind==='walk'?<PawPrint size={19}/>:['A','B','C'][i]}</button>)}
 </div>
}
export function localPicture(app:string,k:number,_v:number):ReactNode|null{
 const image=(src:string)=><img className="el-image" alt="" src={src}/>
 const i=k%3
 if(app==='walk')return image([d1,d2,d0,retriever,d1,d2][k])
 if(app==='film')return image(gear[k])
 if(app==='studio'){
    if(k===1)return image(glass)
    if(k>=3)return image([clay,moon,print][k-3])
 }
 if(app==='cinema'&&k!==0)return image([s1,s2,s0,s1,s2,s3][k])
 if(app==='rally'&&k>=3)return <Track n={i}/>
 if(app==='court'&&k>=3)return <Field i={i}/>
 if(app==='stay'&&k>=3)return image([s0,s3,garden][k-3])
 if(app==='paddle'&&k>=3)return image([shore,s3,s1][k-3])
 if(app==='campus')return image(cams[k])
 if(app==='volunteer'&&i!==2)return image([garden,d1,c3,shore,book,c1][k])
 if(app==='lost')return <LostItem n={[0,2,1,0,2,3][k]}/>
 if(app==='ramen')return k>=3?<Dish k={i}/>:<Shop idx={i}/>
 if(app==='sail')return k===0?image(s0):k===1?image(shore):k===2?<SailPrint/>:<Dial route={[1,0,2][i]}/>
 if(app==='rail'&&i===2)return image(k===2?s0:s3)
 if(app==='rail'||app==='route')return <svg viewBox="0 0 140 104" className="el-fixture" aria-hidden>
   <rect width="140" height="104" rx="8" fill={['#c9e5f3','#e6e1f7','#e6ebd1'][i]}/>
   <path d="M-6 96L58 6M10 110L75 -6M52 109L106 -5M76 110L128 -5M-4 20L150 45M-5 65L144 86" fill="none" stroke="#fff" strokeWidth="4" opacity=".75"/>
   <path d="M17 79H46L83 29H123" fill="none" stroke={['#175a8e','#684c9a','#316849'][i]} strokeWidth="6" strokeLinecap="round"/>
   {[[17,79],[46,79],[83,29],[123,29]].map(([x,y],j)=><circle key={j} cx={x} cy={y} stroke="#24394a" strokeWidth="2" fill="#fff" r="5"/>)}
   <g transform="translate(97 58)" color="#263f59">{app==='rail'?<TrainFront size={30}/>:i===0?<Route size={30}/>:i===1?<Landmark size={30}/>:<Armchair size={30}/>}</g>
 </svg>
 if(app==='stage')return <svg viewBox="0 0 140 104" className="el-fixture" aria-hidden>
   <rect width="140" height="104" rx="8" fill={['#203046','#382343','#1b3e3d'][i]}/>
   <path d="M0 95L50 0H71L127 95Z" fill="#ffffff10"/>
   <g fill={['#fed781','#f9b6d9','#7fe6d8'][i]}>{Array.from({length:22},(_,j)=>{const a=6+Math.abs(Math.sin(j*.8+k)*Math.cos(j*.45+k*.32))*48;return <rect key={j} x={6+j*6} y={52-a/2} width="3.5" height={a} rx="1.75"/>})}</g>
 </svg>
 return null
}

export function ExploreLocal(p:ExploreProps){
 const {app,v,media,open,find,star,items,cats,category,filter,mode,data,set}=p
 const [placeholder,ask,labels]=captions[app]
 const key='elSelection_'+app+'_'+v
 const {tool,facts}=explorePlan(app,v)
 const days='월화수목금토일'
 const dayFor=(k:number)=>days.indexOf(facts[k][0])
 const focus=tool==='calendar'&&data.dockDay!=null?facts.findIndex((_,j)=>dayFor(j)===data.dockDay):-1
 const last=data[key]??v
 const n:number=focus>=0&&dayFor(last)!==data.dockDay?focus:last
 const choose=(x:number)=>set({[key]:x,...(tool==='calendar'?{dockDay:dayFor(x)}:{})})
 const i=n%3
 const name=(k:number)=>items[k].name
 const search=(text=placeholder,compact=false)=><button className={'el-search'+(compact?' el-compact':'')} data-nb="open" onClick={()=>find()}><Search size={19}/><span>{text}</span>{!compact&&<ArrowUpRight size={17}/>}</button>
 const tools=(label:string,mark:ReactNode)=><div className="el-tools"><div>{mark}<b>{label}</b></div><button aria-label={placeholder} data-nb="open" onClick={()=>find()}><Search size={20}/></button><button onClick={filter} aria-label="조건 선택"><SlidersHorizontal size={19}/></button></div>
 const title=(text:ReactNode,sub?:string)=><div className="el-heading">{sub&&<small>{sub}</small>}<h1>{text}</h1></div>
 const head=(text:string,act=filter,label='조건')=><div className="el-head"><h2>{text}</h2><button onClick={act}>{act===filter&&<SlidersHorizontal size={14}/>}{label}{act!==filter&&<ChevronRight size={15}/>}</button></div>
 const opts=(words=labels,fn=choose,active=i)=><div className="el-opts">{words.map((t,k)=><button key={k} aria-pressed={active<0?undefined:k===active} onClick={()=>fn(k)}>{t}</button>)}</div>
 const bar=(text:string,k=n)=><button className="el-bar" onClick={()=>open(k)}>{text}<ArrowRight size={17}/></button>
 const image=(src:string)=><img className="el-image" alt="" src={src}/>
 const pic=(k:number):ReactNode=>media(k)
 const row=(k:number,line='',visual:ReactNode=pic(k))=><div className="el-row" key={k}><button onClick={()=>open(k)}>{visual&&<span className="el-smallpic">{visual}</span>}<span><b>{name(k)}</b><small>{line||cats[k%3]}</small></span></button>{star(k)}</div>
 const wide=(k:number,label:string,art=pic(k))=><section className="el-wide"><button onClick={()=>open(k)}>{art}<span><small>{label}</small><strong>{name(k)}</strong><ArrowUpRight size={21}/></span></button>{star(k)}</section>
 const tiles=(ids:number[],caption:string[]=[])=><div className="el-tiles">{ids.map((k,j)=><button key={k} onClick={()=>open(k)}><span>{pic(k)}</span><b>{name(k)}</b><small>{caption[j]||cats[k%3]}</small></button>)}</div>
 const list=(ids:number[],desc:string[]=[])=> <section className="el-list">{ids.map((k,j)=>row(k,desc[j]))}</section>
 const hero=(art:ReactNode,k:number,label:string)=><section className="el-split"><button onClick={()=>open(k)}><span><small>{label}</small><strong>{name(k)}</strong><ArrowUpRight size={22}/></span><div>{art}</div></button>{star(k)}</section>
 const floating=(content:ReactNode,txt=placeholder)=><div className="el-floating">{content}{search(txt)}</div>
 const map=<MapView n={i} select={choose} kind={app}/>
 const arrows=<div className="el-arrows"><button aria-label="이전" onClick={()=>choose((n+5)%6)}><ChevronLeft size={19}/></button><b>0{n+1} / 06</b><button aria-label="다음" onClick={()=>choose((n+1)%6)}><ChevronRight size={19}/></button></div>
 const period=(days:string[],k:string,start:number)=>{
    const val:number=data[k]??start
    return <div className="el-period">{days.map((d,x)=><button key={x} onClick={()=>set({[k]:x})} aria-pressed={val===x}><small>{d.split(' ')[0]}</small><strong>{d.split(' ')[1]}</strong></button>)}</div>
 }
 const counter=(k:string,label:string,unit:string,start:number,max:number)=>{const val:number=data[k]??start;return <div className="el-counter"><b>{label}</b><button aria-label={label+' 줄이기'} disabled={val===1} onClick={()=>set({[k]:val-1})}><Minus size={16}/></button><strong>{val}{unit}</strong><button aria-label={label+' 늘리기'} disabled={val===max} onClick={()=>set({[k]:val+1})}><Plus size={16}/></button></div>}
 const schedule=facts.map((s,k)=>s.match(/^[월화수목금토일] /)?s.split(' · ')[0]:String(k))
 const dates=(extra:string[],tiny=false,order=six)=><div className={'el-dates'+(tiny?' el-mini':'')}>{order.map(k=><button key={k} aria-pressed={k===n} onClick={()=>choose(k)}><span>{extra[k].split(' ')[0]}</span><b>{extra[k].split(' ')[1]}</b></button>)}</div>
 if(mode==='discover'){
  const showArt=['lost','studio','stay','film','cinema','campus','court','volunteer','paddle','walk','ramen'].includes(app)
  return <section className={'el-discover el-'+app+' el-v'+v}><h2>{ask}</h2>
    <div>{sequence.map(k=><button key={k} onClick={()=>category(k)}>
     {showArt?<span>{app==='ramen'?<Dish k={k}/>:pic(k)}</span>:<i>{app==='rally'?<Footprints size={18}/>:app==='sail'?<Anchor size={18}/>:app==='garage'?<ParkingCircle size={19}/>:app==='rail'?<TrainFront size={17}/>:app==='shelter'?<Armchair size={19}/>:app==='stage'?<Music size={18}/>:app==='stadium'?<Flag size={17}/>:app==='ferry'?<Bike size={17}/>:<MapPin size={17}/>}</i>}
     <b>{labels[k]}</b>{v===1&&<ChevronRight size={15}/>}</button>)}</div>
    <div className="el-suggest">{[i,i+3].map(k=><button key={k} onClick={()=>find(name(k))}><Search size={13}/>{name(k)}</button>)}</div>
  </section>
 }
 let body:ReactNode
 switch(app){
 case 'film':{
   const photo=<div className="el-darkroom"><button onClick={()=>open(n)}>{image(scenes[n])}<span>{name(n)} · {cats[i]}</span></button></div>
   const roll=<div className="el-roll">{six.map(k=><button key={k} aria-label={name(k)} aria-pressed={n===k} onClick={()=>choose(k)}>{image(gear[k])}</button>)}</div>
   const when:number=data.elFilmDay??0
   const pair:number[]=data.dockPair??[0,1], side=data.dockSide??1
   const chooseCamera=(k:number)=>pair.includes(k)?set({dockSide:pair.indexOf(k)}):set({dockPair:pair.map((x,pos)=>pos===side?k:x)})
   const compare=<section className="el-camPair">{pair.map((k,j)=><button key={k} onClick={()=>set({dockSide:j})} aria-pressed={side===j}><span>{pic(k)}</span><b>{name(k)}</b><small>{facts[k]}</small></button>)}</section>
   body=v===0?<>{search()}{photo}{roll}{row(n,'이 장면을 찍은 카메라')}{head('필름별로 보기')}{opts(cats,category,-1)}</>:v===1?<>{tools('12월에 빌리는 카메라',<CalendarDays size={21}/>)}{period(['월 21','화 22','수 23','목 24','금 25','토 26'],'elFilmDay',0)}{head('12월 '+(21+when)+'일 대여 가능')}{list(six.filter(k=>(k+when)%4!==0),six.filter(k=>(k+when)%4!==0).map(k=>facts[k]))}</>:<>{tools('카메라 비교',<Camera size={22}/>)}{compare}{head((side?'오른쪽':'왼쪽')+' 기종 바꾸기')}<div className="el-roll">{six.map(k=><button key={k} aria-label={name(k)} aria-pressed={pair[side]===k} onClick={()=>chooseCamera(k)}>{image(gear[k])}</button>)}</div>{row(pair[side],facts[pair[side]])}{bar('선택한 기종 보기',pair[side])}</>
   break
 }
 case 'stage':{
   const times=schedule
   const calendar=<section className="el-stages">{[3,4,0,5,2,1].map(k=><button key={k} onClick={()=>choose(k)} aria-pressed={k===n}><time>{times[k]}</time><b>{name(k)}</b><small>{facts[k].split(' · ')[1]}</small></button>)}</section>
   const current=row(n,times[n]+' · '+cats[i],<Mic2 size={25}/>)
   const ticket=<section className="el-stagePass"><small>빈 시간 · {facts[n]}</small><h1>{name(n)}</h1><button onClick={()=>open(n)}><b>{times[n]}</b><ArrowUpRight size={24}/></button><i/></section>
   body=v===0?<>{tools('주간 리허설',<CalendarDays size={20}/>)}{dates(times,true,[3,4,0,5,2,1])}{calendar}{bar(name(n)+' 보기')}</>:v===1?<>{search()}{ticket}{head('다른 시간대')}{[0,5,3].map(k=>row(k,times[k]))}</>:<>{head('빈 연습실 찾기')}{search('어디서 연습할까요?')}<div className="el-rehearse"><Floor room={i} occupied={[false,false,false]} select={choose}/></div>{current}{bar(name(i)+' 살펴보기',i)}</>
   break
 }
 case 'walk':{
   const near=['800m · 15분','2km · 35분','1.2km · 22분']
   const card=<button className="el-snaps" onClick={()=>open(i)}>{pic(i)}<span><MapPin size={17}/>{name(i)}<b>{near[i]}</b></span></button>
   const trail=<section className="el-trail">{[0,2,1].map((k,j)=><button key={k} onClick={()=>open(k)}><time>{['08:10','12:20','17:30'][j]}</time><span>{pic(k)}<b>{name(k)}</b><small>{near[k]}</small></span></button>)}</section>
   body=v===0?<>{tools('오늘의 산책 사진',<PawPrint size={20}/>)}{card}{opts(cats)}{head('두부와 다음에 갈 곳')}{row(i+3,facts[i+3])}</>:v===1?<>{floating(map)}{row(i,near[i])}{head('이 근처 산책길',()=>category(i),'더 보기')}{row(i+3)}</>:<>{title('두부와 걸을 길')}{search()}{trail}{opts(cats,category,-1)}</>
   break
 }
 case 'campus':{
   const peers=['수아 외 2명','지우 외 4명','하늘 외 1명','우진 외 1명','서진 외 4명','나은 외 2명']
   const brief=<div className="el-campus-note"><Video size={15}/>가상 캠 화면 · 실제 촬영 없음</div>
   const rooms=<div className="el-roomWall">{[0,1,2].map(k=><button key={k} aria-pressed={k===i} onClick={()=>choose(k)}>{pic(k)}<span>{name(k)}</span></button>)}</div>
   const invite=<section className="el-invite"><small><Video size={17}/> 새 초대장</small><h1>{peers[n].split(' ')[0]}님이<br/>지금 같이 공부하재요.</h1><p>{name(n)} · {peers[n]}</p>{bar('초대장 열기')}</section>
   body=v===0?<>{wide(i,peers[i]+' · '+facts[i])}{search('집중할 방을 찾아보세요')}{rooms}{bar('함께 공부하기',i)}{brief}</>:v===1?<>{tools('집중할 시간',<Clock3 size={21}/>)}<section className="el-watch"><button onClick={()=>open(i)}><small>집중할 시간</small><strong>{['25','50','90'][i]}:00</strong></button></section>{opts(['25분','50분','90분'])}{row(i,peers[i])}{bar('스터디방 보기',i)}{brief}</>:<>{invite}{search()}{head('함께 공부할 친구들')}{[0,1,3,4,5].map(k=>row(k,peers[k]+' · '+facts[k],<span className={'el-face el-face-'+k}>{peers[k][0]}</span>))}{brief}</>
   break
 }
 case 'route':{
   const lengths=facts
   const chooser=<section className="el-waypoints"><small><i/>도서관 앞</small>{search('어디까지 가세요?')}</section>
   const routes=<div className="el-access">{sequence.map(k=><button key={k} onClick={()=>choose(k)} aria-pressed={k===i}><span>{k===0?<Route size={20}/>:k===1?<Landmark size={20}/>:<Armchair size={20}/>}</span><b>{name(k)}</b><small>{lengths[k]}</small><div><Profile i={k} small/></div></button>)}</div>
   body=v===0?<>{chooser}{map}{opts(cats)}{row(i,lengths[i],<Navigation size={23}/>)}</>:v===1?<>{tools('어떤 길이 편한가요?',<Route size={20}/>)}{opts(cats)}{routes}{bar(name(i)+' 경로 보기',i)}</>:<>{tools('역 근처 편의시설',<MapPinned size={22}/>)}{title(name(i),lengths[i])}<Station way={i}/>{opts(cats)}{bar('경로 살펴보기',i)}{row(i+3,cats[i],<Flag size={22}/>)}</>
   body=<>{body}<small>가상 경로로 실제 길 안내에 쓰지 마세요.</small></>
   break
 }
 case 'sail':{
   const point=[1,0,2][i]
   const art=[<Dial route={point}/>,<div className="el-chart"><Chart route={point}/>{[[28,21],[78,21],[78,84]].map(([x,y],j)=><button key={j} aria-pressed={i===j} onClick={()=>choose(j)} style={{left:x+'%',top:y+'%'}}>{name(j)}</button>)}</div>,<SailPrint/>][v]
   const data=facts
   const compass=<div className="el-compass">{art}</div>
   body=v===0?<>{search()}{compass}{opts(cats)}{row(i,data[i],<Anchor size={25}/>)}</>:v===1?<>{tools('가상 해도',<Anchor size={22}/>)}{compass}{row(i,data[i],<Compass size={26}/>)}{bar('목적지 살펴보기',i)}</>:<>{title('바다로 떠나는 날')}{search()}{compass}{opts(cats)}{row(i,data[i],<Wind size={23}/>)}{row(i+3,cats[i],<Anchor size={22}/>)}</>
   break
 }

 case 'rail':{
   const times=facts.map(t=>t.slice(-5)),stops=[['서울','부산'],['서울','대구'],['강릉','동해'],['용산','목포'],['용산','여수'],['여수','순천']]
   const date:number=data.elTrainDay??0
   const timetable=period(['월 21','화 22','수 23','목 24','금 25'],'elTrainDay',0)
   const info=<div className="el-railDetail"><TrainFront size={19}/><b>{times[n]} 출발</b><span>{cats[i]}</span><small>12월 {21+date}일</small></div>
   const board=<section className="el-departures"><div><small>출발</small><small>도착</small><small>열차</small><small>남은 좌석</small></div>{[0,1,3,2,4,5].map(k=><button key={k} onClick={()=>open(k)}><time>{times[k]}</time><b>{stops[k][1]}</b><small>{cats[k%3]} {101+k*2}</small><strong>{(k*11+date*8+19)%26+2}석</strong><ChevronRight size={15}/></button>)}</section>
   const landscape=<svg className="el-train" viewBox="0 0 350 158" aria-hidden><rect width="350" height="158" fill="#a7ddfc"/><circle fill="#fdd174" cx="267" cy="61" r="31"/><path fill="#fff" opacity=".8" d="M-3 31H105Q93 15 77 19Q53 0 23 19Q8 17-3 31M182 32H287Q276 21 264 24Q253 7 231 19Q210 15 182 32"/><path fill="#61a8bc" d="M0 77L49 48L113 75L182 49L251 87L318 42L350 57V115H0"/><path fill="#378886" d="M0 83L60 67L154 92L211 71L242 89L295 72L350 94V114H0"/><path fill="#7bc9ef" d="M0 94H350V158H0"/><path stroke="#cbeafa" strokeWidth="2" d="M258 103H335M311 121H349M266 114H296"/><path fill="#477495" d="M0 111L350 154V158H0"/><path fill="white" d="M0 61L185 84Q235 91 260 112L293 140L0 106Z"/><path fill="#164da5" d="M0 90L199 114L293 140L293 147L0 112Z"/><path fill="#102c53" d="M194 89Q235 95 254 112L237 110L194 95Z"/>{Array.from({length:9},(_,x)=><rect key={x} x={x*21-2} y={71+2.6*x} width="15" height="10" rx="3" fill="#1a355b"/>)}</svg>
   const points=[[24,17],[42,41],[80,18],[24,77],[35,62],[71,75]]
   const network=<div className="el-network"><svg viewBox="0 0 320 240" preserveAspectRatio="none" aria-hidden><rect width="320" height="240" fill="#e8ebd9"/><path d="M0 166L94 210L148 180L219 213L278 160L267 91L315 83V247H0Z" fill="#addfeb"/><path d="M0 12L256 20L194 53L272 174M171 2L217 203M0 111L92 63L214 154L305 141M43 240L49 54L310 86" stroke="white" strokeWidth="7" fill="none"/><path d="M77 41L134 98L112 149L77 185M134 98L227 180M77 41L256 43" stroke="#318275" fill="none" strokeWidth="5" strokeLinejoin="round"/>{points.map(([x,y],j)=><circle key={j} cx={x*3.2} cy={y*2.4} r="6" stroke="#135953" strokeWidth="3" fill="white"/>)}</svg>{points.map(([x,y],k)=><button key={k} aria-pressed={n===k} onClick={()=>choose(k)} style={{left:x+'%',top:y+'%'}}>{['서울','대전','동해','목포','익산','남해'][k]}</button>)}</div>
   body=v===0?<>{landscape}<section className="el-rsearch">{search('역 이름으로 여정 찾기')}<div>{stops[n].map((station,j)=><button key={j} onClick={()=>open(n)}><small>{j?'도착':'출발'}</small><strong>{station}</strong></button>)}<ArrowRight size={22}/></div>{info}</section>{arrows}{bar(name(n)+' 열차 보기')}</>:v===1?<>{search('역 이름이나 열차 검색',true)}{head('12월 출발편')}{timetable}{board}</>:<>{search('역이나 여행지 찾기')}{network}{info}{row(n,stops[n].join(' → '),<TrainFront size={23}/>)}{bar('여정 살펴보기')}</>
   break
 }
 case 'ramen':{
   const food=<button className="el-dish" onClick={()=>open(n)}><Dish k={i}/><span>{name(n)}<ArrowUpRight size={19}/></span></button>
   const q=['3팀 대기','바로 입장','6팀 대기']
   const shops=<section className="el-list">{sequence.map(k=>row(k,q[k],<Shop idx={k}/>))}</section>
   const pass=<section className="el-wait"><small>대기표 · {name(i)}</small><h1>몇 분이세요?</h1><strong>{data.elGuestsR??2}명</strong><div>{six.map(k=><button key={k} aria-pressed={k+1===(data.elGuestsR??2)} onClick={()=>set({elGuestsR:k+1})}><Users size={17}/>{k+1}</button>)}</div><i/></section>
   body=v===0?<>{search()}{food}{opts(cats)}{row(i,q[i],<Shop idx={i}/>)}{bar('가게 살펴보기',i)}</>:v===1?<>{tools('오늘의 골목 식당',<Clock3 size={22}/>)}{shops}{head('메뉴판',()=>category(i),cats[i])}{opts(cats)}{row(i+3,'오늘의 한 그릇',<Dish k={i}/>)}</>:<>{search('가게나 메뉴 찾기')}{pass}{opts(['모퉁이','하루','작은 식당'])}{row(i,q[i],<Shop idx={i}/>)}{bar((data.elGuestsR??2)+'명 · 가게 정보 보기',i)}</>
   break
 }
 case 'court':{
   const times=schedule.map(t=>t.split(' ')[1].replace('시',':00')),day=dates(['월 21','화 22','수 23','목 24','금 25','토 26'])
   const fees=['12,000원','21,000원','16,000원']
   const slots=<section className="el-courtSchedule"><div><small>시간</small><small>포레스트</small><small>라운지</small><small>선셋</small></div>{[0,1,3,2,5,4].map(k=><div key={k}><b>{times[k]}</b>{sequence.map(j=><button key={j} aria-pressed={k===n} disabled={j!==k%3} onClick={()=>choose(k)}>{j!==k%3?'–':schedule[k][0]+'요일'}</button>)}</div>)}</section>
   body=v===0?<>{tools('가볍게 한 게임?',<Sun size={21}/>)}<button className="el-heights" onClick={()=>open(n)} aria-label={name(n)}>{pic(0)}</button>{day}{row(n,schedule[n]+' · '+fees[i])}{bar('코트 살펴보기')}</>:v===1?<>{tools('12월 코트 현황',<CalendarDays size={20}/>)}{slots}{row(n,schedule[n]+' · '+fees[i])}{bar('선택한 시간 보기')}</>:<>{wide(i,'오늘의 코트 · '+times[i])}{search('다른 코트 찾기',true)}{head('코트 선택')}{sequence.map(k=>row(k,fees[k]+' · 한 시간',<Field i={k}/>))}</>
   break
 }
 case 'ferry':{
   const data=['자전거 8대','일반 자전거','2km · 10분']
   body=v===0?<>{floating(map,'대여소 검색')}{row(i,data[i])}{head('주변에서 찾기')}{opts(labels,category,-1)}</>:v===1?<>{title('지금 탈 수 있는 자전거')}{search('대여소를 찾아보세요')}{hero(pic(n),n,'대여 가능')}{opts(['한빛역','공원 앞'],k=>choose(1+3*k),n===1?0:1)}{head('가까운 거치대')}{list([0,3],['8대 남음','3대 남음'])}</>:<>{wide(2,'노을이 번지는 시간 · 2km')}{search()}{head('다음에 달릴 길',()=>category(2),'코스')}{row(5,'1km · 5분')}{opts(cats,category,-1)}</>
   break
 }
 case 'garage':{
   const spaces=[12,7,5,8]
   const duration:number=data.elParkHours??2
   const fee=(k:number)=>Number(facts[k].replace(/\D/g,''))*duration
   const zone=data.elZone??0
   const compare=<section className="el-prices">{[0,1,3,4].sort((a,b)=>fee(a)-fee(b)).map(k=><button key={k} onClick={()=>open(k)}><span>{name(k)}<small>{facts[k]}</small></span><b>{fee(k).toLocaleString('ko-KR')}원</b><ChevronRight size={16}/></button>)}</section>
   const grid=<section className="el-bays">{Array.from({length:12},(_,k)=>k).map(k=><button key={k} aria-pressed={k===zone} disabled={[2,3,4,9,11].includes(k)} onClick={()=>set({elZone:k})}>{'ABC'[Math.floor(k/4)]}0{k%4+1}</button>)}</section>
   body=v===0?<>{floating(map,'어디에 주차하세요?')}{row(i,i===2?facts[2]:'빈 자리 '+spaces[i]+'면 · '+facts[i])}{opts(cats,category,-1)}{bar('선택한 위치 보기',i)}</>:v===1?<>{tools('남은 주차 공간',<ParkingCircle size={20}/>)}<section className="el-auto"><span><small>{name(i)}</small><h1>{spaces[i]}면</h1></span><Coupe/></section>{opts(['지하','야외'])}{head('자리 고르기')}{grid}{bar('선택한 '+('ABC'[Math.floor(zone/4)])+'0'+(zone%4+1)+' 위치 보기',i)}</>:<>{search()}<div className="el-auto"><h1>얼마나<br/>머무르세요?</h1><TicketArt/></div>{counter('elParkHours','주차 시간','시간',2,6)}{head('저렴한 순')}{compare}{head('시간 이용권')}{list([2,5],[facts[2],facts[5]])}</>
   break
 }
 case 'lost':{
   const locations=['중앙역','시장역','구청','시청역','공원','어린이집']
   const markers=[[57,38],[25,79],[82,63],[15,19],[80,17],[29,38]]
   const objects=<section className="el-objects">{six.map(k=><button key={k} onClick={()=>open(k)}><span>{pic(k)}</span>{name(k)}<small>{locations[k]}</small></button>)}</section>
   body=v===0?<>{title(<>무엇을<br/>잃어버렸나요?</>)}{search()}{opts(cats,category,-1)}{head('최근 들어온 물건')}{objects}</>:v===1?<>{tools('마지막으로 들른 곳',<MapPin size={20}/>)}<section className="el-trainMap"><RailMap/>{markers.map(([x,y],k)=><button key={k} aria-pressed={k===n} onClick={()=>choose(k)} style={{left:x+'%',top:y+'%'}}>{locations[k]}</button>)}</section>{head(locations[n]+' 보관함',()=>find(locations[n]),'더 찾기')}{row(n,facts[n])}{opts(cats,category,-1)}</>:<>{hero(pic(n),n,'주인을 찾는 물건 · '+locations[n])}{search('이름이나 색으로 찾기')}{head('보관 중인 물건')}{list([0,2,1,5],[facts[0],facts[2],facts[1],facts[5]])}</>
   break
 }
 case 'paddle':{
   const hrs=['07:20','11:40','17:00','08:10','14:15','18:30']
   const tours=<section className="el-tours">{[0,3,1,4,2,5].map(k=><button key={k} aria-pressed={n===k} onClick={()=>choose(k)}><time>{hrs[k]}</time><b>{name(k)}</b><small>{[2,4,3,2,5,3][k]}명</small></button>)}</section>
   body=v===0?<>{wide(n,'다음 출발 · '+hrs[n])}{arrows}{search()}{head('가고 싶은 곳')}{opts(cats,category,-1)}{bar('물길 둘러보기')}</>:v===1?<>{tools('해상 예보',<Wind size={19}/>)}<section className="el-water"><button onClick={()=>open(n)} aria-label={name(n)}>{pic(1)}</button><span><small>가상 날씨</small><b>{[21,24,25,22,24,23][n]}°</b><strong>{[2.1,2.6,3.3,2.2,3.4,3.2][n]} m/s</strong><small>{hrs[n]} 출발</small></span></section>{bar(name(n))}{tours}</>:<>{search()}{hero(pic(2),2,'노을 앞에서 · '+hrs[2])}{counter('elPaddle','함께 탈 인원','명',2,4)}{head('출발 가능한 코스')}{six.filter(k=>[2,4,3,2,5,3][k]>=(data.elPaddle??2)).map(k=>row(k,hrs[k]+' · '+cats[k%3]))}</>
   break
 }
 case 'rally':{
   const times=schedule
   const run=<section className="el-run"><button onClick={()=>category(i)}><b>{[5,3,10][i]}</b> km <ArrowUpRight size={24}/></button><button className="el-runner" onClick={()=>open(i)} aria-label={name(i)}>{pic(1)}</button></section>
   body=v===0?<>{tools('이번 주 추천 크루',<Footprints size={20}/>)}{wide(0,'토요일 저녁 · 5km')}{head('모집하는 모임')}{list([1,2,3],[facts[1],facts[2],facts[3]])}</>:v===1?<>{search()}{run}{opts(cats)}{list([i,i+3],[times[i],times[i+3]])}</>:<>{tools('함께 뛸 날',<Footprints size={22}/>)}{dates(times,true,[2,3,5,4,0,1])}{row(n,facts[n])}{head('주간 모임')}<section className="el-stages">{[2,3,5,4,0,1].map(k=><button key={k} onClick={()=>open(k)}><time>{times[k]}</time><b>{name(k)}</b><small>{cats[k%3]}</small></button>)}</section></>
   break
 }
 case 'stadium':{
   const scope=<div className="el-diamond"><div><span/></div>{[2,5].map(k=><button key={k} aria-pressed={n===k} onClick={()=>choose(k)}>{name(k)}</button>)}</div>
   const result=<section className="el-scores"><small>{facts[n]}</small><div><Flag size={25}/><b>{[4,3,1,3,5,2][n]} : {[2,4,2,4,3,6][n]}</b><Flag size={25}/></div><button onClick={()=>open(n)}>{name(n)}<ChevronRight size={16}/></button></section>
   body=v===0?<>{search()}{wide(n,'직관 일지 · '+facts[n])}{arrows}{result}</>:v===1?<>{tools('경기장에서 보낸 밤',<Flag size={21}/>)}{result}<section className="el-innings">{['회','홈','원정'].map((t,j)=><div key={j}><b>{t}</b>{(j===0?[1,2,3,4,5,6,7,8,9]:j===1?[0,1,0,0,[3,2,0,2,4,1][n],0,0,0,0]:[1,0,0,0,0,0,0,0,[1,3,1,3,2,5][n]]).map((x,k)=><span key={k}>{x}</span>)}</div>)}</section>{head('다른 경기',()=>category(1),'야간 경기')}{row(4)}{row(0)}</>:<>{head('어디서 보셨나요?')}{scope}{search()}{row(n===2||n===5?n:2,'좌석에서 바라본 풍경')}{opts(cats,category,-1)}</>
   break
 }
 case 'stay':{
   const places=['제주','통영','평창'],stars=['4.97','4.88','4.93']
   const nights:number=data.elNights??2, guests:number=data.elGuests??2, date:number=data.elDate??6
   const rate=(idx:number)=>{
     let cost=0
     for(let k=0;k<nights;k++)cost+=[113000,89000,105000][idx%3]+Math.max(0,guests-2)*10000+([4,5].includes((date+k+3)%7)?24000:0)
     return cost.toLocaleString('ko-KR')+'원'
   }
   const days=<section className="el-calendar" aria-label="2027년 1월 체크인 날짜">
     {[...'월화수목금토일'].map(t=><small key={t}>{t}</small>)}<i/><i/><i/><i/>
     {Array.from({length:17},(_,k)=>k+1).map(d=><button key={d} aria-label={'1월 '+d+'일 체크인'} aria-pressed={date===d} data-stay={d>date&&d<date+nights} disabled={d>14} onClick={()=>set({elDate:d})}>{d}</button>)}
   </section>
   const display=<div className="el-checkDate"><CalendarDays size={18}/><b>1월 {date}일 – {date+nights}일</b><span>{nights}박 · {guests}명</span></div>
   const when=<><div className="el-head"><h2>2027년 1월</h2><small>체크인 선택</small></div>{days}{counter('elNights','숙박','박',2,3)}{counter('elGuests','인원','명',2,6)}{display}</>
   const card=(k:number)=><section key={k} className="el-staycard"><button onClick={()=>open(k)}><div><Room n={k%3}/></div><span><small>{places[k%3]} · <Star size={12} fill="currentColor"/> {stars[k%3]}</small><b>{name(k)}</b><strong>{nights}박 {rate(k)}</strong></span></button>{star(k)}</section>
   const options=<section className="el-placeList">{[i,(i+1)%3,(i+2)%3].map(card)}</section>
   body=v===0?<>{search('다음에는 어디로 갈까요?')}<section className="el-room"><small>{places[i]} · {cats[i]}</small><h1>{['등대가 보이는 아침','분홍 꽃이 피는 골목','고요한 숲 한가운데'][i]}</h1><button onClick={()=>open(n)}>{n<3?<Room n={i}/>:pic(n)}</button><div><button aria-label="이전 숙소" onClick={()=>choose((n+5)%6)}><ChevronLeft size={22}/></button><button onClick={()=>open(n)}><b>{name(n)}</b><small>{nights}박 · {rate(n)}</small></button><button aria-label="다음 숙소" onClick={()=>choose((n+1)%6)}><ChevronRight size={22}/></button></div></section>{bar('이 숙소 둘러보기')}</>:v===1?<>{search('여행지나 숙소 검색')}<div className="el-sunStay"><span><h1>햇살 아래<br/>며칠간 쉴까요?</h1><small>1월 초에 떠나는 여행</small></span><button aria-label={name(i)} onClick={()=>open(i)}>{pic(i)}</button></div>{when}{bar(places[i]+' · '+rate(i)+' 숙소 보기',i)}{opts(places)}</>:<>{search('숙소 이름이나 여행지 검색')}{opts(places)}<button className="el-editStay" aria-expanded={!!data.elEditing} onClick={()=>set({elEditing:!data.elEditing})}>{display}<ChevronRight size={18}/></button>{data.elEditing&&when}{options}</>
   break
 }
 case 'studio':{
   const hours=['2시간','3시간','80분','90분','2시간','1시간']
   body=v===0?<>{tools('공방의 결과물',<CalendarDays size={21}/>)}{opts(cats)}{wide(i,cats[i]+' · '+hours[i])}{bar('수업 자세히 보기',i)}{row(i+3,hours[i+3])}</>:v===1?<>{wide(i,hours[i]+' · '+facts[i])}{search()}{head('작가별 수업')}{opts(['흙','유리','종이'])}{row(i+3,hours[i+3])}</>:<>{search('수업 이름으로 검색',true)}{head('여섯 가지 작업')}{dates(schedule,true,[2,4,5,1,0,3])}{hero(pic(n),n,cats[i]+' · '+hours[n])}{arrows}{opts(cats,category,-1)}</>
   break
 }
 case 'shelter':{
   const desks=<section className="el-seats"><div>창가</div>{[0,1,2,3,4,5].map(k=><button key={k} onClick={()=>choose(k)} aria-pressed={k===n}><Armchair size={22}/><b>{name(k).split(' ')[0]}</b><small>{name(k).split(' ').slice(1).join(' ')}</small></button>)}</section>
   const scope=<div className="el-reader">{pic(0)}</div>
   body=v===0?<>{title('오늘은 어디서 읽을까요?')}{scope}{search()}{sequence.map(k=>row(k,cats[k],<BookOpen size={19}/>))}</>:v===1?<>{tools('열람실 현황',<BookOpen size={21}/>)}{opts(cats)}{desks}{bar(cats[i]+' · '+name(n)+' 보기')}{row(i+3,cats[i])}</>:<>{tools('내게 맞는 자리',<BookOpen size={21}/>)}<section className="el-library"><small>열람실 이용권</small><h1>{name(n)}</h1><p>{cats[i]}</p><i/></section>{opts(['창가','콘센트','독서등'],k=>choose([0,2,3][k]),[0,2,3].indexOf(n))}{head('관심 좌석')}{[n,(n+1)%6,(n+2)%6].map(k=>row(k,cats[k],<Armchair size={24}/>))}</>
   break
 }
 case 'volunteer':{
   body=v===0?<>{tools('가까운 곳에서',<MapPin size={20}/>)}{wide(0,'함께 가꾸는 동네')}{head('이번 주 환경 활동',()=>category(0),'더 보기')}{row(3,'목요일 · 2시간')}{row(1,'일요일 · 1시간')}</>:v===1?<>{tools('12월 활동 일정',<CalendarDays size={22}/>)}{dates(schedule,true,[2,4,5,3,0,1])}{row(n,facts[n])}{head('다음 일정')}{[2,4,5,3,0,1].filter(x=>x!==n).slice(0,3).map(k=>row(k,facts[k]))}</>:<>{hero(pic(2),2,'인증한 봉사 시간')}{search()}{row(5,'시간 인증서 보기')}{head('다음 봉사')}{tiles([0,4])}</>
   break
 }
 case 'cinema':{
   const times=schedule
   const posters=<section className="el-showings">{[3,4,0,5,1,2].map(k=><button key={k} aria-pressed={n===k} onClick={()=>{choose(k);open(k)}}><time>{times[k]}</time><span>{pic(k)}</span><b>{name(k)}<small>{cats[k%3]}</small></b><small>{facts[k].split(' · ')[1]}</small></button>)}</section>
   const count:number=data.elMovieCount??2
   body=v===0?<>{wide(n,'상영 일정 · '+times[n])}{arrows}{search()}{opts(cats,category,-1)}{head('함께 볼 영화')}{tiles([(n+1)%6,(n+2)%6])}</>:v===1?<>{tools('12월 상영표',<Ticket size={22}/>)}{dates(times,true,[3,4,0,5,1,2])}{row(n,facts[n])}{posters}</>:<>{title('몇 분이 함께 보세요?')}{opts(['1명','2명','3명'],x=>set({elMovieCount:x+1}),count-1)}{search('영화와 장르 검색')}{head(count+'인 관람 가능')}{list(six.filter(k=>[6,1,7,4,2,5][k]>=count),six.filter(k=>[6,1,7,4,2,5][k]>=count).map(k=>facts[k]))}</>
   break
 }
 default:return <>{p.field}</>
 }
 return <section className={'el-home el-'+app+' el-v'+v}>{body}</section>
}
