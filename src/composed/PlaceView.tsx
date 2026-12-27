import {useEffect,useState,useSyncExternalStore} from 'react'
import {ArrowDownUp,Bell,BellRing,Bookmark,Bus,Car,Check,ChevronRight,Footprints,MapPin,Navigation,TrainFront,X} from 'lucide-react'
import {Title,setShared,useShared,type Props} from './PartView'
import {Shot,hasShot,rowsOf,type Row} from './SocialView'
import {addEntry} from './entries'

// Where someone is going, in their own words; kept across the pages.
const words=new Map<string,string>(),listeners=new Set<()=>void>()
const listen=(f:()=>void)=>{listeners.add(f);return ()=>{listeners.delete(f)}}
export function useWord(session:string,what:string,start:string):[string,(s:string)=>void]{
 const key=session+'/'+what
 return [useSyncExternalStore(listen,()=>words.get(key)??start,()=>start),s=>{words.set(key,s);listeners.forEach(f=>f())}]
}
// Somewhere to eat always has a picture; it is recognised by its rating.
const inside=['placeNoodle','placeSnack','placeKorean']
export const placesOf=(items:string[],made:Parameters<typeof rowsOf>[1])=>rowsOf(items,made).map((r,i)=>hasShot(r)||!r.parts.some(p=>/^\d\.\d점$/.test(p))?r:{...r,photo:inside[i%3]})
const near=/^(\d+(?:\.\d+)?)\s*(m|km)$/,soonest=/(\d+)분\s*(?:뒤|후)/
const farOf=(r:Row)=>r.parts.find(p=>near.test(p))||'',walk=(r:Row)=>{const m=near.exec(farOf(r));return m?Math.max(1,Math.round(+m[1]*(m[2]==='km'?1000:1)/70)):0}
const others=(r:Row,...not:string[])=>r.parts.filter(p=>!not.includes(p)).join(' · ')
const here='지금 있는 곳'

