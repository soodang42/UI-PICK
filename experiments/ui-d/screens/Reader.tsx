import {useEffect,useRef} from 'react'
import {ArrowDown,ArrowUp,AudioLines,BookOpen,BookmarkCheck,Check,ChevronRight,Download,FileText,Highlighter,ListMusic,Pause,Play,Plus,RotateCcw,RotateCw,SkipForward,Timer,Trash2} from 'lucide-react'
import {Hero,Line,Next,Choices,Done,type PageProps} from './Journeys'
import sea from './apps/night/art1.webp'
import forest from './apps/night/art2.webp'
import night from './apps/night/art0.webp'
import './reader.css'

const books=[
 {name:'바다의 작은 창',by:'윤서',tag:'산문',pic:sea,chapters:['물결의 편지','유리 한 조각','창에 걸린 바다'],lines:[
 '파도가 밤새 해변의 모래를 한 장씩 넘겼다. 아침에 문을 열자 어제의 발자국이 사라져 있었다.',
 '맨발로 물가를 걷다가 납작한 돌을 하나 뒤집었다. 그 아래에 아주 작은 바다가 있었다.',
 '손바닥에 올리니 초록 유리였다. 모서리를 둥글게 만드는 데 얼마나 많은 여름이 필요했을까.',
 '유리를 들고 집으로 돌아왔다. 현관에서 모래를 털고 작은 상자를 꺼냈다.',
 '상자에는 먼저 만난 조각이 여섯 개 있었다. 칠월의 흰 조각과 구월의 푸른 조각 사이를 비웠다.',
 '일곱 번째 유리는 마치 그 자리를 알고 있었다는 듯 사뿐히 내려앉았다.',
 '그날 저녁에는 가느다란 철사로 조각들을 엮었다. 창문 한가운데에 작은 창을 달았다.',
 '빛이 기울자 벽 위에 초록 파도가 생겼다. 바람이 불 때마다 아주 조금씩 흔들렸다.',
 '떠나온 바다도 가끔은 나를 따라온다. 오늘은 저 작은 창을 통해서.'
 ]},
 {name:'숲은 천천히',by:'이현',tag:'자연 일기',pic:forest,chapters:['첫 번째 쉼터','나무의 시계','돌아오는 길'],lines:[
 '산길을 오르는 동안 나는 매번 시계를 보았다. 그때마다 새 한 마리가 먼저 앞질러 갔다.',
 '첫 번째 쉼터에서 가방을 내렸다. 벌써 한참을 기다린 듯 새는 낮은 가지에 앉아 있었다.',
 '나는 시계를 풀어 주머니에 넣었다. 그제야 풀벌레 소리도 제자리에 앉았다.',
 '잘린 나무의 단면에는 촘촘한 원이 있었다. 손가락으로 한 바퀴를 따라가 보았다.',
 '나무는 한 해에 한 바퀴씩 돈다. 가끔은 세상의 모든 시계가 이 속도로 가면 좋겠다.',
 '가장 안쪽의 원은 작은 점에 가까웠다. 내게도 저런 봄이 있었겠지.',
 '해가 등 뒤로 넘어가자 흙길은 조금 더 부드러워졌다. 신발 밑창에 솔잎이 붙었다.',
 '아까 그 새가 어딘가에서 짧게 울었다. 오늘은 나도 비슷한 소리로 대답했다.',
 '집에 돌아와 주머니를 비웠다. 시계와 함께 마른 잎 하나가 가만히 떨어졌다.'
 ]},
 {name:'밤을 건너는 빛',by:'문하',tag:'짧은 소설',pic:night,chapters:['불을 끄는 도시','새벽 열차','도착'],lines:[
 '불을 끄는 일이 직업인 사람이 있었다. 마지막 전차가 떠난 뒤 그는 역의 불을 하나씩 껐다.',
 '매표소와 대합실, 우산꽂이 위의 둥근 전등까지. 다만 플랫폼 끝의 전등은 늘 켜 두었다.',
 '누군가가 그 까닭을 물을 때면 그는 먼 북쪽의 작은 도시 이름을 댔다.',
 '겨울이 깊은 밤, 그 도시에서 아주 느린 열차가 출발했다. 손님은 단 한 명이었다.',
 '손님은 무릎에 편지 한 통을 올려놓고 차창 밖으로 흔들리는 초록빛을 보고 있었다.',
 '편지의 마지막 줄에는 이렇게 적혀 있었다. 길을 잃지 않도록 불을 켜 둘게.',
 '새벽 네 시에 열차가 멈추었다. 손님은 플랫폼 끝의 불빛을 향해 걸었다.',
 '낡은 모자를 쓴 사람이 그 아래에서 팔을 벌렸다. 오래된 약속도 잠에서 깨어났다.',
 '도시에 첫 햇살이 비쳤다. 그날 그는 처음으로 마지막 전등까지 끌 수 있었다.'
 ]}
]
const rates=[.75,1,1.25,1.5,2],timerNames=['끄기','15초 뒤','1분 뒤','3분 뒤','이번 편이 끝날 때'],lengths=[0,15,60,180,0]
const stamp=(s:number)=>String(Math.floor(s/60)).padStart(2,'0')+':'+String(Math.floor(s%60)).padStart(2,'0')
type Mark={tone:number,note:string}
const tones=['#FDE693','#ADE9C2','#FFD0CD']
export function Reader({page,v,set,data:d,go,root,notify,brand}:PageProps){
 const id:number=d.rrId??v,x=books[id],queue:number[]=d.rrQueue??[(v+1)%3,(v+2)%3],rate=rates[d.rrRate??1]
 const running=!!d.rrPlaying,ends=d.rrEnd||0,remaining=d.rrRemain||0
 const marks:Record<number,Mark>=d.rrMarks?.[id]||{},cached:number[]=d.rrCached||[]
 const at=(i:number):number=>d.rrAt?.[i]??(i===v?32:0)
 const t=at(id),line=Math.min(8,Math.floor(t/10)),ch=Math.floor(line/3),saved=cached.includes(id)
 const setTime=(s:number)=>({rrAt:{...d.rrAt,[id]:Math.max(0,Math.min(90,s))}})
 const audio=useRef<AudioContext|null>(null)
 function activate(){
  if(!window.AudioContext)return
  if(!audio.current)audio.current=new AudioContext()
  void audio.current.resume().catch(()=>{})
 }
 function pick(i:number,play=false){
  if(play)activate()
  set({rrId:i,rrPlaying:play,rrQueue:queue.filter(j=>j!==i),rrAt:{...d.rrAt,[i]:at(i)>=90?0:at(i)}})
  if(page==='listen'&&play)return
  go(play?'listen':'continueRead')
 }
 const advance=()=>queue.length?pick(queue[0],true):set({rrPlaying:false})
 function toggle(){
  if(!running)activate()
  set({rrPlaying:!running,...(t>=90?setTime(0):{})})
 }
 useEffect(()=>()=>{void audio.current?.close()},[])
 useEffect(()=>{
  const a=audio.current
  if(!a||!running)return
  let step=0
  const gain=a.createGain()
  gain.gain.value=.048;gain.connect(a.destination)
  const theme=()=>{
   const notes=[[0,7,12,16,14,7,4,11],[0,2,7,9,14,9,12,4],[0,3,7,12,14,15,10,7]][id]
   const at=a.currentTime,voice=a.createOscillator(),vol=a.createGain()
   voice.frequency.value=[174.6,220,146.8][id]*2**(notes[step++%8]/12)
   vol.gain.setValueAtTime(.001,at);vol.gain.linearRampToValueAtTime(.7,at+.1);vol.gain.exponentialRampToValueAtTime(.001,at+2.1)
   voice.connect(vol);vol.connect(gain);voice.start();voice.stop(at+2.2)
  }
  theme()
  const h=window.setInterval(theme,750/rate)
  return()=>{clearInterval(h);gain.disconnect()}
 },[running,id,rate])
 useEffect(()=>{
  if(!running)return
  if(t>=90){
   if(ends===4){set({rrPlaying:false,rrEnd:0});notify('한 편을 다 읽고 멈췄어요.')}
   else advance()
   return
  }
  const h=window.setTimeout(()=>set(setTime(t+rate)),1000)
  return()=>clearTimeout(h)
 },[running,t,id,rate,ends])
 useEffect(()=>{
  if(remaining<=0)return
  const h=window.setTimeout(()=>{
   if(remaining===1){set({rrPlaying:false,rrRemain:0,rrEnd:0});notify('취침 타이머가 끝났어요.')}
   else set({rrRemain:remaining-1})
  },1000)
  return()=>clearTimeout(h)
 },[remaining])
 function gotoText(n:number,to='readPage'){set({...setTime(n*10),rrPlaying:false});go(to)}
 function cover(i:number){
  const book=books[i]
  return <div className="rr-cover"><img alt="" src={book.pic}/><span>{book.tag}<br/><b>{book.name}</b></span></div>
 }
 const resume=<button className="rr-banner" onClick={()=>go('continueRead')}>
  {cover(id)}<div><small>{t>=90?'완독':t?'이어 읽기':'첫 장 읽기'} · {x.by}</small><h2>{x.name}</h2><p>{ch+1}장　{x.chapters[ch]}</p>
  <i><b style={{width:t/90*100+'%'}}/></i><small>{Math.floor(t/90*100)}%　·　{stamp(90-t)} 남음</small></div><ChevronRight size={18}/>
 </button>
 const bookRow=(i:number)=><button className="rr-line" onClick={()=>pick(i)} key={i}>
  {cover(i)}<span><b>{books[i].name}</b><small>{books[i].by} · {books[i].tag}　{cached.includes(i)?'저장됨':stamp(90-at(i))}</small></span><ChevronRight size={18}/></button>
 const controller=<div className="rr-play"><button aria-label="10초 전" onClick={()=>set(setTime(t-10))}><RotateCcw/>10</button><button aria-label={running?'일시 정지':'재생'} data-do="play" onClick={toggle}>{running?<Pause size={25} fill="currentColor"/>:<Play size={25} fill="currentColor"/>}</button><button aria-label="10초 후" onClick={()=>set(setTime(t+10))}>10<RotateCw/></button></div>
 if(page==='library'){
  const mode=d.rrFilter||0
  const rows=[0,1,2].filter(i=>mode===0||(mode===1?cached.includes(i):Object.keys(d.rrMarks?.[i]||{}).length))
  return <><div className="j-row"><h1>나의 서재</h1><button className="rr-link" onClick={()=>go('nowQueue')}><ListMusic size={18}/> 대기열 {queue.length}</button></div>
   {resume}
   <Choices items={['모든 책','저장한 책','밑줄 친 책']} selected={mode} change={rrFilter=>set({rrFilter})}/>
   {!rows.length?<><p className="j-note">{mode===1?'저장한 책이 없어요.':'본문에서 밑줄을 그은 책이 여기에 모여요.'}</p><Next muted go={()=>go(mode===1?'download':'readPage')}>{mode===1?'현재 책 저장하기':'본문 읽기'}</Next></>:<div className="rr-books">{rows.map(bookRow)}</div>}
   <Next muted go={()=>go('listen')}>재생 화면 열기</Next></>
 }
 if(page==='listen')return <>
  <div className="rr-player">{cover(id)}<div><small>{x.by}　·　{x.tag}</small><h1>{x.name}</h1></div></div>
  <button className="rr-verse" onClick={()=>go('transcript')}>{x.lines[line]}</button>
  <div className="rr-range"><input aria-label="재생 위치" min="0" max="90" step=".25" type="range" value={t} onChange={e=>set(setTime(+e.target.value))}/><div className="j-row"><small>{stamp(t)}</small><small>{stamp(90)}</small></div></div>
  {controller}
  <div className="rr-options">
   <button onClick={()=>go('rate')}><strong>{rate}×</strong>배속</button>
   <button onClick={()=>go('sleepTimer')}><Timer size={20}/>{remaining?stamp(remaining):ends===4?'이번 편':'타이머'}</button>
   <button onClick={()=>go('nowQueue')}><ListMusic size={20}/>대기열</button>
   <button onClick={()=>go('download')}>{saved?<BookmarkCheck size={20}/>:<Download size={20}/>}{saved?'저장됨':'저장'}</button>
   <button onClick={()=>go('transcript')}><FileText size={20}/>자막</button>
  </div>
  <p className="j-sub">연주에 맞춰 10초마다 다음 문장이 펼쳐져요.</p>
  <Next muted go={()=>{set({rrPlaying:false});go('readPage')}}>본문 읽기</Next>
 </>
 if(page==='nowQueue'){
  const swap=(a:number,b:number)=>{const q=[...queue];[q[a],q[b]]=[q[b],q[a]];set({rrQueue:q})}
  const more=[0,1,2].filter(i=>i!==id&&!queue.includes(i))
  return <><Hero Icon={AudioLines} label="현재 선택">{x.name}</Hero>
   <Next go={()=>go('listen')}>재생 화면 열기</Next>
   <h2>다음 순서　{queue.length}</h2>
   {queue.length?queue.map((i,k)=><div key={i} className="rr-queue">
    <button onClick={()=>pick(i,true)}>{cover(i)}{books[i].name}</button>
    <button aria-label="위로" disabled={k===0} onClick={()=>swap(k,k-1)}><ArrowUp size={17}/></button>
    <button aria-label="아래로" disabled={k===queue.length-1} onClick={()=>swap(k,k+1)}><ArrowDown size={17}/></button>
    <button aria-label="목록에서 빼기" onClick={()=>set({rrQueue:queue.filter(j=>j!==i)})}><Trash2 size={17}/></button></div>):<p className="j-sub">이번 편이 끝나면 멈춰요.</p>}
   {!!more.length&&<><h3>대기열에 추가</h3>{more.map(i=><Line key={i} Icon={Plus} label={books[i].name} go={()=>set({rrQueue:[...queue,i]})}/>)}</>}
   <div className="j-foot"><Next disabled={!queue.length} go={advance}><SkipForward size={17}/>다음 편 재생</Next><Next muted go={()=>root('library')}>서재로</Next></div></>
 }
 if(page==='rate'||page==='sleepTimer'){
  const speed=page==='rate',options=speed?rates.map(r=>r===1?'1배속 · 기본':r+'배속'):timerNames
  return <><Hero Icon={speed?AudioLines:Timer} label={x.name} caption={speed?'연주와 자막 속도를 함께 바꿔요.':remaining?stamp(remaining)+' 후 재생이 멈춰요.':'선택한 시간부터 바로 계산해요.'}>{speed?'재생 속도':'언제 멈출까요?'}</Hero>
   <div className="j-card">{options.map((s,i)=><Line key={s} label={s} selected={i===(speed?d.rrRate??1:ends)} go={()=>{set(speed?{rrRate:i}:{rrEnd:i,rrRemain:lengths[i]});notify(s+' 적용');go('listen')}}/>)}</div>
   <div className="j-foot"><Next muted go={()=>go('listen')}>재생 화면으로</Next></div></>
 }
 if(page==='download'){
  const save=()=>{
   const text=[x.name+' / '+x.by,'',...x.chapters.flatMap((chapter,i)=>[`${i+1}장　${chapter}`,...x.lines.slice(i*3,i*3+3),''])].join('\n\n')
   const url=URL.createObjectURL(new Blob(['\uFEFF',text],{type:'text/plain;charset=utf-8'}))
   const link=document.createElement('a')
   link.href=url;link.download=x.name+'.txt';link.click()
   window.setTimeout(()=>URL.revokeObjectURL(url),30000)
   set({rrCached:[id,...cached.filter(i=>i!==id)]});go('downloaded')
  }
  return <>{resume}<Hero Icon={Download} caption="본문 전체를 텍스트 파일로 내려받아요. 음악과 개인 메모는 포함하지 않아요.">오프라인에서 읽기</Hero>
   <div className="j-card"><Line Icon={FileText} label={x.name+'.txt'} value="3개 장"/></div>
   <div className="j-foot"><Next go={save}>{saved?'파일 다시 받기':'본문 파일 받기'}</Next>
   {saved&&<Next muted go={()=>{set({rrCached:cached.filter(x=>x!==id)});notify('저장 목록에서만 뺐어요.')}}>저장 목록에서 빼기</Next>}</div></>
 }
 if(page==='downloaded')return <Done title="본문을 준비했어요" caption={x.name+'.txt 파일은 브라우저 다운로드 목록에서 확인하세요.'}><Next go={()=>go('readPage')}>지금 읽기</Next><Next muted go={()=>root('library')}>서재로</Next></Done>
 if(page==='transcript')return <><div className="j-row"><h2>{x.name}</h2><button className="rr-link" onClick={()=>go('listen')}>재생 화면</button></div>
  <div className="rr-subtitles">{x.lines.map((s,i)=><button key={s} aria-pressed={line===i} onClick={()=>set(setTime(i*10))}><time>{stamp(i*10)}</time>{s}</button>)}</div>
  <div className="rr-fixed">{controller}</div></>
 if(page==='chapters')return <>{resume}<h2>목차</h2><div className="j-card">
  {x.chapters.map((s,i)=><Line key={s} label={`${i+1}. ${s}`} value={stamp(i*30)} selected={ch===i} go={()=>gotoText(i*3)}/>)}</div>
  <h3>내 밑줄　{Object.keys(marks).length}</h3>
  {Object.keys(marks).length?Object.entries(marks).map(([k,m])=><Line key={k} label={x.lines[+k]} desc={m.note} Icon={Highlighter} go={()=>gotoText(+k,'highlight')}/>):<p className="j-sub">본문의 문장을 누르면 밑줄과 메모를 남길 수 있어요.</p>}
  <Next muted go={()=>root('library')}>서재로</Next></>
 if(page==='readPage'){
  const font:number=d.rrFont??1
  return <><div className="j-row"><button className="rr-link" onClick={()=>go('chapters')}><BookOpen size={17}/>목차</button>
   <button className="rr-link" onClick={()=>set({rrFont:(font+1)%3})}>글자　{['작게','보통','크게'][font]}</button>
   <button className="rr-link" onClick={()=>go('listen')}><AudioLines size={17}/>듣기</button></div>
   <article className="rr-paper"><small>{x.name}　·　{ch+1} / 3</small><h1>{x.chapters[ch]}</h1>
    {x.lines.map((s,i)=>Math.floor(i/3)===ch&&<button key={s} style={{fontSize:[16,18,22][font]}} onClick={()=>gotoText(i,'highlight')}>
     {marks[i]?<mark style={{background:tones[marks[i].tone]}}>{s}</mark>:s}
    </button>)}</article>
   <p className="j-sub">문장을 누르면 밑줄을 긋고 메모할 수 있어요.</p>
   <div className="j-foot"><div className="j-grid"><Next muted disabled={ch===0} go={()=>gotoText((ch-1)*3)}>이전 장</Next>
    <Next go={()=>{if(ch<2)gotoText((ch+1)*3);else{set(setTime(90));root('library')}}}>{ch<2?'다음 장':'다 읽었어요'}</Next></div></div></>
 }
 if(page==='highlight'){
  const key=id+'-'+line,mark:Mark=marks[line],draft:Mark=d.rrDraft?.[key]||mark||{tone:0,note:''}
  const edit=(fields:Partial<Mark>)=>set({rrDraft:{...d.rrDraft,[key]:{...draft,...fields}}})
  function complete(remove=false){const fresh={...marks}
   if(remove)delete fresh[line];else fresh[line]=draft
   set({rrMarks:{...d.rrMarks,[id]:fresh},rrDraft:{...d.rrDraft,[key]:undefined}});go('readPage');notify(remove?'밑줄을 지웠어요.':'밑줄과 메모를 저장했어요.')
  }
  return <><article className="rr-paper"><small>{x.name}　·　{ch+1}장</small><p><mark style={{background:tones[draft.tone]}}>{x.lines[line]}</mark></p></article>
   <div className="rr-colors">{tones.map((tone,i)=><button style={{background:tone}} key={tone} aria-label={['노랑','초록','분홍'][i]} aria-pressed={i===draft.tone} onClick={()=>edit({tone:i})}>{i===draft.tone&&<Check size={20}/>}</button>)}</div>
   <label className="j-field">메모<textarea rows={4} value={draft.note} placeholder="기억하고 싶은 생각을 적어 보세요" onChange={e=>edit({note:e.target.value})}/></label>
   <div className="j-foot"><Next go={()=>complete()}>밑줄 저장</Next>{mark&&<Next muted go={()=>complete(true)}>밑줄과 메모 삭제</Next>}</div></>
 }
 return <><div className="rr-player">{cover(id)}<div><small>{brand}　·　{x.by}</small><h1>{x.name}</h1></div></div>
  <div className="j-card"><Line label={x.chapters[ch]} desc={x.lines[line]} value={Math.floor(t/90*100)+'%'}/><Line Icon={BookOpen} label="목차와 메모" go={()=>go('chapters')}/><Line Icon={Download} label="오프라인 저장" go={()=>go('download')}/></div>
  <div className="j-foot"><Next go={()=>{set({rrPlaying:false,...(t===90?setTime(0):{})});go('readPage')}}>{t===90?'다시 읽기':t?'이어서 읽기':'처음부터 읽기'}</Next><Next muted go={()=>go('listen')}>연주와 함께 듣기</Next></div></>
}
