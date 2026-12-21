import {FlowLink} from '../../account'
import {useState,useId,type CSSProperties,type ReactNode} from 'react'
import {ArrowLeft,ArrowRight,Check,ChevronRight,House,Minus,Plus,Briefcase,Plane,Scale,History,MapPin,Trash2,ListChecks,RotateCcw,Search} from 'lucide-react'
import {MyEntry} from '../../account'
import './cardcase.css'
export const specs=[
  {
    "id": "sj-cardcase-01",
    "title": "여행 전날",
    "action": "날씨별 준비물 확인",
    "layout": "오렌지색 캐리어 위주 추천 화면",
    "nav": "홈·목록·무게·회수 탭",
    "theme": {
      "bg": "#F6FAFA",
      "surface": "#FFFFFF",
      "ink": "#132F42",
      "muted": "#546979",
      "accent": "#18559F",
      "onAccent": "#FFFFFF",
      "line": "#D7E4ED",
      "radius": "19px",
      "font": "Pretendard, sans-serif",
      "gap": "18px",
      "duration": "220ms"
    },
    "steps": [
      "여행 설정",
      "준비물 추천",
      "체크",
      "무게",
      "회수"
    ]
  },
  {
    "id": "sj-cardcase-02",
    "title": "여행 종이표",
    "action": "범주별 가방 보기",
    "layout": "티켓과 의류·소품·활동 색인",
    "nav": "여행표 위 검색창과 탭",
    "theme": {
      "bg": "#FBF6EA",
      "surface": "#FFFFFB",
      "ink": "#3D1F1A",
      "muted": "#735D52",
      "accent": "#903427",
      "onAccent": "#FFFFFF",
      "line": "#E5D5BD",
      "radius": "7px",
      "font": "Pretendard, sans-serif",
      "gap": "16px",
      "duration": "180ms"
    },
    "steps": [
      "분류",
      "항목 검색",
      "추가",
      "회수 기록"
    ]
  },
  {
    "id": "sj-cardcase-03",
    "title": "가방 저울",
    "action": "무게 한도 조정",
    "layout": "가방 무게를 원형 눈금과 무게순으로 표시",
    "nav": "무게순과 검색·목록 탭",
    "theme": {
      "bg": "#F0F3FF",
      "surface": "#FFFFFF",
      "ink": "#17204E",
      "muted": "#55618C",
      "accent": "#3A41C2",
      "onAccent": "#FFFFFF",
      "line": "#D2D9EE",
      "radius": "16px",
      "font": "Pretendard, sans-serif",
      "gap": "17px",
      "duration": "170ms"
    },
    "steps": [
      "허용 무게",
      "체크",
      "초과 조절",
      "회수"
    ]
  }
]
const brands=["가방 한 칸","여행패스","패킹미터"]
const trips=['제주','삿포로','부산']
const weather=['맑음','비','눈']
const types=['바다','산책','캠핑']
const groups=['전체','의류','소품','활동']
type Item={id:string,n:string,g:number,w:number}
type Page='홈'|'여행 설정'|'짐 목록'|'준비물 추가'|'무게'|'회수'|'여행 기록'|'돌아온 짐'
type Trip={id:number,name:string,days:number,kg:number,list:Item[]}
const weight=(a:Item[])=>a.reduce((n,b)=>n+b.w,0)
const kg=(w:number)=>(w/1000).toLocaleString('ko-KR',{maximumFractionDigits:3})+' kg'
function makeItems(days:number,w:number,t:number):Item[]{
 const add=(id:string,n:string,g:number,w:number)=>({id,n,g,w})
 return [add('a','갈아입을 옷 '+days+'벌',1,days*440),add('b','세면 가방',2,380),add('c','휴대폰 충전기',2,120),
 add('weather'+w,['자외선 차단제','접이식 우산','방한 외투'][w],w===2?1:2,[80,290,1200][w]),
 add('act'+t,['수영복','가벼운 운동화','침낭'][t],3,[180,620,1800][t])]
}
function Bag(){
 const id='ccbag'+useId().replaceAll(':',''),g=(j:number)=>'url(#'+id+j+')'
 return <svg width="100%" height="100%" viewBox="0 0 330 242" aria-hidden>
 <defs>{[['#FFDF8D','#FCA139','#E15B16'],['#F79734','#CA4415','#873311'],['#E4EDF8','#91A7B7','#596376']].map(([a,b,c],j)=><linearGradient id={id+j} key={j} x1="0" x2=".65" y1="0" y2=".95"><stop stopColor={a}/><stop offset=".62" stopColor={b}/><stop offset="1" stopColor={c}/></linearGradient>)}</defs>
 <ellipse cx={164} cy={225} rx={104} ry={10} fill="#16446A" opacity=".16"/>
 <g transform="rotate(-11 151 135)">
 {[93,177].map(x=><g key={x}><rect x={x} y={200} width={24} height={25} rx={7} fill="#213246"/><circle cx={x+7} cy={216} r={8} fill="#344352" stroke="#202B42" strokeWidth={3}/></g>)}
 <path d="M114 89V26H162V87" stroke={g(2)} fill="none" strokeWidth={8}/>
 <rect x="106" y="18" width="64" height="13" rx="5" fill="#263950"/>
 <rect x="83" y="69" width="142" height="146" rx="21" fill={g(1)}/>
 <rect x="83" y="69" width="124" height="146" rx="22" fill="#752D24"/>
 <rect x="70" y="69" width="130" height="146" rx="21" fill={g(0)}/>
 {[0,1,2,3,4].map(i=><path d={'M'+(87+i*23)+' 87V196'} key={i} stroke="#FFDD90" strokeWidth="8" opacity=".42" strokeLinecap="round"/>)}
 <rect x="97" y="62" width="74" height="10" rx="4" fill="#263950"/>
 <g transform="translate(154 123) rotate(23)"><path d="M-5 -35Q8 -57 9 -22" stroke="#23434A" fill="none" strokeWidth={2}/><rect x="-19" y="-26" width="38" height="54" rx="5" fill="#FFFEEA"/><circle cy="-19" r="3" fill="#495683"/><path d="M-11 -8H11M-11 -3H9M-11 2H2" stroke="#245D87" strokeWidth="2"/><path d="M-12 10H11V19H-12Z" fill="#147C76"/></g>
 <circle cx="111" cy="157" r="23" fill="#216796" stroke="white" strokeWidth="3"/><path d="M92 166L106 143 116 157 122 151 132 166Z" fill="#EFF7F4"/>
 </g><g transform="translate(249 67) rotate(27)" fill="white"><path d="M-49 1L-7 -3 -6 -35Q0 -51 5 -35L7 -3 49 1 49 7 8 11 4 35 16 41V46L0 42 -16 46V41L-4 35 -8 11 -49 7Z"/></g></svg>
}
function Pass(){
 return <svg width="100%" height="100%" viewBox="0 0 298 176" aria-hidden>
 <g transform="rotate(-8 149 88)"><rect x="31" y="26" width="237" height="121" rx="12" fill="#85352C"/><path d="M31 61H267V134Q267 146 246 146H50Q31 146 31 132Z" fill="#FFFAE8"/>
 <path d="M207 26V145" stroke="#CE9D62" strokeWidth="2" strokeDasharray="4 4"/>
 <path d="M52 44H133" stroke="white" strokeWidth="7"/><path d="M48 79H76M48 92H97M134 94H168M48 114H151" stroke="#854321" strokeWidth="5"/>
 <path d="M106 77L147 67 159 70 133 83 122 100 116 102 121 85 101 88Z" fill="#A8422E"/>
 {[0,2,3,6,9,10,11,14,16].map(n=><path key={n} d={'M'+(222+n*2)+' 73V133'} strokeWidth={n%2?3:1.8} stroke="#2C3132"/>)}</g>
 </svg>
}
export function Art({v}:{v:number}){
 return v===0?<Bag/>:v===1?<Pass/>:<div className="bag-art"><Bag/><Pass/></div>
}
export default function Cardcase({variant:v}:{variant:number,os:'ios'|'android',slot:any}){
 const [stack,move]=useState<Page[]>(['홈'])
 const theme=Object.fromEntries(Object.entries(specs[v].theme).map(([k,x])=>['--bag-'+k,x])) as CSSProperties
 const page=stack.at(-1)!,go=(p:Page)=>move(a=>[...a,p]),back=()=>move(a=>a.length>1?a.slice(0,-1):a),home=()=>move(['홈'])
 const primary=(s:string,onClick:()=>void,off=false,qa=false)=><button data-qa={qa?'start':undefined} className="bag-fill" onClick={onClick} disabled={off}>{s}<ArrowRight size={17}/></button>
 const alt=(s:string,onClick:()=>void)=><button className="bag-alt" onClick={onClick}>{s}</button>
 const row=(s:string,x:string)=><div className="bag-row"><span>{s}</span><b>{x}</b></div>
 const select=(names:string[],n:number,change:(i:number)=>void)=><div className="bag-choices">{names.map((s,i)=><button key={s} aria-pressed={n===i} onClick={()=>change(i)}>{s}</button>)}</div>
 const nav=<div className="bag-header"><b className="bag-brand">{[<Briefcase size={23}/>,<Plane size={22}/>,<Scale size={22}/>][v]}{brands[v]}</b><button data-my-record aria-label="여행 기록" onClick={()=>go('여행 기록')}><History size={18}/>여행 기록</button><MyEntry/></div>
 let body:ReactNode,foot:ReactNode
 const [city,where]=useState(v),[days,stay]=useState(3),[sky,forecast]=useState(v),[trip,outing]=useState(v),[limit,setLimit]=useState(7)
 const [user,extra]=useState<Item[]>([]),[packed,tick]=useState<string[]>([]),[returned,check]=useState<string[]>([]),[history,save]=useState<Trip[]>([]),[id,focus]=useState(0)
 const [q,query]=useState(''),[tab,group]=useState(0),[name,write]=useState(''),[grams,weigh]=useState(''),[newCat,classify]=useState(2)
 const rules=makeItems(days,sky,trip),list=[...rules,...user],has=(x:Item)=>packed.includes(x.id),chosen=list.filter(has)
 const match=list.filter(x=>(page==='홈'||!tab||x.g===tab)&&x.n.replaceAll(' ','').includes(q.trim().replaceAll(' ','')))
 const mass=weight(chosen),over=mass>limit*1000,valid=!!name.trim()&&Number.isInteger(+grams)&&+grams>0&&+grams<=30000
 const selected=history.find(x=>x.id===id)
 const toggle=(a:string[],x:string)=>a.includes(x)?a.filter(i=>i!==x):[...a,x]
 const change=(ids:string[])=>{tick(ids);check(returned.filter(i=>ids.includes(i)))}
 const scope:Page[]=['홈','짐 목록','무게','회수']
 const tabs=<nav className="bag-tabs" aria-label="여행 도구">{scope.map((s,i)=>{const Icon=[House,ListChecks,Scale,RotateCcw][i];return <button key={i} aria-pressed={page===s} onClick={()=>move(!i?['홈']:['홈',s])}><Icon size={18}/>{s}</button>})}</nav>
 const searchBox=<label className="bag-search"><Search size={18}/><input type="search" placeholder="준비물 검색" aria-label="준비물 검색" value={q} onChange={e=>query(e.target.value)}/></label>
 const meter=<div className="bag-weight"><div className="bag-flex"><b>{kg(mass)}</b><small>{limit} kg 한도</small></div><div><i style={{width:Math.min(100,mass/(10*limit))+'%',background:over?'#D0421F':undefined}}/></div><small>{over?kg(mass-limit*1000)+' 초과':kg(limit*1000-mass)+' 여유'}</small></div>
 const item=(x:Item,returning=false)=>{const on=returning?returned.includes(x.id):has(x)
 return <div className="bag-item" key={x.id}><button role="checkbox" aria-checked={on} onClick={()=>returning?check(toggle(returned,x.id)):change(toggle(packed,x.id))}><i>{on&&<Check size={15}/>}</i><span>{x.n}<small>{groups[x.g]} · {kg(x.w)}</small></span></button>
 {!returning&&x.id.startsWith('custom')&&<button aria-label={x.n+' 삭제'} onClick={()=>{extra(user.filter(b=>b!==x));change(packed.filter(i=>i!==x.id))}}><Trash2 size={17}/></button>}</div>}
 const adjust=<button className="bag-row" onClick={()=>go('여행 설정')}><MapPin size={17}/><span>{trips[city]} · {days}일 · {weather[sky]} · {types[trip]}</span>변경<ChevronRight size={15}/></button>
 const limits=select(['3 kg','7 kg','15 kg'],[3,7,15].indexOf(limit),i=>setLimit([3,7,15][i]))
 function newItem(){write('');weigh('');classify(tab||2);go('준비물 추가')}
 function add(){
  if(!valid)return
  const id='custom'+(1+user.reduce((m,x)=>Math.max(m,Number(x.id.slice(6))),0))
  extra([{id,n:name.trim(),g:newCat,w:+grams},...user]);query('');group(0);move(['홈','짐 목록'])
 }
 function finish(){
   if(!chosen.length||over||chosen.some(x=>!returned.includes(x.id)))return
   const k=history.length+1
   save([{id:k,name:trips[city],days,kg:mass,list:chosen},...history]);focus(k);tick([]);check([]);query('');group(0);move(['홈','돌아온 짐'])
 }
 if(page==='홈'&&!v){
   body=<><div className="bag-orange"><h1>{trips[city]} 가는 날</h1><p>{days}일간의 여행 · {weather[sky]}</p><Bag/></div>
    <div className="bag-main"><div className="bag-flex"><h2>추천 준비물</h2><button className="bag-link" onClick={()=>go('여행 설정')}>여행 설정</button></div>
     <p>{weather[sky]} · {types[trip]} 일정에 맞춰 챙겨요.</p>{rules.slice(-2).map(x=>item(x))}</div></>
   foot=primary('짐 꾸리기 · '+chosen.length+' / '+list.length,()=>go('짐 목록'),false,true)
 }else if(page==='홈'&&v===1){
   body=<div className="bag-main bag-ticket"><div className="bag-paper"><span><small>나의 여행표</small><h1>{trips[city]}</h1><b>{days-1}박 {days}일 · {weather[sky]}</b></span><Pass/></div>
   {adjust}<h2 className="bag-sub">준비물 분류</h2>{searchBox}
   {q.trim()?<>{match.map(x=>item(x))}{!match.length&&<p>해당 준비물이 없어요.</p>}</>:groups.slice(1).map((s,i)=><button key={s} onClick={()=>{group(i+1);go('짐 목록')}} data-qa={!i?'start':undefined} className="bag-row"><b>0{i+1}</b><span>{s}</span>{chosen.filter(x=>x.g===i+1).length} / {list.filter(x=>x.g===i+1).length}<ChevronRight size={16}/></button>)}</div>
   foot=primary('전체 목록 보기',()=>{group(0);query('');go('짐 목록')})
 }else if(page==='홈'){
   body=<div className="bag-main bag-blue"><h1>얼마나 챙길까요?</h1><div className="bag-scale" style={{'--arc':Math.min(300,mass*.3/limit)+'deg'} as CSSProperties}><div><small>담은 짐</small><b>{kg(mass)}</b><small>{limit} kg 한도</small></div></div>{limits}
    {adjust}<h2 className="bag-sub">무거운 순</h2>{[...list].sort((a,b)=>b.w-a.w).slice(0,2).map(x=>item(x))}</div>
   foot=primary('전체 짐 확인',()=>go('짐 목록'),false,true)
 }else if(page==='여행 설정'){
  body=<div className="bag-main"><h2>여행지</h2>{select(trips,city,where)}
   <div className="bag-row"><b>여행 기간</b><div className="bag-count"><button aria-label="하루 빼기" disabled={days<=2} onClick={()=>stay(days-1)}><Minus size={16}/></button><b>{days}일</b><button aria-label="하루 추가" disabled={days>=10} onClick={()=>stay(days+1)}><Plus size={16}/></button></div></div>
   <h2 className="bag-sub">예상 날씨</h2>{select(weather,sky,i=>{forecast(i);change(packed.filter(x=>!x.startsWith('weather')))})}
   <h2>주요 일정</h2>{select(types,trip,i=>{outing(i);change(packed.filter(x=>!x.startsWith('act')))})}
   <FlowLink to="taskNew" label="짐 챙길 일정 만들기" subject={trips[city]+' 여행 짐 챙기기'}/>
   <div className="bag-hint">직접 고른 날씨와 일정에 따라 준비물이 바뀌어요. 무게는 가상 값이에요.</div></div>
  foot=primary('준비물 확인',()=>{query('');group(0);move(['홈','짐 목록'])})
 }else if(page==='짐 목록'){
   body=<div className="bag-main"><div className="bag-flex"><h1>준비물 {chosen.length} / {list.length}</h1><button className="bag-link" onClick={newItem}><Plus size={16}/>직접 추가</button></div>
   {adjust}<FlowLink to="teamInvite" label="함께 짐 챙길 사람 초대" subject={trips[city]+' 준비물'}/>{searchBox}{select(groups,tab,group)}
   {!!match.length&&<button className="bag-link" onClick={()=>change(match.every(has)?packed.filter(i=>!match.find(x=>x.id===i)):[...new Set([...packed,...match.map(x=>x.id)])])}>{match.every(has)?'보이는 항목 해제':'보이는 항목 담기'}</button>}
   {match.map(x=>item(x))}{!match.length&&<p>검색 결과가 없어요.</p>}</div>
   foot=primary((over?'무게 초과 · ':'')+kg(mass)+' 확인',()=>go('무게'))
 }else if(page==='준비물 추가'){
  body=<div className="bag-main"><label className="bag-field">이름<input value={name} onChange={e=>write(e.target.value)} placeholder="가방에 넣을 물건"/></label>
   <label className="bag-field">한 개의 무게 (g)<input value={grams} inputMode="numeric" onChange={e=>weigh(e.target.value)} placeholder="1~30,000"/></label>
   {select(groups.slice(1),newCat-1,i=>classify(i+1))}</div>
  foot=primary('목록에 추가',add,!valid)
 }else if(page==='무게'){
   body=<div className="bag-main"><h1>가방 무게</h1>{limits}{meter}<p>내가 정한 한도예요. 가방 자체 무게는 제외해요.</p>
    {chosen.map(x=>item(x))}{!chosen.length&&<p>목록에서 물건을 먼저 담아 주세요.</p>}</div>
   foot=primary(over?'초과한 짐을 빼 주세요':'회수 목록 확인',()=>go('회수'),over||!chosen.length)
 }else if(page==='회수'){
   body=<div className="bag-main"><h1>두고 온 물건은 없나요?</h1><p>떠날 때 챙긴 물건을 다시 확인하세요.</p>{chosen.map(x=>item(x,true))}{!chosen.length&&<p>담은 짐이 없어요.</p>}</div>
   foot=over?primary('무게 초과 · 조절하기',()=>go('무게')):primary('회수 완료',finish,!chosen.length||chosen.some(x=>!returned.includes(x.id)))
 }else if(page==='여행 기록'){
  body=<div className="bag-main"><h1>다녀온 여행 {history.length}</h1>{!history.length&&<p>짐을 회수하면 여행 기록이 남아요.</p>}
   {history.map(r=><button className="bag-row" key={r.id} onClick={()=>{focus(r.id);go('돌아온 짐')}}><span>{r.name} · {r.days}일</span>{kg(r.kg)}<ChevronRight size={15}/></button>)}</div>
  foot=alt('여행 준비',home)
 }else if(page==='돌아온 짐'&&selected){
  body=<div className="bag-main"><h1>{selected.name} · 회수 완료</h1><p>{selected.days}일 · 총 {kg(selected.kg)}</p>{selected.list.map(x=><div key={x.id}>{row(x.n,kg(x.w))}</div>)}</div>
  foot=primary('다음 여행 준비',home)
 }
 return <div className={'bag-app bag-v'+v} style={theme}>{page==='홈'?nav:<div className="bag-bar"><button data-qa="back" aria-label="뒤로" onClick={back}><ArrowLeft size={21}/></button><b>{page}</b><button aria-label="처음으로" onClick={home}><House size={20}/></button></div>}
 <div key={page} className="bag-scroll">{body}</div>{foot&&<div className="bag-foot">{foot}</div>}{scope.includes(page)&&tabs}</div>
}
