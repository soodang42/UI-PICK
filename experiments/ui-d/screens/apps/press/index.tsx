import {FlowLink} from '../../account'
import {useAppNav} from '../../AppNav'
import {MyEntry} from '../../account'
import React,{useState} from 'react'
import {ArrowLeft,ArrowRight,ChevronLeft,ChevronRight,Folder,FolderOpen,Check,AlignLeft,AlignRight,AlignCenter,PenLine,RotateCcw,Download,Trash2,Plus,Minus,SwatchBook,Grid2x2,Type,ArrowUpRight} from 'lucide-react'
import {type Print,prints,Poster,exportPng,inks,papers,contrast} from './press'
import './press.css'

const common={font:'Pretendard, sans-serif',gap:'16px',duration:'200ms'}
const flow=['문구 편집','크기와 정렬','용지와 잉크','작업 저장','내 작업에서 보기','PNG 다운로드']
export const specs=[
 {id:'sj-press-01',title:'종이와 판',action:'꽃 정물 판화의 배색과 구도 선택',layout:'나무 집게에 건 정물 포스터와 작품 넘기기',nav:'이전·다음 판화와 편집 도구',
 theme:{...common,bg:'#F6F2E8',surface:'#FFFDF7',ink:'#33291E',muted:'#796953',line:'#DDCFBA',accent:'#B03B1D',onAccent:'#FFFFFF',radius:'14px'},
 steps:['판화 고르기',...flow]},
 {id:'sj-press-02',title:'잉크 실험실',action:'재즈 공연의 기하 포스터에 별색을 입히기',layout:'재단선이 놓인 인쇄대와 잉크 견본',nav:'잉크 선택과 작업실',
 theme:{...common,bg:'#1D1D22',surface:'#303039',ink:'#F9F8F5',muted:'#BCBBC6',line:'#484751',accent:'#D6C4FF',onAccent:'#271D34',radius:'18px'},
 steps:['별색 선택',...flow]},
 {id:'sj-press-03',title:'큰활자',action:'제목 크기와 정렬을 활자 표본에 바로 대입',layout:'전면 타이포그래피와 조판 눈금자',nav:'상단 조판 도구와 보관함',
 theme:{...common,bg:'#FAFAF7',surface:'#EBEBE6',ink:'#151D2D',muted:'#576173',line:'#CCCCD2',accent:'#182E6A',onAccent:'#FFFFFF',radius:'6px'},
 steps:['활자 크기 선택',...flow]},
]
type Work={key:string;value:Print}
type Props={variant:number;os:'ios'|'android';slot:any}
type Page='home'|'edit'|'work'|'detail'
const aligns=['left','center','right'] as const
const themes=['봄의 식탁','시트러스 정원','여름의 편지']
const fields=[{id:'type',label:'글자'},{id:'paper',label:'용지'},{id:'ink',label:'잉크'}]
const labels={home:'',edit:'포스터 편집',detail:'저장한 포스터',work:'내 작업'}
function palette(c:string,list:string[]){return list.includes(c)?list:[...list.slice(0,-1),c]}
export default function App({variant:v,os,slot:Part}:Props){
 const store='uipick.demo.press.'+v
 const [work,save]=useState<Work[]>(()=>{
   try{
    const records=JSON.parse(localStorage.getItem(store)||'[]')
    return Array.isArray(records)?records.filter(x=>typeof x.key==='string'&&x.value?.v===v&&typeof x.value.text==='string'&&Number.isFinite(x.value.size)&&aligns.includes(x.value.align)&&[0,1,2].includes(x.value.edition)&&[x.value.paper,x.value.ink].every(h=>/^#[a-f\d]{6}$/i.test(h))):[]
   }catch{return []}
 })
 const [page,show]=useState<Page>('home')
 const [p,change]=useState(prints[v])
 const [field,tab]=useState('type')
 const [fit,resize]=useState(p.size)
 const [current,select]=useState('')
 const [confirm,ask]=useState(false)
 const [fresh,note]=useState(false)
 const [busy,wait]=useState(false)
 const [warning,warn]=useState('')
 const [pending,hint]=useState('')
 const active=work.find(w=>w.key===current)
 const limit=[136,209,480][v],low=[22,24,54][v]
 const status=!p.text.trim()?'포스터에 들어갈 글을 적어 주세요.':contrast(p.paper,p.ink)<2.5?'글자와 종이 색이 비슷해요. 다른 색을 골라 주세요.':fit<9?'글씨가 너무 작아요. 줄을 나누거나 문구를 다듬어 주세요.':''
 const vars=Object.fromEntries(Object.entries(specs[v].theme).map(([k,c])=>['--ui-'+(k==='onAccent'?'on-accent':k),c])) as React.CSSProperties
 const edit=(d:Partial<Print>)=>change(old=>({...old,...d}))
 const opener=(s='type')=>{tab(s);show('edit');note(false)}
 const back=()=>{
   if(confirm){ask(false);return}
   hint('');note(false)
   show(page==='detail'?'work':'home')
 }
 function turn(n:number){
   const e=(p.edition+n+3)%3
   edit({edition:e,text:themes.includes(p.text)?themes[e]:p.text})
 }
 function commit(list:Work[]){
   save(list)
   try{localStorage.setItem(store,JSON.stringify(list));warn('')}catch{warn('기기 저장 공간을 쓸 수 없어 현재 체험에서만 보관돼요.')}
 }
 function add(){
   if(status)return
   const key=String(Date.now())
   select(key)
   commit([{key,value:p},...work]);show('detail');note(true)
 }
 function remove(){
   commit(work.filter(q=>q.key!==current));select('');ask(false);show('work')
 }
 async function download(){
   if(!active||busy)return
   wait(true)
   try{hint(await exportPng(active.value)?'PNG 저장을 요청했어요. 다운로드 목록에서 확인하세요.':'이미지를 내보낼 수 없어요. 다시 시도해 주세요.')}
   catch{hint('이미지를 만들지 못했어요. 잠시 후 다시 시도해 주세요.')}
   finally{wait(false)}
 }
 const size=<div className="pr-size">
   <button aria-label="글자 작게" disabled={p.size<=low} onClick={()=>edit({size:Math.max(low,p.size-6)})}><Minus size={17}/></button>
   <input aria-label="글자 크기" type="range" min={low} max={limit} value={p.size} onChange={e=>edit({size:+e.target.value})}/>
   <button aria-label="글자 크게" disabled={p.size>=limit} onClick={()=>edit({size:Math.min(limit,p.size+6)})}><Plus size={17}/></button>
   <b>{p.size}</b>
 </div>
 const align=<div className="pr-align">{[AlignLeft,AlignCenter,AlignRight].map((Icon,i)=><button key={i} aria-label={['왼쪽','가운데','오른쪽'][i]+' 정렬'} aria-pressed={p.align===aligns[i]} onClick={()=>edit({align:aligns[i]})}><Icon size={19}/></button>)}</div>
 const library=<button data-my-record="" className="pr-library" onClick={()=>show('work')}><Folder size={18}/>내 작업{work.length>0&&<b>{work.length}</b>}</button>
 const modify=field==='paper'?'paper':'ink'
 function colors(kind:'paper'|'ink',list:string[]){
   return <div className="pr-palette">{palette(p[kind],list).map(c=>
    <button key={c} aria-pressed={p[kind]===c} aria-label={(kind==='paper'?'용지 ':'잉크 ')+c} onClick={()=>edit({[kind]:c})}>
      <span style={{background:c,color:contrast(c,'#181818')>3?'#181818':'white'}}>{p[kind]===c&&<Check size={19} strokeWidth={2.5}/>}</span>
    </button>)}</div>
 }
 useAppNav({
   visible:page==='home'||page==='work',home:['작업대','작업실','포스터'][v],onHome:()=>show('home'),
   tabs:[
     {label:'편집',icon:'palette',go:()=>opener()},
     {label:'작업함',icon:'folder',active:page==='work',go:()=>show('work')}
   ],
   search:{hint:'포스터 문구, 용지색, 잉크색',items:[
     {title:p.text.trim()||'제목 없는 포스터',detail:'편집 중 · '+p.paper+' · '+p.ink,go:()=>opener()},
     ...work.map(w=>({title:w.value.text,detail:'저장한 작업 · '+w.value.paper+' · '+w.value.ink,
       go:()=>{select(w.key);note(false);hint('');show('detail')}}))
   ]}
 })
 const poster=<Poster value={p} onFit={resize}/>
 const art=<button className="pr-preview" onClick={()=>opener()} aria-label="포스터 편집하기">{poster}</button>
 return <div className={'pr-app pr-v'+v} data-os={os} style={vars} onKeyDown={e=>{if(e.key==='Escape'&&page!=='home'){e.preventDefault();e.stopPropagation();back()}}}>
 {page==='home'?v===0?<div className="pr-hang">
   <header><span><b>版</b>종이와 판</span><aside style={{display:"flex",alignItems:"center",gap:11}}>{library}<MyEntry/></aside></header>
   <div className="pr-gallery">
    <div className="pr-clip"><div className="pr-string"/>{art}<i/><i/></div>
   </div>
   <div className="pr-slide"><button aria-label="이전 작품" onClick={()=>turn(-1)}><ChevronLeft size={21}/></button>
     <div><small>정물 판화　/　0{p.edition+1}</small><h2>{themes[p.edition]}</h2></div>
    <button aria-label="다음 작품" onClick={()=>turn(1)}><ChevronRight size={21}/></button></div>
   <button className="pr-main" data-qa="start" onClick={()=>opener()}><PenLine size={18}/>내 문구로 만들기</button>
 </div>:v===1?<div className="pr-ink">
   <header><span><Grid2x2 size={21}/>인쇄실</span><aside style={{display:"flex",alignItems:"center",gap:11}}>{library}<MyEntry/></aside></header>
   <div className="pr-ruler"><div><span>A4</span> <span>210 × 297 mm</span></div>
    <div className="pr-trim"><i/><i/>{art}</div>
   </div>
   <div className="pr-tray"><div className="pr-mix"><span><SwatchBook size={18}/>잉크 고르기</span><code>{p.ink}</code></div>
   {colors('ink',['#FF714D','#F4CC68','#DF8DBC','#937CEC','#56D2AF','#FEF9EB'])}
   <button className="pr-main" data-qa="start" onClick={()=>opener('ink')}>인쇄 설정<ArrowRight size={19}/></button></div>
 </div>:<div className="pr-type">
   <header><span><Type size={23} strokeWidth={3}/>큰활자</span><aside style={{display:"flex",alignItems:"center",gap:11}}>{library}<MyEntry/></aside></header>
   <div className="pr-board">
     <div className="pr-mix"><b>조판 크기</b>{align}</div>
     {size}
   </div>
   <div className="pr-single">{art}</div>
   <button className="pr-main" data-qa="start" onClick={()=>opener()}>글자 바꾸기<ArrowUpRight size={21}/></button>
 </div>:<div key={page} className="pr-page" inert={confirm}>
   <header><button className="pr-back" data-qa={confirm?undefined:'back'} aria-label="뒤로" onClick={back}><ArrowLeft size={21}/></button>
    <b>{labels[page]}</b>
    {page==='edit'?<button aria-label="기본값 복원" onClick={()=>change(prints[v])}><RotateCcw size={18}/></button>:page==='detail'?<button aria-label="작업 삭제" onClick={()=>ask(true)}><Trash2 size={18}/></button>:<span/>}
   </header>
   {page==='work'?<>
    {warning&&<p>{warning}</p>}<FlowLink to="teamSpace" label="공동 작업실 관리" subject="공동 인쇄 작업실"/>
    {work.length?<div className="pr-list">{work.map(w=><button key={w.key} onClick={()=>{select(w.key);show('detail')}}><Poster value={w.value}/><b>{w.value.text}</b><small>{new Date(+w.key).toLocaleDateString('ko-KR')}</small></button>)}</div>:<div className="pr-empty"><FolderOpen size={42}/><b>아직 저장한 포스터가 없어요.</b><button className="pr-main" onClick={back}>작업실로 돌아가기</button></div>}
   </>:page==='detail'&&active?<>
    {fresh&&<div role="status" className="pr-status"><Check size={17}/>{warning||'내 작업에 저장했어요.'}</div>}
    <div className="pr-output"><Poster value={active.value}/></div>
    <div className="pr-meta"><b>{active.value.text}</b><small>A4 · 300 dpi · 2,480 × 3,508 픽셀</small></div>
    <FlowLink to="compose" label="작업 이야기 쓰기" subject={active.value.text}/>
    {pending&&<p>{pending}</p>}
    <footer><button className="pr-main" data-qa="png" disabled={busy} onClick={download}><Download size={18}/>{busy?'내보내는 중':'PNG 저장'}</button>
      <button className="pr-fork" onClick={()=>{change(active.value);hint('');opener()}}>복사해서 편집<ArrowRight size={17}/></button></footer>
   </>:<>
    <div className="pr-proof">{poster}</div>
    <Part family="nav" label="인쇄 옵션" value={field} items={fields} onAction={(_:string,key:string)=>tab(key)}/>
    <div className="pr-settings">
     {field==='type'?<>
       <textarea id={'press-'+v} rows={2} aria-label="포스터 문구" placeholder="포스터에 쓸 문구" value={p.text} onChange={e=>edit({text:e.target.value})}/>
       <div className="pr-mix"><b>글자 정렬</b>{align}</div>
       {size}
       {p.text&&fit<p.size&&<small>인쇄 영역에 맞춰 글자 크기를 {fit}로 줄였어요.</small>}
     </>:<>
       <div className="pr-mix"><b>{field==='paper'?'종이 색상':'인쇄 잉크'}</b><code>{p[modify]}</code></div>
       {colors(modify,field==='paper'?papers:inks)}
       <label className="pr-custom"><input type="color" value={p[modify]} onChange={e=>edit({[modify]:e.target.value.toUpperCase()})}/>직접 색상 선택<ChevronRight size={16}/></label>
     </>}
    </div>
    <footer>{status&&<p className="pr-warning" role="status">{status}</p>}<Part family="button" summary={p.text.trim()||'문구 입력'} label="내 작업에 저장" disabled={!!status} onAction={add}/></footer>
   </>}
 </div>}
 {confirm&&<><button data-qa="back" hidden onClick={back}/><Part family="dialog" confirmText="포스터 삭제" label="이 포스터를 내 작업에서 삭제할까요?" open onAction={(t:string)=>t==='confirm'?remove():ask(false)}/></>}
 </div>
}
