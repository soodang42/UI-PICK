import {FlowLink} from '../../account'
import {useAppNav} from '../../AppNav'
import {MyEntry} from '../../account'
import {useEffect,useRef,useState,type CSSProperties} from 'react'
import {BookOpen,BookMarked,Plus,Minus,ArrowLeft,ChevronLeft,ChevronRight,ArrowLeftRight,Check,Layers,Clock,Palette,Columns2,Spool} from 'lucide-react'
import {Bundle,Spool as Thread,Swatch,Wheel} from './art'
import './dye.css'

const common={font:'Pretendard, sans-serif',gap:'16px',duration:'230ms'}
const steps=['가상 견본 선택','담근 횟수와 시간 기록','색상 비교','재료별 기록 다시 보기']
export const specs=[
  {id:'sj-dye-01',title:'색을 엮은 견본첩',action:'겹쳐진 원단 견본을 넘겨 염색 기록하기',layout:'금속 링으로 엮은 직조 견본과 재료 선택',nav:'좌우 넘기기와 재료별 보관함',
   theme:{...common,bg:'#f6f1e6',surface:'#fffcf7',ink:'#302b21',muted:'#736959',accent:'#383126',onAccent:'#fffaf4',line:'#ddd5c6',radius:'11px'},steps},
  {id:'sj-dye-02',title:'천연색 지도',action:'색상환에서 두 견본을 골라 비교하기',layout:'염료 여섯 가지와 농도별 색상환',nav:'원형 팔레트와 두 견본 전환',
   theme:{...common,bg:'#211e1c',surface:'#2e2a28',ink:'#fcf7eb',muted:'#c6bdb0',accent:'#fae6b9',onAccent:'#201e18',line:'#514a43',radius:'16px'},steps:['색상환에서 A·B 선택',...steps]},
  {id:'sj-dye-03',title:'실타래 실험실',action:'횟수와 시간을 조절해 실의 색 변화 기록하기',layout:'실을 감은 나무 실패와 침염 조건 계수기',nav:'수치 조절과 기록 선택',
   theme:{...common,bg:'#f0ece8',surface:'#fffdfa',ink:'#242d39',muted:'#676361',accent:'#1e4161',onAccent:'#ffffff',line:'#d7d1ca',radius:'24px'},steps:['실의 색 조절',...steps]},
]

