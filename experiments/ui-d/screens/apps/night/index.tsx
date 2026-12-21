import {FlowLink} from '../../account'
import {useAppNav} from '../../AppNav'
import {useRef,useState,useEffect,type CSSProperties} from 'react'
import {ArrowLeft,Check,ChevronLeft,ChevronRight,CloudRain,Bookmark,Library,MoonStar,Pause,Play,Radio,SlidersHorizontal,Timer,VolumeX,Waves,Wind} from 'lucide-react'
import {MyEntry} from '../../account'
import {useMixer} from './mixer'
import aurora from './art0.webp'
import sea from './art1.webp'
import forest from './art2.webp'
import city from './art3.webp'
import './night.css'

const base={font:'Pretendard, sans-serif',gap:'16px',duration:'340ms'}
const steps=['풍경 선택','파도와 빗소리, 바람의 음량 조절','슬립 타이머 지정','믹스 저장','내 소리에서 다시 열기']
export const specs=[
 {id:'sj-night-01',title:'잔물결',action:'호수의 소리를 내 취향으로 섞기',layout:'오로라가 비치는 전면 풍경과 물결 재생기',nav:'이전·다음 풍경과 하단 도구',theme:{...base,bg:'#101632',surface:'#202e51',ink:'#f7fcff',muted:'#bbcddd',accent:'#aeefe0',onAccent:'#10223e',line:'#36496c',radius:'26px'},steps},
 {id:'sj-night-02',title:'고요 주파수',action:'라디오 다이얼로 소리별 크기 맞추기',layout:'아날로그 선국 눈금과 세 개의 입체 다이얼',nav:'주파수 전환과 전면 조작부',theme:{...base,bg:'#f4f1e9',surface:'#fffdf8',ink:'#272c28',muted:'#696860',accent:'#b63812',onAccent:'#fffdf4',line:'#d6d0c4',radius:'17px'},steps:['다이얼 조절',...steps]},
 {id:'sj-night-03',title:'저녁의 창',action:'네 개의 창에서 오늘의 풍경 고르기',layout:'세로형 아치 창과 하단 소형 플레이어',nav:'풍경 목록과 현재 소리',theme:{...base,bg:'#f5f3e9',surface:'#fffef8',ink:'#193f39',muted:'#586f64',accent:'#154c41',onAccent:'#fffcec',line:'#d3dbce',radius:'15px'},steps}
]
const tracks=[
 {pic:aurora,name:'오로라 호수',levels:[62,0,32],minutes:30,key:0},
 {pic:sea,name:'노을 진 해변',levels:[84,15,28],minutes:45,key:1},
 {pic:forest,name:'이슬 맺힌 숲',levels:[0,40,62],minutes:20,key:2},
 {pic:city,name:'잠든 도시',levels:[9,73,12],minutes:60,key:3}
]
const sounds=['파도','빗소리','바람']
const icons=[Waves,CloudRain,Wind]
const channels=['89.6','94.2','99.0','104.5']
const mins=(n:number)=>n?n+'분':'계속'
const digital=(n:number)=>Math.floor(n/60)+':'+String(n%60).padStart(2,'0')
const mixText=(levels:number[])=>sounds.filter((_,i)=>levels[i]).join(' · ')||'소리 꺼짐'
type Track=typeof tracks[number]
type Page='home'|'mix'|'timer'|'save'|'box'
function Knob({index,value,set}:{index:number,value:number,set:(val:number)=>void}){
 return <label className="ng-knob">
  <span className="ng-gauge" style={{'--deg':2.6*value+'deg'} as CSSProperties}>
   <span className="ng-core"><i/></span>
   <input type="range" aria-label={sounds[index]+' 다이얼'} value={value} min={0} max={100} onChange={e=>set(+e.target.value)}/>
  </span>
  {sounds[index]}<b>{value}</b>
 </label>
}
function Ripple({active}:{active:boolean}){
 return <div aria-hidden className={'ng-ripple'+(active?' ng-running':'')}>{Array.from({length:64},(_,i)=>
  <i key={i} style={{height:3+Math.abs(Math.sin(i*.32)*Math.cos(i*.53))*17,animationDelay:-(i*.11)+'s'}}/>)}</div>
}
export default function App({variant:v}:{variant:number,os:'ios'|'android',slot:any}){
 const root=useRef<HTMLDivElement>(null)
 const [page,open]=useState<Page>('home')
 const [track,select]=useState(tracks[v]),[library,update]=useState<Track[]>([{...tracks[(v+1)%4],name:'잠이 오는 저녁'}])
 const [name,edit]=useState(''),[message,note]=useState(''),[from,returnTo]=useState<Page>('home')
 const {levels,key,minutes}=track
 const {remaining,on,toggle,stop,message:warning,rewind}=useMixer(root,levels,minutes)
 const style=Object.fromEntries(Object.entries(specs[v].theme).map(([k,x])=>['--ng-'+k,x])) as CSSProperties
 const title=specs[v].title
 const duration=on&&minutes?digital(remaining):mins(minutes)
 useEffect(()=>{root.current?.scrollTo(0,0)},[page])
 useEffect(()=>{if(message){const id=setTimeout(()=>note(''),2700);return()=>clearTimeout(id)}},[message])
 function adjust(i:number,value:number){
   const n=levels.map((x,j)=>i===j?value:x)
   select({...track,levels:n})
 }
 function change(t:Track){
   select(t);rewind(t.minutes)
 }
 function setScene(i:number){
   change({...tracks[(4+i)%4],minutes})
 }
 function move(next:Page){
   note('')
   returnTo(page)
   if(next==='save')edit(track.name)
   open(next)
 }
 function back(){open(page==='timer'||page==='save'?from:'home')}
 function save(){
   const fresh={...track,name:name.trim()}
   update([fresh,...library.filter(x=>x.name!==fresh.name)])
   select(fresh);open('box')
   note('내 소리에 저장했어요.')
 }
 function choose(time:number){
   select({...track,minutes:time});rewind(time);back()
 }
 useAppNav({visible:page==='home'||page==='box',home:['풍경','라디오','소리'][v],onHome:()=>open('home'),
  tabs:[{label:'타이머',icon:'timer',go:()=>move('timer')},{label:'내 소리',icon:'headphones',go:()=>move('box'),active:page==='box'}],
  search:{hint:'저장한 소리, 풍경',items:[...library,...tracks].map(t=>({preview:()=><img src={t.pic} alt=""/>,title:t.name,detail:t.minutes+'분 · '+sounds.filter((s,i)=>t.levels[i]>0).join(' '),go:()=>{change(t);open('mix')}}))}})
 const record=<button className="ng-record" data-my-record="" data-ng="box" onClick={()=>move('box')}><Library size={18}/>내 소리</button>
 const play=<button className="ng-play" data-ng="play" aria-label={on?'정지':'재생'} aria-pressed={on} onClick={toggle}>
   {on?<Pause size={24} fill="currentColor"/>:<Play size={24} fill="currentColor"/>}
 </button>
 const mix=<button className="ng-mix" data-qa="start" onClick={()=>move('mix')}><SlidersHorizontal size={19}/>{v===1?'상세 조절':'소리 섞기'}</button>
 const timer=<button className="ng-timer" data-ng="timer" onClick={()=>move('timer')}><Timer size={19}/>{duration}</button>
 const star=<button className="ng-save" data-ng="save" onClick={()=>move('save')} disabled={!levels.some(Boolean)}><Bookmark size={19}/>저장</button>
 const prev=<button className="ng-step" aria-label="이전 풍경" onClick={()=>setScene(key-1)}><ChevronLeft/></button>
 const next=<button className="ng-step" aria-label="다음 풍경" onClick={()=>setScene(key+1)}><ChevronRight/></button>
 const header=<div className="ng-head"><strong>{v===0?<Waves size={22}/>:v===1?<Radio size={22}/>:<MoonStar size={21}/>}{title}</strong>{record}<MyEntry/></div>
 const view=<div className="ng-scene" key={key} style={{backgroundImage:'url('+track.pic+')'}}/>
 const deck=<div className="ng-deck">{prev}{play}{next}</div>
 const a=<div className="ng-deep">
  {view}
  {header}
  <div className="ng-aurora">
   <div className="ng-idx">{tracks.map(t=><button key={t.key} aria-label={t.name} aria-pressed={key===t.key} onClick={()=>setScene(t.key)}><i/></button>)}</div>
   <h2>{track.name}</h2>
   <div className="ng-detail">{mixText(levels)}</div>
   <Ripple active={on}/>
   {deck}
   <div className="ng-foot">{mix}{timer}{star}</div>
  </div>
 </div>
 const b=<div className="ng-retro">
  {header}
  <div className="ng-cabinet">
   <div className="ng-speaker"/>
   <div className="ng-display">
    <div className="ng-fm"><i className={on?'ng-live':''}/>{on?'ON AIR':'SLEEP FM'}<b>{channels[key]} <small>MHz</small></b></div>
    <div className="ng-numbers">{[88,92,96,100,104,108].map(n=><span key={n}>{n}</span>)}</div>
    <div className="ng-scale"><i style={{left:(Number(channels[key])-88)*5+'%'}}/></div>
   </div>
   <div className="ng-track">{prev}<strong>{track.name}</strong>{next}</div>
   <div className="ng-dials">{levels.map((x,i)=><Knob key={i} index={i} value={x} set={val=>adjust(i,val)}/>)}</div>
   <div className="ng-console">{timer}{play}{star}</div>
  </div>
  <div className="ng-tools"><span>음량 다이얼을 좌우로 밀어 보세요.</span>{mix}</div>
 </div>
 const c=<div className="ng-paper">
  {header}
  <div className="ng-column"><span>오늘 밤의 풍경</span><b>0{(key+2)%4+1} / 04</b></div>
  <div className="ng-windows">{tracks.map((_,i)=>tracks[(i+2)%4]).map(t=>
   <button key={t.key} aria-pressed={key===t.key} onClick={()=>setScene(t.key)} data-ng={'land'+t.key}>
    <span style={{backgroundImage:'url('+t.pic+')'}}>{t.key===key?<i><Check size={18}/></i>:null}</span>
    <b>{t.name}</b>
   </button>)}
  </div>
  <div className="ng-smallplayer">
   <div className="ng-topline"><div><strong>{track.name}</strong><small>{mixText(levels)}</small></div>{play}</div>
   <div className="ng-foot">{mix}{timer}{star}</div>
  </div>
 </div>
 const heading=page==='box'?'내 소리':page==='mix'?'소리 섞기':page==='timer'?'슬립 타이머':'믹스 저장'
 return <div className={'ng-root ng-'+v} style={style} ref={root}>
  {page==='home'?[a,b,c][v]:<div className="ng-panel">
   <div className="ng-bar"><button data-qa="back" aria-label="뒤로" onClick={back}><ArrowLeft size={22}/></button>{heading}</div>
   {page==='box'?<>
     <p>저장한 소리를 열어 다시 조절할 수 있어요.</p>
     {library.map(t=><button key={t.name} data-ng="open" className="ng-list" onClick={()=>{stop();select(t);open('home');note('저장한 소리를 열었어요.')}}>
       <img alt="" src={t.pic}/><span>{t.name}<small>{mixText(t.levels)} · {mins(t.minutes)}</small></span><ChevronRight size={19}/>
     </button>)}
     <small>믹스는 창을 새로고침할 때까지 보관해요.</small>
     <FlowLink to="taskNew" label="잠들기 전 알림 만들기" subject="취침 준비 · 소리 듣기"/>
   </>:page==='timer'?<>
     <h2><Timer/>{duration}</h2>
     <p>{on?'지금부터':'재생을 시작한 뒤'} 얼마 후에 끌까요?</p>
     {[10,15,20,30,45,60,90,0].map(n=><button className="ng-choice" key={n} aria-pressed={n===minutes} data-ng={'min'+n} onClick={()=>choose(n)}>{n===0?'계속 재생':mins(n)}{minutes===n&&<Check size={19}/>}</button>)}
     <small>이 화면을 벗어나 앱이 가려지면 소리가 멈춰요.</small>
     <FlowLink to="quiet" label="방해 금지 시간 설정"/>
   </>:<>
    <div className="ng-preview">{view}<div><strong>{track.name}</strong><small>{mixText(levels)} · {mins(minutes)}</small></div>{play}</div>
    {page==='mix'?<>
     {sounds.map((sound,i)=>{
       const Icon=icons[i],x=levels[i]
       return <div key={i} className="ng-line">
         <button aria-label={sound+' 선택'} aria-pressed={!!x} onClick={()=>adjust(i,x?0:45)}>{x?<Icon size={21}/>:<VolumeX size={21}/>}{sound}<b>{x||'꺼짐'}{x?'%':''}</b></button>
         <input type="range" aria-label={sound+' 음량'} value={x} min={0} max={100} onChange={e=>adjust(i,+e.target.value)}/>
        </div>
     })}
     <div className="ng-options"><span>슬립 타이머</span>{timer}</div>
     <button className="ng-primary" data-ng="apply" onClick={()=>open('home')}>설정 완료</button>
     <div className="ng-save-row">{star}</div>
    </>:<>
     <label className="ng-field">믹스 이름<input value={name} onChange={e=>edit(e.target.value)} placeholder="내 소리 이름 짓기"/></label>
     <p>{library.some(t=>t.name===name.trim())?'같은 이름의 믹스를 새 설정으로 바꿔요.':'소리별 음량과 타이머를 함께 저장해요.'}</p>
     <button data-ng="confirm" className="ng-primary" disabled={!name.trim()} onClick={save}><Bookmark size={19}/>내 소리에 저장</button>
    </>}
   </>}
  </div>}
  {(warning||message)&&<div role="status" className="ng-toast">{warning||message}</div>}
 </div>
}
