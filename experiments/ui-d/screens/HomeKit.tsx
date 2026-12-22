import {createPortal} from 'react-dom'
import {widgets,widgetFor,widgetName} from './widget'
import {Activity,useContext,useEffect,useLayoutEffect,useRef,useState,type CSSProperties} from 'react'
import {ArrowLeft,ArrowUpDown,Check,ChevronRight,Circle,LayoutGrid,Pause,Play,Plus,RotateCcw,Trash2,X} from 'lucide-react'
import {Pref} from './parts'
import {useFlow} from './account'
import {Demo} from './kit/Demo'
import {taskTitle} from './kit/headings'
import {Chart} from './kit/Chart'
import {Board} from './kit/Board'
import {pinned,sampleInfo,unpack,getBlock,type Block,type SimpleBlock} from './assembly'
import {iconFor} from './kitIcons'
import {presentation} from './visual'
import './home-kit.css'
import './visual/kit.css'


const own:readonly string[]=widgets
type Page=Block|'all'
export function HomeKit({app,v,home}:{app:any,v:number,home:boolean}){
 const {selected}=useContext(Pref),flow=useFlow()
 const chosen=unpack(selected.kit),first=pinned(selected),[page,open]=useState<Page|undefined>(first)
 useLayoutEffect(()=>{open(first)},[first])
 const widget=widgetFor(selected.kitWidget)
 const [slot,mount]=useState<HTMLDivElement|null>(null)
 const current=page==='all'?chosen.length>0:!!page&&(chosen.includes(page)||widget===page)
 const active=!!page&&current&&home
 const previousKit=useRef(selected.kit)
 useLayoutEffect(()=>{
  if(previousKit.current!==selected.kit&&home){
   const old=unpack(previousKit.current)
   const added=chosen.filter(id=>!old.includes(id))
   if(added.length>1)open(undefined)
   else if(added[0]===chosen[0]&&chosen[0]&&sampleInfo(chosen[0]))open(chosen[0])
  }
  previousKit.current=selected.kit
 },[selected.kit,home])
 const main=useRef<HTMLElement>(null),button=useRef<HTMLButtonElement|null>(null)
 useLayoutEffect(()=>{
  // A replacement queued in the preceding effect must win over closing the old page.
  if(page&&!current)open(latest=>latest===page?undefined:latest)
  if(!active||!main.current)return
  const surface=main.current.closest('.device-body')?.querySelector<HTMLElement>('.an-frame')
  if(surface)surface.inert=true
  main.current.scrollTop=0
  main.current.focus({preventScroll:true})
  return ()=>{if(surface)surface.inert=false}
 },[active,current,page])
 function visit(id:Page,caller:HTMLButtonElement){
  if(!active)button.current=caller
  if(id==='all'||own.includes(id)||sampleInfo(id))open(id)
  else flow(id)
 }
 function back(){
  open(undefined)
  requestAnimationFrame(()=>button.current?.focus({preventScroll:true}))
 }
 if(!chosen.length&&!widget)return null
 const short=chosen.length>3?chosen.slice(0,2):chosen
 const expanded=page==='all'
 const samplePage=sampleInfo(page||'')
 const heading=expanded?'바로가기':samplePage?taskTitle(samplePage.id):getBlock(page||'')?.[1]
 const craft=presentation(app.specs[v].theme)
 const style=selected.kitStyle||craft.links
 const label=(id:Block)=>{
  const name=getBlock(id)![1]
  return chosen.filter(k=>getBlock(k)![1]===name).length>1?sampleInfo(id)?.name||name:name
 }
 return <>
  <div className="hk-bar" data-craft={selected.kitStyle?undefined:craft.style} style={craft.contrast as CSSProperties} data-widget={widget} data-links={chosen.length>0} data-hk-pos={selected.kitPos==='bottom'?'bottom':'top'} data-hk-look={style} inert={active||!home} aria-label="홈 바로가기">
   {widget&&<div className="hk-widget">
    <button type="button" aria-label={widgetName(widget)+' 크게 열기'} onClick={e=>visit(widget,e.currentTarget)}><b>{widgetName(widget)}</b><span>전체 보기<ChevronRight size={14}/></span></button>
    <div className="hk-slot" ref={mount}/>
   </div>}
   {!!chosen.length&&<div className="hk-links">
   {short.map(id=>{const Icon=iconFor(id);return <button key={id} title={sampleInfo(id)?.name||label(id)} data-open-block={id} onClick={e=>visit(id,e.currentTarget)}><Icon size={16}/><span>{label(id)}</span></button>})}
   {short.length!==chosen.length&&<button aria-label="전체 바로가기" onClick={e=>visit('all',e.currentTarget)}><LayoutGrid size={16}/>전체 {chosen.length}</button>}
   </div>}
  </div>
  <section className="hk-page" data-craft={craft.style} style={craft.contrast as CSSProperties} data-hk-page={active?page:undefined} ref={main} hidden={!active} tabIndex={-1} aria-label={expanded?'전체 바로가기':getBlock(page||'')?.[1]} onKeyDown={e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();back()}}}>
   <header><button data-qa={active?'back':undefined} aria-label="홈으로 돌아가기" onClick={back}><ArrowLeft size={22}/></button><b>{app.specs[v].title}</b>{page===first&&<small>첫 화면</small>}</header>
   <div className="hk-content">
    {heading&&<h2>{heading}</h2>}
    {expanded&&<div className="hk-options">{chosen.map(id=>{const Icon=iconFor(id),block=getBlock(id)!;return <button key={id} data-open-block={id} onClick={e=>visit(id,e.currentTarget)}><Icon/><span><b>{sampleInfo(id)?block[2]:block[1]}</b><small>{sampleInfo(id)?block[1]:block[2]}</small></span><ChevronRight size={16}/></button>})}</div>}
  {chosen.map(key=>{
   const sample=sampleInfo(key)
   if(!sample)return null
   return <div hidden={!active||key!==page} key={key}><Activity mode={active&&key===page?'visible':'hidden'}><Demo sample={sample} app={app} v={v}/></Activity></div>
  })}
  {own.filter(x=>chosen.includes(x as Block)||x===widget).map(id=><div key={id} className="hk-extra" hidden={!active||id!==page}>
    {id==='chart'?<Chart app={app} v={v} defaultView={selected.kitChart} slot={widget===id?slot:null}/>:id==='board'?<Board app={app} v={v} defaultView={selected.kitBoard} slot={widget===id?slot:null}/>:id==='sheet'?<EditableSheet app={app} v={v} slot={widget===id?slot:null}/>:id==='timer'?<Countdown slot={widget===id?slot:null}/>:<Notes checklist={id==='check'} slot={widget===id?slot:null}/>}
  </div>)}
   </div>
  </section>
 </>
}

