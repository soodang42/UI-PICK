import {FlowLink} from '../../account'
import {useAppNav} from '../../AppNav'
import {MyEntry} from '../../account'
import React,{useState} from 'react'
import {ArrowLeft,ArrowRight,ArrowUpRight,ChevronDown,ChevronRight,Bookmark,Check,ArrowUpDown,SlidersHorizontal,MapPin,AlertTriangle,TrainFront,Construction,Mountain,Route,BookmarkCheck} from 'lucide-react'
import {NightMap,Profile,Station} from './draw'
import {specs,stops,paths,facts,reason,filters,defaults,usable,type Filter} from './ways'
import './route.css'
export {specs} from './ways'

type Saved={f:Filter;path:number}
type Page='home'|'saved'|'options'|'detail'|'place'
const labels={home:'',saved:'저장한 경로',options:'이동 조건',detail:'경로 상세',place:'도착지 변경'}
const elevation=(n:number)=>paths[n].lift?paths[n].lift+' 엘리베이터':'지상 경사로'
const options=[2,3,4,5,6]
function Slope({limit,onChange}:{limit:number;onChange:(v:number)=>void}){
 return <div className="rt-limits" role="group" aria-label="최대 경사">{options.map(x=>
    <button key={x} aria-pressed={limit===x} onClick={()=>onChange(x)}>{x}%</button>)}</div>
}
export default function App({variant:v,os,slot:Part}:{variant:number;os:'ios'|'android';slot:any}){
 const [f,set]=useState(defaults)
 const [path,pick]=useState(1)
 const [page,show]=useState<Page>('home')
 const [saved,save]=useState<Saved[]>([])
 const [confirm,ask]=useState(false)
 const [note,post]=useState(false)
 const [source,from]=useState<Page>('home')
 const [last,previous]=useState<Page>('home')
 const {stop,limit}=f
 const available=usable(f)
 const route=facts(path,stop)
 const conflict=reason(path,f)
 const marked=saved.some(s=>s.path===path&&s.f.stop===stop)
 const alternative=available.find(a=>a!==path)
 const vars=Object.fromEntries(Object.entries(specs[v].theme).map(([k,v])=>['--ui-'+(k==='onAccent'?'on-accent':k),v])) as React.CSSProperties
 function settings(change:Partial<Filter>){
   const next={...f,...change}
   if(reason(path,next))pick(usable(next)[0]??path)
   set(next)
 }
 function optionsPage(n=path){
   previous(page)
   pick(n);show('options')
   from('home')
 }
 function detail(n=path){
   from(page);pick(n);show('detail')
 }
 function back(){
   if(confirm){ask(false);return}
   post(false)
   show(page==='detail'?source:page==='place'?last:'home')
 }
 function pin(){
   if(marked){ask(true);return}
   if(!conflict){save([{f,path},...saved]);post(true);show('saved')}
 }
 function open(s:Saved){
   set(s.f);detail(s.path);post(false)
 }
 useAppNav({
   visible:!confirm&&(page==='home'||page==='saved'),
   home:['길찾기','경사 비교','역 안내'][v],onHome:()=>{post(false);show('home')},
   tabs:[
     {label:'이동 조건',icon:'settings',go:()=>optionsPage()},
     {label:'저장 경로',icon:'bookmark',active:page==='saved',go:()=>{post(false);show('saved')}}
   ],
   search:{hint:'도착지, 엘리베이터, 경로 검색',items:[
     ...stops.map((title,i)=>({title,detail:'바른역 출발 · 도착지로 설정',go:()=>{settings({stop:i});post(false);show('home')}})),
     ...paths.map((p,i)=>({title:p.title,detail:elevation(i)+' · '+(reason(i,f)||facts(i,stop).minutes+'분'),keywords:p.steps.join(' '),go:()=>detail(i)}))
   ]}
 })
 const bookmark=<button data-my-record="" className="rt-icon" onClick={()=>show('saved')} aria-label="저장한 경로"><Bookmark size={21} fill={saved.length?'currentColor':'none'}/></button>
 const destination=<button className="rt-stop" onClick={()=>{previous(page);show('place')}}><span>바른역</span><ArrowRight size={17}/>{stops[stop]}<ChevronDown size={15}/></button>
 const limits=<Slope limit={limit} onChange={n=>settings({limit:n})}/>
 const warning=<div className="rt-alert"><AlertTriangle size={17}/>{conflict||'A 엘리베이터 점검 중'}</div>
 const distance=<div className="rt-data"><b>{route.minutes}<small>분</small></b> {route.meters}m <i/> 최대 경사 {route.rise}%</div>
 const track=<div className="rt-points">{route.steps.concat(stops[stop]+' 도착').map((s,i)=><div key={s}><span>{i+1}</span>{s}</div>)}</div>
 return <div className={'rt-app rt-v'+v} data-os={os} style={vars} onKeyDown={e=>{if(page!=='home'&&e.key==='Escape'){e.stopPropagation();e.preventDefault();back()}}}>
   <div className="rt-scroll" inert={page!=='home'}>
   {v===0?<div className="rt-dark">
    <header>{destination}<aside style={{display:"flex",alignItems:"center",gap:7}}>{bookmark}<MyEntry/></aside></header>
    <NightMap path={path} stop={stop} choose={pick}/>
    <article>
     <div className="rt-topline"><h2>{route.title}</h2><span>{conflict?'확인 필요':'계단 없음'}</span>
       <button className="rt-icon" aria-label="경사와 엘리베이터 설정" onClick={()=>optionsPage()}><SlidersHorizontal size={20}/></button></div>
     {distance}
     {conflict?warning:<button className="rt-facility" onClick={()=>detail()}>
       <span>{path===1?<ArrowUpDown size={17}/>:<Mountain size={17}/>}</span>{elevation(path)}<b>이용 가능</b><ChevronRight size={16}/></button>}
     <button className="rt-action" data-qa="start" onClick={()=>optionsPage()}><Route size={20}/>다른 경로 비교하기</button>
    </article>
   </div>:v===1?<div className="rt-paper">
    <header><div className="rt-paper-logo"><svg width={33} height={30} viewBox="0 0 33 30" fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="3">{[0,1,2].map(i=><path key={i} d={`M3 ${14+6*i}Q10 ${3+6*i} 16 ${9+6*i}T30 ${4+6*i}`}/>)}</svg>고른길</div><aside style={{display:"flex",alignItems:"center",gap:7}}>{bookmark}<MyEntry/></aside></header>
    <h1>어느 정도의 경사가<br/>편하신가요?</h1>
    {limits}
    <button className="rt-edit" onClick={()=>optionsPage()}><SlidersHorizontal size={16}/>엘리베이터　{filters.find(x=>x.id===f.lift)?.label}<ChevronRight size={16}/></button>
    <section className="rt-compare">
     {destination}
     {available.map((n,i)=>{
       const item=facts(n,stop)
       return <button key={n} className={'rt-card rt-line'+n} data-qa={!i?'start':undefined} onClick={()=>optionsPage(n)}>
         <div><span>{n===1?'빠른 길':'완만한 길'}</span><b>{item.title}</b><ChevronRight size={18}/></div>
         <div><strong>{item.minutes}<small>분</small></strong>{item.meters}m · {elevation(n)}</div>
         <div className="rt-graph"><Profile i={n}/><em>경사 {item.rise}%</em></div>
       </button>
     })}
     {!available.length&&<button className="rt-action" data-qa="start" onClick={()=>optionsPage()}>조건에 맞는 길이 없어요 · 조건 변경</button>}
     <button className="rt-problem" onClick={()=>detail(0)}><Construction size={17}/>점검 중인 광장 지름길<ChevronRight size={16}/></button>
    </section>
   </div>:<div className="rt-sign">
    <header><div><span><TrainFront size={21}/></span>바른역</div><aside style={{display:"flex",alignItems:"center",gap:7}}>{bookmark}<MyEntry/></aside></header>
    <p>지하 1층　/　중앙 대합실</p>
    <div className="rt-direction"><h1>B 엘리베이터<br/><b>65 m</b></h1><ArrowUpRight size={84} strokeWidth={3}/></div>
    <Station way={1}/>
    <div className="rt-lift-list">
     <button onClick={()=>detail(0)}><span>A</span><div>동쪽 출구<small>점검 중 · 우회 필요</small></div><ChevronRight/></button>
     <button onClick={()=>optionsPage(1)} data-qa="start"><span>B</span><div>북문 출구<small>운행 중 · 경로 확인</small></div><ChevronRight/></button>
    </div>
    <div className="rt-sign-foot"><span>도착지</span>{destination}<button className="rt-icon" aria-label="이동 조건" onClick={()=>optionsPage()}><SlidersHorizontal size={19}/></button></div>
   </div>}
   </div>
   {page!=='home'&&<section className="rt-layer" key={page} inert={confirm}>
    <header><button aria-label="뒤로" className="rt-icon" data-qa={confirm?undefined:'back'} onClick={back}><ArrowLeft size={21}/></button><b>{labels[page]}</b><span/></header>
    {page==='place'?<>
     <h2>도착지 선택</h2>
     {stops.map((s,i)=><button key={s} className="rt-place" onClick={()=>{settings({stop:i});back()}}><MapPin size={19}/>{s}{i===stop?<Check size={19}/>:<ChevronRight size={18}/>}</button>)}
    </>:page==='options'?<>
     {destination}
     <h3>최대 경사</h3>
     {limits}
     <h3>엘리베이터</h3>
     <Part family="nav" value={f.lift} label="엘리베이터" items={filters} onAction={(_:string,key:Filter['lift'])=>settings({lift:key})}/>
     <h3>가능한 우회 경로 {available.length}개</h3>
     {available.length?<Part family="table" label="경로 비교" columns={['경로','소요','경사']} rows={available.map(n=>({id:paths[n].id,cells:[paths[n].title,facts(n,stop).minutes+'분',paths[n].rise+'%']}))} value={route.id}
       onAction={(_:string,key:string)=>{const next=paths.findIndex(r=>r.id===key);if(available.includes(next))pick(next)}}/>:<div className="rt-blank">조건에 맞는 길이 없어요. 경사 또는 엘리베이터 조건을 바꿔 보세요.<button className="rt-action" onClick={()=>settings({...defaults,stop})}>조건 초기화</button></div>}
     {conflict&&available.length>0&&<button className="rt-edit" onClick={()=>pick(available[0])}>{paths[available[0]].title} 선택<ArrowRight size={17}/></button>}
     <button className="rt-problem" onClick={()=>detail(0)}><Construction size={17}/>광장 지름길 · A 엘리베이터 점검 중<ChevronRight size={15}/></button>
     <div className="rt-hint">가상 장소와 모의 운행 정보로 구성한 경로예요.</div>
     <footer><Part family="button" summary={stops[stop]} label={conflict?'경로를 선택해 주세요':route.title+' 상세 보기'} disabled={!!conflict} onAction={()=>{if(!conflict)detail()}}/></footer>
    </>:page==='detail'?<>
     <div className="rt-detail-top"><span>바른역　→　{stops[stop]}</span><h2>{route.title}</h2>{distance}</div>
     {conflict&&warning}
     <div className="rt-picture"><NightMap path={path} stop={stop}/></div>
     {conflict?<b>이 길은 현재 조건으로 이용할 수 없어요.</b>:track}
     {!conflict&&<button className="rt-problem" onClick={()=>optionsPage()}><SlidersHorizontal size={16}/>이동 조건 변경<ChevronRight size={15}/></button>}
     {alternative!==undefined&&<button className="rt-edit" onClick={()=>pick(alternative)}><Route size={16}/>{paths[alternative].title}로 우회 · {facts(alternative,stop).minutes}분<ArrowRight size={17}/></button>}
     <FlowLink to="support" label="경로 오류 제보" subject={stops[stop]+' · '+route.title}/>
     <div className="rt-hint">가상 경로예요. 실제 이동 안내로 사용할 수 없어요.</div>
     <footer><Part family="button" summary={route.title} label={conflict?'가능한 우회 경로 보기':marked?'저장한 경로 삭제':'이 경로 저장하기'} onAction={()=>conflict?optionsPage(available[0]??path):pin()}/></footer>
    </>:<>
     {note&&<div className="rt-success" role="status"><BookmarkCheck size={20}/>경로를 저장했어요</div>}
     <h2>저장한 길 {saved.length}개</h2><FlowLink to="savedPlaces" label="저장한 장소 찾기"/>
     {saved.map(x=>{
      const item=facts(x.path,x.f.stop)
      return <button className="rt-place" key={item.id+x.f.stop} onClick={()=>open(x)}><Bookmark size={18} fill="currentColor"/><div><b>{stops[x.f.stop]} · {item.title}</b><small>{item.minutes}분 · {item.meters}m · 경사 {item.rise}%</small></div><ChevronRight size={18}/></button>
     })}
     {!saved.length&&<p>경로 상세에서 저장한 길을 모아 볼 수 있어요.</p>}
     <footer><button className="rt-action" onClick={back}>홈으로 돌아가기</button></footer>
    </>}
   </section>}
   {confirm&&<><button data-qa="back" hidden onClick={back}/><Part family="dialog" confirmText="경로 삭제" label={stops[stop]+' '+route.title+' 경로를 보관함에서 삭제할까요?'} open onAction={(t:string)=>{
     if(t==='confirm'){save(saved.filter(x=>x.path!==path||x.f.stop!==stop));show('saved');post(false)}
     ask(false)
   }}/></>}
 </div>
}
