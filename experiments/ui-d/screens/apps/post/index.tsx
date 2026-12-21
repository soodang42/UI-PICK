import {FlowLink} from '../../account'
import {useAppNav} from '../../AppNav'
import {useState,useRef,useEffect,type CSSProperties} from 'react'
import {MyEntry} from '../../account'
import {Envelope,Orbit,Postage} from './art'
import {Archive,ArrowLeft,ArrowRight,Feather,Lock,Mailbox,Moon,PenLine,Plus,ChevronRight,Undo2} from 'lucide-react'
import './post.css'

const base={font:'Pretendard, sans-serif',gap:'16px',duration:'260ms'}
const steps=['편지 작성','열람 날짜 지정','봉인하기','편지함에서 확인','봉인 취소와 다시 편집']
export const specs=[
 {id:'sj-post-01',title:'미래로 부치는 편지',action:'봉투를 열어 첫 문장 쓰기',layout:'금박 인장과 붉은 봉투',nav:'편지함과 새 편지',theme:{...base,bg:'#fff7ed',surface:'#fffcf5',ink:'#40201a',muted:'#885f53',accent:'#a62028',onAccent:'#fffaf1',line:'#e6d6c7',radius:'26px'},steps},
 {id:'sj-post-02',title:'시간의 궤도',action:'며칠 뒤 편지를 열지 먼저 정하기',layout:'도착일까지 움직이는 별자리 시계',nav:'기간 선택과 보관함',theme:{...base,bg:'#0e132c',surface:'#1e2441',ink:'#f4f3fe',muted:'#b1b9e2',accent:'#e1e6ff',onAccent:'#181c30',line:'#394363',radius:'16px'},steps:['기간 고르기',...steps]},
 {id:'sj-post-03',title:'느린 우체국',action:'도착 예정인 엽서를 살펴보고 새 편지 쓰기',layout:'소인과 우표를 붙인 엽서 서랍',nav:'엽서 선택과 편지함',theme:{...base,bg:'#f4f2e4',surface:'#fffcf2',ink:'#183f40',muted:'#587372',accent:'#12504e',onAccent:'#fffaf0',line:'#d2d8c8',radius:'9px'},steps:['도착 예정 엽서',...steps]},
]