type Slot={slot:HTMLDivElement|null}
function EditableSheet({app,v,slot}:Slot&{app:any,v:number}){
 const init=():string[][]=>{
  const headers=['항목','진행 상태','메모']
  return [headers,...app.features.slice(0,3).map((name:string,i:number)=>[name,['확인 중','예정','예정'][i],''])]
 }
 const [rows,set]=useState<string[][]>(init)
 const [column,pick]=useState(0),[asc,direction]=useState(true)
 const [layout,layoutAs]=useState(v===2?'cards':'table')
 const [editing,edit]=useState(false)
 const [index,selectRow]=useState(1)
 const line=Math.min(index,rows.length-1)||1
 const [saved,stash]=useState<string[][]>()
 const table=useRef<HTMLDivElement>(null)
 const focusNew=useRef<'row'|'column'|null>(null)
 const [edges,setEdges]=useState({left:false,right:false})
 const tabular=editing||layout==='table'
 function measure(){
  const el=table.current
  if(!el)return
  const left=el.scrollLeft>1,right=el.scrollWidth-el.clientWidth-el.scrollLeft>1
  setEdges(old=>old.left===left&&old.right===right?old:{left,right})
 }
 useLayoutEffect(()=>{
  const el=table.current
  if(!el)return
  const observer=new ResizeObserver(measure)
  observer.observe(el)
  return ()=>observer.disconnect()
 },[tabular])
 useLayoutEffect(()=>{
  const el=table.current
  const target=focusNew.current
  focusNew.current=null
  if(!el)return
  if(target){
   el.scrollLeft=target==='column'?el.scrollWidth:0
   const cell=el.querySelector<HTMLTextAreaElement>(target==='column'?'tr:first-child td:last-child textarea':'tr:last-child textarea')
   cell?.focus({preventScroll:true})
   cell?.select()
   cell?.scrollIntoView({block:'nearest',inline:'nearest'})
  }
  measure()
 },[rows.length,rows[0].length,tabular,editing])
 function insert(kind:'row'|'column'){
  edit(false)
  if(kind==='column')layoutAs('table')
  if(tabular||kind==='column')focusNew.current=kind
  change(kind==='column'?rows.map((row,i)=>[...row,i?'':'새 항목']):[...rows,rows[0].map(()=> '')])
 }
 function change(next:string[][]){stash(rows);set(next)}
 function sort(){
  const lines=rows.slice(1).sort((x,y)=>x[column].localeCompare(y[column],'ko',{numeric:true})*(asc?1:-1))
  change([rows[0],...lines]);direction(!asc)
 }
 function cell(r:number,c:number,mini=false){
  const label=(mini?'홈 ':'')+(r?'행 '+r:'제목')+' 열 '+(c+1)
  return <textarea rows={1} key={c} aria-label={label} autoComplete="off" value={rows[r][c]} placeholder={r?'입력':'열 이름'} onChange={e=>{
    const val=e.currentTarget.value
    set(data=>data.map((row,i)=>r!==i?row:row.map((s,j)=>j===c?val:s)))
    stash(undefined)
  }}/>
 }
 return <div data-qa="editable-sheet">
  {slot&&createPortal(<div className="hk-mini-sheet">
   {rows.length===1?<button onClick={()=>change([...rows,rows[0].map(()=> '')])}><Plus size={16}/>첫 행 추가</button>:<>
    {rows[0].slice(0,3).map((name,c)=><label key={c}><span>{name||'열 '+(c+1)}</span>{cell(line,c,true)}</label>)}
    <button aria-label="다음 행 보기" disabled={rows.length<3} onClick={()=>selectRow(line>=rows.length-1?1:line+1)}>{line}/{rows.length-1}<ChevronRight size={14}/></button>
   </>}
  </div>,slot)}
  <div className="hk-controls"><span>{rows.length-1}행 · {rows[0].length}열</span>
   {!editing&&<button onClick={()=>layoutAs(layout==='cards'?'table':'cards')}>{layout==='cards'?'표로 보기':'카드로 보기'}</button>}
   <button aria-pressed={editing} onClick={()=>edit(!editing)}>{editing?'완료':'행·열 삭제'}</button></div>
  <div className="hk-toolbar"><select aria-label="정렬할 열" value={column} onChange={e=>{pick(Number(e.target.value));direction(true)}}>{rows[0].map((x,i)=><option key={i} value={i}>{x||'열 '+(i+1)}</option>)}</select>
  <button onClick={sort}><ArrowUpDown size={15}/>{asc?'오름차순':'내림차순'}</button></div>
  {tabular&&(edges.left||edges.right)&&<div className="hk-paging">
   <button aria-label="이전 열 보기" disabled={!edges.left} onClick={()=>table.current?.scrollBy({left:-188})}><ArrowLeft size={16}/></button>
   <span>옆으로 밀어 다른 열 보기</span>
   <button aria-label="다음 열 보기" disabled={!edges.right} onClick={()=>table.current?.scrollBy({left:188})}><ArrowLeft size={16} style={{transform:'rotate(180deg)'}}/></button>
  </div>}
  {tabular?<div className="hk-table" ref={table} onScroll={measure}><table style={{minWidth:rows[0].length*94+(editing?48:0)}}><colgroup>{editing&&<col style={{width:48}}/>}{rows[0].map((_,i)=><col key={i}/>)}</colgroup><tbody>{rows.map((row,i)=><tr key={i}>
   {editing&&<td>{i>0&&<button aria-label={i+'행 삭제'} onClick={()=>change(rows.filter((_,r)=>i!==r))}><Trash2 size={15}/></button>}</td>}
   {row.map((_,j)=><td key={j}>{cell(i,j)}{editing&&i===0&&<button disabled={row.length<=1} aria-label={j+1+'열 삭제'} onClick={()=>{pick(0);change(rows.map(line=>line.filter((_,c)=>c!==j)))}}><X size={15}/></button>}</td>)}</tr>)}</tbody></table></div>:
   rows.slice(1).map((row,i)=><article key={i}>{row.map((_,c)=><label key={c}><span>{rows[0][c]||'열 '+(c+1)}</span>{cell(i+1,c)}</label>)}</article>)}
  <div className="hk-ops"><button onClick={()=>insert('row')}><Plus size={16}/>행 추가</button>
   <button onClick={()=>insert('column')}><Plus size={16}/>열 추가</button>
   {saved&&<button aria-label="표 변경 취소" onClick={()=>{pick(0);set(saved);stash(undefined)}}><RotateCcw size={17}/></button>}</div>
  <p>칸을 눌러 편집하세요. 입력값은 체험 중에만 유지돼요.</p>
 </div>
}
function Notes({checklist,slot}:Slot&{checklist:boolean}){
 const [entries,set]=useState<{text:string,done:boolean}[]>([]),[draft,write]=useState('')
 const active=entries.findIndex(it=>!it.done)
 function toggle(i:number){set(entries.map((it,k)=>k===i?{...it,done:!it.done}:it))}
 function add(){
  if(!draft.trim())return
  set([...entries,{text:draft.trim(),done:false}])
  write('')
 }
 return <div className="hk-notes">
  {slot&&createPortal(checklist&&active>=0?<button className="hk-mini-check" aria-label={entries[active].text+' 완료'} onClick={()=>toggle(active)}><Circle size={18}/><b>{entries[active].text}</b><small>{entries.filter(x=>x.done).length} / {entries.length}</small></button>:
    <form className="hk-mini-note" onSubmit={e=>{e.preventDefault();add()}}>
     <input aria-label={checklist?'홈 할 일':'홈 메모'} placeholder={checklist?(entries.length?'모두 완료! 다음 할 일 입력':'첫 할 일 입력'):'새 메모 입력'} value={draft} onChange={e=>write(e.target.value)} autoComplete="off"/>
     <button aria-label={checklist?'홈 할 일 추가':'홈 메모 저장'} disabled={!draft.trim()}><Plus size={20}/></button>
     {!checklist&&entries.length>0&&<small>최근 · {entries.at(-1)?.text}</small>}
    </form>,slot)}
  {checklist&&<><strong>{entries.filter(x=>x.done).length} / {entries.length} 완료</strong><progress value={entries.filter(x=>x.done).length} max={entries.length||1}/></>}
  <form onSubmit={e=>{e.preventDefault();add()}}>
   {checklist?<input aria-label="할 일" placeholder="할 일 입력" value={draft} onChange={e=>write(e.target.value)}/>:<textarea aria-label="새 메모" rows={4} placeholder="지금 남길 메모를 적어 보세요." value={draft} onChange={e=>write(e.target.value)}/>}
   <button className="hk-primary" disabled={!draft.trim()} aria-label={checklist?'할 일 추가':'메모 저장'}><Plus size={20}/></button>
  </form>
  {entries.map((row,i)=><article key={i} data-done={row.done}>
   {checklist?<button aria-pressed={row.done} onClick={()=>toggle(i)}>{row.done?<Check size={19}/>:<Circle size={17}/>}<span>{row.text}</span></button>:<span>{row.text}</span>}
   <button aria-label={i+1+'번째 삭제'} onClick={()=>set(entries.filter((_,k)=>i!==k))}><Trash2 size={16}/></button>
  </article>)}
  <p>이 화면에서 입력한 내용은 새로고침하면 사라져요.</p>
 </div>
}
function Countdown({slot}:Slot){
 const [mins,select]=useState(25),[left,set]=useState(1500),[end,start]=useState(0)
 function reset(n:number){select(n);set(n*60);start(0)}
 useEffect(()=>{
  if(!end)return
  const tick=()=>{const t=Math.max(0,Math.ceil((end-Date.now())/1000));set(t);if(!t)start(0)}
  const id=setInterval(tick,300)
  tick();return ()=>clearInterval(id)
 },[end])
 const fmt=(n:number)=>String(n).padStart(2,'0')
 const play=()=>end?start(0):!left?reset(mins):start(Date.now()+left*1000)
 return <div className="hk-time">
  {slot&&createPortal(<div className="hk-mini-time">
    <output>{fmt(Math.floor(left/60))}:{fmt(left%60)}</output>
    <progress value={left} max={mins*60} aria-label="남은 시간"/>
    <button aria-label={end?'홈 일시 정지':!left?'홈 다시 설정':'홈 타이머 시작'} onClick={play}>{end?<Pause size={19}/>:left?<Play size={19}/>:<RotateCcw size={18}/>}</button>
  </div>,slot)}
  <div style={{background:'conic-gradient(var(--hk-action) '+100*left/(mins*60)+'%, var(--hk-soft) 0)'}}>
   <output>{fmt(Math.floor(left/60))}:{fmt(left%60)}</output>
  </div>
  <div className="hk-ops">{[5,15,25,50].map(m=><button key={m} aria-pressed={mins===m} onClick={()=>reset(m)}>{m}분</button>)}</div>
  <button className="hk-primary" onClick={play}>{end?<Pause size={17}/>:<Play size={17}/>}{end?'잠시 멈춤':!left?'완료 · 다시 설정':left===mins*60?'시작':'이어서 시작'}</button>
  <button onClick={()=>reset(mins)}><RotateCcw size={16}/>초기화</button>
 </div>
}
