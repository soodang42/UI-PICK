import {FlowLink} from '../../account'
import {useAppNav} from '../../AppNav'
import {useRef,useState,type PointerEvent} from 'react'
import {ArrowDown,ArrowLeft,ArrowRight,ArrowUp,Check,ChevronRight,Crop,Files,FolderOpen,Plus,RotateCcw,ScanLine,Trash2} from 'lucide-react'
import {MyEntry} from '../../account'
import {Art,Paper,templates} from './Art'
import './scanner.css'
export {Art}
const shared={font:'Pretendard, sans-serif',duration:'220ms',gap:'14px'}
const steps=['가상 촬영','테두리 감지','영역 조정','색상 필터','페이지 순서','보관함']
export const specs=[
 {id:'sj-scanner-01',title:'렌즈 위의 종이',action:'바로 사진 촬영',layout:'하단 셔터가 있는 카메라와 문서 프레임',nav:'셔터로 시작',steps:['가상 카메라',...steps],theme:{...shared,bg:'#13212D',surface:'#233644',ink:'#F3FAFC',muted:'#B7CCD2',line:'#37515F',accent:'#81F2D5',onAccent:'#13332F',radius:'15px'}},
 {id:'sj-scanner-02',title:'내 문서함',action:'보관함에서 새 파일 만들기',layout:'폴더 일러스트와 서류 목록',nav:'보관함 중심',steps:['문서 목록',...steps],theme:{...shared,bg:'#E6EFE1',surface:'#F9FBF3',ink:'#1F3A2F',muted:'#526457',line:'#C8DACA',accent:'#246443',onAccent:'#FFFFFF',radius:'17px'}},
 {id:'sj-scanner-03',title:'종이 묶음',action:'여러 장을 하나의 문서로 묶기',layout:'겹친 종이 그래픽과 문서 종류별 칩',nav:'여러 장 스캔',steps:['종류별 정리',...steps],theme:{...shared,bg:'#FFF6EC',surface:'#FFFFFF',ink:'#282134',muted:'#685E65',line:'#EADDD0',accent:'#4F35AF',onAccent:'#FFFFFF',radius:'21px'}}
]
type CropBox=[number,number,number,number]
type Sheet={sample:number,filter:number,box:CropBox}
type Doc={title:string,items:Sheet[]}
const found:CropBox=[12,9,12,9],filters=['원본','회색조','흑백']
const scan=(n:number):Sheet=>({sample:n,box:found,filter:0})
const initial:Doc[]=[{title:'4월의 전시',items:[scan(1),scan(2)]},{title:'인쇄 비용',items:[scan(0)]}]
const stages={home:'',shoot:'가상 촬영',crop:'테두리 조정',filter:'색상 보정',order:'페이지 정리',save:'문서 저장',archive:'문서 보관함',view:'문서 보기',leave:'작업 나가기'}
type Page=keyof typeof stages
function SheetView({item}:{item:Sheet}){
 const [l,t,r,b]=item.box
 return <div className="sn-sheet" style={{aspectRatio:`${100-l-r}/${(100-t-b)*1.28}`}}>
  <div className={'sn-target sn-f'+item.filter} style={{left:-(l*100)/(100-l-r)+'%',top:-(t*100)/(100-t-b)+'%',width:10000/(100-l-r)+'%',height:10000/(100-t-b)+'%'}}>
   <div className="sn-doc"><Paper n={item.sample}/></div></div>
 </div>
}
export default function App({variant:v,os}:{variant:number,os:'ios'|'android',slot:any}){
 const [page,go]=useState<Page>('home'),[sample,N]=useState(v===2?1:0),[auto,A]=useState(true)
 const [sheet,S]=useState<Sheet>(scan(0)),[items,I]=useState<Sheet[]>([]),[edit,E]=useState(-1)
 const [title,T]=useState(''),[archive,store]=useState<Doc[]>(initial),[id,D]=useState(0),[index,X]=useState(0)
 const [adding,B]=useState(false),[notice,H]=useState(false),[from,F]=useState<Page>('home')
 const canvas=useRef<HTMLDivElement>(null),[left,top,right,bottom]=sheet.box
 const current=archive[id]
 const home=()=>{H(false);go('home')}
 const cancel=()=>{I([]);E(-1);B(false);T('');home()}
 const take=(n=sample)=>{N(n);S({...scan(n),box:auto?found:[4,4,4,4]});E(-1);go('crop')}
 const shoot=(n=sample)=>{E(-1);N(n);go('shoot')}
 const start=()=>{B(false);if(v===0)take();else shoot()}
 const savePage=()=>{
  if(edit===-1){I([...items,sheet]);if(!title)T(templates[sheet.sample])}
  else I(items.map((s,k)=>k===edit?sheet:s))
  E(-1);B(true);go('order')
 }
 const view=(i:number,origin:Page)=>{F(origin);D(i);X(0);go('view')}
 const back=()=>{
  if(page==='view'){go(from);return}
  if(page==='shoot'){go(adding?'order':'home');return}
  if(page==='crop'){go(edit!==-1?'order':v===0&&!adding?'home':'shoot');return}
  const routes:Record<Page,Page>={home:'home',filter:'crop',order:'leave',save:'order',leave:'order',archive:'home',view:'archive',crop:'shoot',shoot:'home'}
  if(page==='archive')home();else go(routes[page])
 }
 const adjust=(e:PointerEvent<HTMLButtonElement>,x:number,y:number)=>{
  const rect=canvas.current!.getBoundingClientRect(),box=[...sheet.box] as CropBox
  const clamp=(k:number)=>Math.max(0,Math.min(28,Math.round(k*100)))
  const dx=(e.clientX-rect.left)/rect.width,dy=(e.clientY-rect.top)/rect.height
  box[x]=clamp(x?1-dx:dx);box[y]=clamp(y===3?1-dy:dy);S({...sheet,box})
 }
 const nudge=(k:number,value:number)=>{const box=[...sheet.box] as CropBox;box[k]=value;S({...sheet,box})}
 const switchAt=(i:number,j:number)=>{const arr=items.slice();[arr[i],arr[j]]=[arr[j],arr[i]];I(arr)}
 const save=()=>{store([{title:title.trim(),items},...archive]);I([]);T('');B(false);H(true);go('archive')}
 useAppNav({
   visible:page==='home'||page==='archive',home:['스캔','서류함','문서'][v],onHome:home,
   tabs:[
     ...(v===0?[]:[{label:'새 스캔',icon:'camera',go:()=>{H(false);start()}}]),
     {label:'문서함',icon:'folder',active:page==='archive',go:()=>go('archive')}
   ],
   search:{hint:'문서 제목, 페이지, 색상 보정',items:archive.map((doc,i)=>({
     title:doc.title,detail:doc.items.length+'페이지 · '+[...new Set(doc.items.map(s=>filters[s.filter]))].join(', '),
     keywords:doc.items.map(s=>templates[s.sample]).join(' '),go:()=>view(i,page)
   }))}
 })
 const tabs=<div className="sn-pick">{templates.map((x,j)=><button key={j} aria-pressed={sample===j} onClick={()=>N(j)}>{x.split(' ').at(-1)}</button>)}</div>
 const camera=<div className="sn-lens"><div className="sn-target">
  <div className="sn-doc"><Paper n={sample}/>{auto&&<i/>}</div>
 </div><span>가상 카메라</span><button aria-pressed={auto} onClick={()=>A(!auto)}><Crop size={15}/>{auto?'자동 감지':'직접 조정'}</button></div>
 const shutter=(qa:string)=><div className="sn-shot"><button className="sn-shutter" aria-label="촬영" data-qa={qa} onClick={()=>take()}><i/></button><small>셔터를 눌러 한 장 담기</small></div>
 const row=(doc:Doc,i:number)=><button key={i} className="sn-entry" onClick={()=>view(i,page)}>
  <div><SheetView item={doc.items[0]}/></div><span><b>{doc.title}</b><small>{doc.items.length}페이지　·　{filters[doc.items[0].filter]}</small></span><ChevronRight size={18}/></button>
 return <div className={'sn-app sn-v'+v} data-system={os}><div className="sn-body" key={page}>
 {page==='home'?<>
  <header><b><ScanLine size={22}/>{['초점','서류함','페이퍼백'][v]}</b><aside><button data-my-record="" onClick={()=>go('archive')}><FolderOpen size={18}/>보관함</button><MyEntry/></aside></header>
  {v===0?<>{camera}{tabs}{shutter('start')}</>:v===1?<><div className="sn-row"><h1>내 문서</h1><small>총 {archive.length}개</small></div>
   <div className="sn-folder"><Art v={1}/></div>
   <div className="sn-row"><h2>최근 보관한 문서</h2><button onClick={()=>go('archive')}>모두 보기<ChevronRight size={16}/></button></div>
   {archive.slice(0,2).map(row)}
   <footer><button className="sn-main" data-qa="start" onClick={start}><Plus size={20}/>새 문서 만들기</button></footer>
  </>:<>
   <div className="sn-collage"><Art v={2}/></div><h1>흩어진 종이를<br/>한 권으로 모아요</h1><p>여러 장을 담고 순서를 바꿔 보세요.</p>
   <h2>먼저 담을 종이</h2>{tabs}
   <footer><button className="sn-main" data-qa="start" onClick={start}>여러 장 담기<ArrowRight size={18}/></button></footer>
  </>}
 </>:<>
  <header className="sn-nav"><button data-qa="back" aria-label="이전 화면" onClick={back}><ArrowLeft size={22}/></button><b>{stages[page]}</b></header>
  {page==='shoot'&&<>{camera}{tabs}{shutter('shoot')}</>}
  {page==='crop'&&<>
   <p>모서리를 끌거나 아래 슬라이더로 범위를 맞춰요.</p>
   <div className="sn-area sn-target" ref={canvas}>
    <div className="sn-doc"><Paper n={sheet.sample}/></div>
    <div className="sn-edge" style={{left:left+'%',top:top+'%',right:right+'%',bottom:bottom+'%'}}>
     {[[0,1],[2,1],[0,3],[2,3]].map(([x,y],k)=><button key={k} aria-label={['왼쪽 위','오른쪽 위','왼쪽 아래','오른쪽 아래'][k]}
      onPointerDown={e=>e.currentTarget.setPointerCapture(e.pointerId)}
      onPointerMove={e=>{if(e.currentTarget.hasPointerCapture(e.pointerId))adjust(e,x,y)}}
      onKeyDown={e=>{const dx=e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0,dy=e.key==='ArrowDown'?1:e.key==='ArrowUp'?-1:0
       if(dx||dy){e.preventDefault();nudge(dx?x:y,Math.max(0,Math.min(28,dx?sheet.box[x]+dx*(x?-1:1):sheet.box[y]+dy*(y===1?1:-1))))}}}
      style={{left:x?'100%':'0',top:y===1?'0':'100%'}}><i/></button>)}
    </div>
   </div>
   <div className="sn-sliders">{['왼쪽','위','오른쪽','아래'].map((s,k)=><label key={s}>{s}<input type="range" min="0" max="28" value={sheet.box[k]} onChange={e=>nudge(k,+e.target.value)}/></label>)}</div>
   <footer><button className="sn-alt" data-qa="detect" onClick={()=>S({...sheet,box:found})}><RotateCcw size={16}/>자동 감지</button><button className="sn-main" data-qa="filter" onClick={()=>go('filter')}>영역 적용</button></footer>
  </>}
  {page==='filter'&&<>
   <div className="sn-preview"><SheetView item={sheet}/></div><h2>색상 필터</h2>
   <div className="sn-pick">{filters.map((f,i)=><button key={f} aria-pressed={sheet.filter===i} onClick={()=>S({...sheet,filter:i})}>{f}</button>)}</div>
   <footer><button className="sn-main" data-qa="keep" onClick={savePage}><Check size={19}/>{edit===-1?'페이지 추가':'수정 완료'}</button></footer>
  </>}
  {page==='order'&&<>
   <h1>총 {items.length}페이지</h1><p>종이를 눌러 영역과 색상을 바꿀 수 있어요.</p>
   {items.map((item,i)=><div className="sn-sort" key={i}>
    <button aria-label={(i+1)+'쪽 수정'} onClick={()=>{E(i);S(item);go('crop')}}><div><SheetView item={item}/></div><span>{i+1}쪽<small>{filters[item.filter]}</small></span></button>
    <button aria-label="위로" disabled={!i} onClick={()=>switchAt(i,i-1)}><ArrowUp size={17}/></button>
    <button aria-label="아래로" disabled={i===items.length-1} onClick={()=>switchAt(i,i+1)}><ArrowDown size={17}/></button>
    <button aria-label="제거" onClick={()=>I(items.filter((_,j)=>i!==j))}><Trash2 size={17}/></button>
   </div>)}
   <footer><button className="sn-alt" data-qa="add" onClick={()=>shoot((sample+1)%3)}><Plus size={17}/>한 장 더</button>
    <button className="sn-main" data-qa="name" disabled={!items.length} onClick={()=>go('save')}>이름 정하기</button></footer>
  </>}
  {page==='save'&&<>
   <div className="sn-preview sn-small"><SheetView item={items[0]}/></div>
   <label>문서 이름<input value={title} onChange={e=>T(e.target.value)} placeholder="이름을 적어 주세요"/></label>
   <p>총 {items.length}쪽을 이 화면의 보관함에 저장해요. 실제 카메라나 기기 파일에는 접근하지 않아요.</p>
   <footer><button className="sn-main" data-qa="save" disabled={!title.trim()} onClick={save}>보관함에 저장</button></footer>
  </>}
  {page==='archive'&&<>
   <div className="sn-row"><h1>{notice?'저장했어요':'내 문서'}</h1><small>{archive.length}개</small></div>
   {archive.map(row)}
   <FlowLink to="lockApp" label="문서 보안 · 앱 잠금"/>
   <footer><button data-qa="home" className="sn-main" onClick={home}>홈으로</button></footer>
  </>}
  {page==='view'&&<>
   <h2>{current.title}</h2><div className="sn-preview"><SheetView item={current.items[index]}/></div>
   <div className="sn-row"><button disabled={!index} onClick={()=>X(index-1)}>이전 쪽</button><b>{index+1} / {current.items.length}</b>
    <button data-qa="next" disabled={index===current.items.length-1} onClick={()=>X(index+1)}>다음 쪽</button></div>
   <p>{templates[current.items[index].sample]} · {filters[current.items[index].filter]}</p>
   <FlowLink to="teamLink" label="문서 초대 링크 관리" subject={current.title}/>
  </>}
  {page==='leave'&&<>
   <div className="sn-empty"><Files size={37}/><h1>정리를 그만할까요?</h1><p>저장하지 않은 {items.length}장이 사라져요.</p></div>
   <footer><button className="sn-alt" onClick={back}>계속 정리</button><button className="sn-main" onClick={cancel}>나가기</button></footer>
  </>}
 </>}
 </div></div>
}
