import {useState,useRef,useEffect,useLayoutEffect,type CSSProperties} from 'react'
import {createRoot} from 'react-dom/client'
import {Undo2,Redo2,LockKeyhole,LockKeyholeOpen,BatteryFull,Wifi,Signal,RotateCcw,ChevronDown,Check,ArrowLeftRight,Smartphone,Search,Camera,Music2,CheckCircle2,CircleAlert,Info,Aperture,AudioLines} from 'lucide-react'
import {Part,type PartProps} from './index'
import {Art} from './components/Art'
import {Layer} from './components/Overlay'
import catalog from './catalog.json'
import './preview.css'

import extensions from './extensions/index.json'
import {Playground} from './extensions/demo'
const all=[...catalog.items,...extensions.items]
const families=Object.fromEntries(all.map(c=>[c.family,c.tags[0]]))
const sizes=[360,375,390,412]
const heights=[800,812,844,915]
const themes=['뉴트럴','나이트','페이퍼']
function BackHandling(){
 useEffect(()=>{
   let active:HTMLElement|null=null
   let unwinding=false
   function sync(){
     if(unwinding)return
     const next=document.querySelector<HTMLElement>('.up-layer[open]')??
       Array.from(document.querySelectorAll<HTMLElement>('.up-inline[role=dialog]')).filter(el=>el.getClientRects().length).at(-1)??null
     if(active===next)return
     active=next
     if(next&&!history.state?.layer)history.pushState({layer:true},'')
     else if(!next&&history.state?.layer){
       unwinding=true
       history.back()
     }
   }
   function back(){
     if(unwinding){unwinding=false;sync();return}
     const old=active
     active=null
     if(old instanceof HTMLDialogElement)old.dispatchEvent(new Event('cancel',{cancelable:true}))
     else old?.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}))
   }
   const observer=new MutationObserver(sync)
   observer.observe(document.body,{childList:true,attributes:true,attributeFilter:['open','data-current'],subtree:true})
   window.addEventListener('popstate',back)
   return ()=>{observer.disconnect();window.removeEventListener('popstate',back)}
 },[])
 return null
}
const titles=['카메라 대여','공연 리허설']
const labels=['대여 신청','일정 확정']
const datasets=[
 [['Luma M35','12,000원','460g','35mm'],['Luma X6','9,000원','610g','120 필름']],
 [['서쪽 무대','15:30','연습실 A','45분'],['서울 청소년 오케스트라와 무용단의 한여름 합동 공연팀','15:30','','60분']]
]
const tabs=[{id:'home',label:'홈',detail:'오늘의 소식'},{id:'explore',label:'탐색',detail:'전체 목록'},{id:'saved',label:'보관함',detail:'저장한 항목'}]
const guides=[
 ['표시된 금액은 하루 대여료예요.','선택한 기종에 맞는 필름을 준비해 주세요.','카메라와 스트랩을 함께 수령해요.','수령할 때 본체와 렌즈 상태를 확인해 주세요.','사용 후에는 전원을 끄고 케이스에 넣어 주세요.','반납 전에 필름을 꺼내 주세요.'],
 ['팀별로 배정된 공간과 시간을 확인해 주세요.','공간이 미정인 팀은 배정 후 입장해요.','음향 점검은 리허설 시간에 포함돼요.','장비 연결이 필요하면 입장 전에 알려 주세요.','퇴실 전에는 개인 물품을 확인해 주세요.']
]
const cases=['기본','긴 문구','빈 데이터','실패 후 재시도','비활성','처리 중','키보드 모사','열 불일치']
type Session={value:string,scroll:number}
type Model={request:{variants:number[]}|null,session:Session,family:string,slot:number,variant:number,replace:(n:number)=>void,scene:number,mode:number,os:number,size:number}
function Phone({request,session,family,slot,variant,replace,scene,mode,os,size}:Model){
 const scroller=useRef<HTMLDivElement>(null)
 useLayoutEffect(()=>{if(scroller.current)scroller.current.scrollTop=session.scroll},[session])
 const show=scene===1
 const [choice,set]=useState('id-1')
 const [page,go]=useState('home')
 const [open,toggle]=useState(false)
 const [state,status]=useState('')
 const [events,log]=useState<string[]>([])
 const [past,setPast]=useState<number[]>([])
 const [future,setFuture]=useState<number[]>([])
 const [locked,lock]=useState(false)
 const swapping=past.length>0
 function changeDesign(n:number,source:'pick'|'undo'|'redo'='pick'){
   if(open||locked||n===variant||!group[n])return
   setPast(source==='undo'?past.slice(0,-1):[...past,variant].slice(-30))
   setFuture(source==='undo'?[...future,variant]:source==='redo'?future.slice(0,-1):[])
   replace(n)
 }
 // A search in the current family uses the same lock and history as the picker.
 const handled=useRef(request)
 useLayoutEffect(()=>{
   if(request&&request!==handled.current)changeDesign(request.variants[slot])
   handled.current=request
 },[request])
 const timer=useRef<number|undefined>(undefined)
 const opener=useRef<HTMLButtonElement>(null)
 useEffect(()=>()=>clearTimeout(timer.current),[])
 const rows=mode===2?[]:datasets[scene].map((line,i)=>({id:'id-'+(i+1),cells:line.map((s,j)=>j===0&&mode===1?s+' · '+ '사전 협의가 필요한 장기 대여와 추가 일정 안내 '.repeat(2):s)}))
 const items=rows.map(r=>({id:r.id,label:r.cells[0],detail:r.cells[1]}))
 const current=items.find(x=>x.id===choice)
 const title=show?'리허설 일정':'필름 카메라'
 const label=labels[scene]
 const busy=state==='busy'||mode===5
 const disabled=mode===4||(!items.length&&family!=='nav')
 function record(type:string,key?:string){log(old=>[...old,type+(key?' · '+key:'')])}
 const action:PartProps['onAction']=(type,key)=>{
   record(type,key)
   if(type==='activate'){
     const fail=mode===3&&!events.length
     status('busy')
     timer.current=window.setTimeout(()=>status(fail?'error':'done'),800)
   }
   if(type==='select'&&key&&rows.some(row=>row.id===key)){
     set(key)
     toggle(true)
   }
   if(type==='navigate'&&key)go(key)
   if(type==='cancel'||type==='confirm'){
     toggle(false); status(type==='confirm'?'done':'cancel')
     requestAnimationFrame(()=>opener.current?.focus())
   }
 }
 const group=all.filter(c=>c.family===family)
 const info=group[variant]
 const extended=!catalog.items.some(c=>c.id===info.id)
 const props:PartProps={id:info.id, label:state==='error'?'다시 시도':label,items,value:choice,busy,disabled,open,onAction:action}
 const controls=<Part {...props}/>
 const data=<div className="lab-options">
   {items.map((item,i)=><button type="button" key={item.id} aria-pressed={item.id===choice} disabled={busy||open||mode===4} onClick={()=>{set(item.id);status('')}}>
    <span className="lab-radio">{item.id===choice&&<Check size={13} strokeWidth={3}/>}</span>
    <span><b>{item.label}</b><small>{rows[i].cells.slice(2).map(s=>s||'미정').join(' · ')}</small></span><strong>{item.detail}</strong>
    </button>)}
   {!items.length&&<p>표시할 항목이 없어요.</p>}
 </div>
 const intro=<>{current&&<Art key={choice} show={show} alt={choice==='id-2'} poster/>}
   <div className="lab-kicker">{show?'REHEARSAL  /  12.21':'FILM RENTAL'}</div>
   <h3>{show?'리허설 선택':'카메라 선택'}</h3>
   <p>{show?'사용할 무대와 시간을 확인해 주세요.':'하루 동안 사용할 카메라를 골라 주세요.'}</p>
 </>
 const result=<div className={'lab-result '+state} role="status" aria-atomic="true">
  {state==='done'&&<><CheckCircle2 size={20} aria-hidden/><span><b>{label} 완료</b>
    <small>{current?.label} · {current?.detail} · 모의 실행</small></span></>}
  {state==='cancel'&&'취소했어요.'}
  {state==='error'&&<><CircleAlert size={18} aria-hidden/>연결 실패 · 다시 시도해 주세요.</>}
 </div>
 const extra=<details className="lab-details"><summary><Info size={15} aria-hidden/>이용 안내<ChevronDown size={16} aria-hidden/></summary>
   {guides[scene].map((line,i)=><p key={i}>{i+1}. {line}</p>)}
   <button onClick={e=>{const panel=e.currentTarget.closest('details');panel?.removeAttribute('open');panel?.querySelector('summary')?.focus()}}>안내 접기</button>
 </details>
 let view=<>{intro}{data}{result}{variant===1&&extra}{controls}{variant!==1&&extra}</>
 if(family==='nav'){
   const menu=<Part {...props} label="화면 이동" value={page} items={mode===2?[]:tabs}/>
   view=<>{variant===2&&menu}<Art show={show} alt={choice==='id-2'}/>
    <div className="lab-kicker">{page.toUpperCase()}</div>
    <h3>{tabs.find(t=>t.id===page)?.label}</h3>
    <p>{page==='home'?'오늘의 추천':page==='explore'?'전체 목록에서 선택하세요.':'최근 선택한 항목'}</p>
    {page==='saved'?<p className="lab-selected">{current?.label||'선택 없음'}</p>:data}
    {extra}{variant!==2&&menu}</>
 }
 if(family==='dialog'){
   view=<>{intro}{data}<button type="button" ref={opener} disabled={disabled||busy||open} className="lab-launch" onClick={()=>{status('');toggle(true)}}>{label}</button>
    {controls}{result}{extra}</>
 }
 if(family==='table'){
   const columns=show?['팀명','시작','공간','소요']:['카메라','대여료','무게','필름']
   const selected=rows.find(r=>r.id===choice)
   view=<><Art show={show} alt={choice==='id-2'}/><div className="lab-kicker">COMPARE</div>
    <h3>{show?'리허설 비교':'기종 비교'}</h3><p>이름이나 값을 누르면 상세 정보를 볼 수 있어요.</p>
    <Part {...props} label={title+' 비교'} columns={mode===7?columns.slice(1):columns} rows={rows}/>
    {mode!==7&&current&&<p className="lab-selected"><b>{current.label}</b>{current.detail}</p>}
    {open&&selected&&<div className="uid-parts">
     <Layer kind="lab-detail" label={show?'리허설 상세':'카메라 상세'} close={()=>toggle(false)}>
      <article data-row={selected.id}>
       <Art show={show} alt={selected.id==='id-2'} poster/>
       <div className="lab-kicker">{show?'STAGE  /  12.21':'FILM RENTAL'}</div>
       <h3>{selected.cells[0]}</h3>
       <dl>{columns.slice(1).map((name,i)=><div key={name}>
         <dt>{name}</dt><dd>{selected.cells[i+1].trim()||'미정'}</dd>
       </div>)}</dl>
      </article>
      <button type="button" className="up-action" onClick={()=>toggle(false)}>비교표로 돌아가기</button>
     </Layer>
    </div>}</>
 }
 if(extended)view=<Playground {...{scene,mode,record,session}} id={info.id}/>
 return <section className="lab-card" data-slot={slot} data-events={JSON.stringify(events)}>
   <div className="lab-heading">
    <span>{'ABC'[slot]}</span><h2>{info.name}</h2>
    <div className="lab-history">
     <button type="button" title="이전 디자인으로 되돌리기" aria-label="교체 취소" disabled={open||locked||!past.length} onClick={()=>changeDesign(past.at(-1)!,'undo')}><Undo2 size={16}/></button>
     <button type="button" title="다음 디자인 다시 적용" aria-label="교체 다시 적용" disabled={open||locked||!future.length} onClick={()=>changeDesign(future.at(-1)!,'redo')}><Redo2 size={16}/></button>
     <button type="button" title={locked?'교체 잠금 해제':'이 자리의 디자인 고정'} aria-label="교체 잠금" aria-pressed={locked} disabled={open} onClick={()=>lock(!locked)}>
      {locked?<LockKeyhole size={15}/>:<LockKeyholeOpen size={15}/>}
     </button>
     <label title={locked?'잠금을 해제하세요':'이 자리에서 부품 바꾸기'}><ArrowLeftRight size={15}/>교체
       <select aria-label="부품 교체" value={variant} disabled={open||locked} onChange={e=>changeDesign(+e.target.value)}>{group.map((g,i)=><option key={i} value={i}>{g.name}</option>)}</select>
     </label>
    </div>
   </div>
   <div className={'lab-phone os'+os} style={{'--width':sizes[size]+'px','--height':heights[size]+'px'} as CSSProperties}>
    <div className="lab-screen" data-part-viewport>
    <div className="lab-status" aria-hidden><b>{os?'10:24':'9:41'}</b><i/><Signal size={15}/><Wifi size={15}/><BatteryFull size={19}/></div>
    <div className="lab-head"><span>{show?<AudioLines size={21}/>:<Aperture size={21}/>}{extended?titles[scene]:title}</span><small>미리보기</small></div>
    <div className="lab-scroll" data-family={family} ref={scroller} onScroll={e=>session.scroll=e.currentTarget.scrollTop}>{view}</div>
    {mode===6&&<div className="lab-keyboard">화상 키보드 영역 모사</div>}
    <div className="lab-safe"><i/></div>
    </div>
   </div>
   <div className="lab-log"><code>{info.id}</code><span>{events.length?events.at(-1)+' · '+events.length+'회':swapping?'교체됨':'동작 대기'}</span></div>
   <div className="lab-changed" role="status">
     {swapping&&<>{group[past.at(-1)!].name} → {info.name}</>}
     {!swapping&&future.length>0&&<>이전 디자인으로 복귀 · {info.name}</>}
     {locked&&<strong>교체 잠금</strong>}
   </div>
   <details className="lab-info"><summary>{info.easyName}</summary>
    <dl>{[['추천 상황',info.use],['장점',info.pro],['단점',info.con],['주의',info.caution]].map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
   </details>
 </section>
}
function App(){
 const [family,change]=useState('button'), [scene,setScene]=useState(0), [theme,tone]=useState(0)
 const [size,resize]=useState(2),[os,system]=useState(0),[mode,test]=useState(0)
 const [round,restart]=useState(0),[variants,swap]=useState([0,1,2]),[slot,focus]=useState(0)
 const [request,requestDesigns]=useState<Model['request']>(null)
 const [query,search]=useState('')
 const menu=useRef<HTMLElement>(null)
 useEffect(()=>{menu.current?.querySelector('button[aria-pressed=true]')?.scrollIntoView({block:'nearest',inline:'nearest'})},[family,query])
 const sessions=useRef(new Map<string,Session>())
 function session(i:number){
  const id=[family,scene,mode,i].join('/')
  if(!sessions.current.has(id))sessions.current.set(id,{value:'',scroll:0})
  return sessions.current.get(id)!
 }
 function reset(){sessions.current.clear();restart(n=>n+1);swap([0,1,2]);focus(0)}
 function matches(x:typeof all[number]){
   if(query.trim()&&Object.values(families).includes(query.trim()))return x.tags[0]===query.trim()
   const text=[x.family,x.id,x.name,...x.tags,x.use,x.easyName,x.pro].join(' ').toLowerCase()
   return query.trim().toLowerCase().split(/\s+/).every(word=>text.includes(word))
 }
 function navigate(key:string){
   const list=all.filter(x=>x.family===key)
   const indices=list.map((_,i)=>i)
   if(query.trim())indices.sort((a,b)=>Number(matches(list[b]))-Number(matches(list[a])))
   if(key===family){
     if(query.trim())requestDesigns({variants:indices.slice(0,3)})
     search('')
     return
   }
   change(key);swap(indices.slice(0,3));focus(0);search('')
 }
 const entries=Object.entries(families).filter(([key])=>all.some(x=>x.family===key&&matches(x)))
 return <main className={'parts-lab tone'+theme}>
 <BackHandling/><header><div className="lab-wrap">
    <strong><i/><i/><i/></strong><b>UI PICK</b><span>앱 부품실</span>
    <label className="lab-search"><Search size={16}/><input type="search" aria-label="기능 검색" placeholder="기능 검색" value={query} onChange={e=>search(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'&&!e.nativeEvent.isComposing&&entries.length===1)navigate(entries[0][0])}}/></label>
    <button className="lab-reset" onClick={reset}><RotateCcw size={16}/>초기화</button>
 </div></header>
 <div className="lab-wrap lab-main">
 <div className="lab-title"><h1>부품 비교</h1><p>교체로 방식을 바꿔 보세요. 검색과 시간 선택은 각각 5가지 방식이 있어요.</p></div>
 <div className="lab-nav"><label className="lab-all">기능 {Object.keys(families).length}개 <ChevronDown size={15}/>
 <select aria-label="전체 기능" value={family} onChange={e=>navigate(e.target.value)}>
 {['기본 부품','탐색과 선택','상태와 입력','사용자와 소통','일정과 기록','미디어와 지도'].map((title,i)=>{
  const ends=[0,4,12,20,28,36,40]
  return <optgroup key={title} label={title}>{Object.entries(families).slice(ends[i],ends[i+1]).map(([key,name])=><option value={key} key={key}>{name}</option>)}</optgroup>
 })}
 </select></label>
 <nav className="lab-menu" ref={menu}>{entries.map(([key,name])=><button key={key} aria-pressed={family===key} onClick={()=>navigate(key)}>{name}</button>)}{!entries.length&&<span>검색 결과가 없어요.</span>}</nav></div>
 <div className="lab-tools">
 <div className="lab-segment">{titles.map((t,i)=><button key={i} aria-pressed={i===scene} onClick={()=>{if(i!==scene){sessions.current.clear();setScene(i)}}}>{i?<Music2 size={15}/>:<Camera size={15}/>}{t}</button>)}</div>
 <div className="lab-spacer"/>
 <div className="lab-tones">{themes.map((t,i)=><button key={t} title={t} aria-label={t} aria-pressed={theme===i} onClick={()=>tone(i)}>{theme===i&&<Check size={15}/>}</button>)}</div>
 <label><Smartphone size={15}/><select aria-label="운영체제" value={os} onChange={e=>system(+e.target.value)}><option value="0">iOS</option><option value="1">Android</option></select><ChevronDown size={14}/></label>
 <label><select aria-label="기기 폭" value={size} onChange={e=>resize(+e.target.value)}>{sizes.map((w,i)=><option key={w} value={i}>{w}px</option>)}</select><ChevronDown size={14}/></label>
 <label><select aria-label="시험 조건" value={mode} onChange={e=>{sessions.current.clear();test(+e.target.value)}}>{cases.map((m,i)=><option key={i} value={i}>{m}</option>)}</select><ChevronDown size={14}/></label>
 </div>
 <div className="lab-picker">{[0,1,2].map(i=><button key={i} aria-pressed={slot===i} onClick={()=>focus(i)}>{'ABC'[i]}안</button>)}</div>
 <div className="lab-grid" style={{'--slot':slot} as CSSProperties}>
 {variants.map((v,i)=><div key={[i,family,scene,mode,round].join('-')} data-current={slot===i}><Phone request={request} session={session(i)} {...{family,scene,os,mode,size,slot:i,variant:v}} replace={n=>swap(vs=>vs.map((x,j)=>i===j?n:x))}/></div>)}
 </div>
 <footer>Chrome 모사 · 실제 기기와 표시가 다를 수 있습니다. 선택과 실행 기록은 각 화면에만 남아요.</footer>
 </div></main>
}
createRoot(document.getElementById('root')!).render(<App/>)
