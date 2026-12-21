import {FlowLink} from '../../account'
import {useAppNav} from '../../AppNav'
import {MyEntry} from '../../account'
import React,{useState,useEffect,useRef} from 'react'
import {ArrowLeft,AudioLines,ChevronRight,ChevronDown,MapPin,Mic,Folder,Disc3,Play,Pause,Square,Check, Plus, Headphones, ListMusic, LocateFixed} from 'lucide-react'
import {points,Wave,Atlas,Sleeve,Levels,time} from './graphics'
import {usePlayback} from './sound'
import './audio.css'

const theme={font:'Pretendard, sans-serif',gap:'16px',duration:'240ms'}
export const specs=[
 {id:'sj-audio-01',title:'필드 레코더',action:'레벨을 보며 소리 담기',layout:'바늘 계기판과 스테레오 파형',nav:'녹음 키와 양쪽 단축키',
  theme:{...theme,bg:'#E4E3DE',surface:'#F7F6F1',ink:'#252728',muted:'#5E615F',accent:'#C1371A',onAccent:'#FFFFFF',line:'#C1C2BD',radius:'11px'},
  steps:['녹음 모사','구간 선택','미리 듣기','저장','목록에서 찾기']},
 {id:'sj-audio-02',title:'소리 산책',action:'소리를 수집할 장소 선택',layout:'음향 지점이 표시된 지도와 장소별 서랍',nav:'지도 핀과 장소별 기록',
  theme:{...theme,bg:'#FFFFFF',surface:'#F1F3F8',ink:'#20203D',muted:'#686981',accent:'#5348DC',onAccent:'#FFFFFF',line:'#DFE2EF',radius:'18px'},
  steps:['지도에서 지점 선택','녹음 모사','구간 선택','저장','지도에서 찾기']},
 {id:'sj-audio-03',title:'소리의 서재',action:'소장한 소리를 듣고 새 트랙 추가',layout:'아날로그 레코드와 수록곡 리스트',nav:'앨범 넘기기와 컬렉션',
  theme:{...theme,bg:'#211921',surface:'#332933',ink:'#FFF1DC',muted:'#C9B8B6',accent:'#FFAC84',onAccent:'#251621',line:'#493A44',radius:'22px'},
  steps:['트랙 고르기','새 트랙 녹음 모사','구간 선택','저장','보관함에서 재생']},
]
type Clip={id:string;name:string;point:number;from:number;length:number}
const seed:Clip[]=[0,1,2,3].map((i)=>({id:'s'+i,point:i,name:points[i].title,from:0,length:[24,38,52,46][i]}))
type Page='main'|'rec'|'trim'|'library'|'place'
const pad=(n:number)=>String(n).padStart(2,'0')
const pages={main:'',rec:'현장 녹음',trim:'구간 선택',library:'소리 보관함',place:'수집 장소'}
const clock=(n:number)=>time(n)+'.'+Math.round(n*10)%10

