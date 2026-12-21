import {FlowLink} from '../../account'
import {useAppNav} from '../../AppNav'
import {useEffect,useState,useRef} from 'react'
import {ArrowLeft,ArrowRight,AudioLines,Bird,Check,ChevronRight,Feather,MapPin,Notebook,Pause,Play} from 'lucide-react'
import {MyEntry} from '../../account'
import {Art,pins,Portrait,Sound,Terrain} from './Art'
import './lens.css'
export {Art}
const base={font:'Pretendard, sans-serif',gap:'14px',duration:'200ms'},steps=['소리와 깃털 탐색','관찰 기록 작성','내 도감','메모 수정과 삭제']
export const specs=[
 {id:'sj-lens-01',title:'한 장의 새',action:'대표 깃털로 새 찾기',layout:'야생화 도감풍의 관찰 카드',nav:'깃털 색 선택',steps:['깃털 카드',...steps],theme:{...base,bg:'#F8F5E8',ink:'#27391F',surface:'#FFFDF5',muted:'#627056',line:'#DDDCC5',accent:'#264B32',onAccent:'#FFFFFF',radius:'14px'}},
 {id:'sj-lens-02',title:'숲의 소리',action:'닮은 울음으로 찾기',layout:'원형 청음판과 소리 목록',nav:'소리별 탐색',steps:['청음판',...steps],theme:{...base,bg:'#102A2D',ink:'#FAFFF9',surface:'#1C3A3C',muted:'#B8CEC7',line:'#304F50',accent:'#9EF3BB',onAccent:'#123624',radius:'22px'}},
 {id:'sj-lens-03',title:'산책자의 지도',action:'서식 장소에서 조류 선택',layout:'등고선 지도와 새 위치 표식',nav:'지도 핀과 상세 시트',steps:['관찰 지도',...steps],theme:{...base,bg:'#F5F1E0',ink:'#232E35',surface:'#FFFEF5',muted:'#586462',line:'#DADCCB',accent:'#A83820',onAccent:'#FFFFFF',radius:'19px'}}
]
const birds=[
 {name:'노랑빛솔새',place:'솔숲',hue:'노랑',color:'#FFCB4F',cry:'삐삐, 삐리리',hint:'짙은 머리 아래의 샛노란 가슴과 날개에 그어진 한 줄의 흰 띠를 찾아보세요.',notes:[1090,1090,1530,1820,1440]},
 {name:'산호깃새',place:'참나무숲',hue:'주황',color:'#FF8346',cry:'호로록, 호록',hint:'머리 뒤로 살짝 솟은 깃과 산호빛 배가 눈에 띄어요. 길게 이어지는 낮은 울음을 들어보세요.',notes:[1470,1210,940,1150,850]},
 {name:'푸른꼬리새',place:'개울가',hue:'파랑',color:'#4ABBDF',cry:'찌익, 찌익',hint:'물빛과 닮은 옆구리, 길고 뾰족한 부리가 특징이에요. 물가의 낮은 나뭇가지에 앉아 있어요.',notes:[1800,1180,1800,1180]}
]
type Entry={i:number,count:number,place:string,note:string}
const labels={home:'',bird:'관찰 카드',note:'관찰 기록',book:'내 도감',remove:'기록 지우기'}
type Page=keyof typeof labels
export default function App({variant:v,os}:{variant:number,os:'ios'|'android',slot:any}){
 const [page,go]=useState<Page>('home'),[i,I]=useState(v===1?1:0),[entries,store]=useState<Entry[]>([])
 const [draft,S]=useState<Entry>({i:0,count:1,place:'',note:''}),[idx,J]=useState(-1)
 const [live,H]=useState(-1),audio=useRef<AudioContext|null>(null),timer=useRef<number>(0)
 const stop=()=>{clearTimeout(timer.current);void audio.current?.close();audio.current=null;H(-1)}
 useEffect(()=>()=>{clearTimeout(timer.current);void audio.current?.close()},[])
 const sound=(k:number)=>{
  stop();I(k);if(live===k)return
  H(k);timer.current=window.setTimeout(stop,1450)
  if(!window.AudioContext)return
  const a=audio.current=new AudioContext()
  birds[k].notes.forEach((f,n)=>{
   const t=a.currentTime+n*.215+(n>1?.14:0),osc=a.createOscillator(),g=a.createGain()
   osc.frequency.setValueAtTime(f,t);osc.frequency.exponentialRampToValueAtTime(f*(k===1?.78:1.19),t+.15)
   g.gain.setValueAtTime(.001,t);g.gain.linearRampToValueAtTime(.045,t+.03);g.gain.exponentialRampToValueAtTime(.001,t+.18)
   osc.connect(g);g.connect(a.destination);osc.start(t);osc.stop(t+.2)
  })
 }
 const goto=(p:Page)=>{stop();go(p)}
 const bird=birds[i],seen=new Set(entries.map(x=>x.i))
 const choose=(k:number)=>{stop();I(k)}
 const write=(k=-1)=>{J(k);S(k>=0?entries[k]:{i,count:1,place:bird.place,note:''});goto('note')}
 const back=()=>goto(page==='remove'?'note':page==='note'?(idx<0?'bird':'book'):'home')
 useAppNav({
   visible:page==='home'||page==='book',home:['산새','울음소리','탐조'][v],onHome:()=>goto('home'),
   tabs:[
     {label:'관찰 카드',icon:'book',go:()=>goto('bird')},
     {label:'내 기록',icon:'bookmark',active:page==='book',go:()=>goto('book')}
   ],
   search:{hint:'새 이름, 깃털색, 울음소리, 장소',items:[
     ...birds.map((b,k)=>({preview:()=><Portrait i={k}/>,title:b.name,detail:b.hue+' · '+b.place+' · '+b.cry,keywords:b.hint,go:()=>{I(k);goto('bird')}})),
     ...entries.map((e,k)=>({title:birds[e.i].name+' · '+e.place,detail:'관찰 '+e.count+'마리 · '+e.note,go:()=>{I(e.i);write(k)}}))
   ]}
 })
 const colors=<div className="brd-colors">{birds.map((x,k)=><button key={k} onClick={()=>choose(k)} aria-pressed={i===k}><i style={{background:x.color}}/>{x.hue}</button>)}</div>
 const intro=<div className="brd-row"><h1>{bird.name}</h1><small><MapPin size={14}/> {bird.place}</small></div>
 const chirp=(k:number)=><button className="brd-chirp" aria-label={birds[k].cry+' 소리'} aria-pressed={live===k} onClick={()=>sound(k)}>{live===k?<Pause size={17}/>:<Play size={17}/>} {birds[k].cry}</button>
 return <div className={'brd-app brd-v'+v} data-system={os}><div className="brd-body" key={page}>
 {page==='home'?<>
  <header><b><Bird size={24}/>{['산새일기','EARLY BIRD','탐조 산책'][v]}</b><aside><button data-my-record="" onClick={()=>goto('book')}><Notebook size={16}/>내 도감 {seen.size}/3</button><MyEntry/></aside></header>
  {v===0?<><div className="brd-mainart"><Portrait i={i}/><span>PLATE　0{i+1}</span></div>
   {intro}<p>{bird.hint}</p><div className="brd-row"><b>깃털 색으로 찾기</b><Feather size={18}/></div>{colors}</>:v===1?<>
   <h1>어떤 소리를 들었나요?</h1>
   <div className="brd-sound"><Sound i={i} live={live===i}/></div>
   {birds.map((x,k)=><section className={'brd-sample'+(k===i?' brd-on':'')} key={k}>{chirp(k)}<button onClick={()=>choose(k)}>{x.place} <AudioLines size={18}/></button></section>)}
  </>:<>
   <div className="brd-map"><Terrain/>{pins.map(([x,y],k)=><button key={k} style={{left:x/3.2+'%',top:y/2.6+'%'}} aria-pressed={i===k} onClick={()=>choose(k)}><i><Portrait i={k}/></i><b>{birds[k].place}</b></button>)}</div>
   {intro}<p>{bird.hint}</p><div className="brd-row"><b>{bird.hue} 깃털</b>{chirp(i)}</div>
  </>}
  <small className="brd-info">창작한 새와 울음으로 만나는 가상 도감</small>
  <footer><button data-qa="start" className="brd-main" onClick={()=>goto('bird')}>{v===1?bird.name+' 살펴보기':'관찰 카드 열기'}<ArrowRight size={18}/></button></footer>
 </>:<>
  <header className="brd-nav"><button data-qa="back" onClick={back} aria-label="이전 화면"><ArrowLeft size={21}/></button><b>{labels[page]}</b></header>
  {page==='bird'&&<>
   <div className="brd-image"><Portrait i={i}/></div>{intro}<p>{bird.hint}</p>
   {colors}<div className="brd-row"><b>울음소리</b>{chirp(i)}</div>
   <div className="brd-pick">{birds.map((b,k)=><button key={k} aria-pressed={k===i} onClick={()=>choose(k)}>{b.place}</button>)}</div>
   <FlowLink to="routeType" label="관찰 장소 길찾기" subject={bird.place}/>
   <footer><button className="brd-main" data-qa="write" onClick={()=>write()}>관찰 기록 남기기</button></footer>
  </>}
  {page==='note'&&<>
   <h1>{birds[draft.i].name}</h1>
   <div className="brd-counter"><button aria-label="줄이기" disabled={draft.count===1} onClick={()=>S({...draft,count:draft.count-1})}>−</button><strong>{draft.count}마리</strong><button aria-label="늘리기" onClick={()=>S({...draft,count:draft.count+1})}>＋</button></div>
   <label>관찰 장소<input value={draft.place} onChange={e=>S({...draft,place:e.target.value})}/></label>
   <label>메모<input value={draft.note} onChange={e=>S({...draft,note:e.target.value})} placeholder="날갯짓, 먹이, 주변 풍경"/></label>
   <footer>{idx>=0&&<button className="brd-alt" data-qa="remove" onClick={()=>goto('remove')}>삭제</button>}<button className="brd-main" data-qa="save" disabled={!draft.place.trim()} onClick={()=>{store(idx<0?[draft,...entries]:entries.map((x,k)=>k===idx?draft:x));goto('book')}}>도감에 저장</button></footer>
  </>}
  {page==='book'&&<>
   <h1>발견한 새 {seen.size} / 3</h1><div className="brd-grid">{birds.map((b,k)=><button key={k} onClick={()=>{choose(k);goto('bird')}}><i style={{filter:seen.has(k)?'none':'grayscale(1)'}}><Portrait i={k}/></i>{b.name}{seen.has(k)&&<Check size={14}/>}</button>)}</div>
   <FlowLink to="savedPlaces" label="저장한 탐조 장소" subject="탐조 장소"/>
   <h2>관찰 기록</h2>
   {!entries.length&&<p>새를 골라 기록을 남기면 이곳에 모여요.</p>}
   {entries.map((x,k)=><button className="brd-entry" onClick={()=>write(k)} key={k}><span><b>{birds[x.i].name} · {x.count}마리</b><small>{x.place}　{x.note}</small></span><ChevronRight size={18}/></button>)}
   <footer><button className="brd-main" data-qa="home" onClick={()=>goto('home')}>홈으로</button></footer>
  </>}
  {page==='remove'&&<><h1>기록을 지울까요?</h1><p>{birds[draft.i].name} · {draft.place}</p><footer><button className="brd-alt" onClick={back}>유지하기</button><button className="brd-main" data-qa="delete" onClick={()=>{store(entries.filter((_,k)=>k!==idx));goto('book')}}>지우기</button></footer></>}
 </>}
 </div></div>
}
