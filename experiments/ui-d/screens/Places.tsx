import {useId,type CSSProperties,type KeyboardEvent,type MouseEvent} from 'react'
import {ArrowDown,Bike,Bookmark,BookmarkCheck,CarFront,Check,Coffee,Footprints,LocateFixed,MapPin,MapPinOff,Navigation,Navigation2,Search,Star,Store,Trees,X} from 'lucide-react'
import {Choices,Done,Hero,Line,Next,type PageProps} from './Journeys'
import './places.css'

type Point=[number,number]
type Spot={id:string,title:string,sub:string,cat:number,xy:Point,hours:string,rating:string}
type Favorite={point:Spot,label:string,group:number}
const all=['전체','매장','카페','공원']
const marks=[MapPin,Store,Coffee,Trees]
const modes=['걸어서','자전거','자동차']
const transit=[Footprints,Bike,CarFront]
const buckets=['즐겨찾기','가고 싶은 곳','자주 가는 곳']
const addresses=['달빛길 14','숲길 3','물결로 28','노을로 10','산책로 25']
const origin:Point=[57,167]
const town='물결동'
const genres:Record<string,string>={
 book:'해온책방',garage:'달빛 주차장',laundry:'하얀 세탁소',bouquet:'계절 꽃집',studio:'작은 공방',cinema:'필름 극장',rail:'바닷길역',basket:'오늘 시장',orbit:'노을 관측소',garden:'푸른 온실',clay:'달빛 도예실',vinyl:'토요일 레코드',walk:'산책 용품점',ramen:'아침 라멘',film:'모퉁이 현상소',tide:'해변 공방',paddle:'물결 대여소'
}
// Keep the selected stop or meeting place when entering directions from an app.
const nearby:Record<string,[string,string,string]> = {
 film:['카메라 수령점','필름 현상소','장비 반납함'],rail:['출발역','역 광장','역무실'],sail:['출항 선착장','요트 계류장','마리나 안내소'],
 route:['무장애 안내소','경사로 입구','휠체어 대여소'],lens:['철새 관찰소','수변 탐조대','생태 전시관'],stadium:['야구장','야구장 매표소','원정팀 출입구'],
 ferry:['자전거 대여소','강변 반납소','공기 주입기'],garage:['공영 주차장','야외 주차장','급속 충전소'],orbit:['천문대','별빛 전망대','야간 관측장'],
 book:['동네 책 교환소','공원 작은도서관','책 보관함'],lost:['분실물 센터','지하철 유실물함','안내 데스크'],walk:['강변 산책로','반려견 놀이터','산책로 쉼터'],
 court:['테니스장','라켓 대여소','실내 테니스장'],cinema:['독립 영화관','예매 창구','상영관 입구'],garden:['유리 온실','묘목장','원예용품점'],
 paddle:['솔섬 카약 선착장','구명조끼 대여소','매표소'],rally:['러닝 집결지','강변 출발선','스트레칭 쉼터'],stay:['예약 숙소','체크인 안내소','짐 보관소'],
 tailor:['피팅 예약점','수선 옷 수령처','원단 가게'],volunteer:['봉사 집결지','봉사센터','출석 확인처'],sortit:['분리배출함','폐건전지 수거함','의류 수거함'],
 shelter:['도서관','열람실 입구','책 반납함'],shelf:['약속 장소','동네 나눔터','주민센터'],kiosk:['픽업 매장','주문 수령대','텀블러 반납함'],
 locker:['택배 보관함','무인 택배함','반품 접수처'],perks:['구내식당','식권 발급기','식당 입구'],stage:['공연장','연습실 입구','공연장 매표소']
}
function spots(app:string,subject:string):Spot[]{
 const context=nearby[app]
 const places:Spot[]=[
 {id:'main',title:genres[app]??'물결 상점',cat:1,sub:addresses[0],xy:[249,68],hours:'10:00–20:00',rating:'4.9'},
 {id:'cafe',title:'나무 아래',cat:2,sub:addresses[1],xy:[93,78],hours:'08:00–19:00',rating:'4.8'},
 {id:'park',title:'강변 산책길',cat:3,sub:addresses[2],xy:[240,197],hours:'24시간',rating:'4.7'},
 {id:'rose',title:'노을 커피',cat:2,sub:addresses[3],xy:[293,135],hours:'09:00–21:00',rating:'4.6'},
 {id:'wood',title:'별빛 정원',cat:3,sub:addresses[4],xy:[39,39],hours:'06:00–22:00',rating:'4.9'}
]
 if(subject){
  places[0]={...places[0],id:'main:'+subject,title:subject}
  if(context)for(const i of [1,2])places[i+2]={...places[i+2],id:app+'-'+i,title:context[i],cat:1}
 }else if(context&&!genres[app])places[0].title=context[0]
 return places
}
const placeStyle=(a:Point):CSSProperties=>({left:a[0]/3.3+'%',top:a[1]/2.4+'%'})
const dist=([x,y]:Point,[xx,yy]:Point)=>Math.abs(xx-x)+Math.abs(yy-y)
const meters=(a:Point,b:Point)=>Math.round(dist(a,b)*3)
const lengthText=(n:number)=>n>=1000?(n/1000).toFixed(1)+'km':n+'m'
const limit=(n:number,max:number)=>Math.max(max===240?35:17,Math.min(max-17,Math.round(n)))
function routeFor(p:Point,alt:boolean):Point[]{
 const [x,y]=p
 const dx=x>175?205:123
 const dy=y<150?69:210
 const r:Point[]=alt?[origin,[dx,origin[1]],[dx,dy],[x,dy],p]:[origin,[x,origin[1]],p]
 const clean=r.filter((point,i)=>!i||dist(point,r[i-1])>0)
 return clean.length>1?clean:[origin,p]
}
const cost=(route:Point[])=>route.reduce((sum,b,i)=>sum+(i?meters(route[i-1],b):0),0)
const estimate=(n:number,m:number)=>Math.max(1,Math.ceil(n/[72,195,285][m]))+'분'
function TownMap({focus,variant,places,select,pin,route,progress=0,wide=false,blocked=false}:{
 focus:Spot,variant:number,places:Spot[],select?:(s:Spot)=>void,pin?:(p:Point)=>void,route?:Point[],progress?:number,wide?:boolean,blocked?:boolean
}){
 const id='water'+useId().replaceAll(':','')
 const path=route?.map(([x,y])=>x+','+y).join(' ')
 const a=route?.[progress]??origin
 function setPoint(e:MouseEvent<HTMLDivElement>){
   if(!pin)return
   const {width,height,left,top}=e.currentTarget.getBoundingClientRect()
   pin([limit(330*(e.clientX-left)/width,330),limit(240*(e.clientY-top)/height,240)])
 }
 function move(e:KeyboardEvent<HTMLDivElement>){
   if(!pin||!e.key.startsWith('Arrow'))return
   e.preventDefault()
   const [x,y]=focus.xy
   pin([limit(x+(e.key==='ArrowLeft'?-10:e.key==='ArrowRight'?10:0),330),limit(y+(e.key==='ArrowUp'?-10:e.key==='ArrowDown'?10:0),240)])
 }
 return <div className={'jpl-map jpl-map'+variant+(wide?' jpl-wide':'')+(blocked?' jpl-fog':'')} aria-label={pin?'위치를 클릭하거나 방향키로 지정해 주세요':'물결동 가상 지도'} tabIndex={pin?0:undefined} role={pin?'application':'group'} onClick={pin?setPoint:undefined} onKeyDown={pin?move:undefined}>
  <svg viewBox="0 0 330 240" preserveAspectRatio="none" aria-hidden>
   <defs><pattern id={id} width={65} height={63} patternUnits="userSpaceOnUse">
    <rect x={3} y={3} width={59} height={57} rx={5} fill="var(--jpl-panel)"/>
    <path d="M9 10H26V24H9ZM30 10H56V24H30ZM9 30H32V52H9ZM37 30H56V52H37Z" fill="var(--jpl-block)"/>
   </pattern></defs>
   <rect width={330} height={240} fill={'url(#'+id+')'}/>
   <path d="M0 0H79Q55 22 59 40Q47 57 0 65ZM263 183H330V240H183Q225 211 263 183Z" fill="var(--jpl-green)"/>
   {[[10,33],[22,17],[37,36],[49,13],[275,214],[289,204],[307,221],[255,230],[290,233]].map(([x,y])=><g key={x}><ellipse cx={x+1} cy={y+2} rx={6} ry={5} opacity=".25" fill="var(--jpl-leaf)"/><circle cx={x} cy={y} r={5} fill="var(--jpl-leaf)"/></g>)}
   <path d="M182 -18Q146 45 165 101T160 192L199 262" stroke="var(--jpl-green)" strokeWidth={48} fill="none"/>
   <path d="M182 -18Q146 45 165 101T160 192L199 262" stroke="var(--jpl-water)" strokeWidth={35} fill="none"/>
   <path d="M152 54l8 1m9 20h5m-3 28h7m-8 43h6m-23 35h10m7 39h8" opacity=".65" stroke="white" fill="none" strokeLinecap="round"/>
   {['M-8 167H338','M-8 68H338','M57 -10V245','M249 -10V245'].map((d,i)=><g key={i}><path d={d} stroke="var(--jpl-frame)" strokeWidth={13} fill="none"/><path d={d} stroke="var(--jpl-road)" strokeWidth={10} fill="none"/><path d={d} stroke="var(--jpl-stripe)" strokeWidth={1.6} strokeDasharray="7 3"/></g>)}
   <g fill="var(--jpl-text)" fontSize={10} fontWeight={630}><text x={98} y={157}>물결동</text><text x={177} y={40}>달빛길</text><text x={268} y={192}>강변공원</text><text x={7} y={51}>정원</text></g>
   {path&&<><polyline points={path} fill="none" stroke="#FFFDFA" strokeWidth={8} strokeLinejoin="round" strokeLinecap="round"/>
   <polyline points={path} fill="none" stroke="var(--jpl-route)" strokeWidth={5} strokeLinejoin="round" strokeLinecap="round"/>
   {progress>0&&<polyline points={route!.slice(0,progress+1).map(([x,y])=>x+','+y).join(' ')} fill="none" stroke="#6C7487" strokeWidth={5} strokeLinejoin="round" strokeLinecap="round"/>}</>}
  </svg>
  {!blocked&&<i className="jpl-me" style={placeStyle(a)}/>}
  {!blocked&&select&&places.map(s=>{const M=marks[s.cat]
    return <button key={s.id} aria-label={s.title} className="jpl-drop" style={placeStyle(s.xy)} aria-pressed={focus.id===s.id} onClick={()=>select(s)}><M size={16}/></button>})}
  {!blocked&&!select&&<span className="jpl-pin" style={placeStyle(focus.xy)}><MapPin size={28} fill="currentColor"/></span>}
  {blocked&&<span className="jpl-off"><MapPinOff size={32}/></span>}
 </div>
}
export function Places({page,app,v,brand,go,back,root,close,notify,data:d,set}:PageProps){
 const subject=typeof d.flowSubject==='string'?d.flowSubject.trim():''
 const points=spots(app,subject),sameOrigin=(d.plOrigin??'')===subject
 const chosen:Spot=sameOrigin&&d.plTarget?d.plTarget:points[0],M=marks[chosen.cat]
 const filters=subject?['전체','관련 장소','카페','공원']:all
 const raw:string=d.plQuery??'',search=raw.trim().replaceAll(' ','').toLowerCase(),category:number=d.plCategory??0
 const starts:Favorite[]=[{point:points[1],label:'단골 카페',group:0},{point:points[2],label:'저녁 산책',group:2}]
 const saved:Favorite[]=d.plFavorites??starts
 const match=saved.find(s=>s.point.id===chosen.id)
 const label:string=(sameOrigin?d.plLabel:null)??match?.label??chosen.title
 const folder:number=d.plFolder??match?.group??0
 const mode:number=d.plTransit??0,alpha:number=d.plRoad??0,step:number=d.plStep??0
 const records=points.filter(p=>(!category||p.cat===category)&&(p.title+town+p.sub+filters[p.cat]).replaceAll(' ','').toLowerCase().includes(search))
 const results=page==='near'?[...records].sort((a,b)=>d.plSort?+b.rating-+a.rating:dist(origin,a.xy)-dist(origin,b.xy)):records
 const Transit=transit[mode],paths=[routeFor(chosen.xy,false),routeFor(chosen.xy,true)],path=paths[alpha]
 const group:number=d.plGroup??0, filtered=saved.filter(s=>group===0||s.group===group-1)
 const via=estimate(cost(path),mode)
 const compact=(s:Spot)=>lengthText(meters(origin,s.xy))
 const desc=(s:Spot)=>town+' '+s.sub+' · '+compact(s)
 function visit(p:Spot,next?:string){
  set({plTarget:p,plOrigin:subject,plLabel:null,plFolder:null,plStep:0,plRoad:0})
  if(next)go(next)
 }
 function openFind(next:string){set({plCategory:0,plQuery:''});go(next)}
 function point([x,y]:Point){visit({id:x+'-'+y,title:'직접 고른 곳',xy:[x,y],cat:0,sub:'가상 지점 '+x+' · '+y,hours:'정보 없음',rating:'–'})}
 function keep(){
  if(!label.trim())return
  set({plFavorites:[{point:chosen,label:label.trim(),group:folder},...saved.filter(f=>f.point.id!==chosen.id)],plGroup:0})
  root('savedPlaces');notify('장소를 저장했어요.')
 }
 const map=(opts:Partial<Parameters<typeof TownMap>[0]>={})=><TownMap {...{focus:chosen,places:points,variant:v,...opts}}/>
 const list=(entries:Spot[])=>entries.length?<div className="j-card">{entries.map(p=><Line key={p.id} Icon={marks[p.cat]} label={p.title} desc={town+' '+p.sub+' · '+p.rating+'점'} value={compact(p)} go={()=>visit(p,'placeInfo')}/>)}</div>:<div className="j-note">맞는 장소가 없어요.<Next go={()=>set({plQuery:'',plCategory:0})} muted>모든 장소 보기</Next></div>
 const heading=<div className="jpl-heading"><i><M size={23}/></i><span><h1>{chosen.title}</h1><p className="j-sub">{desc(chosen)}</p></span></div>
 const searchBox=<label className="jpl-search"><Search size={19}/><input autoComplete="off" value={raw} placeholder="장소, 거리 또는 종류 검색" onChange={e=>set({plQuery:e.target.value})} aria-label="장소 검색"/>{raw&&<button aria-label="검색어 지우기" onClick={()=>set({plQuery:''})}><X size={16}/></button>}</label>
 const setMode=(value:number)=>set({plTransit:value,plStep:0})
 const preview=<div className="jpl-badge"><Transit size={17}/>{modes[mode]} {via}<span>{lengthText(cost(path))}</span></div>
 const resetRoute=()=>{set({plStep:0});go('navigate')}
 const fine=<p className="j-sub jpl-tip">가상 지도예요. 기기 위치는 사용하지 않아요.</p>
 const quick=<div className="jpl-tools"><button onClick={()=>openFind('mapSearch')}><Search/>검색</button><button onClick={()=>go('pinPlace')}><MapPin/>위치 지정</button><button onClick={()=>go('savedPlaces')}><Bookmark/>저장한 곳</button></div>
 switch(page){
 case 'locate':{
   const local=<div className="j-row"><div><small className="j-sub">가상 출발지</small><h1>물결동 사거리</h1></div><button className="jpl-locate" onClick={()=>{visit(points[0]);notify('물결동 사거리를 중심으로 찾아요.')}} aria-label="위치 초기화"><LocateFixed size={22}/></button></div>
   const mini=<div className="j-card"><Line label={chosen.title} desc={desc(chosen)} Icon={M} go={()=>go('placeInfo')}/></div>
   const pins=map({select:p=>visit(p),wide:v===2})
   return <>{v===0?<>{local}{pins}{mini}{quick}</>:v===1?<>{local}{quick}{pins}{mini}</>:<>{pins}<div className="jpl-overlay">{local}{quick}</div>{mini}</>}
   {fine}<div className="j-foot"><Next go={()=>openFind('near')}>근처 둘러보기</Next><Next muted go={()=>go('locateError')}>위치를 찾지 못할 때</Next></div></>
 }
 case 'locateError':
  return <>{map({blocked:true})}<Hero label={brand} Icon={MapPinOff} caption="직접 지도에서 고르거나 물결동 사거리에서 다시 시작하세요.">위치가 잡히지 않아요</Hero>
  {fine}<div className="j-foot"><Next go={()=>{visit(points[0]);root('locate');notify('가상 출발지를 찾았어요.')}}>다시 찾기</Next><Next muted go={()=>go('pinPlace')}>지도에서 직접 선택</Next><Next muted go={()=>openFind('mapSearch')}>장소 이름 검색</Next></div></>
 case 'mapSearch':
 case 'near':{
  const isNear=page==='near'
  const filter=<Choices items={filters} selected={category} change={plCategory=>set({plCategory})}/>
  const tools=isNear?<div className="j-row"><h2>가까운 곳 {results.length}</h2><button className="jpl-sort" onClick={()=>set({plSort:!d.plSort})}>{d.plSort?'별점 높은 순':'거리순'}<ArrowDown size={13}/></button></div>:<h2>검색 결과 {results.length}</h2>
  const pins=map({focus:results[0]??chosen,places:results,select:p=>visit(p,'placeInfo'),wide:v===2})
  return <>{v===0?<>{searchBox}{filter}{isNear?tools:pins}{!isNear&&tools}{list(results)}</>:v===1?<>{tools}{searchBox}{filter}{list(results)}{pins}</>:<>{pins}<div className="jpl-overlay">{searchBox}{filter}</div>{tools}{list(results)}</>}
    <Next muted go={()=>go('pinPlace')}>지도에서 위치 직접 지정</Next></>
 }
 case 'pinPlace':
  return <><h2>원하는 지점을 눌러 주세요</h2>{map({wide:true,pin:point})}{heading}{fine}
   <div className="j-foot"><Next go={()=>go('placeInfo')}>이 위치 선택</Next><Next muted go={()=>openFind('mapSearch')}>이름으로 찾기</Next></div></>
 case 'placeInfo':{
  const details=<div className="j-card"><Line Icon={MapPin} label="위치" value={town+' '+chosen.sub}/><Line label="운영 시간" value={chosen.hours}/>{!!chosen.cat&&<Line label="방문자 평점" Icon={Star} value={chosen.rating+' / 5'}/>}</div>
  return <>{v===0?<>{heading}{map()}{details}</>:v===1?<>{heading}{details}{map()}</>:<>{map({wide:true})}<div className="jpl-overlay">{heading}</div>{details}</>}
   <div className="j-foot"><Next go={()=>go('routeType')}>가는 길 찾기</Next><Next muted go={()=>go('savePlace')}>{match?'저장 정보 수정':'이 장소 저장'}</Next></div></>
 }
 case 'routeType':{
   const choices=<div className="j-card">{modes.map((s,i)=><Line key={s} label={s} Icon={transit[i]} selected={mode===i} value={estimate(cost(path),i)} go={()=>setMode(i)}/>)}</div>
   return <>{v===2&&map({route:path,wide:true})}{heading}{v===0&&map({route:path})}<h2>어떻게 갈까요?</h2>{choices}
    {v===1?<div className="j-note">물결동 사거리에서 출발해요. 시간과 거리는 모의 계산값이에요.</div>:<small className="j-sub">가상 이동 시간이며 요금은 발생하지 않아요.</small>}
    <div className="j-foot"><Next go={()=>go('directions')}>경로 비교</Next></div></>
 }
 case 'directions':{
   const road=<div className="j-card">{paths.map((r,i)=><Line key={i} label={i?'강변 경유':'가까운 길'} desc={lengthText(cost(r))} Icon={i?Trees:Navigation} value={estimate(cost(r),mode)} selected={alpha===i} go={()=>set({plRoad:i,plStep:0})}/>)}</div>
   const controls=<Choices items={modes} selected={mode} change={setMode}/>
   return <>{v===0?<>{controls}{map({route:path})}{heading}{road}</>:v===1?<>{heading}{controls}{road}{map({route:path})}</>:<>{map({route:path,wide:true})}<div className="jpl-overlay">{heading}{controls}</div>{road}</>}
    <div className="j-foot"><Next go={resetRoute}>{via} · 경로 따라가기</Next></div></>
 }
 case 'navigate':{
   const starts=path.slice(0,-1).map((a,i)=>{
     const b=path[i+1],dx=b[0]-a[0],dy=b[1]-a[1]
     return {text:(dx>0?'동쪽':dx<0?'서쪽':dy>0?'남쪽':'북쪽')+'으로 '+lengthText(meters(a,b)),turn:dx===0?(dy>0?180:0):dx>0?90:-90}
   })
   const n=Math.min(step,starts.length-1),last=n===starts.length-1,instruction=starts[n]
   const progress=<div className="jpl-nav"><Navigation2 style={{transform:'rotate('+instruction.turn+'deg)'}} size={33}/><span><small>{n+1} / {starts.length}　{chosen.title}</small><h1>{instruction.text}</h1></span></div>
   const pins=map({route:path,progress:n,wide:v===2})
   return <>{v===0?<>{progress}{pins}{preview}</>:v===1?<>{preview}{progress}{pins}</>:<>{pins}<div className="jpl-overlay">{progress}</div>{preview}</>}
    <p className="j-sub">버튼을 누르면 가상 지도에서 다음 구간으로 이동해요.</p>
    <div className="j-foot"><Next go={()=>last?root('arrive'):set({plStep:n+1})}>{last?'도착 확인':'다음 구간'}</Next>
      <Next muted go={()=>n?set({plStep:n-1}):go('directions')}>{n?'이전 구간':'경로 다시 고르기'}</Next></div></>
 }
 case 'arrive':
  return <Done Icon={Check} title="목적지에 도착했어요" caption={chosen.title+' · '+via+' 이동'}>{map({route:path,progress:path.length-1})}
   <Next go={()=>go('savePlace')}>{match?'저장 정보 수정':'장소 저장'}</Next><Next muted go={()=>{set({plStep:0});root('locate')}}>다른 장소 탐색</Next><Next muted go={close}>안내 끝내기</Next></Done>
 case 'savePlace':
  return <>{heading}{v!==1&&map()}<label className="j-field">저장 이름<input value={label} placeholder={chosen.title} autoComplete="off" maxLength={26} onChange={e=>set({plLabel:e.target.value})}/></label>
   <h2>저장할 목록</h2><Choices items={buckets} selected={folder} change={plFolder=>set({plFolder})}/>
   <p className="j-sub">저장한 장소는 이 화면을 닫기 전까지 남아요.</p>
   <div className="j-foot"><Next go={keep} disabled={!label.trim()}>{match?'변경 내용 저장':'장소 저장'}</Next>
    {match&&<Next muted go={()=>{set({plFavorites:saved.filter(f=>f!==match),plLabel:null,plFolder:null});root('savedPlaces');notify('저장을 해제했어요.')}}>저장 해제</Next>}</div></>
 case 'savedPlaces':{
   const pin=map({places:filtered.map(f=>f.point),focus:filtered[0]?.point??chosen,select:p=>visit(p,'placeInfo')})
   return <>{v===2&&filtered.length>0&&pin}<h1>저장한 장소 {saved.length}</h1>
   <Choices items={['전체',...buckets]} selected={group} change={plGroup=>set({plGroup})}/>
   {filtered.length?<div className="j-card">{filtered.map(x=><Line Icon={BookmarkCheck} key={x.point.id} label={x.label} desc={buckets[x.group]+' · '+x.point.title} value={compact(x.point)} go={()=>visit(x.point,'placeInfo')}/>)}</div>:<div className="j-note">이 목록에는 저장한 장소가 없어요.</div>}
   {v===0&&filtered.length>0&&pin}
   <div className="j-foot"><Next go={()=>openFind('mapSearch')}>다른 장소 찾기</Next></div></>
 }
 default:return <Next go={back}>돌아가기</Next>
 }
}