const dyes=[
 {k:'꼭두서니',en:'MADDER',inks:['#f1a38c','#ce543f','#982738']},
 {k:'양파 껍질',en:'ONION SKIN',inks:['#ffbf70','#db782c','#99471f']},
 {k:'치자',en:'GARDENIA',inks:['#ffde8c','#e7b436','#a17718']},
 {k:'쑥',en:'MUGWORT',inks:['#c2ca95','#819459','#375349']},
 {k:'쪽',en:'INDIGO',inks:['#a5c5da','#3e7199','#193864']},
 {k:'자초',en:'GROMWELL',inks:['#d8b2c2','#9b6283','#522e55']},
]
type Sample={dye:number,dips:number,minutes:number,hex:string}
const initial:Sample[]=dyes.flatMap((material,dye)=>material.inks.map((hex,i)=>({dye,dips:[1,2,4][i],minutes:[10,20,30][i],hex})))
const label=(s:Sample)=>s.dips+'회 · '+s.minutes+'분'
const title=(s:Sample)=>dyes[s.dye].k
// Local interpolation only. These display swatches should never be used to
// predict the actual result of a dye bath.
function shade(dye:number,dips:number,minutes:number){
 const n=dips*minutes
 const [lo,hi,t]=n<=40?[0,1,(n-10)/30]:[1,2,(n-40)/80]
 const colors=dyes[dye].inks
 return '#'+[1,3,5].map(idx=>{
   const c=parseInt(colors[lo].slice(idx,idx+2),16)
   const d=parseInt(colors[hi].slice(idx,idx+2),16)
   return Math.min(248,Math.max(19,Math.round(c+Math.min(1.36,t)*(d-c)))).toString(16)
 }).join('')
}
type Page='home'|'archive'|'compare'|'record'|'saved'
export default function App({variant:v,os}:{variant:number,os:'ios'|'android',slot:any}){
 const t=specs[v].theme
 const style=Object.fromEntries(Object.entries(t).map(([k,c])=>['--dy-'+k,c])) as CSSProperties
 const [page,open]=useState<Page>('home')
 const [all,store]=useState(initial)
 const [pair,setPair]=useState(v===2?[14,13]:[1,13])
 const [active,choose]=useState(0)
 const [picking,setPicking]=useState(false)
 const [filter,setFilter]=useState(-1)
 const [split,move]=useState(50)
 const [draft,write]=useState<Sample>(initial[v===2?14:1])
 const ref=useRef<HTMLDivElement>(null)
 const swipe=useRef(0)
 const a=v===2?draft:all[pair[0]],b=all[pair[1]]
 const selected=v===1?all[pair[active]]:v===2?draft:a
 const mat=dyes[selected.dye]
 const shades=initial.map(s=>({h:s.hex,txt:title(s)+' '+label(s)}))
 useEffect(()=>{ref.current?.scrollTo(0,0)},[page])
 function put(index:number,side:number){
   // A visible comparison always contains two different records.
   setPair(prev=>prev[1-side]===index?[prev[1],prev[0]]:side===0?[index,prev[1]]:[prev[0],index])
 }
 function select(index:number){
   if(page==='archive'){
     if(picking){
       if(v===2)write(active===0?all[index]:index===pair[0]?b:draft)
       put(index,active);open('compare')
     }
     else{put(index,0);choose(0);write(all[index]);open('home')}
     return
   }
   put(index,v===1?active:0)
   if(v===2)write(all[index])
 }
 function modify(dye:number,dips:number,minutes:number){
   write({dye,dips,minutes,hex:shade(dye,dips,minutes)})
 }
 function pickDye(dye:number){
   if(page==='record'||v===2)modify(dye,draft.dips,draft.minutes)
   else select(3*dye+1)
 }
 function turn(delta:number){pickDye((selected.dye+delta+dyes.length)%dyes.length)}
 function begin(){
   if(v!==2)write(selected)
   open('record')
 }
 function save(){
   const match=all.findIndex(s=>s.dye===draft.dye&&s.dips===draft.dips&&s.minutes===draft.minutes)
   if(match===-1)store([...all,draft])
   put(match<0?all.length:match,0);choose(0);open('saved')
 }
 function browse(side?:number){
   if(side!==undefined)choose(side)
   setPicking(side!==undefined)
   setFilter(-1);open('archive')
 }
 const list=<button data-my-record="" data-dy="archive" onClick={()=>browse()}><BookMarked size={18}/>견본 {all.length}</button>
 const compare=<button data-dy="compare" onClick={()=>open('compare')}><Columns2 size={18}/>색 비교</button>
 const add=<button className="dy-primary" data-qa="start" data-dy="record" onClick={begin}><Plus size={20}/>{v===2?'이 색으로 기록':'새 견본 기록'}</button>
 const note=<small className="dy-disclose">가상 염색 데이터 · 실제 색과 다를 수 있어요</small>
 const color=page==='record'?draft:selected
 const swatches=<div className="dy-swatches">{dyes.map((m,k)=><button key={m.k} onClick={()=>pickDye(k)} aria-pressed={k===color.dye} aria-label={m.k}>
   <i style={{backgroundColor:m.inks[1]}}/></button>)}</div>
 const counters=<div className="dy-form">{[0,1].map(i=>{
   const n=i?draft.minutes:draft.dips
   const step=i?5:1
   const name=i?'한 번에 담근 시간':'담근 횟수'
   function adjust(delta:number){
     modify(draft.dye,i?draft.dips:n+delta,i?n+delta:draft.minutes)
   }
   return <div className="dy-counter" key={i}><span>{i?<Clock size={17}/>:<Layers size={17}/>}{name}</span>
    <div><button aria-label={name+' 줄이기'} disabled={n<=step} onClick={()=>adjust(-step)}><Minus size={17}/></button>
     <b>{n}<i>{i?'분':'회'}</i></b>
     <button aria-label={name+' 늘리기'} disabled={n>=(i?120:10)} onClick={()=>adjust(step)}><Plus size={17}/></button></div></div>
 })}</div>
 function duo(inCompare=false){
   return <div className="dy-duo">{[a,b].map((s,k)=><button key={k} data-dy="side" aria-pressed={!inCompare&&k===active} onClick={()=>inCompare?browse(k):choose(k)}>
     <i style={{'--color':s.hex} as CSSProperties}>{k?'B':'A'}</i><span>{title(s)}<small>{label(s)}</small></span>
   </button>)}</div>
 }
 const info=(s:Sample)=><div className="dy-details"><span><small>담근 횟수</small><b>{s.dips}회</b></span><span><small>한 번에</small><b>{s.minutes}분</b></span><span><small>색상</small><b>{s.hex.toUpperCase()}</b></span></div>
 useAppNav({
   visible:page==='home'||page==='archive'&&!picking||page==='compare',
   home:['견본첩','염색실','실험실'][v],onHome:()=>open('home'),
   tabs:[
     {label:'색 비교',icon:'compare',active:page==='compare',go:()=>open('compare')},
     {label:'보관함',icon:'folder',active:page==='archive',go:()=>browse()}
   ],
   search:{hint:'염료, 담근 횟수, 색상 코드',items:all.map((s,i)=>({
     preview:()=><i style={{background:s.hex}}/>,title:title(s)+' · '+label(s),detail:s.hex.toUpperCase(),keywords:dyes[s.dye].en,
     go:()=>{put(i,0);choose(0);write(s);open(page==='compare'?'compare':'home')}
   }))}
 })
 const heading=page==='archive'?picking?'견본 '+(active?'B':'A')+' 바꾸기':'재료별 보관함':page==='record'?'염색 기록':page==='compare'?'색 비교':'기록한 견본'
 return <div ref={ref} style={style} className={'dy-root dy-v'+v} data-os={os}>
  {page==='home'?<div className="dy-home">
    <div className="dy-top"><strong>{v===0?<BookOpen size={22}/>:v===1?<Palette size={23}/>:<Spool size={22}/>}{['천연색 견본첩','염료의 색상환','실타래 실험실'][v]}</strong><div style={{display:'inline-flex',gap:10,alignItems:'center'}}>{list}<MyEntry /></div></div>
    {v===0?<>
      <div className="dy-ruler"/>
      <div className="dy-stack" onTouchStart={e=>swipe.current=e.touches[0].clientX} onTouchEnd={e=>{
       const dx=swipe.current-e.changedTouches[0].clientX
       if(Math.abs(dx)>35)turn(dx>0?1:-1)
      }}>
        <Bundle key={a.hex} colors={[a.hex,...Array.from({length:5},(_,i)=>dyes[(a.dye+i+1)%6].inks[1])]}/>
      </div>
      <div className="dy-title"><div><small>0{a.dye+1} / {mat.en}</small><strong>{mat.k}</strong></div>
       <span><button aria-label="이전 재료" onClick={()=>turn(-1)}><ChevronLeft size={21}/></button><button aria-label="다음 재료" onClick={()=>turn(1)}><ChevronRight size={21}/></button></span></div>
      {swatches}{info(a)}
      <div><div className="dy-menu">{compare}{add}</div>{note}</div>
     </>:v===1?<>
      <div className="dy-wheelbox">
       <Wheel shades={shades} selected={pair[active]} onSelect={select}/>
       <div className="dy-wheeltext"><span>견본 {active?'B':'A'}</span><strong>{mat.k}</strong><small>{selected.hex.toUpperCase()}</small></div>
      </div>
      <div className="dy-axis">안쪽부터 <i/> 1회 <i/> 2회 <i/> 4회</div>
      <div><small>비교할 두 색을 고르세요</small>{duo()}</div>
      <div><div className="dy-menu"><button data-dy="record" onClick={begin}><Plus size={19}/>기록</button>
        <button className="dy-primary" data-qa="start" data-dy="compare" onClick={()=>open('compare')}><Columns2 size={18}/>나란히 비교</button>
      </div>{note}</div>
     </>:<>
      <div className="dy-spoolbox"><Thread hex={draft.hex} duration={draft.minutes}/><small>{draft.hex.toUpperCase()}</small></div>
      <div className="dy-wood"><div className="dy-line"><b>{title(draft)}</b><small>{mat.en}</small></div>{swatches}</div>
      {counters}
      <div><div className="dy-menu">{compare}{add}</div>{note}</div>
    </>}
  </div>:<div className="dy-sub">
    <div className="dy-top"><button data-qa="back" aria-label="뒤로" onClick={()=>open(page==='archive'&&picking?'compare':'home')}><ArrowLeft size={22}/></button><b>{heading}</b></div>
    {page==='archive'?<>
      <div className="dy-library"><small>견본을 골라 자세히 보세요.</small><select aria-label="재료 선택" value={filter} onChange={e=>setFilter(Number(e.target.value))}>
       <option value={-1}>모든 재료</option>
       {dyes.map((m,k)=><option value={k} key={k}>{m.k}</option>)}</select></div>
      <div className="dy-archive">{all.map((s,i)=>filter>=0&&s.dye!==filter?null:<button key={i}
         aria-pressed={pair[picking?active:0]===i} onClick={()=>select(i)}>
        <Swatch hex={s.hex}/><b>{title(s)}</b><small>{label(s)}</small></button>).reverse()}</div>
      {!picking&&<FlowLink to="feed" label="다른 사람의 견본 이야기"/>}
    </>:page==='compare'?<>
      <small>견본을 눌러 비교할 색을 바꿔 보세요.</small>
      {duo(true)}
      <div className="dy-split">
       <div><Swatch hex={a.hex}/><span>A</span></div>
       <div style={{clipPath:'inset(0 0 0 '+split+'%)'}}><Swatch hex={b.hex}/><span>B</span></div>
       <i style={{left:split+'%'}}><ArrowLeftRight size={26}/></i>
       <input aria-label="두 색 경계" type="range" min="12" max="88" value={split} onChange={e=>move(Number(e.target.value))}/>
      </div>
      <div className="dy-pair">{[['담근 횟수',a.dips+'회',b.dips+'회'],['한 번에',a.minutes+'분',b.minutes+'분'],['색상',a.hex.toUpperCase(),b.hex.toUpperCase()]].map(([field,left,right])=>
        <div key={field} className="dy-line"><span>{left}</span><small>{field}</small><span>{right}</span></div>)}</div>
    </>:page==='record'?<>
      <div className="dy-cloth"><Swatch hex={draft.hex}/></div>
      <div className="dy-line"><b>{title(draft)}</b><i>{draft.hex.toUpperCase()}</i></div>{swatches}{counters}
      <button className="dy-primary" data-dy="save" onClick={save}><Check size={18}/>{all.some(s=>s.hex===draft.hex&&s.dips===draft.dips&&s.minutes===draft.minutes)?'같은 조건의 견본 열기':'견본 저장'}</button>
    </>:<>
      <div className="dy-cloth"><Swatch hex={a.hex}/></div>
      <div className="dy-line"><b>{title(a)}</b>{list}</div>{info(a)}
      <button className="dy-primary" data-dy="compare" onClick={()=>open('compare')}><Columns2 size={19}/>다른 색과 비교</button>
      <FlowLink to="compose" label="이 염색법 소개하기" subject={title(a)+' · '+label(a)}/>
    </>}{note}
   </div>}
 </div>
}
