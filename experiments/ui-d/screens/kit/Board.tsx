import {useRef,useState,useEffect} from 'react'
import {createPortal} from 'react-dom'
import {ArrowRight,Check,ChevronDown,Circle,Columns3,Flag,List,Plus,RotateCcw,StickyNote,Trash2,Undo2,X} from 'lucide-react'
import './board.css'

const lanes=['todo','doing','done'] as const
type Lane=typeof lanes[number]
type Card={id:number,title:string,note:string,status:Lane,important:boolean}
type Edit=Card&{newCard?:boolean}
type Change={before:Card[],message:string}
const names:Record<Lane,string>={todo:'할 일',doing:'진행 중',done:'완료'}
const nextLane:Record<Lane,Lane>={todo:'doing',doing:'done',done:'doing'}
const moveLabel:Record<Lane,string>={todo:'시작',doing:'완료',done:'재개'}

function initialCards(app:any,v:number):Card[]{
 const steps:string[]=app.specs[v].steps||[]
 const titles=Array.from(new Set<string>([...steps,...app.features])).filter(Boolean).slice(0,5)
 return titles.map((title,i)=>({
  id:i+1,title,note:'',important:i===1,
  status:i===0&&titles.length>2?'done':i===1||i===2&&titles.length===5?'doing':'todo'
 }))
}

function Ring({done,count}:{done:number,count:number}){
 const percent=count?Math.round(100*done/count):0
 return <span className="kb-ring" role="progressbar" aria-label="카드 완료율" aria-valuenow={percent} aria-valuetext={count+'개 중 '+done+'개 완료'}>
  <svg viewBox="0 0 56 56" aria-hidden="true">
   <circle cx="28" cy="28" r="24"/>
   <circle cx="28" cy="28" r="24" pathLength="100" strokeDasharray={percent+' 100'} strokeLinecap={percent?'round':'butt'} transform="rotate(-90 28 28)"/>
  </svg>
  <b>{percent}<small>%</small></b>
 </span>
}

