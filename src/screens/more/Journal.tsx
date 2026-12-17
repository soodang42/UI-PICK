import {ArrowUp,Check,Heart,MessageCircle,Pause,Play,SkipBack,SkipForward,Volume2,VolumeX} from 'lucide-react'
import {useEffect,useRef,useState} from 'react'
import {Panorama} from './Graphics'
import {duration} from './state'
import type {Story} from './state'

type Props=Story&{v:number;title:string;kind:string}
const pieces=['노을 아래','초록의 새벽','파도의 간격']
const notes=[[60,64,67,71,74,71,67,64],[57,60,64,69,71,67,64,60],[62,65,69,72,77,72,69,65]]
const clock=(n:number)=>'0:'+String(Math.floor(n)).padStart(2,'0')
function Player({s,set,v,title}:Props){
  const [playing,play]=useState(false)
  const [error,fail]=useState(false)
  const audio=useRef<AudioContext|null>(null)
  const position=useRef(s.position)
  const seek=(time:number)=>{position.current=time;set({position:time})}
  const select=(track:number)=>{seek(0);set({track:(track+3)%3})}
  const toggle=async()=>{
    if(playing){play(false);return}
    try{
      const ac=audio.current??=new AudioContext()
      await ac.resume()
      if(position.current>=duration)seek(0)
      play(true);fail(false)
    }catch{fail(true)}
  }
  useEffect(()=>()=>{void audio.current?.close();audio.current=null},[])
  useEffect(()=>{
    const ac=audio.current
    if(!playing||!ac)return
    const gain=ac.createGain()
    gain.gain.value=s.muted?0:.052
    gain.connect(ac.destination)
    let t=performance.now()
    let previous=-1
    const timer=window.setInterval(()=>{
      const now=performance.now()
      const value=Math.min(duration,position.current+(now-t)/1000)
      t=now;seek(value)
      if(value>=duration){play(false);return}
      const step=Math.floor(value*2)
      if(step===previous)return
      previous=step
      const osc=ac.createOscillator(),env=ac.createGain(),start=ac.currentTime
      osc.frequency.value=440*2**((notes[s.track][step%8]-69+(Math.floor(step/8)%2?5:0))/12)
      env.gain.setValueAtTime(.001,start)
      env.gain.exponentialRampToValueAtTime(1,start+.025)
      env.gain.exponentialRampToValueAtTime(.001,start+1.4)
      osc.connect(env).connect(gain);osc.start();osc.stop(start+1.5)
    },100)
    return ()=>{window.clearInterval(timer);gain.disconnect()}
  },[playing,s.track,s.muted])
  const art=<div className="mo-sleeve" data-playing={playing}><Panorama i={s.track}/></div>
  const name=<div className="mo-trackname"><strong className="mo-title">{title}</strong><b key={s.track}>{pieces[s.track]}</b></div>
  const controls=<div className="mo-controls">
    <button aria-label="이전 곡" onClick={()=>select(s.track-1)}><SkipBack size={18} fill="currentColor"/></button>
    <button aria-label={playing?'일시 정지':'재생'} onClick={toggle}>{playing?<Pause size={21} fill="currentColor"/>:<Play size={21} fill="currentColor"/>}</button>
    <button aria-label="다음 곡" onClick={()=>select(s.track+1)}><SkipForward size={18} fill="currentColor"/></button>
    <button aria-label="음소거" aria-pressed={s.muted} onClick={()=>set({muted:!s.muted})}>{s.muted?<VolumeX size={16}/>:<Volume2 size={16}/>}</button>
  </div>
  return <>{v===2?<div className="mo-duo">{art}{name}</div>:<>{v===1&&name}{art}{v===0&&name}</>}
    <div className="mo-seek"><input aria-label="재생 위치" type="range" min="0" max={duration} step=".1" value={s.position} onChange={e=>seek(e.currentTarget.valueAsNumber)}/>
      <div className="mo-line"><small>{clock(s.position)}</small><small>{clock(duration)}</small></div></div>{controls}
    {v===2&&<div className="mo-playlist">{pieces.map((song,i)=><button key={i} aria-pressed={i===s.track} onClick={()=>select(i)}><Panorama i={i}/><b>{song}</b>{i===s.track?<Check size={15}/>:<small>{clock(duration)}</small>}</button>)}</div>}
    {error&&<small className="mo-center">이 브라우저에서 오디오를 열지 못했어요.</small>}</>
}

