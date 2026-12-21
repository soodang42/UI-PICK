import {FlowLink} from '../../account'
import {useAppNav} from '../../AppNav'
import {MyEntry} from '../../account'
import {useState,useEffect,useRef,type CSSProperties} from 'react'
import {Bookmark,CalendarDays,ArrowUpRight,ArrowLeft,ChevronLeft,ChevronRight,Check,Shuffle,Shirt,Plus,Layers} from 'lucide-react'
import {Cloth,pieces} from './fabric'
import './closet.css'

const shared={gap:'16px',duration:'220ms',font:'Pretendard, sans-serif'}
const steps=['옷 선택','상의와 하의 조합','날짜 지정','저장한 코디 다시 열기']
export const specs=[
 {id:'sj-closet-01',title:'오늘의 화보',action:'겹쳐 놓은 옷을 골라 내 조합 만들기',layout:'옷감과 실루엣을 살린 편집 화보',nav:'옷장과 룩북',theme:{...shared,bg:'#f5f1e9',surface:'#fffdf9',ink:'#232522',muted:'#716d64',accent:'#272823',onAccent:'#fffaf3',line:'#dcd6cc',radius:'8px'},steps},
 {id:'sj-closet-02',title:'믹스 매치',action:'상의와 하의를 따로 넘겨 스타일 맞추기',layout:'두 단의 가로 조합기',nav:'각 행 좌우 전환과 섞기',theme:{...shared,bg:'#1c1e21',surface:'#292d31',ink:'#f7f8ef',muted:'#b2b6b7',accent:'#e1fa68',onAccent:'#171913',line:'#434646',radius:'15px'},steps:['상하의 독립 전환',...steps]},
 {id:'sj-closet-03',title:'한 주의 옷장',action:'옷을 입을 날을 먼저 정하기',layout:'요일별 코디와 옷감 색인',nav:'날짜별 옷장과 보관함',theme:{...shared,bg:'#fff8f6',surface:'#ffffff',ink:'#411d2c',muted:'#836273',accent:'#802743',onAccent:'#fff7f7',line:'#ead9db',radius:'24px'},steps:['입을 날 고르기',...steps]},
]
const key=(d:Date)=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')
const weekdays='일월화수목금토'
const fmt=(stamp:string)=>stamp?Number(stamp.slice(5,7))+'월 '+Number(stamp.slice(-2))+'일':'날짜를 선택하세요'
type Look={up:number,down:number,day:string}
function SetLook({up,down}:Pick<Look,'up'|'down'>){return <div className="co-look"><Cloth n={up}/><Cloth n={down}/></div>}
export default function App({variant:v,os}:{variant:number,os:'ios'|'android',slot:any}){
 const theme=specs[v].theme
 const style=Object.fromEntries(Object.entries(theme).map(([k,x])=>['--co-'+k,x])) as CSSProperties
 const [offset,move]=useState(0)
 const days=Array.from({length:7},(_,i)=>{const d=new Date();d.setDate(d.getDate()+i+offset*7);return d})
 const [day,setDay]=useState(key(days[0]))
 const [up,setUp]=useState(v)
 const [down,setDown]=useState(3+[2,1,0][v])
 const [saved,store]=useState<Look[]>([])
 const [page,open]=useState<'home'|'edit'|'book'>('home')
 const [hint,notify]=useState(false)
 const [section,setSection]=useState(0)
 const [seed,inc]=useState(0)
 const touch=useRef(0),ref=useRef<HTMLDivElement>(null)
 const todayKey=key(new Date())
 const prior=saved.find(s=>s.day===day)
 useEffect(()=>{ref.current?.scrollTo(0,0)},[page])
 function date(d:string){setDay(d);const look=saved.find(l=>l.day===d);if(look){setUp(look.up);setDown(look.down)}}
 function step(row:number,delta:number){if(row===0)setUp((up+delta+3)%3);else setDown(3+(down+delta)%3)}
 function begin(k=0){notify(false);setSection(k);open('edit')}
 function save(){if(!day)return;store([{up,down,day},...saved.filter(s=>s.day!==day)]);notify(true);open('book')}
 const book=<button data-my-record="" onClick={()=>{notify(false);open('book')}} data-co="book" aria-label="저장한 코디"><Bookmark size={19}/>{v===1?saved.length:'룩북'}</button>
 const options=(row:number)=><div className="co-choice">{[0,1,2].map(i=>{
  const id=i+row*3,active=id===(row?down:up)
  return <button data-co={'item'+row} key={id} aria-pressed={active} onClick={()=>row?setDown(id):setUp(id)}><Cloth n={id}/>{pieces[id]}{active&&<Check size={15}/>}</button>
 })}</div>
 const line=<div className="co-line"><strong>{v===0?'Forme.':v===1?'FITT.':'옷장 달력'}</strong><div style={{display:'inline-flex',gap:10,alignItems:'center'}}>{book}<MyEntry /></div></div>
 const start=<button className="co-primary" data-qa="start" onClick={()=>begin()}>{v===0?'코디 바꾸기':v===1?'이 조합 저장하기':prior?'이날의 코디 바꾸기':'이날의 코디 정하기'}{v===2?<Plus size={20}/>:<ArrowUpRight size={20}/>}</button>
 useAppNav({
   visible:page!=='edit',home:['옷장','코디','달력'][v],onHome:()=>open('home'),
   tabs:[
     {label:'조합하기',icon:'plus',go:()=>begin()},
     {label:'저장한 룩',icon:'bookmark',go:()=>{notify(false);open('book')},active:page==='book'}
   ],
   search:{hint:'옷 이름이나 코디 날짜',items:[
     ...pieces.map((title,i)=>({preview:()=><Cloth n={i}/>,title,detail:i<3?'상의 · 코디에 입혀보기':'하의 · 코디에 입혀보기',go:()=>{if(i<3)setUp(i);else setDown(i);begin(i<3?0:1)}})),
     ...saved.map(l=>({title:fmt(l.day)+' 코디',detail:pieces[l.up]+' · '+pieces[l.down],keywords:l.day,go:()=>{date(l.day);begin()}}))
   ]}
 })
 return <div ref={ref} className={'co-root co-v'+v} data-os={os} style={style}>
 {page==='home'?<div className="co-home">
  {line}
  {v===0?<>
    <div className="co-mini"><span>DAILY EDIT</span><span>{fmt(day)}</span></div>
    <div className="co-spread">
     <button aria-label="상의 고르기" onClick={()=>begin(0)}><Cloth n={up}/></button>
     <button aria-label="하의 고르기" onClick={()=>begin(1)}><Cloth n={down}/></button>
     <span>Nº {String(up*3+down-2).padStart(2,'0')}</span>
     <svg className="co-glasses" viewBox="0 0 112 48" aria-hidden="true"><path d="M7 6L104 27M9 28L104 4" stroke="#533529" strokeWidth="3"/>
       <g stroke="#281910" strokeWidth="5" fill="#42382d"><rect x="5" y="7" width="44" height="30" rx="13"/><rect x="63" y="7" width="44" height="30" rx="13"/><path d="M48 14Q55 12 64 14"/></g>
       <path d="M13 18L30 12M70 17L95 13" stroke="#bba998" strokeWidth="2"/></svg>
    </div>
    <div className="co-copy"><b>{pieces[up]}{up===2?'과':'와'} {pieces[down]}</b><small>나만의 옷장 · 상의 3벌 / 하의 3벌</small></div>{start}
  </>:v===1?<>
    {[up,down].map((num,k)=><div key={k} className="co-picker" onTouchStart={e=>touch.current=e.touches[0].clientX} onTouchEnd={e=>{const delta=touch.current-e.changedTouches[0].clientX;if(Math.abs(delta)>40)step(k,delta>0?1:-1)}}>
      <div className="co-mini"><span>{k?'BOTTOM':'TOP'} / 0{num%3+1}</span><b>{pieces[num]}</b></div>
      <div className="co-switch"><button onClick={()=>step(k,-1)} aria-label={k?'이전 하의':'이전 상의'}><ChevronLeft/></button>
        <button key={num} onClick={()=>begin(k)} aria-label={pieces[num]}><Cloth n={num}/></button>
        <button onClick={()=>step(k,1)} aria-label={k?'다음 하의':'다음 상의'}><ChevronRight/></button></div>
    </div>)}
    <div className="co-nav"><button aria-label="조합 섞기" onClick={()=>{step(0,seed%2?1:2);step(1,1);inc(seed+1)}}><Shuffle size={21}/></button>{start}</div>
  </>:<>
    <div className="co-line"><b>{days[0].getFullYear()}년 {days[0].getMonth()+1}월</b><span><button aria-label="이전 주" onClick={()=>move(offset-1)}><ChevronLeft size={19}/></button><button aria-label="다음 주" onClick={()=>move(offset+1)}><ChevronRight size={19}/></button></span></div>
    <div className="co-week">{days.map(d=><button key={key(d)} aria-pressed={day===key(d)} onClick={()=>date(key(d))}><small>{weekdays[d.getDay()]}</small>{d.getDate()}{saved.some(s=>s.day===key(d))&&<i/>}</button>)}</div>
    <div className="co-dress">
     <div><small>{day===todayKey?'오늘':fmt(day)}</small><strong>{prior?'나의 코디':'스타일 제안'}</strong><button onClick={()=>begin()}><Layers size={15}/> 조합 보기</button></div>
     <SetLook up={up} down={down}/>
    </div>
    <div className="co-line"><b>상의 먼저 고르기</b><Shirt size={19}/></div>{options(0)}
    {start}
  </>}
 </div>:<div className="co-page">
  <div className="co-line"><button data-qa="back" aria-label="뒤로" onClick={()=>open('home')}><ArrowLeft size={21}/></button><b>{page==='edit'?'코디 조합':'나의 룩북'}</b>{page==='edit'&&book}</div>
  {page==='edit'?<>
   <SetLook up={up} down={down}/>
   <div className="co-caption">{pieces[up]} · {pieces[down]}</div>
   <div className="co-tabs">{['상의','하의'].map((label,i)=><button key={i} onClick={()=>setSection(i)} aria-pressed={section===i}>{label}</button>)}</div>
   {options(section)}
   <label><CalendarDays size={17}/>입을 날짜<input type="date" aria-label="날짜" value={day} onChange={e=>setDay(e.target.value)}/></label>
   <button className="co-primary" data-co="save" disabled={!day} onClick={save}>{prior?'이날의 코디 변경':'룩북에 저장'} <Check size={19}/></button>
   <FlowLink to="compose" label="이 코디 소개하기" subject={pieces[up]+' · '+pieces[down]}/>
  </>:<>
   {hint&&<p>{fmt(day)} 코디를 저장했어요.</p>}
   {!saved.length&&<p>상의와 하의를 골라 첫 코디를 저장해 보세요.</p>}
   {saved.map(s=><button key={s.day} className="co-row" data-co="open" onClick={()=>{date(s.day);begin()}}><SetLook {...s}/><span>{fmt(s.day)}<small>{pieces[s.up]} · {pieces[s.down]}</small></span><ChevronRight size={19}/></button>)}
   <button className="co-primary" onClick={()=>begin()}>코디 만들기</button>
   <FlowLink to="feed" label="다른 사람의 코디 둘러보기"/>
  </>}
 </div>}
 </div>
}
