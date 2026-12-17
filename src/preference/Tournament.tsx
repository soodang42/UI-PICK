import {useEffect,useRef,useState} from 'react'
import type {CSSProperties} from 'react'
import {ArrowLeft, ArrowRight, Check, ChevronRight, Heart, Plus, RotateCcw, SkipForward, SlidersHorizontal, Type, X} from 'lucide-react'
import {Dialog,Switch} from '../Home'
import type {Taste} from '../types'
import {cleanTaste,compare,designs,describeTaste,fontName,fonts,motionName,motions,starterStyles,type Choice} from './model'
import './preference.css'

const rounds=4
function ink(color:string){
  const [r,g,b]=color.slice(1).match(/../g)!.map(hex=>{
    const x=parseInt(hex,16)/255
    return x<=.04045?x/12.92:((x+.055)/1.055)**2.4
  })
  return r*.2126+g*.7152+b*.0722>.18?'#121722':'#fff'
}

function Preview({taste:t}:{taste:Taste}){
  const {font,spacing,color,radius,structure,motion,large}=t
  return <span className="tp-frame" aria-hidden="true">
    <span className="tp-paper" data-structure={structure} data-large={large} style={{
      '--t':color,'--t-ink':ink(color),'--t-r':radius+'px','--t-gap':spacing+'px',fontFamily:font+', Pretendard, sans-serif'
    } as CSSProperties}>
      <span className="tp-mock-head"><span><small>6월 12일 금요일</small><strong>오늘의 할 일</strong></span>
        <span className="tp-ring"><b>2/3</b></span>
      </span>
      <span className="tp-mock-list" data-t-motion={motion} key={[motion,structure].join('/')}>
        {['아침 산책','책 10쪽 읽기','하루 기록'].map((task,i)=>
          <span key={task}><i>{i<2&&<Check size={13} strokeWidth={3}/>}</i><b>{task}</b><small>{['08:00','14:30','19:00'][i]}</small></span>)}
      </span>
      <span className="tp-add"><Plus size={15} strokeWidth={2.5}/> 할 일 추가</span>
    </span>
  </span>
}
function Segments<T extends number|string>({name,value,options,change}:{
  name:string;value:T;options:readonly (readonly [T,string])[];change:(next:T)=>void
}){
  return <div className="tp-option"><b>{name}</b>
    <div className="tp-segments" role="group" aria-label={name}>{options.map(([key,label])=>
      <button key={key} aria-pressed={key===value} onClick={()=>change(key)}>{label}</button>)}
    </div>
  </div>
}
type Props={initial?:Taste;close:()=>void;confirm:(value:Taste)=>void;large:boolean}
export function Tournament({initial,close,confirm,large}:Props){
  const original=cleanTaste(initial)
  const entries=starterStyles(large)
  if(original){
    const match=entries.findIndex(x=>JSON.stringify(x.taste)===JSON.stringify(original))
    if(match>=0)entries.splice(match,1)
    entries.unshift({name:'현재 설정',taste:original})
  }
  const [votes,vote]=useState<Choice[]>([])
  const [draft,set]=useState<Taste>()
  const [replay,play]=useState(0)
  const wrap=useRef<HTMLDivElement>(null)
  const {pair,result,total,common,conflicts}=compare(entries,votes)
  const backTop=()=>{
    const box=wrap.current
    requestAnimationFrame(()=>{
      box?.closest('dialog')?.scrollTo({top:0})
      box?.querySelector<HTMLElement>('h3')?.focus({preventScroll:true})
    })
  }
  const restart=()=>{set(undefined);vote([]);play(0);backTop()}
  useEffect(backTop,[])
  const undo=()=>{set(undefined);vote(votes.slice(0,-1));backTop()}
  const choose=(action:Choice)=>{
    const next=[...votes,action]
    vote(next)
    if(next.length===rounds)set(compare(entries,next).result)
    backTop()
  }
  const adjust=(values:Partial<Taste>)=>set({...draft!,...values})
  const free=()=>{set(result);backTop()}
  const last=votes.at(-1)
  const carry=last==='first'||last==='second'||last==='both'
  return <Dialog title="디자인 취향 찾기" close={close} width={834}>
    <div className="tp" ref={wrap}>
      {!draft?<><div className="tp-lead">
        <div><small aria-live="polite">비교 {votes.length+1} / {rounds}</small>
          <h3 tabIndex={-1}>어느 쪽이 더 마음에 드나요?</h3></div>
        <button className="btn ghost small" onClick={free}><SlidersHorizontal size={15}/>직접 설정</button>
      </div>
      <div className="tp-steps" aria-hidden="true">{Array.from({length:rounds},(_,i)=><i key={i} data-fill={i<=votes.length}/>)}</div>
      <div className="tp-pair">
        {pair.map(({name,taste},i)=><button className="tp-choice" key={name+'-'+votes.length} aria-label={(i?'B':'A')+'안 선택 · '+name}
          onClick={()=>choose(i?'second':'first')}>
          <span className="tp-cap"><span>{i?'B':'A'}</span>{name}
            {!i&&carry?<small>{last==='both'?'공동 선택':'이전 선택'}</small>:<ChevronRight size={16}/>}
          </span>
          <Preview taste={taste} key={replay}/>
          <span className="tp-meta">{fontName(taste.font)} · {taste.structure==='cards'?'카드형':'목록형'} · {motionName(taste.motion)}</span>
        </button>)}
      </div>
      <div className="tp-decide">
        <button className="btn" onClick={()=>choose('both')}><Heart size={16}/>둘 다 좋아요</button>
        <button className="btn" onClick={()=>choose('neither')}><X size={16}/>둘 다 싫어요</button>
        <button className="btn ghost" onClick={()=>choose('skip')}><SkipForward size={15}/>건너뛰기</button>
      </div>
      <div className="tp-end">
        <button className="btn ghost small" disabled={!votes.length} onClick={undo}><ArrowLeft size={15}/>이전</button>
        <button className="btn ghost small" onClick={()=>play(replay+1)}><RotateCcw size={14}/>움직임 다시 보기</button>
        <button className="btn ghost small" onClick={restart}>다시 시작</button>
      </div></>:<>
        <div className="tp-lead">
          <div><small>{total?'선호 설정':'직접 설정'}</small>
            <h3 tabIndex={-1}>{total?'고른 디자인을 바탕으로 정리했어요':'원하는 스타일을 골라 주세요'}</h3></div>
          <button className="btn ghost small" onClick={restart}><RotateCcw size={14}/>다시 시작</button>
        </div>
        <div className="tp-result">
          <div>
            <Preview taste={draft} key={replay}/>
            <div className="tp-summary">
              <p aria-live="polite">{describeTaste(draft)}</p>
              {common.length>0&&<p>반복해서 고른 {common.join(', ')} 설정을 반영했어요.</p>}
              {!!conflicts.length&&<p className="tp-conflict">{conflicts.join(', ')} 항목은 선호가 비슷했어요. 원하는 값을 직접 골라 주세요.</p>}
              {!total&&<p>비교 결과가 없어 {original?'기존 설정':'기본값'}부터 보여 드려요.</p>}
            </div>
          </div>
          <div className="tp-controls">
            <div className="tp-option"><b>색상</b><div className="tp-swatches" role="group" aria-label="색상">
              {designs.map(([name,color])=><button key={color} style={{background:color}}
                aria-label={name} aria-pressed={draft.color.toLowerCase()===color} onClick={()=>adjust({color})}>
                {draft.color.toLowerCase()===color&&<Check size={15} strokeWidth={3}/>}</button>)}
              <label><Plus size={15}/><input type="color" aria-label="직접 고른 색상" value={draft.color} onChange={e=>adjust({color:e.target.value})}/></label>
            </div></div>
            <Segments name="글꼴" value={draft.font} options={fonts.map(name=>[name,fontName(name)])} change={font=>adjust({font})}/>
            <Segments name="모서리" value={draft.radius} options={[[0,'각지게'],[12,'살짝 둥글게'],[24,'둥글게']]} change={radius=>adjust({radius})}/>
            <Segments name="여백" value={draft.spacing} options={[[8,'좁게'],[14,'보통'],[22,'넉넉하게']]} change={spacing=>adjust({spacing})}/>
            <Segments name="구성" value={draft.structure} options={[['cards','카드형'],['list','목록형']] as const} change={structure=>adjust({structure})}/>
            <Segments name="움직임" value={draft.motion} options={motions.map(name=>[name,motionName(name)])} change={motion=>{adjust({motion});play(replay+1)}}/>
            <div className="tp-access">
              <Type size={18}/><span><b>큰 글자</b><small>{large?'글자를 크게 보는 이용자에게 추천해요.':'작은 글자가 불편하면 켜 보세요.'}</small></span>
              <Switch checked={draft.large} onChange={()=>adjust({large:!draft.large})} label="큰 글자"/>
            </div>
          </div>
        </div>
        <div className="tp-end">
          <button className="btn ghost small" onClick={votes.length===rounds?undo:()=>set(undefined)}><ArrowLeft size={15}/>비교로</button>
          <button className="btn primary" onClick={()=>confirm({...draft})}>이 설정으로 적용<ArrowRight size={16}/></button>
        </div>
      </>}
    </div>
  </Dialog>
}