export function Board({app,v,slot,defaultView}:{app:any,v:number,slot:HTMLDivElement|null,defaultView?:string}){
 const [cards,setCards]=useState(()=>initialCards(app,v))
 const [list,showList]=useState(defaultView==='list')
 useEffect(()=>showList(defaultView==='list'),[defaultView])
 const [draft,edit]=useState<Edit>()
 const [previous,remember]=useState<Change>()
 const [over,hover]=useState<Lane>()
 const serial=useRef(cards.length+1)
 const dragged=useRef<number|null>(null)
 const panel=useRef<HTMLDivElement>(null)
 const origin=useRef({scroll:0,selector:''})
 const byLane=(lane:Lane)=>cards.filter(c=>c.status===lane)
 const complete=byLane('done').length
 const active=byLane('doing')[0]||byLane('todo')[0]
 const ring=<Ring done={complete} count={cards.length}/>
 function change(next:Card[],message:string){
  remember({before:cards,message})
  setCards(next)
 }
 function move(card:Card,status:Lane){
  if(card.status===status)return
  change(cards.map(c=>c.id===card.id?{...c,status}:c),'‘'+card.title+'’ → '+names[status])
  if(draft?.id===card.id)edit({...draft,status})
 }
 function open(from:HTMLButtonElement,card?:Card,lane:Lane='todo'){
  const page=panel.current?.closest('.hk-page')
  origin.current={scroll:page?.scrollTop||0,selector:from.dataset.board==='add-here'?
   '[data-board-column='+lane+'] [data-board=add-here]':'[data-board=add]'}
  edit(card||{id:serial.current++,title:'',note:'',important:false,status:lane,newCard:true})
  if(page)page.scrollTop=0
 }
 function close(){
  const caller=origin.current
  edit(undefined)
  requestAnimationFrame(()=>{
   const root=panel.current
   if(!root?.offsetWidth)return
   const page=root.closest('.hk-page')
   const target=root.querySelector<HTMLButtonElement>('[data-board=edit][data-id="'+draft?.id+'"]')||
    root.querySelector<HTMLButtonElement>(caller.selector)
   if(page)page.scrollTop=caller.scroll
   target?.focus({preventScroll:true})
   target?.scrollIntoView({block:'nearest',inline:'nearest'})
  })
 }
 function save(){
  if(!draft?.title.trim())return
  const {newCard,...edited}=draft
  const item={...edited,title:edited.title.trim(),note:edited.note.trim()}
  change(newCard?[item,...cards]:cards.map(c=>c.id===item.id?item:c),newCard?'카드를 추가했어요.':'변경 내용을 저장했어요.')
  close()
 }
 function undo(){
  if(previous){setCards(previous.before);remember(undefined)}
 }
 const widget=slot&&createPortal(<div className="kb-mini" data-board="widget">
  {ring}
  <span aria-live="polite">
   <small>{active?names[active.status]+' · ':''}{complete}/{cards.length} 완료</small>
   <b>{active?.title||(cards.length?'모두 마쳤어요!':'전체 보기에서 카드를 추가하세요.')}</b>
  </span>
  {active?<button type="button" aria-label={active.title+' '+moveLabel[active.status]} data-board="widget-move"
   onClick={()=>move(active,nextLane[active.status])}>{active.status==='doing'?<Check size={16}/>:<ArrowRight size={16}/>}{moveLabel[active.status]}</button>
   :previous&&<button type="button" data-board="widget-undo" aria-label="실행 취소" onClick={undo}><Undo2 size={18}/>취소</button>}
 </div>,slot)

 const titleButton=(c:Card)=><button type="button" data-board="edit" data-id={c.id} className="kb-title" aria-label={c.title+' 수정'} onClick={e=>open(e.currentTarget,c)}>
  <span className="kb-tags">
   {c.important&&<Flag size={13} aria-label="중요" fill="currentColor"/>}
   {c.note&&<StickyNote size={13} aria-label="메모 있음"/>}
  </span>
  <b>{c.title}</b>
  {c.note&&<small>{c.note}</small>}
 </button>

 const editor=draft&&<form className="kb-editor" data-board="editor"
  onKeyDown={e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close()}}}
  onSubmit={e=>{e.preventDefault();save()}}>
  <div className="kb-between">
   <strong>{draft.newCard?'새 카드':'카드 수정'}</strong>
   <button type="button" data-board="cancel" onClick={close} aria-label="편집 취소"><X size={21}/></button>
  </div>
  <label>카드 이름
   <input autoFocus autoComplete="off" data-board="title" value={draft.title} maxLength={70}
    placeholder="무엇을 할까요?" onChange={e=>edit({...draft,title:e.target.value})}/>
  </label>
  <label>메모
   <textarea rows={3} data-board="note" value={draft.note} maxLength={300} placeholder="필요한 내용이나 준비물을 적어 보세요."
    onChange={e=>edit({...draft,note:e.target.value})}/>
  </label>
  <fieldset><legend>진행 상태</legend>
   <div className="kb-state">{lanes.map(lane=><button type="button" key={lane} aria-pressed={draft.status===lane}
     data-board-status={lane} onClick={()=>edit({...draft,status:lane})}>
     {draft.status===lane?<Check size={16}/>:<i/>}{names[lane]}
   </button>)}</div>
  </fieldset>
  <div className="kb-between">
   <button type="button" data-board="important" aria-pressed={draft.important} onClick={()=>edit({...draft,important:!draft.important})}>
    <Flag size={16} fill={draft.important?'currentColor':'none'}/>중요 표시
   </button>
   {!draft.newCard&&<button type="button" data-board="delete" onClick={()=>{
    change(cards.filter(c=>c.id!==draft.id),'카드를 삭제했어요.');close()
   }}><Trash2 size={16}/>카드 삭제</button>}
  </div>
  <button className="kb-main" type="submit" data-board="save" disabled={!draft.title.trim()}>
   {draft.newCard?<Plus size={18}/>:<Check size={18}/>}{draft.newCard?'카드 추가':'변경 저장'}
  </button>
 </form>

 return <div className="kb-root" data-qa="editable-board" ref={panel}>
  {widget}
  {editor||<>
   <div className="kb-overview">
    <span><small>{app.title}</small><b>{!cards.length?'새 카드를 추가해 보세요':complete===cards.length?'모두 마쳤어요!':<>전체 {cards.length}개 중 <em>{complete}개 완료</em></>}</b></span>
    {ring}
   </div>
   <div className="kb-between kb-toolbar">
    <div className="kb-view" role="group" aria-label="보기 방식">
     <button type="button" data-board="board" aria-pressed={!list} onClick={()=>showList(false)}><Columns3 size={16}/>보드</button>
     <button type="button" data-board="list" aria-pressed={list} onClick={()=>showList(true)}><List size={16}/>목록</button>
    </div>
    <button type="button" data-board="add" className="kb-main" onClick={e=>open(e.currentTarget)}><Plus size={17}/>카드 추가</button>
   </div>
   <div className="kb-between kb-notice">
    <span role="status">{previous?.message||'카드를 눌러 이름과 메모를 수정하세요.'}</span>
    {previous&&<button type="button" data-board="undo" onClick={undo}><Undo2 size={15}/>실행 취소</button>}
   </div>
   {list?<div className="kb-list" data-board="rows">
    {!cards.length&&<p>첫 카드를 추가해 보세요.</p>}
    {cards.map(c=><div className="kb-row" data-status={c.status} key={c.id}>
     <button type="button" aria-label={c.title+' 완료'} aria-pressed={c.status==='done'} data-board="complete"
      onClick={()=>move(c,c.status==='done'?'doing':'done')}>
      {c.status==='done'?<span><Check size={15} strokeWidth={3}/></span>:<Circle size={22} strokeWidth={1.6}/>}
     </button>
     {titleButton(c)}
     <label className="kb-select">
      <select aria-label={c.title+' 상태'} data-board="select" value={c.status} onChange={e=>move(c,e.target.value as Lane)}>
       {lanes.map(lane=><option key={lane} value={lane}>{names[lane]}</option>)}
      </select><ChevronDown size={15}/>
     </label>
    </div>)}
   </div>:<div className="kb-columns" data-board="columns">
    {lanes.map(lane=>{
     const items=byLane(lane)
     return <section key={lane} aria-label={names[lane]+' 열'} data-board-column={lane} data-over={over===lane}
      onDragOver={e=>{if(dragged.current!==null){e.preventDefault();hover(lane)}}}
      onDrop={e=>{
       e.preventDefault()
       const card=cards.find(c=>c.id===dragged.current)
       if(card)move(card,lane)
       dragged.current=null;hover(undefined)
      }}>
      <h3><i/>{names[lane]}<small>{items.length}</small></h3>
      {items.map(c=><div className="kb-card" data-status={c.status} key={c.id} draggable
        onDragStart={e=>{dragged.current=c.id;e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',String(c.id))}}
        onDragEnd={()=>{dragged.current=null;hover(undefined)}}>
       {titleButton(c)}
       <button type="button" data-board="move" aria-label={c.title+' '+moveLabel[lane]} onClick={()=>move(c,nextLane[lane])}>
        {lane==='done'?<RotateCcw size={14}/>:lane==='doing'?<Check size={15} strokeWidth={2.6}/>:<ArrowRight size={15}/>}{moveLabel[lane]}
       </button>
      </div>)}
      <button type="button" data-board="add-here" aria-label={names[lane]+' 열에 카드 추가'} onClick={e=>open(e.currentTarget,undefined,lane)}>
       <Plus size={18}/>
      </button>
     </section>
    })}
   </div>}
  </>}
 </div>
}