// ---- The map: drawn streets, a river and a park, the same on every page.
const spots=[[100,62],[212,92],[50,112],[262,50],[170,34],[290,112]]
const way='M156 118L156 84L212 84L212 40L262 40'
function Ground({path,car}:{path?:boolean;car?:number}){
 return <svg viewBox="0 0 320 220" preserveAspectRatio={path?'xMidYMin slice':'xMidYMid slice'} aria-hidden><rect width="320" height="220" fill="var(--map-land)"/><path d="M-10 196Q70 168 140 192T330 178V230H-10Z" fill="var(--map-water)"/><rect x="14" y="16" width="62" height="58" rx="12" fill="var(--map-park)"/><rect x="232" y="108" width="74" height="44" rx="12" fill="var(--map-park)"/>
  <g fill="none" stroke="var(--map-road)" strokeLinecap="round"><path d="M-10 118H330M156-10V230M-10 40H330M88-10V170M212-10V230" strokeWidth="11"/><path d="M-10 84H330M42 84V170M262-10V118M156 150H330" strokeWidth="6"/></g>
  {path&&<><path d={way} fill="none" stroke="#26342f" strokeWidth="10" strokeLinecap="round" strokeLinejoin="round"/><path d={way} fill="none" stroke="var(--co-accent)" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round"/><circle cx="156" cy="118" r="8" fill="#fff" stroke="var(--co-accent)" strokeWidth="5"/><path d="M262 48C250 35 250 18 262 18S274 35 262 48Z" fill="#e5484d"/><circle cx="262" cy="29" r="4.500" fill="#fff"/></>}
  {!path&&<><circle cx="156" cy="118" r="15" fill="#2f7cf6" opacity=".2"/><circle cx="156" cy="118" r="7" fill="#2f7cf6" stroke="#fff" strokeWidth="3"/></>}
  {car!=null&&(()=>{const y=40+(118-40)*Math.min(1,car*2),x=car<.5?88:88+(156-88)*(car-.5)*2;return <g style={{transform:`translate(${x}px,${y}px)`,transition:'transform .9s linear'}}><circle r="13" fill="var(--co-ink)"/><path d="M-6 3V-1L-4-5H4L6-1V3Z" fill="#fff"/><circle cx="-3.500" cy="4" r="1.800" fill="#fff"/><circle cx="3.500" cy="4" r="1.800" fill="#fff"/></g>})()}</svg>
}
// A page has room for more of the town: the same streets, going on further down.
const tallSpots=[[88,112],[232,150],[62,232],[262,66],[196,262],[118,318]],tallWay='M156 196V150H232V92H262V70'
function Town({path}:{path?:boolean}){
 return <svg viewBox="0 0 320 430" preserveAspectRatio="xMidYMid slice" aria-hidden><rect width="320" height="430" fill="var(--map-land)"/><path d="M-10 352Q74 316 150 346T330 322V440H-10Z" fill="var(--map-water)"/><rect x="12" y="18" width="64" height="72" rx="12" fill="var(--map-park)"/><rect x="238" y="206" width="90" height="62" rx="14" fill="var(--map-park)"/><rect x="96" y="256" width="50" height="50" rx="12" fill="var(--map-park)"/>
  <g fill="none" stroke="var(--map-road)" strokeLinecap="round"><path d="M-10 196H330M156-10V440M-10 44H330M88-10V322M232-10V318M-10 312Q74 286 156 306T330 288" strokeWidth="12"/><path d="M-10 112H330M42 112V300M284-10V196M156 150H330M88 250H232M196 196V290M-10 250H42" strokeWidth="6"/></g>
  {path?<><path d={tallWay} fill="none" stroke="#26342f" strokeWidth="11" strokeLinecap="round" strokeLinejoin="round"/><path d={tallWay} fill="none" stroke="var(--co-accent)" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round"/><circle cx="156" cy="196" r="10" fill="#fff" stroke="var(--co-accent)" strokeWidth="6"/><path d="M262 78C244 58 244 34 262 34S280 58 262 78Z" fill="#e5484d"/><circle cx="262" cy="50" r="6" fill="#fff"/></>:<><circle cx="156" cy="196" r="20" fill="#2f7cf6" opacity=".2"/><circle cx="156" cy="196" r="8" fill="#2f7cf6" stroke="#fff" strokeWidth="3"/></>}</svg>
}
export function MapView(props:Props){
 const {label,session,rows=[],made,part,open,people=[]}=props,mode=part.fields?.[0]||'곳',all=placesOf(rows,made).slice(0,6),[at,pick]=useShared(session,'row'),i=Math.max(0,all.findIndex(r=>r.key===at)),row=all[i],[to]=useWord(session,'to',people[2]||people[0]||'')
 const send=mode==='배달',trip=mode==='길'||mode==='택시'||send,tall=!!part.page,at2=(s?:string)=>s?.split(' · ').at(-1)||'',minutes=soonest.exec(row?.parts.join(' ')||'')?.[1]
 return <div data-big={part.big||undefined} className={part.big&&!part.tight?'pt-atlas':undefined}>{!part.big&&<Title small side={send?'25분 뒤 도착':trip?undefined:mode==='버스'?undefined:all.length+'곳'}>{label}</Title>}<div className="pt-map" data-tight={part.tight||undefined}>{part.big&&<span className="pt-pill" data-edit-label="label">{label}</span>}{tall?<Town path={trip}/>:<Ground path={trip}/>}
  {!trip&&all.map((r,k)=><button type="button" key={r.key} className="pt-pin" aria-pressed={k===i} aria-label={r.name+' 위치'} style={tall?{left:tallSpots[k][0]/3.2+'%',top:tallSpots[k][1]/4.3+'%'}:{left:spots[k][0]/3.2+'%',top:spots[k][1]/2.2+'%'}} onClick={()=>pick(r.key)}>{mode==='버스'?<Bus aria-hidden size={15}/>:<MapPin aria-hidden size={15}/>}</button>)}
  {trip?<div className="pt-mapcard"><span><small>{send?'가게 '+at2(props.items[0]):here}에서</small><b>{send?at2(props.items[1]):to}까지</b></span>{open&&row&&!send&&<button type="button" className="pt-small" onClick={open}>{mode==='택시'?'택시 고르기':'길 보기'}</button>}</div>:
   row&&<div className="pt-mapcard" role="status"><span><b>{row.name}</b><small>{mode==='버스'?(minutes?minutes+'분 뒤 도착 · ':'')+(row.parts.at(-1)||''):row.parts.join(' · ')}</small></span>{open&&<button type="button" className="pt-small" onClick={()=>{setShared(session,'row',row.key);open()}}>{mode==='버스'?'노선 보기':'자세히'}</button>}</div>}</div></div>
}

// ---- Places nearby
function Keep({row,session,wide}:{row:Row;session:string;wide?:boolean}){
 const [on,set]=useShared(session,'keep'+row.key)
 return <button type="button" className={wide?'pt-go':'pt-keep'} data-on={on||undefined} aria-pressed={!!on} aria-label={row.name+(on?' 저장 취소하기':' 저장하기')} onClick={()=>set(on?0:1)}><Bookmark aria-hidden size={wide?18:20} fill={on?'currentColor':'none'}/>{wide&&(on?'저장했어요':'저장하기')}</button>
}
function Place({row,session,open}:{row:Row;session:string;open?:()=>void}){
 return <div className="pt-room">{hasShot(row)?<span className="pt-mini"><Shot row={row}/></span>:<i className="pt-mark" aria-hidden><MapPin size={18}/></i>}<button type="button" onClick={()=>{setShared(session,'row',row.key);open?.()}}><b>{row.name}</b><small>{row.parts.join(' · ')}</small></button><Keep row={row} session={session}/></div>
}
export function Places({label,items,made,session,open,topics,part}:Props){
 const [at]=useShared(session,'topic'),t=at?topics?.[at]:'',rows=placesOf(items,made).filter(r=>!t||r.parts.includes(t))
 return <div data-big={part.big||undefined}><Title small side={rows.length+'곳'}>{label}</Title><div className="pt-list">{rows.slice(0,part.big?part.tight?2:3:99).map(r=><Place key={r.key} row={r} session={session} open={open}/>)}{!rows.length&&<p className="pt-hint">이 종류는 가까운 곳에 없어요.</p>}</div></div>
}
const Kept=({row,session,open}:{row:Row;session:string;open?:()=>void})=>{const [on]=useShared(session,'keep'+row.key);return on?<Place row={row} session={session} open={open}/>:null}
const Unkept=({row,session,open}:{row:Row;session:string;open?:()=>void})=>{const [on]=useShared(session,'keep'+row.key);return on?null:<Place row={row} session={session} open={open}/>}
export function Saved({label,items,made,session,open,part}:Props){
 return <div><Title>{label}</Title><div className="pt-list pt-joined">{placesOf(items,made).map(r=><Kept key={r.key} row={r} session={session} open={open}/>)}<div className="pt-empty"><Bookmark aria-hidden size={30}/><b>아직 저장한 곳이 없어요</b><small>마음에 드는 곳을 저장하면 여기에 모여요.</small></div></div>{part.page&&<div className="pt-ideas"><Title small>이런 곳은 어때요?</Title><div className="pt-list">{placesOf(items,made).map(r=><Unkept key={r.key} row={r} session={session} open={open}/>)}</div></div>}</div>
}
export function Spot({label,items,made,session,open,part}:Props){
 const rows=placesOf(items,made),[k,go]=useState(0),row=rows[k%Math.max(1,rows.length)]
 if(!row)return null
 return <div className="pt-spot" data-big={part.big||undefined}><Title side={`${k%rows.length+1} / ${rows.length}`}>{label}</Title>{hasShot(row)?<Shot row={row}/>:!part.big&&<div className="pt-map" data-plain><Ground/></div>}<div><span><b className="pt-name">{row.name}</b><small>{row.parts.join(' · ')}</small></span><Keep row={row} session={session}/></div>
  <footer><button type="button" className="pt-small" onClick={()=>{setShared(session,'row',row.key);open?.()}}>자세히 보기</button>{rows.length>1&&<button type="button" className="pt-small" onClick={()=>go((k+1)%rows.length)}>다른 곳 보기<ChevronRight aria-hidden size={15}/></button>}</footer></div>
}
export function SpotInfo({label,items,made,session,columns=[]}:Props&{columns?:string[]}){
 const rows=placesOf(items,made),[at]=useShared(session,'row'),row=rows.find(r=>r.key===at)||rows[0],[way,show]=useState(false)
 useEffect(()=>show(false),[at])
 if(!row)return <Title>{label}</Title>
 return <div className="pt-meetup">{way||!hasShot(row)?<div className="pt-map" data-plain><Ground path={way}/></div>:<Shot row={row}/>}<strong className="pt-title">{row.name}</strong><div className="pt-check"><dl>{row.parts.map((p,i)=><div key={i}><dt>{columns[i]||(near.test(p)?'거리':/점$/.test(p)?'별점':/원/.test(p)?'요금':/남음/.test(p)?'빈자리':/까지$|부터$|하루 종일/.test(p)?'여는 시간':i?'정보':'특징')}</dt><dd>{p}</dd></div>)}{walk(row)>0&&<div><dt>걸어서</dt><dd>{walk(row)}분</dd></div>}</dl></div>
  <Keep row={row} session={session} wide/><button type="button" className="pt-more" data-wide aria-expanded={way} onClick={()=>show(!way)}><Navigation aria-hidden size={15}/>&nbsp;{way?'지도 접기':'가는 길 보기'}</button></div>
}

// ---- Going somewhere
export function Where({label,session,part,people=[],open}:Props){
 const [from,start]=useWord(session,'from',here),[to,go]=useWord(session,'to',people[2]||people[0]||''),taxi=part.fields?.[0]==='택시'
 return <div data-big={part.big||undefined}>{!(part.big&&part.tight)&&<Title>{label}</Title>}<div className="pt-where"><i aria-hidden/><label><small>출발</small><input aria-label="출발하는 곳" value={from} maxLength={20} onChange={e=>start(e.target.value)}/></label><label><small>도착</small><input aria-label="도착하는 곳" value={to} maxLength={20} placeholder="어디로 갈까요?" onChange={e=>go(e.target.value)}/></label><button type="button" aria-label="출발과 도착 바꾸기" onClick={()=>{start(to||here);go(from)}}><ArrowDownUp aria-hidden size={18}/></button></div>
  {!part.tight&&<div className="pt-chips pt-goals-near" role="group" aria-label="자주 가는 곳">{people.map(p=><button type="button" key={p} aria-pressed={p===to} onClick={()=>go(p)}>{p}</button>)}</div>}{open&&part.past&&<button type="button" className="pt-go" disabled={!to.trim()} onClick={open}>{taxi?'택시 고르기':'가는 길 찾기'}</button>}</div>
}
const Means=({name}:{name:string})=>{const I=/지하철|전철|호선/.test(name)?TrainFront:/버스|번$/.test(name)?Bus:/걸|걷|도보/.test(name)?Footprints:/택시|차/.test(name)?Car:Navigation;return <i className="pt-mark" aria-hidden><I size={19}/></i>}
export function Ways({label,items,made,session,open,people=[],part}:Props){
 const [to]=useWord(session,'to',people[2]||people[0]||'')
 return <div data-big={part.big||undefined}><Title small side={to?to+'까지':undefined}>{label}</Title><div className="pt-list">{placesOf(items,made).slice(0,part.big?part.tight?2:3:99).map(r=><button type="button" className="pt-room" key={r.key} onClick={()=>{setShared(session,'row',r.key);setShared(session,'step',0);open?.()}}><Means name={r.name}/><span><b>{r.name}</b><small>{others(r,r.parts[0])}</small></span><strong>{r.parts[0]}</strong></button>)}</div></div>
}
export function Guide({label,items,made,session,people=[],home}:Props){
 const rows=placesOf(items,made),[at]=useShared(session,'row'),row=rows.find(r=>r.key===at)||rows[0],[from]=useWord(session,'from',here),[to]=useWord(session,'to',people[2]||people[0]||''),[step,go]=useShared(session,'step')
 if(!row)return <Title>{label}</Title>
 const foot=/걸|걷|도보/.test(row.name),rail=/지하철|호선/.test(row.name),stop=rail?'역':'정류장'
 const list=foot?[['큰길까지 곧장 걸어요','250m'],['사거리에서 오른쪽으로 돌아요','400m'],['공원을 끼고 계속 걸어요','1.6km'],[to+'에 도착해요','왼쪽']]:[[`가까운 ${stop}까지 걸어요`,'4분'],[rail?'지하철을 타요':'버스를 타요','6개 '+stop],[`시청${rail?'역에서':' 정류장에서'} 내려요`,'2번 출구 쪽'],[to+'까지 걸어요','3분']],done=step>=list.length
 return <div><Title small side={row.parts[0]}><span className="pt-course">{to}까지</span></Title><div className="pt-map" data-plain><Ground path/></div>
  <ol className="pt-guide">{list.map(([a,b],i)=><li key={i} aria-current={i===step?'step':undefined} data-done={i<step||undefined}><i aria-hidden>{i<step?<Check size={14}/>:i+1}</i><b>{a}</b><small>{b}</small></li>)}</ol>
  <button type="button" className="pt-go" onClick={()=>{if(!done)go(step+1);else{go(0);home?.()}}}>{done?'도착했어요 · 안내 끝내기':step?'다음 안내':from===here?'안내 시작하기':from+'에서 출발하기'}</button></div>
}

// ---- Taxi
const Cab=({big}:{big?:boolean})=><svg className="pt-cab" viewBox="0 0 64 36" aria-hidden><ellipse cx="32" cy="31" rx="28" ry="3" fill="#000" opacity=".12"/><path d={big?'M4 27V12q0-6 6-6h32q4 0 7 4l5 6q6 1 6 6v5z':'M4 27v-6q0-5 6-6l5-1 6-6q2-2 5-2h13q3 0 5 2l6 7q9 1 10 6v6z'} fill="var(--cab,#f3a93b)"/><path d={big?'M10 10h13v7H10zM26 10h13l5 7H26z':'M19 14l5-5q1-1 3-1h3v6zM33 8h5q2 0 3 1l4 5H33z'} fill="#dcecf5"/><path d={big?'M4 21h56':'M4 20h56'} stroke="#fff" strokeOpacity=".5" strokeWidth="1.5"/><rect x="27" y={big?2:3} width="10" height="4" rx="1.500" fill="#33413c"/><circle cx="17" cy="27" r="5.500" fill="#26302d"/><circle cx="48" cy="27" r="5.500" fill="#26302d"/><circle cx="17" cy="27" r="2.300" fill="#cdd5d2"/><circle cx="48" cy="27" r="2.300" fill="#cdd5d2"/></svg>
export function Cars({label,items,made,session,open,people=[],part}:Props){
 const rows=placesOf(items,made),[at,pick]=useShared(session,'car'),row=rows[at]||rows[0],[to]=useWord(session,'to',people[2]||people[0]||'')
 const fare=(r:Row)=>r.parts.find(p=>/원$/.test(p))||''
 return <div data-big={part.big||undefined}><Title small side={to?to+'까지':undefined}>{label}</Title><div className="pt-cars">{rows.slice(0,part.big?part.tight?2:3:99).map((r,i)=><button type="button" key={r.key} aria-pressed={r===row} onClick={()=>pick(i)}>{part.big?<Cab big={/큰|대형|밴|6명/.test(r.name+r.parts.join())}/>:<i className="pt-mark" aria-hidden><Car size={19}/></i>}<span><b>{r.name}</b><small>{others(r,fare(r))}</small></span><strong>{fare(r)}</strong></button>)}</div>
  {part.past&&<button type="button" className="pt-go" disabled={!to.trim()} onClick={()=>{setShared(session,'called',Date.now());open?.()}}>{row?.name} 부르기</button>}</div>
}
export function Called({label,items,made,session,people=[],browse,home}:Props){
 const rows=placesOf(items,made),[at]=useShared(session,'car'),row=rows[at]||rows[0],[called]=useShared(session,'called'),[to]=useWord(session,'to',people[2]||people[0]||''),[,tick]=useState(0)
 useEffect(()=>{if(!called)return;const id=setInterval(()=>tick(n=>n+1),500);return ()=>clearInterval(id)},[called])
 if(!row)return <Title>{label}</Title>
 // A demo drives faster than a taxi: it is here after twelve seconds.
 const minutes=+(soonest.exec(row.parts.join(' '))?.[1]||4),share=called?Math.min(1,(Date.now()-called)/12000):.2,left=Math.ceil(minutes*(1-share)),come=share>=1,fare=row.parts.find(p=>/원$/.test(p))||''
 return <div><Title>{!called?'아직 부른 택시가 없어요':come?'택시가 도착했어요':`${left}분 뒤 도착해요`}</Title><div className="pt-map" data-plain><Ground car={share}/></div>
  <div className="pt-check"><dl><div><dt>택시</dt><dd>{row.name} · 12가 3456</dd></div><div><dt>도착하는 곳</dt><dd>{to}</dd></div>{fare&&<div><dt>예상 요금</dt><dd>{fare}</dd></div>}</dl></div>
  <button type="button" className="pt-go" disabled={!called||!come} onClick={()=>{addEntry(session,{name:to+'까지',detail:[row.name,fare].filter(Boolean).join(' · '),state:'',day:0,past:true,quiet:true});setShared(session,'called',0);browse?.()}}><Check aria-hidden size={18}/>{come?'탔어요':'택시를 기다리고 있어요'}</button>
  {!!called&&<button type="button" className="pt-more" data-wide onClick={()=>{setShared(session,'called',0);home?.()}}><X aria-hidden size={15}/>부르기 취소</button>}</div>
}
export function Trips({label,all}:Props){
 const list=all.filter(e=>e.quiet),fixed=[['회사까지','일반 택시 · 9,800원','어제'],['중앙 시장까지','일반 택시 · 6,300원','월요일']]
 return <div><Title side={list.length+fixed.length+'번'}>{label}</Title><div className="pt-list">{[...list.map(e=>[e.name,e.detail,'방금']),...fixed].map(([a,b,c],i)=><div className="pt-room" key={i}><i className="pt-mark" aria-hidden><Car size={18}/></i><span><b>{a}</b><small>{b.split(' · ')[0]} · {c}</small></span><strong>{b.split(' · ')[1]}</strong></div>)}</div></div>
}

// ---- Buses: minutes go down while the page is open.
const opened=Date.now()
function useMinutes(){const [,tick]=useState(0);useEffect(()=>{const id=setInterval(()=>tick(n=>n+1),15000);return ()=>clearInterval(id)},[]);return Math.floor((Date.now()-opened)/60000)}
const leftOf=(r:Row,gone:number)=>{const n=soonest.exec(r.parts.join(' '))?.[1];return n?Math.max(0,+n-gone%(+n+1)):undefined}
const say=(n?:number)=>n==null?'':n<1?'곧 도착':n+'분'
const calm=(r:Row)=>r.parts.filter(p=>!soonest.test(p))
function Ring({row,session,wide}:{row:Row;session:string;wide?:boolean}){
 const [on,set]=useShared(session,'ring'+row.key),I=on?BellRing:Bell
 return <button type="button" className={wide?'pt-small':'pt-keep'} data-on={on||undefined} aria-pressed={!!on} aria-label={row.name+(on?' 도착 알림 끄기':' 도착 알림 켜기')} onClick={()=>set(on?0:1)}><I aria-hidden size={wide?16:20}/>{wide&&(on?'알림 켜짐':'도착 알림')}</button>
}
const Coach=()=><svg className="pt-coach" viewBox="0 0 120 96" aria-hidden><ellipse cx="60" cy="86" rx="46" ry="5" fill="#000" opacity=".16"/><rect x="20" y="10" width="80" height="70" rx="13" fill="#f7f8f6"/><path d="M20 56h80v14q0 10-10 10H30q-10 0-10-10z" fill="#3fae8c"/><rect x="27" y="25" width="66" height="28" rx="6" fill="#33485c"/><path d="M27 47l22-22h13L34 53h-1q-6 0-6-6z" fill="#fff" opacity=".16"/><rect x="42" y="14" width="36" height="8" rx="3" fill="#26302d"/><path d="M48 18h24" stroke="#ffc861" strokeWidth="2.500" strokeDasharray="4 2"/><circle cx="32" cy="66" r="5" fill="#ffe5a3"/><circle cx="88" cy="66" r="5" fill="#ffe5a3"/><rect x="46" y="63" width="28" height="7" rx="2" fill="#fff"/><path d="M20 34h-6v14M100 34h6v14" fill="none" stroke="#26302d" strokeWidth="4" strokeLinecap="round"/><rect x="28" y="78" width="12" height="9" rx="3" fill="#26302d"/><rect x="80" y="78" width="12" height="9" rx="3" fill="#26302d"/></svg>
export function Soon({label,items,made,session,open,people=[],part}:Props){
 const gone=useMinutes(),rows=placesOf(items,made),[k,go]=useState(0),row=rows[k%Math.max(1,rows.length)]
 if(!row)return null
 return <div className="pt-next pt-gather pt-soon" data-big={part.big||undefined}>{part.big&&<Coach/>}<span className="pt-pill" data-edit-label="label">{label}</span><b className="pt-name">{row.name}</b><strong role="status">{say(leftOf(row,gone))||row.parts[0]}{(leftOf(row,gone)||0)>0&&<small>뒤 도착</small>}</strong><p>{[people[3]&&people[3]+'에서',...calm(row)].filter(Boolean).join(' · ')}</p>
  <footer><Ring row={row} session={session} wide/><button type="button" onClick={()=>{setShared(session,'row',row.key);open?.()}}>노선 보기</button>{rows.length>1&&<button type="button" aria-label="다음 차 보기" onClick={()=>go((k+1)%rows.length)}><ChevronRight aria-hidden size={19}/></button>}</footer></div>
}
export function Arrivals({label,items,made,session,open,people=[],part}:Props){
 const gone=useMinutes(),rows=placesOf(items,made).slice().sort((a,b)=>(leftOf(a,gone)??99)-(leftOf(b,gone)??99))
 return <div data-big={part.big||undefined}><Title small side={people[3]}>{label}</Title><div className="pt-list">{rows.slice(0,part.big?part.tight?2:3:99).map(r=><div className="pt-room" key={r.key}><Means name={r.name+'버스'}/><button type="button" onClick={()=>{setShared(session,'row',r.key);open?.()}}><b>{r.name}</b><small>{calm(r).join(' · ')}</small></button><strong>{say(leftOf(r,gone))}</strong><Ring row={r} session={session}/></div>)}</div></div>
}
export function Stops({label,items,made,session,people=[]}:Props){
 const gone=useMinutes(),rows=placesOf(items,made),[at]=useShared(session,'row'),row=rows.find(r=>r.key===at)||rows[0],mine=Math.min(3,people.length-1)
 if(!row)return <Title>{label}</Title>
 const left=leftOf(row,gone)??3,now=Math.max(0,mine-Math.ceil(left/4))
 return <div><Title side={left<1?'곧 도착':left+'분 뒤 도착'}><span className="pt-course">{row.name}</span></Title><p className="pt-hint" data-left>{calm(row).join(' · ')}</p><ol className="pt-stops">{people.map((s,i)=><li key={s} data-past={i<now||undefined} data-mine={i===mine||undefined}><i aria-hidden>{i===now&&<Bus size={15}/>}</i><b>{s}</b>{i===now&&<small>지금 여기</small>}{i===mine&&i!==now&&<small>내 {/역$/.test(s)?'역':'정류장'}</small>}</li>)}</ol><div className="pt-foot-row"><Ring row={row} session={session} wide/></div></div>
}
