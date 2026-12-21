import {FlowLink} from '../../account'
import {useAppNav} from '../../AppNav'
import {useEffect,useRef,useState} from 'react'
import type {CSSProperties} from 'react'
import {ArrowLeft,ArrowRight,ArrowUpRight,AudioLines,BookOpen,Bookmark,Check,ChevronLeft,ChevronRight,Disc3,Headphones,LibraryBig,ListMusic,Pause,Pencil,Play,Plus,SkipBack,SkipForward,X} from 'lucide-react'
import {MyEntry} from '../../account'
import './record.css'
const font='Pretendard, sans-serif'
const palette=[
 {bg:'#F2E5C9',surface:'#FFF7E5',ink:'#2A211B',muted:'#746050',accent:'#A93716',onAccent:'#FFFFFF',line:'#CCBCA4',radius:'14px',font,gap:'16px',duration:'210ms'},
 {bg:'#FCFBF9',surface:'#FFFFFF',ink:'#1E2028',muted:'#64646A',accent:'#2546C6',onAccent:'#FFFFFF',line:'#E4E2E0',radius:'10px',font,gap:'15px',duration:'170ms'},
 {bg:'#141321',surface:'#232139',ink:'#FAF8FF',muted:'#C3BCD5',accent:'#E3B6FB',onAccent:'#2B173A',line:'#3B3755',radius:'20px',font,gap:'17px',duration:'280ms'}]
export const specs=[
 {id:'sj-vinyl-01',title:'턴테이블',action:'플레이어에서 음반을 넘기며 미리 듣기',layout:'회전하는 레코드와 금속 톤암, 재생 조작부',nav:'좌우 넘기기와 수록곡 목록',theme:palette[0],steps:['턴테이블','음반 변경','수록곡 선택','감상 메모','컬렉션']},
 {id:'sj-vinyl-02',title:'커버 숍',action:'장르별로 표지를 훑고 음반 고르기',layout:'아트워크와 아티스트를 모은 2열 음반 매대',nav:'장르 분류와 우측 상단 컬렉션',theme:palette[1],steps:['음반 매대','장르 탐색','수록곡 선택','감상 기록','컬렉션']},
 {id:'sj-vinyl-03',title:'밤의 파형',action:'파형에서 마음에 드는 순간 기록하기',layout:'소리의 흐름과 최근 감상평을 담은 야간 일지',nav:'최근 감상평과 음반 선택 창',theme:palette[2],steps:['오늘의 트랙','음반 선택','수록곡 고르기','짧은 감상평','보관한 기록']}]
