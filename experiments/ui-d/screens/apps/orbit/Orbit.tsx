import {FlowLink} from '../../account'
import {useAppNav} from '../../AppNav'
import {MyEntry} from '../../account'; import {useLayoutEffect,useRef,useState} from 'react'
import type {CSSProperties} from 'react'
import {ArrowLeft,ArrowRight,ArrowUpRight,BookOpen,Check,ChevronDown,ChevronRight,Clock3,Crosshair,Eye,MapPin,Minus,Notebook,Orbit as Rings,Pencil,Plus,Telescope,X} from 'lucide-react'
import {Art,bodies} from './sky'
import './orbit.css'

type Props={variant:number,os:'ios'|'android',slot:any}
type Config={site:number,time:number,object:number}
type Note=Config&{text:string,id:number}
type Page='home'|'settings'|'sky'|'lens'|'memo'|'history'|'read'
const font='Pretendard, sans-serif'
const themes=[
  {bg:'#080A10',surface:'#171A21',ink:'#FFFBF1',muted:'#A5AAB3',accent:'#F3D0A4',onAccent:'#251B11',line:'#373942',radius:'17px',font,gap:'17px',duration:'260ms'},
  {bg:'#061128',surface:'#112346',ink:'#F3F8FF',muted:'#B6C8E3',accent:'#A3E0FF',onAccent:'#0D2038',line:'#2D4364',radius:'23px',font,gap:'16px',duration:'210ms'},
  {bg:'#F6F2E9',surface:'#FFFDF8',ink:'#192F4B',muted:'#5A6774',accent:'#244976',onAccent:'#FFFFFF',line:'#D6D4CB',radius:'9px',font,gap:'19px',duration:'180ms'}
]
export const specs=[
  {id:'sj-orbit-01',title:'행성 궤도',action:'천체 도감에서 관측할 별과 행성 고르기',layout:'입체 행성과 공전 궤도를 크게 펼친 도감',nav:'아래 천체 선택 띠와 상단 기록함',theme:themes[0],steps:['천체 도감','장소와 시간 선택','가상 하늘 탐색','망원경 보기','관측 메모','관측 다시 보기']},
  {id:'sj-orbit-02',title:'하늘 좌표',action:'가상 별 지도에서 밝은 별 따라가기',layout:'전면 성도와 고도선 위에 관측 표식',nav:'지도 위 대상과 아래 시간 조절기',theme:themes[1],steps:['가상 별 지도','장소와 시간 조절','대상 선택','망원경 보기','메모','관측 다시 보기']},
  {id:'sj-orbit-03',title:'달빛 관측소',action:'수첩에 새 관측 시작하기',layout:'월면 도판과 날짜별 관찰 문장',nav:'관측 기록 목록과 새 관측 절차',theme:themes[2],steps:['관측 일지','관측 조건 정하기','하늘에서 찾기','망원경 보기','관찰 메모','기록 회고']}
]
const sites=['제주 새별오름','강릉 경포대','평창 육백마지기','서울 남산']
const targets=[[248,176],[135,306],[90,197],[305,278],[206,254],[123,114]]
const labels=['토성','목성','화성','달','시리우스','베가']
const hours=Array.from({length:19},(_,i)=>String((18+Math.floor(i/2))%24).padStart(2,'0')+':'+(i%2?'30':'00'))
const samples:Note[]=[
  {id:2,site:0,time:7,object:3,text:'빛과 그림자의 경계에 작은 구덩이가 선명했다.'},
  {id:1,site:2,time:13,object:0,text:'고리 아래에 얇게 드리운 그림자를 찾았다.'}
]
// All offsets are deliberately illustrative. No location permission, calendar or ephemeris data.
const groups=[
  {path:[[37,87],[78,117],[86,148],[44,151],[37,87],[18,65],[-7,59]],text:'큰곰자리',x:56,y:164},
  {path:[[210,70],[245,97],[252,64],[286,88],[305,55]],text:'카시오페이아자리',x:267,y:113},
  {path:[[98,254],[123,237],[149,268],[168,261],[147,298],[103,312],[117,276],[98,254]],text:'오리온자리',x:104,y:334},
  {path:[[30,260],[52,288],[34,330],[75,344],[64,376]],text:'',x:0,y:0},
  {path:[[244,218],[279,198],[322,228],[340,201],[351,247],[322,228]],text:'페가수스자리',x:301,y:255},
  {path:[[205,322],[258,305],[274,341],[243,370],[213,361],[205,322],[179,301]],text:'작은개자리',x:228,y:390},
  {path:[[133,166],[158,133],[167,171],[187,128],[206,152],[167,171]],text:'거문고자리',x:167,y:193}
]
function Sky({config,choose}:{config:Config,choose:(i:number)=>void}){
  const frame=useRef<HTMLDivElement>(null)
  useLayoutEffect(()=>{
    const node=frame.current
    if(!node)return
    const resize=new ResizeObserver(([{contentRect:{width,height}}])=>{
      if(width&&height)node.style.setProperty('--orb-ratio',String((452*width)/(360*height)))
    })
    resize.observe(node)
    return ()=>resize.disconnect()
  },[])
  const {object,site,time}=config
  const offset=(time-9)*1.76+site*3,raise=(site-1)*7+Math.sin(time*.36)*9
  function xy(i:number){return [targets[i][0]+offset,targets[i][1]+raise+Math.sin(i+time/3)*10]}
  const [x,y]=xy(object)
  return <div className="orb-mapframe" ref={frame}>
    <Art rich/>
    <svg className="orb-atlas" viewBox="0 0 360 452" preserveAspectRatio="none" aria-hidden>
      <g stroke="#89a7d3" strokeWidth=".52" opacity=".37" fill="none" transform={'rotate('+((time-8)*2+site*3)+' 176 180)'}>
        {[56,114,176,238,300,362].map(r=><circle key={r} cx="178" cy="180" r={r} strokeDasharray={r%3===0?'4 5':undefined}/>)}
        {Array.from({length:16},(_,i)=><path key={i} d="M178,180V-180" transform={'rotate('+22.5*i+' 178 180)'}/>)}
      </g>
      <g transform={'translate('+offset+','+raise+')'}>
        {groups.map((a,i)=><g key={i}>
          <polyline points={a.path.map(v=>v.join(',')).join(' ')} stroke="#9dc3f1" fill="none" opacity=".62" strokeWidth=".72"/>
          {a.path.map(([px,py],j)=><g key={j}>
            <circle cx={px} cy={py} r={j%3===0?4.3:2.4} fill="#b3cbff" opacity=".19"/>
            <circle cx={px} cy={py} r={j%3===0?2.1:1.25} fill="#fbfdff"/>
          </g>)}
          <text x={a.x} y={a.y} fontSize="10" fill="#a9bfdc" textAnchor="middle">{a.text}</text>
        </g>)}
      </g>
      <path d={'M'+x+' '+y+'V432'} stroke="#b0e2ff" opacity=".68" strokeDasharray="2 4" strokeWidth=".7"/>
      <path d="M0 362 21 378 37 377 49 382 58 378 88 387 104 390 149 372 175 368 195 373 215 361 248 355 295 367 334 355 360 339V452H0Z" fill="#233658" opacity=".67"/>
      <path d="M0 370 25 381 47 377 64 386 92 379 137 393 169 382 187 385 207 390 254 374 271 363 298 375 321 363 360 353V452H0Z" fill="#132442"/>
      <path d="M0 388 29 394 67 392 104 408 153 403 169 398 187 405 218 396 243 399 276 386 306 389 360 369V452H0Z" fill="#08152c"/>
      {Array.from({length:73},(_,i)=><path key={i} d="M-3 0 0 -8 3 0Z" fill="#08152c" transform={'translate('+i*5+','+(404+11*Math.sin(i*.12)+3*Math.cos(i*4))+') scale('+(1+.6*Math.sin(i*2.7))+')'}/>)}
      <g stroke="#c9dbec" strokeWidth=".8">{Array.from({length:57},(_,i)=><path key={i} opacity={i%7===0?.9:.5} d={'M'+(i*5.4+29)+' 425v'+(i%7===0?8:3)}/>)}</g>
      <g fontSize="10" letterSpacing="1" fill="#f4faff" textAnchor="middle"><text x="29" y="418">동</text><text x="105" y="418">남동</text><text x="180" y="418">남</text><text x="255" y="418">남서</text><text x="331" y="418">서</text></g>
    </svg>
    {bodies.map((body,i)=>{
      const [u,v]=xy(i)
      return <button className={'orb-mark orb-m'+i} key={i} onClick={()=>choose(i)} aria-label={body.ko+' 관측'} aria-pressed={i===object}
        style={{left:u/3.6+'%',top:v/4.52+'%'}}>
        <span>{i>2&&<Art id={i}/>}</span><em>{body.ko}</em>
      </button>
    })}
  </div>
}
function OrbitLines(){
  return <svg className="orb-orbits" viewBox="0 0 390 370" preserveAspectRatio="xMidYMid slice" fill="none" aria-hidden>
    <g transform="rotate(-18 195 185)" stroke="#e2bc88">
      <ellipse cx="195" cy="185" rx="255" ry="106" strokeOpacity=".45" strokeWidth=".7"/>
      <ellipse cx="195" cy="185" rx="312" ry="135" strokeOpacity=".34" strokeWidth=".65" strokeDasharray="2 6"/>
      <circle cx="318" cy="92" r="2.4" fill="#e2bc88"/>
      <circle cx="58" cy="274.5" r="4" fill="#e7dac4"/>
      <circle cx="58" cy="274.5" r="8.5" opacity=".42"/>
    </g>
    <path d="M194 23h4M196 21v4M31 134h6m-3-3v6M303 302h6m-3-3v6" stroke="#fff9ec"/>
  </svg>
}
function ChartPlate(){
  return <svg className="orb-plate" viewBox="0 0 206 204" aria-hidden>
    <g fill="none" stroke="currentColor">
      <circle cx="103" cy="102" r="91" strokeWidth=".5"/>
      <circle cx="103" cy="102" r="82" strokeWidth=".5" strokeDasharray="2 4"/>
      <path d="M103 0V204M0 102H206" strokeWidth=".5"/>
      {Array.from({length:60},(_,i)=><path key={i} d="M103 11v4" strokeWidth={i%5===0?1.7:.5} transform={'rotate('+6*i+' 103 102)'}/>)}
      <ellipse cx="103" cy="102" rx="108" ry="47" strokeWidth=".55" transform="rotate(-29 103 102)"/>
    </g>
  </svg>
}
function Row({note,open}:{note:Note,open:()=>void}){
  return <button className="orb-row" onClick={open}>
    <span><Art id={note.object}/></span>
    <span><b>{labels[note.object]}<small>{sites[note.site]} · {hours[note.time]}</small></b><em>{note.text}</em></span>
    <ChevronRight size={17}/>
  </button>
}

