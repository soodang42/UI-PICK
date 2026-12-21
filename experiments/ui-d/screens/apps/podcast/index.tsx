import {FlowLink} from '../../account'
import {useState,useEffect,useRef,useLayoutEffect} from 'react'
import {ArrowLeft,AudioLines,Search,Home,Library,X,Check,ChevronRight,Clock3,History,Pause,Play,Plus,Podcast,RotateCcw,RotateCw,Timer} from 'lucide-react'
import {MyEntry} from '../../account'
import {Art} from './Art'
import './podcast.css'
export {Art}
const shared={font:'Pretendard, sans-serif',duration:'230ms',gap:'15px'}
const steps=['에피소드 선택','채널 구독','재생과 배속','자동 종료','청취 기록']
export const specs=[
 {id:'sj-podcast-01',title:'해질녘의 편지',action:'듣던 지점에서 다시 듣기',layout:'풍경 표지에 남은 시간과 추천 회차',nav:'이어듣기와 최신 회차',steps:['듣던 방송',...steps],theme:{...shared,bg:'#F7F4F9',ink:'#2C2039',surface:'#FFFFFF',muted:'#71627F',accent:'#5937A1',onAccent:'#FFFFFF',line:'#E2DCE9',radius:'20px'}},
 {id:'sj-podcast-02',title:'심야 스테이션',action:'주파수 다이얼에서 채널 선택',layout:'음반과 방송 주파수 조정 눈금',nav:'채널 다이얼과 즉시 재생',steps:['방송 선택',...steps],theme:{...shared,bg:'#112024',ink:'#F7FFF6',surface:'#203539',muted:'#ADC8C4',accent:'#BBF5D8',onAccent:'#152223',line:'#385250',radius:'12px'}},
 {id:'sj-podcast-03',title:'팟 수집소',action:'주제로 방송을 찾아 구독',layout:'표지 책장과 구독 필터',nav:'채널 묶음과 구독함',steps:['채널 책장',...steps],theme:{...shared,bg:'#FFF6DD',ink:'#24271D',surface:'#FFFDF4',muted:'#665B4F',accent:'#25291C',onAccent:'#FFF8E3',line:'#E0D7B8',radius:'8px'}}
]
const shows=[
 {name:'다정한 지구',topic:'여행',author:'윤슬',titles:['해가 지면 걸어가요','새벽, 첫 기차를 타고'],notes:['강가를 따라 걷다 만난 분홍빛 노을과 낯선 도시의 저녁 소리를 담았어요.','첫차에 몸을 싣고 겨울 바다를 보러 간 날의 기록이에요.']},
 {name:'밤의 레코드',topic:'음악',author:'도희',titles:['새벽 두 시의 재즈','주말의 보사노바'],notes:['도시가 잠든 사이에 듣기 좋은 피아노와 베이스에 대해 이야기합니다.','작은 창으로 햇빛이 들어오는 시간, 느긋한 기타 선율로 주말을 열어요.']},
 {name:'말이 많아서',topic:'토크',author:'온과 유',titles:['아무튼, 퇴근입니다','친구의 취미를 빌리다'],notes:['버스 한 정거장 전 내려서 마주친 일상 속 소소한 발견을 나눕니다.','달리기와 도자기, 일주일 동안 바꿔 본 두 친구의 취미는 어땠을까요?']}
]
const episodes=Array.from({length:6},(_,i)=>({...shows[i%3],i,cover:i%3,title:shows[i%3].titles[+(i>=3)],note:shows[i%3].notes[+(i>=3)],ep:12+3*(i%3)-+(i>=3),len:[521,783,628,412,677,648][i]}))
const speed=[1,1.25,1.5,2,.75],end=['끄기','15초','5분','15분','이번 편까지'],dur=[0,15,300,900,-1]
const mm=(seconds:number)=>{const s=Math.max(0,Math.floor(seconds));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')}
type Page='home'|'show'|'play'|'recent'|'timer'|'search'|'subs'
const labels={home:'',show:'채널 소개',play:'지금 듣는 중',recent:'청취 기록',timer:'자동 종료',search:'검색',subs:'구독'}
type Mark={i:number,t:number}
function useSample(playing:boolean,id:number,rate:number){
 const ref=useRef<AudioContext|null>(null)
 function activate(){
  if(!window.AudioContext)return
  if(!ref.current)ref.current=new AudioContext()
  void ref.current.resume().catch(()=>{})
 }
 useEffect(()=>()=>{void ref.current?.close()},[])
 useEffect(()=>{
  const a=ref.current
  if(!playing||!a)return
  const bus=a.createGain();bus.gain.value=.04;bus.connect(a.destination)
  let step=0
  const pulse=()=>{
   const osc=a.createOscillator(),vol=a.createGain(),now=a.currentTime
   const tones=[[0,7,12,9,4,7,14,11],[0,3,10,14,12,7,5,3],[7,12,7,9,14,12,4,7]]
   osc.frequency.value=[220,164.8,293.7][id%3]*2**(tones[id%3][step%8]/12)
   vol.gain.setValueAtTime(.001,now);vol.gain.linearRampToValueAtTime(.8,now+.07);vol.gain.exponentialRampToValueAtTime(.001,now+1.3)
   osc.connect(vol);vol.connect(bus);osc.start();osc.stop(now+1.4);step++
  }
  pulse()
  const timer=window.setInterval(pulse,[620,402,310][id%3]/rate)
  return()=>{clearInterval(timer);bus.disconnect()}
 },[playing,id,rate])
 return activate
}
export default function App({variant:v,os}:{variant:number,os:'ios'|'android',slot:any}){
 const [page,go]=useState<Page>('home'),[prior,from]=useState<Page>('home')
 const [word,W]=useState(''),[kind,K]=useState(0),[queries,Q]=useState<string[]>([]),[showFrom,returnTo]=useState<Page>('home')
 const [inline,expand]=useState(false),[topic,Z]=useState(0)
 const y=useRef<Partial<Record<Page,number>>>({}),body=useRef<HTMLDivElement>(null)
 useLayoutEffect(()=>{if(body.current)body.current.scrollTop=y.current[page]||0},[page])
 const [channel,C]=useState(v),[history,write]=useState<Mark[]>([{i:0,t:194},{i:4,t:112}])
 const [subs,collect]=useState<number[]>([0]),[filter,F]=useState(0),[current,pick]=useState(v)
 const [playing,play]=useState(false),[pace,R]=useState(0),[timer,T]=useState(0),[remaining,U]=useState(0)
 const activation=useSample(playing,current,speed[pace])
 const get=(i:number)=>history.find(x=>x.i===i)?.t||0
 const now=episodes[current],elapsed=get(current),latest=episodes[history[0]?.i??0]
 const note=(i:number,t:number)=>write(prev=>[{i,t:Math.min(episodes[i].len,Math.max(0,t))},...prev.filter(x=>x.i!==i)])
 const open=(i:number,auto=false)=>{
  const ep=episodes[i]
  from(page);pick(i)
  if(auto){activation();note(i,get(i)>=ep.len?0:get(i));play(true)}
  else if(i!==current)play(false)
  go('play')
 }
 const pause=()=>{
  if(playing){play(false);return}
  activation();note(current,elapsed>=now.len?0:elapsed);play(true)
 }
 useEffect(()=>{
  if(!playing)return
  if(elapsed>=now.len){play(false);if(timer===4){T(0);U(0)}return}
  const handle=window.setTimeout(()=>note(current,elapsed+speed[pace]),1000)
  return()=>clearTimeout(handle)
 },[playing,elapsed,current,pace,timer])
 useEffect(()=>{
  if(remaining<=0)return
  const tick=window.setTimeout(()=>{if(remaining<=1){play(false);T(0)}U(remaining-1)},1000)
  return()=>clearTimeout(tick)
 },[remaining])
 const sub=(i:number)=><button className="poe-sub" data-qa="sub" aria-pressed={subs.includes(i)} onClick={()=>collect(subs.includes(i)?subs.filter(x=>x!==i):[i,...subs])}>
  {subs.includes(i)?<><Check size={15}/>구독 중</>:<><Plus size={15}/>구독</>}
 </button>
 const episode=(i:number,active=false)=>{
  const e=episodes[i]
  return <button className="poe-episode" data-qa={active?'start':undefined} key={i} onClick={()=>open(i)}>
   <div className="poe-small"><Art v={e.cover}/></div>
   <span><small>{e.name}　·　EP {e.ep}</small><b>{e.title}</b><small>{get(i)===e.len?'완료':get(i)>0?mm(e.len-get(i))+' 남음':mm(e.len)}</small></span>
   <i><Play fill="currentColor" size={15}/></i>
  </button>
 }
 const playIcon=playing?<Pause size={24} fill="currentColor"/>:<Play size={24} fill="currentColor"/>
 const selected=shows[channel]
 const timerInfo=remaining>0?mm(remaining):end[timer]
 const back=()=>go(page==='timer'?'play':page==='play'?prior:page==='show'?showFrom:'home')
 const openShow=(i:number)=>{C(i);returnTo(page);go('show')}
 const searching=page==='search'||(page==='home'&&v===0&&inline),dock=!['play','timer'].includes(page)
 const norm=(s:string)=>s.toLowerCase().replace(/\s/g,'')
 const fits=(s:string)=>norm(s).includes(norm(word))
 const found=episodes.filter(e=>fits([e.title,e.name,e.author,e.topic,'EP '+e.ep].join(' '))&&(!topic||e.cover===topic-1))
 const channels=shows.map((s,i)=>i).filter(i=>fits([shows[i].name,shows[i].author,shows[i].topic].join(' '))&&(!topic||i===topic-1))
 const remember=()=>{const q=word.trim();if(q)Q([q,...queries.filter(x=>x!==q)].slice(0,4))}
 const changeTab=(tab:Page)=>{
  if(tab==='home')expand(false)
  if(tab===page)body.current?.scrollTo({top:0,behavior:'smooth'})
  go(tab)
 }
 const items:[Page,string,typeof Home][]=[['home','홈',Home],['subs','구독',Library],['recent','기록',History]]
 if(v===1)items.splice(1,0,['search','검색',Search])
 const searchBox=<form className="poe-search" onSubmit={e=>{e.preventDefault();remember();body.current?.querySelector('input')?.blur()}}>
   <label><Search size={17}/><input type="search" aria-label="방송 검색" autoFocus={page==='search'} placeholder="방송, 진행자, 에피소드 검색" value={word} onFocus={()=>expand(true)} onChange={e=>{W(e.target.value);expand(true)}}/>{word&&<button type="button" aria-label="검색어 지우기" onClick={()=>W('')}><X size={17}/></button>}</label>
   {searching&&<button type="button" onClick={()=>changeTab('home')}>닫기</button>}
  </form>
 const showRow=(i:number)=><button className="poe-episode" key={i} onClick={()=>openShow(i)}><div className="poe-small"><Art v={i}/></div><span><b>{shows[i].name}</b><small>{shows[i].topic} · {shows[i].author}</small></span><ChevronRight size={17}/></button>
 const results=<div className="poe-results" onClickCapture={e=>{if((e.target as Element).closest('.poe-episode'))remember()}}>
   <div className="poe-filter">{['전체','채널','에피소드'].map((s,i)=><button key={i} aria-pressed={kind===i} onClick={()=>K(i)}>{s}</button>)}</div>
   <div className="poe-topics">{['전체 주제',...shows.map(x=>x.topic)].map((s,i)=><button key={i} aria-pressed={topic===i} onClick={()=>Z(i)}>{s}</button>)}</div>
   {!word&&queries.length>0&&<><div className="poe-row"><h2>최근 검색</h2><button className="poe-text" onClick={()=>Q([])}>지우기</button></div><div className="poe-topics">{queries.map(q=><button key={q} onClick={()=>W(q)}>{q}</button>)}</div></>}
   {(kind===2||!channels.length)&&(kind===1||!found.length)&&<div className="poe-empty"><Search size={28}/><h2>검색 결과가 없어요</h2><p>단어를 짧게 입력하거나 필터를 바꿔 보세요.</p><button className="poe-tool" onClick={()=>{W('');K(0);Z(0)}}>모두 초기화</button></div>}
   {kind!==2&&channels.length>0&&<><h2>{word?'일치하는 채널':'추천 채널'}</h2>{channels.map(showRow)}</>}
   {kind!==1&&found.length>0&&<><h2>에피소드 {found.length}</h2>{found.map(e=>episode(e.i))}</>}
 </div>
 return <div className={'poe-app poe-v'+v} data-system={os}><div key={page} className="poe-body" ref={body} onScroll={e=>{y.current[page]=e.currentTarget.scrollTop}}>
 {page==='home'?<>
  <header><b><Podcast size={24}/> {['귀편지','NITE.','팟수집소'][v]}</b><aside>{v===2&&<button aria-label="검색 열기" onClick={()=>go('search')}><Search size={22}/></button>}<MyEntry/></aside></header>
  {v===0&&searchBox}
  {searching?results:v===0?<><h1>이어서 들어볼까요?</h1>
   <button className="poe-land" data-qa="start" onClick={()=>open(latest.i)}>
    <Art v={latest.cover}/><div><small>{latest.name}　·　EP {latest.ep}</small><strong>{latest.title}</strong>
     <div className="poe-progress"><i style={{width:get(latest.i)/latest.len*100+'%'}}/></div>
     <span>{latest.len===get(latest.i)?'다시 듣기':mm(latest.len-get(latest.i))+' 남음'}<Play size={18} fill="currentColor"/></span></div>
   </button>
   <div className="poe-row"><h2>오늘의 새 에피소드</h2><button className="poe-text" onClick={()=>openShow(latest.cover)}>채널 보기<ChevronRight size={16}/></button></div>
   {episodes.slice(0,3).map(e=>episode(e.i))}
  </>:v===1?<>
   <div className="poe-channel"><i/>STATION　0{channel+1}　 /　{selected.topic}</div>
   <button className="poe-record" aria-label="채널 보기" onClick={()=>openShow(channel)}><Art v={channel}/></button>
   <button className="poe-single" onClick={()=>openShow(channel)}><h1>{selected.titles[0]}</h1><small>{selected.name}　·　{mm(episodes[channel].len)}<ChevronRight size={15}/></small></button>
   <div className="poe-dial">{shows.map((s,i)=><button key={s.name} aria-pressed={i===channel} onClick={()=>C(i)}><i/>{s.topic}</button>)}</div>
   <footer><button className="poe-main" data-qa="start" onClick={()=>open(channel,true)}><Play fill="currentColor" size={18}/> {get(channel)>0?'이어서 재생':'재생하기'}</button></footer>
  </>:<>
   <div className="poe-row"><h1>듣고 싶은 채널</h1><strong>{subs.length} 구독</strong></div>
   <div className="poe-filter">{['둘러보기','구독 중'].map((x,i)=><button key={x} aria-pressed={filter===i} onClick={()=>F(i)}>{x}</button>)}</div>
   <div className="poe-shelf">{[2,0,1].filter(i=>!filter||subs.includes(i)).map((i,n)=><button key={i} data-qa={!n?'start':undefined} onClick={()=>openShow(i)}>
    <div><Art v={i}/></div><span><b>{shows[i].name}</b><small>{shows[i].topic} · {shows[i].author}</small></span><ChevronRight size={18}/>
   </button>)}</div>
   {filter===1&&!subs.length&&<p>채널을 구독하면 여기에 모여요.</p>}
   <h2>최근 들은 방송</h2>{episode(latest.i)}
  </>}
 </>:page==='search'?<><header className="poe-nav"><button data-qa="back" aria-label="이전 화면" onClick={back}><ArrowLeft size={22}/></button><b>검색</b></header>{searchBox}{results}</>:<>
 <header className="poe-nav"><button data-qa="back" aria-label="이전 화면" onClick={back}><ArrowLeft size={22}/></button><b>{labels[page]}</b></header>
 {page==='subs'&&<><h1>내가 구독한 채널</h1><FlowLink to="plans" label="오프라인 청취 이용권"/>{subs.map(showRow)}{!subs.length&&<p>마음에 드는 채널을 골라 구독해 보세요.</p>}<h2>최근 올라온 방송</h2>{episodes.filter(e=>subs.includes(e.cover)).map(e=>episode(e.i))}<button className="poe-text" onClick={()=>{if(v===0){expand(true);go('home')}else go('search')}}>채널 찾기<ChevronRight size={15}/></button></>}
 {page==='show'&&<>
  <div className="poe-show"><Art v={channel}/></div>
  <div className="poe-row"><h1>{selected.name}</h1>{sub(channel)}</div><p>{selected.topic}　·　{selected.author} 진행</p>
  <h2>에피소드</h2>{episode(channel)}{episode(channel+3)}
  <FlowLink to="reviews" label="청취자 후기" subject={selected.name}/>
 </>}
 {page==='play'&&<>
  <div className="poe-art"><Art v={now.cover}/></div><div className="poe-row"><small>{now.name}　·　EP {now.ep}</small>{sub(now.cover)}</div>
  <h1>{now.title}</h1>
  <input className="poe-range" aria-label="재생 위치" type="range" value={elapsed} max={now.len} step=".25" onChange={e=>note(current,+e.target.value)}/>
  <div className="poe-row poe-clock"><span>{mm(elapsed)}</span><span>{mm(now.len)}</span></div>
  <div className="poe-controls"><button aria-label="15초 전" onClick={()=>note(current,elapsed-15)}><RotateCcw size={25}/>15</button>
   <button className="poe-pause" data-qa="play" aria-label={playing?'일시 정지':'재생'} onClick={pause}>{playIcon}</button>
   <button aria-label="15초 후" onClick={()=>note(current,elapsed+15)}><RotateCw size={25}/>15</button></div>
  <div className="poe-row"><button className="poe-tool" data-qa="speed" onClick={()=>R((pace+1)%speed.length)}><AudioLines size={17}/>{speed[pace]}배속</button>
   <button className="poe-tool" data-qa="timer" onClick={()=>go('timer')}><Timer size={17}/>자동 종료　{timerInfo}</button></div>
  <div className="poe-panel"><p>{now.note}</p><small>미리듣기에서는 짧은 테마 음악이 반복돼요.</small></div>
  <FlowLink to="review" label="이번 에피소드 평가" subject={now.title}/>
  <button className="poe-text" data-qa="home" onClick={()=>changeTab('home')}>홈으로</button>
 </>}
 {page==='recent'&&<>
  <h1>최근 들은 방송</h1>
  {history.map(x=>episode(x.i))}
  {!history.length&&<p>들었던 회차가 여기에 모여요.</p>}
  <h2>구독한 채널</h2>
  {subs.map(i=><button className="poe-episode" key={i} onClick={()=>openShow(i)}><div className="poe-small"><Art v={i}/></div><span>{shows[i].name}</span><ChevronRight size={17}/></button>)}
  {!subs.length&&<p>아직 구독한 채널이 없어요.</p>}
 </>}
 {page==='timer'&&<>
  <Clock3 size={36}/><h1>언제 멈출까요?</h1><p>선택한 시간이 지나면 재생이 멈춰요.</p>
  <div className="poe-panel">{end.map((s,i)=><button key={i} className="poe-row" aria-pressed={timer===i} onClick={()=>{T(i);U(Math.max(0,dur[i]));go('play')}}>{s}{timer===i&&<Check size={18}/>}</button>)}</div>
 </>}
 </>}
 </div>
 {dock&&<div className="poe-dock">
 {playing&&<div className="poe-mini"><button onClick={()=>open(current)}><AudioLines size={18}/>{now.title}</button><button aria-label="일시 정지" onClick={pause}>{playIcon}</button></div>}
 <nav aria-label="방송 탐색">{items.map(([key,text,Icon])=><button key={key} data-tab={key} data-my-record={key==='recent'?'':undefined} aria-current={(page==='show'?showFrom:page)===key?'page':undefined} onClick={()=>changeTab(key)}><Icon size={20}/><span>{text}</span></button>)}</nav></div>}
 </div>
}