const records=[
 {title:'Poolside',artist:'Slow Pier',genre:'재즈',songs:['Blue Hour','After a Dive','여름의 끝'],color:'#E14F22'},
 {title:'Lunar Tide',artist:'Mirae Club',genre:'일렉트로닉',songs:['First Orbit','밤의 조수','Field Notes'],color:'#193FBD'},
 {title:'An Orange Day',artist:'Fella June',genre:'소울',songs:['Small Talk','Lemon Soda','오렌지 빛'],color:'#EEB832'},
 {title:'Still Green',artist:'모과나무',genre:'재즈',songs:['새벽 여섯 시','Two Leaves','Rooftop'],color:'#224F38'},
 {title:'Velour',artist:'Faint Signs',genre:'소울',songs:['Needle Drop','윤슬','Stay Soft'],color:'#AB8CE9'},
 {title:'Current',artist:'Kite Avenue',genre:'일렉트로닉',songs:['Line 02','환승','Light Moves'],color:'#EF642F'}
]
const genres=['전체','재즈','소울','일렉트로닉']
type Page='home'|'browse'|'songs'|'memo'|'library'|'read'
type Entry={album:number,song:number,text:string}
type Props={variant:number,os:'ios'|'android',slot:any}
function Cover({i}:{i:number}){
 const a=records[i]
 return <svg className="vn-art" viewBox="0 0 180 180" aria-hidden>
   <rect width="180" height="180" fill={a.color}/>
   {i===0&&<>
     <path d="M0 80H180V180H0Z" fill="#8FCBD6"/>
     <path d="M0 113L180 82V108L0 141ZM0 158L180 124V132L0 166Z" fill="#2379AA"/>
     <path d="M0 80H180V86H0Z" fill="#FCEDC5"/>
     <circle cx="139" cy="56" r="17" fill="#FFE480"/>
     <path d="M-2 102L106 118V124L0 116ZM40 108L37 153H32L31 108Z" fill="#F4E7BA"/>
     <text x="10" y="44" fontSize="40" fontStyle="italic" fontWeight="700" fontFamily="Georgia" fill="#FFEFCD" letterSpacing="-3">Poolside</text>
     <text x="12" y="61" fill="#FCEFD7" fontSize="9" letterSpacing="3">SLOW PIER</text>
   </>}
   {i===1&&<>
     <circle cx="100" cy="79" r="46" fill="#E9F19E"/>
     {Array.from({length:18},(_,k)=><path key={k} d={'M0 '+(117+k*4)+' Q38 '+(55+k*5)+' 96 '+(105+k*4)+'T180 '+(74+k*6)+'V180H0Z'} stroke="#B8D9FF" strokeWidth=".95" fill="#1530A4"/>)}
     <text x="9" y="21" fill="white" fontSize="13" fontWeight="700" letterSpacing="1.5">LUNAR TIDE</text>
     <text x="138" y="19" fill="white" fontSize="6">MIRAЕ CLUB</text>
   </>}
   {i===2&&<>
     <rect x="12" y="12" width="156" height="156" rx="78" fill="#F3E4BD"/>
     <circle cx="78" cy="91" r="48" fill="#E05C24"/>
     <circle cx="78" cy="91" r="39" fill="#EF8431" stroke="#F9CF72" strokeWidth="3"/>
     {Array.from({length:9},(_,k)=><path key={k} d="M78 91V51" transform={'rotate('+k*40+' 78 91)'} stroke="#F9CF72" strokeWidth="2"/>)}
     <path d="M83 39Q133 18 138 66Q102 62 83 39" fill="#39604A"/>
     <text x="24" y="152" fill="#2F2317" fontFamily="Georgia" fontWeight="700" fontSize="20" transform="rotate(-18 24 152)">An Orange Day</text>
   </>}
   {i===3&&<>
     {Array.from({length:14},(_,k)=><path key={k} transform={'rotate('+k*25.714+' 90 90)'} d="M90 90C40 70 86 13 90 6Q115 48 90 90" fill={k%2?'#8DA84D':'#CCE383'} opacity=".87"/>)}
     <circle cx="90" cy="90" r="24" fill="#E46038"/>
     <text x="90" textAnchor="middle" y="94" fill="white" fontSize="19" fontStyle="italic" fontFamily="Georgia" fontWeight="700">Still Green</text>
   </>}
   {i===4&&<>
     {Array.from({length:9},(_,k)=><ellipse key={k} cx={52+9*k} cy={86+Math.sin(k)*9} rx="29" ry="65" transform={'rotate(28 '+(52+9*k)+' 86)'} fill={k%2?'#2F1254':'#FFACAB'}/>)}
     <text x="10" y="165" fill="#FFF9F1" fontSize="45" fontFamily="Georgia" fontStyle="italic">Velour</text>
   </>}
   {i===5&&<>
     <rect x="0" y="0" width="180" height="180" fill="#222320"/>
     {Array.from({length:10},(_,k)=><rect key={k} x={15*k-55} y="0" width="7" height="245" transform="rotate(-37 90 90)" fill={k%2?'#E84B22':'#CDDBCE'}/>)}
     <text x="73" y="31" fontSize="21" fill="white" fontWeight="900">CURRENT</text>
   </>}
 </svg>
}
function Disc({i,playing}:{i:number,playing:boolean}){
 return <span className={'vn-disc'+(playing?' vn-spinning':'')}><Cover i={i}/><i/></span>
}
function Tonearm(){
 return <svg className="vn-arm" viewBox="0 0 100 250" fill="none" aria-hidden>
  <path d="M65 28V152L25 202" stroke="#231D18" strokeWidth="15"/>
  <path d="M65 28V152L25 202" stroke="#B6AEA0" strokeWidth="9"/>
  <path d="M62 28V151L22 201" stroke="#FFF9F3" strokeWidth="2.5"/>
  <circle cx="65" cy="33" r="27" fill="#24211F"/><circle cx="65" cy="33" r="21" fill="#98958D"/><circle cx="65" cy="33" r="16" fill="#484646"/><circle cx="65" cy="33" r="6" fill="#DBD4C7"/>
  <g transform="rotate(35 25 202)"><rect x="14" y="183" width="22" height="42" rx="4" fill="#242320"/><rect x="16" y="216" width="18" height="13" fill="#CC4C2E"/></g>
 </svg>
}
// A short, locally synthesized motif per track. Audio never starts until the play control is tapped.
function audition(index:number){
 const ctx=new AudioContext()
 const master=ctx.createGain()
 master.gain.value=.075;master.connect(ctx.destination)
 const notes=[[0,4,7,11,14],[0,3,7,10,14],[0,5,7,9,12]][index%3]
 const base=196*2**((index%7)/12)
 for(let i=0;i<24;i++){
   const start=ctx.currentTime+.04+i*.5
   const frequencies=[base*2**(notes[(i+i%3+index)%5]/12)]
   if(i%4===0)frequencies.push(base*(i%8===0?.5:.375))
   frequencies.forEach((hz,j)=>{
     const osc=ctx.createOscillator(),amp=ctx.createGain()
     osc.type=j===0?'sine':'triangle';osc.frequency.value=hz
     amp.gain.setValueAtTime(0,start);amp.gain.linearRampToValueAtTime(j?.32:.8,start+.036)
     amp.gain.exponentialRampToValueAtTime(.001,start+(j?1.8:.75))
     osc.connect(amp).connect(master);osc.start(start);osc.stop(start+1.9)
   })
 }
 void ctx.resume()
 return ctx
}
export default function RecordRoom({variant:v}:Props){
 const [p,nav]=useState<Page>('home'),[stack,savePages]=useState<Page[]>([])
 const [album,pick]=useState(v===2?4:0),[song,track]=useState(0),[genre,filter]=useState(0)
 const [notes,setNotes]=useState<Entry[]>([{album:1,song:1,text:'물결처럼 밀려오는 낮은 소리가 좋았다.'},{album:3,song:0,text:'첫 빛이 스미는 아침에 다시 꺼낼 곡.'}])
 const [input,type]=useState(''),[warning,warn]=useState(false)
 const [playing,play]=useState(false),[error,alert]=useState(false)
 const audio=useRef<AudioContext|null>(null),timer=useRef(0)
 const r=records[album],title=r.songs[song]
 const selected=notes.find(n=>n.album===album&&n.song===song)
 function stop(){
   window.clearTimeout(timer.current)
   if(audio.current){void audio.current.close();audio.current=null}
   play(false)
 }
 useEffect(()=>()=>{window.clearTimeout(timer.current);void audio.current?.close()},[])
 function toggle(){
   if(playing){stop();return}
   try{audio.current=audition(album*3+song);play(true);alert(false);timer.current=window.setTimeout(stop,12400)}catch{alert(true)}
 }
 function go(next:Page){stop();savePages(xs=>xs.concat(p));nav(next);if(next==='memo')type(selected?.text??'')}
 function back(){stop();nav(stack.at(-1)??'home');savePages(xs=>xs.slice(0,-1));warn(false)}
 function close(){stop();savePages([]);nav('home')}
 function flip(d:number){stop();pick((album+6+d)%6);track(0)}
 function open(n:Entry){pick(n.album);track(n.song);go('read')}
 function save(){
   if(!input.trim())return
   setNotes([{album,song,text:input.trim()},...notes.filter(n=>n!==selected)])
   savePages(['home','library']);nav('read')
 }
 const theme=Object.fromEntries(Object.entries(palette[v]).map(([k,val])=>['--vn-'+k,val])) as CSSProperties
 function destination(dest:'library'|'browse'|'songs'){
   stop();savePages(['home']);nav(dest)
 }
 useAppNav({
   visible:p==='home'||p==='library'||p==='browse',
   home:['턴테이블','음반','오늘의 곡'][v],onHome:close,
   tabs:[
     v===1?{label:'수록곡',icon:'music',go:()=>destination('songs')}:{label:'음반 가게',icon:'disc',active:p==='browse',go:()=>destination('browse')},
     {label:'감상 모음',icon:'book',active:p==='library',go:()=>destination('library')}
   ],
   search:{hint:'곡, 가수, 음반, 감상',items:[
     ...records.flatMap((r,i)=>r.songs.map((title,j)=>({
       preview:()=><Cover i={i}/>,title,detail:r.artist+' · '+r.title,keywords:r.genre,go:()=>{pick(i);track(j);go('songs')}
     }))),
     ...notes.map(n=>({title:records[n.album].songs[n.song]+' 감상',detail:n.text,go:()=>open(n)}))
   ]}
 })
 const top=<div className="vn-top">
   <b><Disc3 size={24}/>{['소리 서랍','레코드 숍','밤의 파형'][v]}</b>
   <button data-my-record onClick={()=>go('library')} aria-label="내 컬렉션"><Bookmark size={18}/>컬렉션</button><MyEntry/>
 </div>
 const listen=<button className="vn-listen" aria-label={playing?'멈추기':'미리 듣기'} onClick={toggle}>{playing?<Pause fill="currentColor" size={19}/>:<Play size={19} fill="currentColor"/>}</button>
 const controls=<div className="vn-player">
   <button aria-label="이전 음반" onClick={()=>flip(-1)}><SkipBack size={20} fill="currentColor"/></button>{listen}
   <button aria-label="다음 음반" onClick={()=>flip(1)}><SkipForward size={20} fill="currentColor"/></button>
 </div>
 const turntable=<div className="vn-scroll vn-turn">
   <div className="vn-strip"><span>STEREO</span><b>33 ⅓ RPM</b><span>0{album+1} / 06</span></div>
   <button className="vn-platter" data-qa="start" onClick={()=>go('songs')} aria-label="수록곡 보기"><Disc i={album} playing={playing}/><Tonearm/></button>
   <h1>{r.title}</h1><p>{r.artist} · {r.genre}</p>
   <button className="vn-now" onClick={()=>go('songs')}><ListMusic size={17}/>0{song+1}　{title}<ChevronRight size={16}/></button>
   {controls}<small className="vn-demo">직접 만든 12초 미리 듣기</small>
   <div className="vn-both"><button className="vn-alt" onClick={()=>go('browse')}><LibraryBig size={18}/>음반 탐색</button>
   <button className="vn-main" onClick={()=>go('memo')}><Pencil size={17}/>감상 쓰기</button></div>
 </div>
 const browse=<div className="vn-scroll vn-pad">
   <h1>음반 둘러보기</h1>
   <div className="vn-filters">{genres.map((g,i)=><button key={g} aria-pressed={i===genre} onClick={()=>filter(i)}>{g}</button>)}</div>
   <div className="vn-crate">{records.map((a,i)=>!genre||genres[genre]===a.genre?<button key={i} data-qa={i===0?'start':undefined} onClick={()=>{pick(i);track(0);go('songs')}}>
     <Cover i={i}/><b>{a.title}</b><span>{a.artist}</span>
   </button>:null)}</div>
 </div>
 const rows=notes.map(n=><button className="vn-row" key={n.album+'-'+n.song} onClick={()=>open(n)}>
   <Cover i={n.album}/><span><b>{records[n.album].songs[n.song]}</b><small>{n.text}</small></span><ChevronRight size={17}/>
 </button>)
 const night=<div className="vn-scroll vn-night">
   <div className="vn-lead"><span><AudioLines size={18}/>지금 듣는 곡</span><button data-qa="start" onClick={()=>go('browse')}>음반 찾기<ArrowUpRight size={15}/></button></div>
   <div className="vn-wavebox">
     <button className="vn-heading" onClick={()=>go('songs')} aria-label="수록곡 보기"><Cover i={album}/><span><b>{title}</b><em>{r.artist} · {r.title}</em></span><ListMusic size={21}/></button>
     <div className={'vn-wave'+(playing?' vn-playing':'')}>{Array.from({length:64},(_,i)=><i key={i} style={{height:(10+80*Math.abs(Math.sin(.16*i+song)*Math.cos(.67*i+album)))+'%',animationDelay:-i*.07+'s'}}/>)}</div>
     <div className="vn-now">{listen}<span>미리 듣기 · 12초</span><button className="vn-write" onClick={()=>go('memo')}><Plus size={16}/>감상 쓰기</button></div>
   </div>
   <div className="vn-lead"><b>기억해 둔 곡</b><button onClick={()=>go('library')}>전체 보기<ChevronRight size={15}/></button></div>
   {rows.slice(0,3)}
 </div>
 const head=<div className="vn-detail"><Cover i={album}/><div><h2>{title}</h2><p>{r.artist} · {r.title}</p><p>로컬 미리 듣기 · 12초</p></div></div>
 const songs=<><div className="vn-scroll vn-pad">
   <div className="vn-sleeve"><Disc i={album} playing={playing}/><Cover i={album}/></div>
   <div className="vn-lead"><div><h2>{r.title}</h2><p>{r.artist} · {r.genre}</p></div>{listen}</div>
   {r.songs.map((s,i)=><button className="vn-song" aria-pressed={i===song} key={i} onClick={()=>{stop();track(i)}}><em>0{i+1}</em>{s}{song===i&&<Check size={17}/>}</button>)}
   <p>각 곡은 이 화면에서 합성한 12초 음원으로 체험해요.</p>
   <FlowLink to="benefits" label="플러스 이용권 혜택" subject={r.title}/>
 </div><div className="vn-stick"><button className="vn-main" onClick={()=>go('memo')}><Pencil size={17}/>{selected?'감상 수정':'감상 쓰기'}</button></div></>
 const memo=<><div className="vn-scroll vn-pad">{head}
   <h3>어떤 순간이 좋았나요?</h3>
   <textarea aria-label="감상 메모" value={input} onChange={e=>type(e.target.value)} placeholder="들으면서 떠오른 생각을 적어 보세요."/>
   <p>메모는 이 체험을 마칠 때까지 컬렉션에 남아요.</p>
 </div><div className="vn-stick"><button className="vn-main" disabled={!input.trim()} onClick={save}>컬렉션에 저장<Bookmark size={17}/></button></div></>
 const read=<><div className="vn-scroll vn-pad">{head}<blockquote>{selected?.text}</blockquote>
   <FlowLink to="review" label="이 음반에 별점 남기기" subject={r.title}/>
   <button className="vn-alt" onClick={()=>go('memo')}>감상 수정<Pencil size={17}/></button>
   <div className="vn-lead"><span>미리 듣기</span>{listen}</div>
 </div><div className="vn-stick"><button className="vn-main" onClick={()=>{stop();savePages(['home']);nav('library')}}>컬렉션 보기<ArrowRight size={17}/></button></div></>
 const library=<div className="vn-scroll vn-pad"><h1>모아 둔 감상 {notes.length}</h1>{rows}</div>
 return <div className={'vn-root vn-v'+v} style={theme}>
  <div className="vn-body" inert={warning} key={p}>
   {p==='home'?<>{top}{[turntable,browse,night][v]}</>:<>
    <div className="vn-nav"><button data-qa="back" aria-label="뒤로" onClick={()=>{if(p==='memo'&&input!==(selected?.text??''))warn(true);else back()}}><ArrowLeft size={20}/></button>
     <b>{{songs:'수록곡',memo:'감상 메모',library:'내 컬렉션',read:'감상 기록',browse:'레코드 숍'}[p]}</b>
     {p==='memo'?<span/>:<button aria-label="처음으로" onClick={close}><X size={20}/></button>}</div>
    {({songs,memo,read,library,browse})[p]}
   </>}
   {error&&<p role="alert">음원을 재생할 수 없어요. 브라우저의 오디오 설정을 확인해 주세요.</p>}
  </div>
  {warning&&<div className="vn-mask"><div role="alertdialog" aria-label="감상 편집 취소" aria-modal="true"><h2>작성 중인 내용을 버릴까요?</h2><button className="vn-main" onClick={back}>저장하지 않고 나가기</button><button className="vn-alt" autoFocus onClick={()=>warn(false)}>계속 작성</button></div></div>}
 </div>
}