export default function App({variant}:Props){
  const [page,setPage]=useState<Page>('home')
  const [history,push]=useState<Page[]>([])
  const [config,put]=useState<Config>({site:variant===1?2:0,time:variant===1?9:7,object:[0,4,3][variant]})
  const [draft,change]=useState(config)
  const [notes,update]=useState<Note[]>(samples)
  const [current,focus]=useState<Note>(notes[0])
  const [text,write]=useState('')
  const [edit,setEdit]=useState(false)
  const [zoom,scale]=useState(1)
  const [warning,warn]=useState(false)
  const {object,site,time}=config,body=bodies[object]
  const from=history.at(-1)??'home'
  function go(p:Page){
    push(h=>[...h,page]);setPage(p)
    if(p==='settings')change(config)
    if(p==='lens')scale(1)
  }
  function pop(){
    setPage(from);push(h=>h.slice(0,-1));warn(false)
  }
  function back(){
    if(page==='memo'&&text!==(edit?current.text:''))warn(true)
    else pop()
  }
  function home(){push([]);setPage('home')}
  function pick(i:number){put(v=>({...v,object:i}))}
  function open(n:Note){focus(n);go('read')}
  function memo(editing=false){
    write(editing?current.text:'');setEdit(editing);go('memo')
  }
  function submit(){
    if(!text.trim())return
    const entry=edit?{...current,text:text.trim()}:{...config,id:notes[0].id+1,text:text.trim()}
    update(rows=>edit?rows.map(r=>r.id===entry.id?entry:r):[entry,...rows])
    focus(entry);push(['home','history']);setPage('read')
  }
  useAppNav({
    visible:page==='home'||page==='history',home:['천체','별 지도','관측일지'][variant],onHome:home,
    tabs:[
      {label:'관측 조건',icon:'settings',go:()=>go('settings')},
      {label:'내 기록',icon:'book',active:page==='history',go:()=>{if(page!=='history')go('history')}}
    ],
    search:{hint:'천체 이름, 관측 장소, 메모',items:[
      ...bodies.map((b,i)=>({title:b.ko,detail:b.kind+' · '+b.en,keywords:b.guide,go:()=>{pick(i);go('lens')}})),
      ...notes.map(n=>({title:labels[n.object]+' · '+sites[n.site],detail:hours[n.time]+' · '+n.text,go:()=>open(n)})),
      ...sites.map((s,i)=>({title:s,detail:'관측 장소 설정',go:()=>{go('settings');change({...config,site:i})}}))
    ]}
  })
  const theme=Object.fromEntries(Object.entries(themes[variant]).map(([k,v])=>['--orb-'+k,v])) as CSSProperties
  const badge=<button data-my-record aria-label="관측 기록" className="orb-icon" onClick={()=>go('history')}><BookOpen size={21}/></button>
  const place=<button aria-label="장소와 시간 설정" className="orb-place" onClick={()=>go('settings')}><MapPin size={15}/>{sites[site]}<span>{hours[time]}</span><ChevronDown size={15}/></button>
  const deck=<div className="orb-page orb-deck">
    <Art/>
    <header className="orb-top"><strong><Rings size={23}/>천체 도감</strong><div style={{display:'flex',alignItems:'center',gap:10}}>{badge}<MyEntry/></div></header>
    <div className="orb-meta">{place}<span>가상 관측</span></div>
    <div className="orb-title">
      <span><em>{body.en}</em><b>{body.ko}</b></span>
      <span className="orb-pager"><strong>0{object+1}</strong> / 06</span>
    </div>
    <button className={'orb-display orb-p'+object} onClick={()=>go('sky')} data-qa="start" aria-label={body.ko+' 하늘에서 찾기'}>
      <OrbitLines/><Art id={object} large/>
    </button>
    <div className="orb-tray">{bodies.map((b,i)=><button key={i} onClick={()=>pick(i)} aria-pressed={object===i}><span><Art id={i}/></span>{b.ko}</button>)}</div>
    <button className="orb-primary" onClick={()=>go('sky')}><Crosshair size={19}/>가상 하늘에서 찾기<ArrowRight size={18}/></button>
  </div>
  const sky=(onHome:boolean)=><div className="orb-page orb-map">
    <Sky config={config} choose={pick}/>
    <header className="orb-maphead">
      {!onHome&&<button className="orb-icon" data-qa="back" aria-label="뒤로" onClick={pop}><ArrowLeft size={20}/></button>}
      {place}{badge}{onHome&&<MyEntry style={{marginLeft:0}}/>}
    </header>
    <div className="orb-console">
      <div className="orb-title"><span><em>가상 별 지도 · {body.kind}</em><b>{body.ko}</b></span>
        <button className="orb-observe" data-qa={onHome?'start':undefined} onClick={()=>go('lens')}><Telescope size={20}/>관측하기</button></div>
      <div className="orb-time"><Clock3 size={15}/><input aria-label="하늘 시간 이동" aria-valuetext={hours[time]} type="range" min="0" max="18" value={time} onChange={e=>put({...config,time:+e.target.value})}/><strong>{hours[time]}</strong></div>
    </div>
  </div>
  const journal=<div className="orb-page orb-journal">
    <header className="orb-top"><strong><Notebook size={21}/>관측 수첩</strong><span style={{display:'inline-flex',alignItems:'center',gap:10}}>제 01권<MyEntry/></span></header>
    <div className="orb-paper">
      <div className="orb-diagram"><ChartPlate/><Art id={3} large/></div>
      <em>밤의 도판　03</em>
      <h1>달의<br/>가장자리</h1>
      <p>나의 작은 천문대</p>
      <div className="orb-rowline"><span>12. 21</span><i/>가상 관측</div>
    </div>
    <button className="orb-primary" data-qa="start" onClick={()=>go('settings')}><Plus size={18}/>새 관측 시작<ArrowUpRight size={18}/></button>
    <div className="orb-recent">
      <b>관측 기록 <em>{notes.length}</em></b>
      <button data-my-record onClick={()=>go('history')}>전체 보기<ChevronRight size={15}/></button>
    </div>
    {notes.slice(0,2).map(n=><Row key={n.id} note={n} open={()=>open(n)}/>)}
  </div>
  const settings=<>
    <div className="orb-scroll">
      <h2>어디서 볼까요?</h2>
      <div className="orb-sites">{sites.map((s,i)=><button key={s} aria-pressed={i===draft.site} onClick={()=>change({...draft,site:i})}>{s}{i===draft.site&&<Check size={15}/>}</button>)}</div>
      <div className="orb-recent"><b>시간</b><strong>{hours[draft.time]}</strong></div>
      <input aria-label="관측 시간" aria-valuetext={hours[draft.time]} type="range" min="0" max="18" value={draft.time} onChange={e=>change({...draft,time:+e.target.value})}/>
      <div className="orb-scale"><span>18:00</span><span>다음 날 03:00</span></div>
      <h3>관측할 천체</h3>
      <div className="orb-objects">{bodies.map((b,i)=><button key={i} aria-pressed={i===draft.object} onClick={()=>change({...draft,object:i})}><span><Art id={i}/></span>{b.ko}</button>)}</div>
      <p>장소와 시간에 따라 별의 위치가 바뀌는 체험이에요. 실제 관측 예보와는 차이가 있어요.</p>
    </div>
    <footer className="orb-stick"><button className="orb-primary" onClick={()=>{
      put(draft)
      if(from==='sky'||variant===1&&from==='home'||variant===0&&from==='home')pop()
      else setPage('sky')
    }}>{variant===2&&from==='home'?'가상 하늘 열기':'선택한 조건 적용'}<ArrowRight size={17}/></button></footer>
  </>
  const lens=<>
    <div className="orb-scroll orb-lens">
      <h2>{body.ko}</h2><p>{sites[site]} · {hours[time]} · 가상 관측</p>
      <div className="orb-eye"><Art rich/><span style={{transform:'scale('+zoom+')'}}><Art id={object} large/></span>
        <div><i/><i/><i/><i/></div>
      </div>
      <div className="orb-magnify"><button className="orb-icon" aria-label="축소" disabled={zoom<=1} onClick={()=>scale(v=>v-.5)}><Minus size={19}/></button><strong>{zoom.toFixed(1)}×</strong>
        <button className="orb-icon" aria-label="확대" disabled={zoom>=3} onClick={()=>scale(v=>v+.5)}><Plus size={19}/></button></div>
      <p>{body.guide}</p>
    </div>
    <footer className="orb-stick"><button className="orb-primary" onClick={()=>memo()}><Pencil size={18}/>관측 메모 남기기</button></footer>
  </>
  const writing=<>
    <div className="orb-scroll">
      <div className="orb-brief"><span><Art id={edit?current.object:object}/></span>
        <div><h2>{edit?labels[current.object]:body.ko}</h2>
          <p>{sites[edit?current.site:site]} · {hours[edit?current.time:time]}</p></div>
      </div>
      <textarea aria-label="관측 메모" placeholder="눈에 띈 빛이나 모양을 적어 보세요." value={text} onChange={e=>write(e.target.value)}/>
      <p>이 체험을 끝내면 추가한 메모도 사라져요.</p>
    </div>
    <footer className="orb-stick"><button className="orb-primary" disabled={!text.trim()} onClick={submit}>메모 저장<Check size={18}/></button></footer>
  </>
  const list=<div className="orb-scroll">
    <h2>관측 기록 {notes.length}개</h2><p>기록을 열어 그때의 하늘을 다시 살펴보세요.</p>
    {notes.map(n=><Row key={n.id} note={n} open={()=>open(n)}/>)}
    <FlowLink to="date" label="관측 프로그램 예약" subject="밤하늘 관측"/>
  </div>
  const read=<>
    <div className="orb-scroll orb-record">
      <div className="orb-swatch"><Art/><Art id={current.object} large/></div>
      <h2>{labels[current.object]}</h2><p>{sites[current.site]} · {hours[current.time]} · 가상 관측</p>
      <blockquote>{current.text}</blockquote>
      <FlowLink to="taskNew" label="다음 관측 알림" subject={labels[current.object]+' · '+sites[current.site]+' 관측'}/>
      <button className="orb-soft" onClick={()=>memo(true)}><Pencil size={16}/>메모 수정</button>
    </div>
    <footer className="orb-stick"><button className="orb-primary" onClick={()=>{put({site:current.site,time:current.time,object:current.object});go('sky')}}><Eye size={18}/>이때의 하늘 다시 보기</button></footer>
  </>
  const heads={settings:'관측 설정',lens:'망원경',memo:'관측 메모',history:'내 수첩',read:'기록 읽기'}
  return <div className={'orb-root orb-theme'+variant} style={theme}>
    {page==='home'?[deck,sky(true),journal][variant]:page==='sky'?sky(false):<div className="orb-body" key={page} inert={warning}>
      <header className="orb-nav">
        <button className="orb-icon" aria-label="뒤로" data-qa="back" onClick={back}><ArrowLeft size={21}/></button>
        <b>{heads[page]}</b>
        {page==='memo'?<span/>:<button className="orb-icon" aria-label="처음으로" onClick={home}><X size={20}/></button>}
      </header>
      {({settings,lens,memo:writing,history:list,read})[page]}
    </div>}
    {warning&&<div className="orb-cover" onKeyDown={e=>{if(e.key==='Escape')warn(false)}}>
      <div role="alertdialog" aria-modal="true" aria-label="메모 버리기">
        <h2>작성 중인 메모를 버릴까요?</h2>
        <button className="orb-primary" onClick={pop}>저장하지 않고 나가기</button>
        <button className="orb-soft" autoFocus onClick={()=>warn(false)}>계속 작성</button>
      </div>
    </div>}
  </div>
}