export default function App({variant:v,os,slot:Part}:{variant:number;os:'ios'|'android';slot:any}){
 const [clips,setClips]=useState(seed)
 const [selected,focus]=useState(seed[0].id)
 const selectedClip=clips.find(c=>c.id===selected)??clips[0]
 const [loc,setLoc]=useState(0)
 const [page,go]=useState<Page>('main')
 const [before,from]=useState<Page>('main')
 const [length,setLength]=useState(8)
 const [hold,freeze]=useState(false)
 const edge=useRef<'start'|'end'>('start')
 const [start,setStart]=useState(1)
 const [end,setEnd]=useState(7)
 const [name,rename]=useState('')
 const [search,find]=useState('')
 const [saved,mark]=useState('')
 const [discard,ask]=useState(false)
 const [sort,order]=useState('latest')
 const sound=usePlayback()
 const playing=sound.id
 const b=points[loc]
 const mp=clips.filter(c=>c.point===loc)
 const feature=v===1?(mp.find(c=>c.id===selected)??mp[0]):selectedClip
 const PlayIcon=playing===feature.id?Pause:Play
 const newClip=clips.length-seed.length+1
 const recording=page==='rec'&&!hold&&length<60
 useEffect(()=>{
   if(!recording)return
   const tick=window.setInterval(()=>setLength(d=>Math.min(60,(Math.round(d*10)+1)/10)),100)
   return ()=>clearInterval(tick)
 },[recording])
 const open=(p:Page)=>{sound.stop();go(p)}
 const record=()=>{
   setLength(8);freeze(false);rename(b.name+' 채집 '+pad(newClip));mark('');open('rec')
 }
 const trim=()=>{
   freeze(true);setStart(1);setEnd(Math.floor(length-1));open('trim')
 }
 const save=()=>{
   if(!name.trim())return
   const c={id:'a'+newClip,name:name.trim(),point:loc,from:start,length:end-start}
   setClips([c,...clips]);focus(c.id);mark(c.id);find('');order('latest');open('library')
 }
 const back=()=>{
   if(discard){ask(false);return}
   if(page==='rec'){freeze(true);ask(true);return}
   if(page==='trim'){open('rec');return}
   if(page==='place'){open(before);return}
   open('main')
 }
 const list=()=>{find('');open('library')}
 const place=()=>{from(page);open('place')}
 const choose=(i:number)=>{setLoc(i);focus(clips.find(c=>c.point===i)!.id);sound.stop()}
 const play=(c:Clip)=>{focus(c.id);setLoc(c.point);sound.play(c.id,c.point,c.from,c.length)}
 const title=feature.name
 const scrub=(e:React.PointerEvent<HTMLDivElement>)=>{
   const bounds=e.currentTarget.getBoundingClientRect()
   const value=Math.max(0,Math.min(Math.floor(length),Math.round((e.clientX-bounds.left)/bounds.width*length)))
   if(e.type==='pointerdown'){
     sound.stop()
     e.currentTarget.setPointerCapture(e.pointerId)
     edge.current=Math.abs(value-start)<=Math.abs(value-end)?'start':'end'
   }
   if(!e.currentTarget.hasPointerCapture(e.pointerId))return
   if(edge.current==='start')setStart(Math.min(end-1,value));else setEnd(Math.max(start+1,value))
 }
 const all=clips.filter(c=>(c.name+' '+points[c.point].name).includes(search.trim()))
 if(sort==='duration')all.sort((a,b)=>b.length-a.length)
 const row=(c:Clip,i:number)=>{
   const Icon=playing===c.id?Pause:Play
   return <button key={c.id} className="au-track" onClick={()=>play(c)} aria-label={c.name+(playing===c.id?' 정지':' 재생')} aria-pressed={playing===c.id}>
    {v===2?<small>{pad(i+1)}</small>:<span className="au-mini"><Sleeve seed={c.point}/></span>}
    <span className="au-overflow"><b>{c.name}</b><small>{points[c.point].name}{c.id===saved?' · 방금 저장':''}</small></span>
    <time>{time(c.length)}</time><Icon size={15} fill="currentColor"/>
   </button>
 }
 useAppNav({
   visible:page==='main'||page==='library',
   home:['녹음기','소리 지도','앨범'][v],onHome:()=>open('main'),
   tabs:[
     {label:'수집 장소',icon:'map',go:place},
     {label:'보관함',icon:'folder',active:page==='library',go:()=>open('library')}
   ]
 })
 const vars=Object.fromEntries(Object.entries(specs[v].theme).map(([k,v])=>['--ui-'+(k==='onAccent'?'on-accent':k),v])) as React.CSSProperties
 return <div className={'au-app au-v'+v} data-os={os} style={vars} onKeyDown={e=>{if(e.key==='Escape'&&page!=='main'){e.preventDefault();e.stopPropagation();back()}}}>
  <div className="au-scroll" inert={page!=='main'}>
  {v===0?<div className="au-device">
   <header><div><span className="au-vector"><AudioLines size={23} strokeWidth={2.7}/></span> PULSE</div><span style={{marginLeft:"auto",marginRight:12}}>FIELD RECORDER</span><MyEntry/></header>
   <div className="au-gauges"><div><Levels/></div><div><Levels right/></div></div>
   <div className="au-glass">
    <div><span><i/> STANDBY</span><span>48 kHz　 24 BIT</span></div>
    <strong>00:00<span>.00</span></strong>
    <section><Wave seed={loc+1}/></section>
    <div className="au-scale"><span>−60</span><span>−36</span><span>−24</span><span>−12</span><span>−6</span><span>0 dB</span></div>
   </div>
   <button className="au-device-place" onClick={place}><MapPin size={15}/>{b.name}<ChevronDown size={14}/></button>
   <div className="au-console">
    <button data-my-record="" onClick={list}><span><Folder size={22}/></span>보관함</button>
    <button className="au-rec" onClick={record} data-qa="start"><span><b/></span>녹음 시작</button>
    <button onClick={()=>play(feature)}><span><PlayIcon size={21} fill="currentColor"/></span>{playing?'정지':'다시 듣기'}</button>
   </div>
   <button className="au-slide-in" onClick={list}><span className="au-file"><Wave seed={feature.point+2}/></span><span className="au-overflow"><b>{title}</b><small>{points[feature.point].name} · {time(feature.length)}</small></span><ChevronRight size={16}/></button>
   <div className="au-vent"><i/><i/><i/><i/><i/></div>
  </div>:v===1?<div className="au-map">
   <div className="au-map-wrap">
    <Atlas selected={loc} choose={choose}/>
    <header><button onClick={place}><MapPin size={17}/>소리 산책<ChevronDown size={16}/></button>
    <aside style={{display:"flex",alignItems:"center",gap:7}}><button data-my-record="" onClick={list} aria-label="보관함"><ListMusic size={21}/></button><MyEntry style={{height:44,width:44}}/></aside></header>
    <button aria-label="물결교로 돌아가기" className="au-center" onClick={()=>choose(0)}><LocateFixed size={21}/></button>
   </div>
   <div className="au-sheet">
    <div className="au-handle"/>
    <div className="au-map-title"><h2>{b.name}</h2><span>{mp.length}개 소리</span><button onClick={list}>전체 보기<ChevronRight size={15}/></button></div>
    <button onClick={()=>play(feature)} className="au-listen">
     <span className="au-mini"><Sleeve seed={loc}/></span>
     <span className="au-overflow"><b>{title}</b><small>{time(feature.length)} · {b.tag}</small></span>
     <span className="au-miniwave"><Wave seed={loc+2} b={sound.id?sound.progress:1}/></span>
     <span><PlayIcon size={15} fill="currentColor"/></span>
    </button>
    <button data-qa="start" className="au-cta" onClick={record}><Mic size={19}/>여기서 녹음하기</button>
   </div>
  </div>:<div className="au-albums">
    <header><div><Disc3 size={22}/>소리의 서재</div><aside style={{display:"flex",alignItems:"center",gap:8}}><button data-qa="start" onClick={()=>{setLoc(feature.point);record()}}><Plus size={18}/>새 녹음</button><MyEntry style={{padding:0}}/></aside></header>
    <button onClick={()=>play(feature)} className="au-vinyl" aria-label={title+(playing?' 정지':' 재생')}>
      <div className={'au-record '+(playing?'au-spin':'')}><span/></div>
      <div className="au-jacket"><Sleeve seed={feature.point}/></div>
    </button>
    <div className="au-playing"><div className="au-overflow"><small>{points[feature.point].name}　/　{time(feature.length)}</small><h2>{title}</h2></div>
    <button aria-label={playing?'정지':'트랙 재생'} onClick={()=>play(feature)}><PlayIcon fill="currentColor" size={21}/></button></div>
    <div className="au-pbar"><i style={{width:(sound.progress*100)+'%'}}/></div>
    <div className="au-track-title"><b>수집한 소리 <span>{clips.length}</span></b><button data-my-record="" onClick={list}>보관함 <ChevronRight size={15}/></button></div>
    {clips.slice(0,4).map(row)}
  </div>}
  </div>
  {page!=='main'&&<section key={page} className="au-layer" inert={discard}>
   <header><button aria-label="뒤로" data-qa={discard?undefined:'back'} onClick={back}><ArrowLeft size={22}/></button><b>{pages[page]}</b><span/></header>
   {page==='place'?<>
    <h2>어디에서 담을까요?</h2><FlowLink to="taskNew" label="다음 녹음 일정 잡기" subject={b.name+' · 현장 녹음'}/>
    {points.map(({name,icon:Icon,tag},i)=><button key={name} className="au-point" onClick={()=>{choose(i);back()}}><Icon size={19}/><b>{name}</b><span>{tag}</span>{loc===i?<Check size={19}/>:<ChevronRight size={19}/>}</button>)}
   </>:page==='library'?<>
    {saved&&<div role="status" className="au-saved"><Check size={18}/>새 구간이 보관함에 저장됐어요</div>}
    <input type="search" placeholder="제목이나 장소 검색" value={search} onChange={e=>find(e.target.value)} aria-label="보관함 검색"/>
    <Part family="nav" label="보관함 순서" value={sort} items={[{id:'latest',label:'최신순'},{id:'duration',label:'긴 소리 순'}]} onAction={(_:string,key:string)=>order(key)}/>
    <div className="au-track-title"><b>기록 {all.length}개</b></div>
    {all.map(row)}
    {!all.length&&<p>일치하는 소리가 없어요.</p>}
    <FlowLink to="teamSpace" label="소리 수집 멤버와 공유" subject="공동 소리 보관함"/>
    <footer><button className="au-cta" onClick={back}>{v===1?'지도에서 보기':'홈으로 돌아가기'}</button></footer>
   </>:page==='rec'?<>
    <div className="au-rec-center">
     <div className="au-flag"><i/>{recording?'모의 녹음 중':length===60?'1분 녹음 완료':'일시 정지'}</div>
     <strong>{clock(length)}</strong>
     <div className="au-animated"><Wave seed={loc+1} phase={Math.floor(length*10)}/></div>
     <span><MapPin size={16}/>{b.name}</span>
     <p>마이크를 사용하지 않는 체험이에요.<br/>시작 전 8초 분량의 소리가 포함돼요.</p>
    </div>
    <div className="au-rec-controls">
     <button disabled={length>=60} aria-label={hold?'녹음 계속':'일시 정지'} onClick={()=>freeze(!hold)}>{hold?<Play size={21}/>:<Pause size={21}/>}</button>
     <button data-qa="trim" className="au-cta" onClick={trim}><Square size={15} fill="currentColor"/>녹음 끝내고 편집</button>
    </div>
   </>:<>
    <label className="au-label">이름<input value={name} onChange={e=>rename(e.target.value)} placeholder="소리 이름"/></label>
    <div className="au-bounds"><span>저장할 구간</span><strong>{time(end-start)}</strong></div>
    <div className="au-wave-edit" onPointerDown={scrub} onPointerMove={scrub}>
      <Wave seed={loc+1} a={start/length} b={end/length}/>
      <div className="au-window" style={{left:start/length*100+'%',right:(1-end/length)*100+'%'}}/>
      {playing&&<i style={{left:(start+sound.progress*(end-start))/length*100+'%'}}/>}
    </div>
    <div className="au-bounds"><span>00:00</span><span>{time(length)}</span></div>
    <label className="au-slider">시작<input aria-label="시작" type="range" value={start} min={0} max={Math.floor(length)-1} onChange={e=>{sound.stop();setStart(Math.min(end-1,+e.target.value))}}/><b>{time(start)}</b></label>
    <label className="au-slider">끝<input aria-label="끝" type="range" value={end} min={1} max={Math.floor(length)} onChange={e=>{sound.stop();setEnd(Math.max(start+1,+e.target.value))}}/><b>{time(end)}</b></label>
    <button className="au-preview" onClick={()=>sound.play('demo',loc,start,end-start)}>{playing?<Pause size={18}/>:<Headphones size={18}/>}{playing?'듣기 중지':'선택 구간 듣기'}</button>
    {!name.trim()&&<p>저장하려면 이름을 적어 주세요.</p>}
    <footer><Part family="button" summary={name.trim()||'제목 입력'} label="선택 구간 저장" disabled={!name.trim()} onAction={save}/></footer>
   </>}
  </section>}
  {discard&&<><button hidden data-qa="back" onClick={back}/><Part family="dialog" confirmText="녹음 버리기" open label="저장하지 않은 녹음을 버릴까요?" onAction={(type:string)=>{ask(false);if(type==='confirm')open('main')}}/></>}
  {sound.error&&<div role="alert" className="au-error">이 기기에서 소리를 재생할 수 없어요.</div>}
 </div>
}