export function Journal(props:Props){
  const {s,set,active,updatePost,kind,title,v}=props
  const [comment,input]=useState('')
  const comments=useRef<HTMLDivElement>(null)
  const heading=<strong className="mo-title">{title}</strong>
  if(kind==='player')return <Player {...props}/>
  if(kind==='posts')return <><div className="mo-line">{heading}<small>모든 글 · {s.posts.length}</small></div>
    <div className="mo-feed">{s.posts.map((post,i)=><button key={i} aria-pressed={i===s.post} onClick={()=>set({post:i})}>
      <Panorama i={post.art}/><span><small>{post.author} · 댓글 {post.comments.length}</small><b>{post.title}</b>{v===0&&<span>{post.body}</span>}</span>
      {i===s.post&&<i><Check size={12}/></i>}</button>)}</div></>
  if(kind==='writer'){
    const covers=<div className="mo-covers">{pieces.map((name,i)=><button key={name} aria-label={name+' 표지'} aria-pressed={s.cover===i} onClick={()=>set({cover:i})}><Panorama i={i}/></button>)}</div>
    const editor=<div className="mo-editor">
      <input aria-label="글 제목" maxLength={38} value={s.headline} placeholder="제목을 적어 주세요" onChange={e=>set({headline:e.target.value})}/>
      <textarea aria-label="글 내용" maxLength={300} value={s.draft} placeholder="어떤 하루를 보냈나요?" onChange={e=>set({draft:e.target.value})}/>
      <div className="mo-line"><small>이 기기에만 일시적으로 표시돼요.</small><small>{s.draft.length} / 300</small></div></div>
    return <>{v===1&&<Panorama i={s.cover}/>}<div className="mo-line">{heading}</div>
      {v===2&&<div className="mo-preview"><Panorama i={s.cover}/><div><small>미리보기</small><b>{s.headline||'제목'}</b><p>{s.draft||'입력한 글이 여기에 보여요.'}</p></div></div>}
      {v!==0&&covers}{editor}{v===0&&covers}</>
  }
  const reactions=<div className="mo-line">{heading}<button aria-label="공감" aria-pressed={active.liked} onClick={()=>updatePost({liked:!active.liked})}>
    <Heart size={15} fill={active.liked?'currentColor':'none'}/>{Number(active.liked)}</button>
    <span><MessageCircle size={15}/>{active.comments.length}</span></div>
  const submit=()=>{
    if(!comment.trim())return
    updatePost({comments:[...active.comments,comment.trim()]});input('')
    requestAnimationFrame(()=>comments.current?.scrollTo(0,comments.current.scrollHeight))
  }
  const hero=<Panorama i={active.art}/>
  const text=<section><small>{active.author}의 기록</small><b className="mo-big">{active.title}</b><p>{active.body}</p></section>
  return <>{v===2?<div className="mo-preview">{hero}{text}</div>:v===1?<>{hero}{text}</>:<>{text}{hero}</>}{reactions}
    <div className="mo-comments" ref={comments}>{active.comments.length?active.comments.map((msg,i)=><span key={i}><b>{i===0&&active.art!==2&&active.author!=='나'?'다은':'나'}</b>{msg}</span>):<small>첫 댓글을 남겨 보세요.</small>}</div>
    <div className="mo-compose"><input aria-label="댓글" value={comment} maxLength={100} onChange={e=>input(e.target.value)} placeholder="댓글을 남겨 보세요"
      onKeyDown={e=>{if(e.key==='Enter'&&!e.nativeEvent.isComposing)submit()}}/><button aria-label="댓글 등록" disabled={!comment.trim()} onClick={submit}><ArrowUp size={16}/></button></div></>
}