function after(days:number){
 const d=new Date();d.setDate(d.getDate()+days)
 return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')
}
const fmt=(s:string)=>s.split('-').join('. ')
const remaining=(day:string)=>Math.round((Date.parse(day)-Date.parse(after(0)))/86400000)
type Letter={title:string,text:string,day:string,id:number}
const initial=[
 {title:'첫 눈이 오는 날에',text:'이 편지를 적을 때는 창밖에 눈이 내렸어.',day:after(30),id:1},
 {title:'어느새 한 계절',text:'산책길 풍경이 얼마나 달라졌을까?',day:after(100),id:2},
]
export default function App({variant:v,os}:{variant:number,os:'ios'|'android',slot:any}){
 const style=Object.fromEntries(Object.entries(specs[v].theme).map(([k,val])=>['--po-'+k,val])) as CSSProperties
 const [page,open]=useState<'home'|'write'|'box'|'sealed'|'cancel'>('home')
 const [count,choose]=useState(100)
 const [letters,set]=useState(initial)
 const [draft,edit]=useState<Letter>({title:'',day:after(count),id:0,text:''})
 const [selected,select]=useState<Letter>(initial[0])
 const [note,say]=useState('')
 const next=useRef(3)
 const box=useRef<HTMLDivElement>(null)
 const days=remaining(selected.day)
 useEffect(()=>{box.current?.scrollTo(0,0)},[page])
 function show(item:Letter){select(item);open('sealed')}
 function write(){say('');edit({...draft,day:v===1?after(count):draft.day||after(count)});open('write')}
 function seal(){
   const item={...draft,title:draft.title.trim()||'미래의 나에게',id:next.current++}
   set([...letters,item].sort((a,b)=>a.day.localeCompare(b.day)))
   say('편지를 봉인했어요.');open('box');edit({title:'',day:after(count),id:0,text:''})
 }
 function cancel(){
   set(letters.filter(l=>l.id!==selected.id))
   say('봉인을 취소하고 편지를 다시 열었어요.');edit(selected);open('write')
 }
 const entry=<button data-my-record="" data-po="box" aria-label="편지함" onClick={()=>{say('');open('box')}}><Archive size={18}/> 편지함 {letters.length}</button>
 const start=<button className="po-primary" data-qa="start" onClick={write}>{v===1?<Moon size={17}/>:v===2?<Plus size={19}/>:<Feather size={19}/>}{draft.id?'이어서 쓰기':v===0?'편지 쓰기':v===1?count+'일 뒤의 나에게 쓰기':'새 엽서 쓰기'}</button>
 useAppNav({
   visible:page==='home'||page==='box',home:['우체국','열람일','엽서'][v],onHome:()=>open('home'),
   tabs:[
     {label:'작성',icon:'plus',go:write},
     {label:'내 편지',icon:'folder',active:page==='box',go:()=>{say('');open('box')}}
   ],
   search:{hint:'편지 제목이나 열람 날짜',items:letters.map(l=>({
     title:l.title,detail:fmt(l.day)+' · '+(remaining(l.day)>0?'봉인 중':'열람 가능'),keywords:l.day,go:()=>show(l)
   }))}
 })
 const label=page==='cancel'?'봉인 취소':page==='write'?'미래의 나에게':page==='sealed'?days>0?'봉인된 편지':'도착한 편지':'편지함'
 return <div className={'po-root po-v'+v} data-os={os} style={style} ref={box}>
  {page==='home'?<div className="po-home">
    <div className="po-top"><strong>{v===0?'Dear.':v===1?'별의 편지':'느린 우체국'}</strong>{entry}<MyEntry/></div>
    {v===0?<div className="po-paper">
      <small>{fmt(after(0))}</small><strong>미래의 나에게</strong>
      <button onClick={write} aria-label="새 봉투 열기"><Envelope/></button>
      <span>오늘의 마음을 언제 다시 꺼내 볼까요?</span></div>:v===1?<>
      <div className="po-clock"><Orbit count={count}/><div><small>편지를 열 날까지</small><b>D-{count}</b><span>{fmt(after(count))}</span></div></div>
      <div className="po-choices">{[30,100,365].map(k=><button key={k} aria-pressed={count===k} onClick={()=>choose(k)}>{k}일 뒤</button>)}</div>
    </>:<div className="po-drawer">
      <div className="po-line"><b>기다리는 엽서</b><Mailbox size={21}/></div>
      {letters.slice(0,2).map((item,i)=><button key={item.id} className="po-card" onClick={()=>show(item)}>
       <div><small>TO. 나에게</small><strong>{item.title}</strong><span>{fmt(item.day)} 열림</span></div>
       <Postage night={i===1}/><i>D-{Math.max(0,remaining(item.day))}</i>
      </button>)}
      {!letters.length&&<p>아직 봉인한 엽서가 없어요.</p>}
    </div>}
    <div>{start}<small className="po-disclose">미리보기 안에만 보관되며 실제 발송되지 않아요.</small></div>
  </div>:<div className="po-sub">
    <div className="po-top"><button aria-label="뒤로" data-qa="back" onClick={()=>open(page==='cancel'?'sealed':page==='sealed'?'box':'home')}><ArrowLeft size={22}/></button><b>{label}</b></div>
    {page==='write'?<>
      {note&&<p>{note}</p>}
      <div className="po-letter"><input value={draft.title} aria-label="제목" placeholder="편지 제목" onChange={e=>edit({...draft,title:e.target.value})}/>
      <textarea aria-label="편지 내용" placeholder="지금의 내가 꼭 전하고 싶은 말은…" value={draft.text} onChange={e=>edit({...draft,text:e.target.value})}/>
      <small>보낸 이 · 오늘의 나</small></div>
      <label>열어 볼 날<input type="date" aria-label="열어 볼 날" min={after(1)} value={draft.day} onChange={e=>edit({...draft,day:e.target.value})}/></label>
      {draft.day<after(1)&&<small>내일 이후로 골라 주세요.</small>}
      <button className="po-primary" data-po="seal" disabled={!draft.text.trim()||draft.day<after(1)} onClick={seal}><Lock size={17}/>편지 봉인하기</button>
      <small className="po-disclose">새로고침하면 기록이 초기화돼요.</small>
    </>:page==='box'?<>
      {note&&<p>{note}</p>}
      {!letters.length&&<p>보관된 편지가 없어요.</p>}
      {letters.map(l=><button data-po="open" key={l.id} className="po-item" onClick={()=>show(l)}>
        <Postage night={l.id%2===0}/><div>{l.title}<small>{fmt(l.day)} · {remaining(l.day)>0?'봉인 중':'열람 가능'}</small></div><ChevronRight size={17}/>
      </button>)}
      <FlowLink to="lockApp" label="편지함 잠금 설정" subject="미래 편지함"/>
      <button className="po-primary" onClick={write}><PenLine size={18}/>편지 쓰기</button>
    </>:<>
      <div className="po-sealed"><Envelope sealed/><h2>{selected.title}</h2><small>{fmt(selected.day)}</small></div>
      {page==='cancel'?<><p>편지함에서 빼고 다시 수정할까요? 새로 쓰던 내용이 있으면 이 편지로 바뀌어요.</p>
      <button data-po="confirm" className="po-primary" onClick={cancel}>취소하고 다시 쓰기</button>
      <button className="po-center" onClick={()=>open('sealed')}>봉인 유지</button></>:days>0?<><p>{days}일 뒤에 열 수 있어요.</p>
       <FlowLink to="permissions" label="편지 도착 알림 권한" subject={selected.title}/>
       <button className="po-primary" data-po="cancel" onClick={()=>open('cancel')}><Undo2 size={19}/>봉인 취소</button></>:<p>{selected.text}</p>}
    </>}
  </div>}
 </div>
}
