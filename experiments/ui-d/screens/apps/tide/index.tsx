import {FlowLink} from '../../account'
import {useContext} from "react"
import {MyEntry,FirstChoice} from '../../account'
import {useEffect,useRef,useState,type CSSProperties} from 'react'
import {ArrowLeft,ArrowRight,BookOpen,Bookmark,Camera,Check,ChevronLeft,ChevronRight,Home,Image as ImageIcon,MapPin,Moon,Palette,Plus,Search,Sun,Sunset,Undo2,Upload} from 'lucide-react'
import g0 from '../../assets/glass0.webp'
import g1 from '../../assets/glass1.webp'
import g2 from '../../assets/glass2.webp'
import g3 from '../../assets/glass3.webp'
import g5 from '../../assets/glass5.webp'
import {art,colors,Mark,WindowArt,type Piece} from './glass'
import './tide.css'
import {Shelf,useShelf} from './Shelf'

const common={font:'Pretendard, sans-serif',gap:'16px',duration:'280ms'}
const steps=['발견 등록','색별 조회','작품 고르기','유리 끼우기','빛 미리보기와 저장']
export const specs=[
  {id:'sj-tide-01',title:'빛을 주운 날',action:'오늘 찾은 유리 조각을 사진과 함께 기록',layout:'해변 사진과 수집 노트',nav:'아래의 아이콘 탭',
    theme:{...common,bg:'#f6faf7',surface:'#ffffff',ink:'#102e2a',muted:'#54726c',accent:'#11675b',onAccent:'#ffffff',line:'#dce8e2',radius:'18px'},steps},
  {id:'sj-tide-02',title:'색의 도감',action:'색을 선택해 비슷한 조각을 모아 보기',layout:'단면 사진과 색별 표본 색인',nav:'색조 선택과 아래쪽 도감 띠',
    theme:{...common,bg:'#fffcf3',surface:'#fffef9',ink:'#101d43',muted:'#526088',accent:'#1c3fb3',onAccent:'#ffffff',line:'#d9d8d7',radius:'8px'},steps:['색상 선택',...steps]},
  {id:'sj-tide-03',title:'햇살 공방',action:'모은 조각으로 나만의 스테인드글라스를 만들고 빛 비추기',layout:'빛에 반응하는 원형 창과 조광기',nav:'상단의 공방 탭과 작품 넘김',
    theme:{...common,bg:'#fff7ee',surface:'#fffefd',ink:'#402d28',muted:'#785f53',accent:'#422c24',onAccent:'#fff9ed',line:'#eadacd',radius:'25px'},steps:['빛 조절',...steps]},
]
const sample:Piece[]=[
 {name:'파도에 닳은 비취',color:0,date:'06.18',beach:'협재해변',note:'맑은 햇살 속에 작은 거품이 가득해요.',src:g0},
 {name:'한낮의 푸른 유리',color:1,date:'06.18',beach:'금능해변',note:'모래 위의 푸른 하늘.',src:g2},
 {name:'노을이 든 조각',color:4,date:'06.17',beach:'함덕해변',note:'해가 질 때 보이는 색을 찾았어요.',src:g3},
 {name:'모래 아래 진주',color:3,date:'06.16',beach:'곽지해변',note:'파도에 오래 닳은 동그란 모서리.',src:g1,crop:[.382,.718,3.1]},
 {name:'이끼 낀 여울',color:5,date:'06.13',beach:'월정리해변',note:'여름 풀잎을 닮은 조각.',src:g1,crop:[.712,.705,3.1]},
 {name:'작은 바다',color:2,date:'06.11',beach:'협재해변',note:'거품이 걷히고 드러난 옅은 하늘색.',src:g5,crop:[.52,.203,4.45]},
 {name:'파랑의 깊이',color:1,date:'06.08',beach:'이호테우해변',note:'해가 움직일 때마다 색이 달라져요.',src:g1,crop:[.486,.263,2.7]},
 {name:'그늘 아래의 옥빛',color:0,date:'06.05',beach:'금능해변',note:'모래와 함께 흘러온 작은 돌.',src:g1,crop:[.231,.398,3.1]},
]
const tabs=['발견','색 도감','공방','보관함']
const blank=()=>art[0].panels.map(()=>-1)
const n=(i:number)=>String(i).padStart(2,'0')
const today=()=>n(new Date().getMonth()+1)+'.'+n(new Date().getDate())
function Photo({item,close=false}:{item:Piece,close?:boolean}){
 if(!item.crop&&!close)return <img src={item.src} alt={item.name}/>
 const [x,y,k]=item.crop||[.53,.46,1.28]
 const d=100/k
 return <svg className="ti-crop" role="img" aria-label={item.name} viewBox={`${100*x-d/2} ${100*y-d/2} ${d} ${d}`} preserveAspectRatio="xMidYMid slice"><image href={item.src} width="100" height="100" preserveAspectRatio="xMidYMid slice"/></svg>
}
type Overlay='register'|'drawer'|'item'|'edit'|'done'
export default function App({variant:v,os}:{variant:number,os:'ios'|'android',slot:any}){
 const [pieces,store]=useState(sample)
 const [tab,setTab]=useState(v)
 const [stack,setStack]=useState<Overlay[]>([])
 const overlay=stack.at(-1)
 function panel(view:Overlay|null){
   setStack(old=>view?[...old,view]:[])
 }
 function back(){setStack(stack.slice(0,-1))}
 const [focus,setFocus]=useState(0)
 const [filter,select]=useState(1)
 const shelf=useShelf()
 const [work,swap]=useState(0)
 const [links,assign]=useState([blank(),blank()])
 const [scratch,replace]=useState(blank)
 const [section,highlight]=useState(3)
 const [lum,light]=useState(73)
 const firstChoice=useContext(FirstChoice)
 useEffect(()=>{if(firstChoice!=null){if(v===1)select(firstChoice);if(v===2)light(firstChoice)}},[firstChoice,v])
 const [src,setSrc]=useState(0)
 const [mine,upload]=useState('')
 const [newName,edit]=useState('')
 const [beach,setBeach]=useState('')
 const [note,memo]=useState('')
 const [hue,shade]=useState(0)
 const [error,report]=useState('')
 const ref=useRef<HTMLDivElement>(null)
 const drag=useRef(0)
 const t=specs[v].theme
 const theme=Object.fromEntries(Object.entries(t).map(([k,c])=>['--ti-'+k,c])) as CSSProperties
 const all=pieces.map((_,i)=>i).sort((a,b)=>(b<sample.length?-b:b+1)-(a<sample.length?-a:a+1))
 const main=pieces[all[0]],latest=pieces[focus],chosen=pieces[all.find(k=>pieces[k].color===filter)??0]
 const count=(k:number)=>pieces.filter(p=>p.color===k).length
 const ix=pieces.indexOf(chosen),template=art[work]
 const assigned=links[work].filter(i=>i!==-1).length
 const metadata=['발견 기록','색의 도감','햇살 공방']
 useEffect(()=>{ref.current?.scrollTo(0,0)},[tab,overlay])
 function go(k:number){
   if(k===3){if(overlay!=='drawer')drawer(-1);return}
   setTab(k);panel(null)
 }
 function drawer(c:number){if(c>=0)shelf.set({color:c,query:'',place:'',order:0});panel('drawer')}
 function add(){
   const initial=tab===1?pieces.indexOf(chosen):0
   const which=initial<sample.length?initial:sample.findIndex(s=>s.color===filter)
   edit('');setBeach('');memo('');upload('');report('');setSrc(which);shade(sample[which].color);panel('register')
 }
 async function local(file:File|undefined){
   if(!file)return
   report('')
   try{
     if(!/^image\/(jpeg|png|webp)$/i.test(file.type))throw Error()
     const bitmap=await createImageBitmap(file)
     const side=Math.min(bitmap.width,bitmap.height)
     const canvas=document.createElement('canvas')
     canvas.width=canvas.height=Math.min(900,side)
     canvas.getContext('2d')!.drawImage(bitmap,(bitmap.width-side)/2,(bitmap.height-side)/2,side,side,0,0,canvas.width,canvas.height)
     bitmap.close()
     upload(canvas.toDataURL('image/jpeg',.88))
     setSrc(-1)
   }catch{report('JPG, PNG, WebP 사진을 다시 선택해 주세요.')}
 }
 function save(){
   if(!beach.trim())return
   const photo=src<0?{src:mine}:sample[src]
   const piece={...photo,name:newName.trim()||colors[hue].name,date:today(),color:hue,beach:beach.trim(),note:note.trim()}
   store([...pieces,piece]);setFocus(pieces.length);select(hue);setStack(['item'])
 }
 function start(piece=-1){
   const updated=links[work].slice()
   const k=piece<0?3:[3,5,7,6,1,4][pieces[piece].color]
   if(piece>=0)updated[k]=piece
   highlight(k);replace(updated);panel('edit')
 }
 function fit(index:number){replace(scratch.map((x,k)=>k===section?index:x))}
 function commit(){assign(links.map((a,i)=>i===work?scratch:a));setTab(2);setStack(['done'])}
 const nav=<nav className="ti-tabs">{tabs.map((s,i)=>{
   const Icon=[Home,Palette,ImageIcon,Bookmark][i]
   return <button key={i} data-my-record={i===3?'':undefined} data-ti={'nav'+i} aria-pressed={(overlay==='drawer'?3:tab)===i} onClick={()=>go(i)}>
     {!v&&<Icon size={20} strokeWidth={(overlay==='drawer'?3:tab)===i?2.3:1.7}/>}{s}</button>
 })}{v===2&&<MyEntry style={{flex:'0 0 34px',minHeight:34}}/>}</nav>
 const selector=(selected:number,pick:(k:number)=>void)=><div className="ti-colors">{colors.map(({name,hex},k)=>
   <button key={k} aria-label={name} aria-pressed={selected===k} onClick={()=>pick(k)}>
    <i style={{backgroundColor:hex}}/>{selected===k&&<Check size={15} strokeWidth={2.5}/>}</button>)}</div>
 const stage=<div className="ti-light">
   <div className="ti-line"><span>{work?<Moon size={17}/>:<Sunset size={18}/>}{template.label}</span><b>빛 {lum}%</b></div>
   <input type="range" aria-label="빛의 세기" min="0" max="100" value={lum} onChange={e=>light(Number(e.target.value))} style={{'--power':lum+'%'} as CSSProperties}/>
 </div>
 const hero=<div className="ti-discover">
   <div className="ti-line ti-brand"><strong><Mark/>유리결</strong><span style={{display:'inline-flex',alignItems:'center',gap:11}}><button aria-label="조각 찾기" onClick={()=>drawer(-1)}><Search size={20}/></button>{v!==2&&<MyEntry/>}</span></div>
   <button className="ti-hero" onClick={()=>{setFocus(all[0]);panel('item')}} aria-label="발견한 조각 자세히 보기">
    <Photo item={main}/>
    <em><MapPin size={14}/>{main.beach}</em>
    <span>오늘의 발견 · {main.date}</span>
    <b>{main.name}</b>
   </button>
   <button className="ti-primary" data-qa={v===0?'start':undefined} data-ti="add" onClick={add}><Camera size={20}/>새 조각 기록하기</button>
   <button className="ti-entry" onClick={()=>go(2)}>
    <img src={template.src} alt=""/>
    <span><b>{template.title}</b><small>{assigned?assigned+'개 조각을 끼웠어요':'모은 유리로 창을 만들어 보세요'}</small></span>
    <ChevronRight size={20}/></button>
 </div>
 const atlas=<div className="ti-atlas">
   <div className="ti-line"><strong>색의 도감</strong><span style={{display:'inline-flex',alignItems:'center',gap:9}}>{n(ix+1)} <i>/</i> {n(pieces.length)}{v!==2&&<MyEntry/>}</span></div>
   <button className="ti-sample" aria-label="조각 자세히 보기" onClick={()=>{setFocus(ix);panel('item')}}><Photo item={chosen} close/></button>
   <div className="ti-line ti-blue"><strong>{colors[filter].name}</strong><button aria-label="새 조각 기록하기" data-ti="add" onClick={add}><Plus size={23}/></button></div>
   <small><MapPin size={14}/>{chosen.beach} · {chosen.date}</small>
   <div className="ti-pick">
    <div className="ti-line"><b>다른 색 찾기</b><span>{colors[filter].hex.toUpperCase()}</span></div>
    {selector(filter,select)}
   </div>
   <button className="ti-all" data-qa={v===1?'start':undefined} data-ti="filter" onClick={()=>drawer(filter)}>{colors[filter].name} {count(filter)}개 모아 보기<ArrowRight size={18}/></button>
 </div>
 const craft=<div className={'ti-craft'+(work?' ti-night':'')}>
   {v!==2&&<div style={{display:'flex',justifyContent:'flex-end'}}><MyEntry/></div>}<div className="ti-soap"><small>나의 {work?'두':'첫'} 번째 창</small><strong>{template.title}</strong></div>
   <div className="ti-suncatcher" onTouchStart={e=>drag.current=e.touches[0].clientX} onTouchEnd={e=>{if(Math.abs(drag.current-e.changedTouches[0].clientX)>38)swap(1-work)}}>
    <button className="ti-prev" aria-label="이전 작품" onClick={()=>swap(1-work)}><ChevronLeft/></button>
    <WindowArt work={work} pieces={pieces} links={links[work]} brightness={lum}/>
    <button className="ti-next" aria-label="다음 작품" onClick={()=>swap(1-work)}><ChevronRight/></button>
   </div>
   <div className="ti-pages">{[0,1].map(i=><button key={i} aria-pressed={work===i} onClick={()=>swap(i)} aria-label={art[i].title}/>)}</div>
   {stage}
   <button className="ti-primary" data-qa={v===2?'start':undefined} data-ti="edit" onClick={()=>start()}>{assigned?'작품 수정하기':'내 유리로 만들기'} <ArrowRight size={18}/></button>
 </div>
 return <div ref={ref} className={'ti-root ti-v'+v} data-os={os} style={theme}>
   {!overlay?<div className={'ti-home ti-tab'+tab} aria-label={metadata[tab]}>{[hero,atlas,craft][tab]}{nav}</div>:
   <div className={overlay==='drawer'?'ti-sub ti-shelf':'ti-sub'}>
    <div className="ti-heading"><button data-qa="back" aria-label="뒤로" onClick={back}><ArrowLeft size={22}/></button>
     <strong>{({register:'새 조각 기록',drawer:'나의 보관함',item:'조각 이야기',edit:'유리 끼우기',done:'작품 저장 완료'})[overlay]}</strong>
     {overlay==='drawer'&&<button aria-label="기록 추가" onClick={add}><Plus size={22}/></button>}
     {overlay==='edit'&&<button onClick={()=>replace(links[work].slice())} aria-label="변경 되돌리기"><Undo2 size={19}/></button>}
    </div>
    {overlay==='register'?<>
      <div className="ti-upload">{src<0?<img src={mine} alt="선택한 내 사진"/>:<Photo item={sample[src]}/>}
       <label><Upload size={16}/>사진 불러오기<input aria-label="사진 불러오기" type="file" accept="image/jpeg,image/webp,image/png" onChange={e=>local(e.target.files?.[0])}/></label>
      </div>
      {error&&<small role="alert">{error}</small>}
      <small>내 사진이나 아래 체험용 사진을 골라 주세요.</small>
      <div className="ti-gallery">{sample.slice(0,6).map((s,k)=><button key={k} aria-label={s.name} aria-pressed={src===k} onClick={()=>{setSrc(k);shade(s.color)}}><Photo item={s}/></button>)}</div>
      <label className="ti-label">발견한 해변<input placeholder="해변 이름" value={beach} onChange={e=>setBeach(e.target.value)}/></label>
      <label className="ti-label">조각 이름<input placeholder={colors[hue].name} value={newName} onChange={e=>edit(e.target.value)}/></label>
      <b>유리 색 · {colors[hue].name}</b>{selector(hue,shade)}
      <label className="ti-label">메모<input value={note} placeholder="선택 사항" onChange={e=>memo(e.target.value)}/></label>
      <button className="ti-primary" data-ti="save" disabled={!beach.trim()} onClick={save}><Check size={18}/>조각 저장</button>
    </>:overlay==='drawer'?<>
      <Shelf pieces={pieces} all={all} shelf={shelf} selector={selector} photo={p=><Photo item={p}/>} open={i=>{setFocus(i);panel('item')}}/>{nav}
    </>:overlay==='item'?<>
      <div className="ti-detail"><Photo item={latest}/></div>
      <small><MapPin size={15}/>{latest.beach} · {latest.date}</small>
      <h2>{latest.name}</h2>{latest.note&&<p>{latest.note}</p>}
      <button className="ti-open" onClick={()=>drawer(latest.color)}><i style={{background:colors[latest.color].hex}}/>{colors[latest.color].name} 모두 보기<ChevronRight size={18}/></button>
      <FlowLink to="compose" label="발견 이야기 쓰기" subject={latest.beach+' · '+latest.name}/>
      <button className="ti-primary" data-ti="reuse" onClick={()=>start(focus)}>이 조각으로 만들기<ArrowRight size={18}/></button>
    </>:overlay==='edit'?<>
      <div className="ti-working"><WindowArt work={work} brightness={lum} pieces={pieces} links={scratch} selected={section} onSelect={highlight}/></div>
      <div className="ti-line ti-section">
       <button aria-label="이전 부분" onClick={()=>highlight((section+7)%8)}><ChevronLeft/></button><b>{template.panels[section].name} · {section+1} / 8</b>
       <button aria-label="다음 부분" onClick={()=>highlight((section+1)%8)}><ChevronRight/></button>
      </div>
      <div className="ti-line ti-legend"><span>끼울 유리 선택</span><button onClick={()=>fit(-1)}>원래 색</button></div>
      <div className="ti-options">{all.map(k=><button key={k} aria-label={pieces[k].name} data-ti="glass" aria-pressed={scratch[section]===k} onClick={()=>fit(k)}>
       <Photo item={pieces[k]}/>{scratch[section]===k&&<i><Check size={15}/></i>}</button>)}</div>
      <div className="ti-explain">{scratch[section]===-1?'작품에서 바꿀 부분을 누른 뒤 유리를 골라 주세요.':pieces[scratch[section]].name}</div>
      <button className="ti-primary" data-ti="commit" onClick={commit}><Check size={17}/>작품 저장</button>
    </>:<>
     <div className="ti-working"><WindowArt work={work} brightness={lum} pieces={pieces} links={links[work]}/></div>
     <h2>{template.title}</h2><small>조각을 끼운 곳 {assigned} / 8</small>{stage}
     <FlowLink to="date" label="유리 공방 방문 예약" subject="유리 공방"/>
     <button className="ti-primary" onClick={()=>panel(null)}>공방으로</button>
    </>}
   </div>}
 </div>
}
