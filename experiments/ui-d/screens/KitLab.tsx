import {useEffect,useMemo,useState} from 'react'
import {KitPreview} from './KitPreview'
import {ArrowUpRight,Play,Check,ChevronDown,Layers,Search} from 'lucide-react'
import {planKit,replaceable,type Plan} from './recommendKit'
import {PlanPicks} from './PlanPicks'
import {entries} from './ranker/model'
import {sampleInfo,unpack} from './assembly'
import './kit-lab.css'

const tasks=Array.from(new Set(entries.flatMap(s=>s.actions)))
const examples=['대기 순번을 보여주고 완료 알림은 잠깐 띄워줘','다음 달 달력에서 예약 날짜를 고르고 싶어요','저장 완료를 잠깐 알림으로 띄워줘']
export function KitLab({app,v,shape,value,locked,onChange,request,prompt,current}:{current?:Plan[],app:any,v:number,shape?:string,prompt:string|null,value:string,locked:boolean,onChange:(v:string)=>void,request:string}){
 const [open,expand]=useState(false),[source,write]=useState<string>(),[sent,submit]=useState<string>(),[task,view]=useState('')
 useEffect(()=>{
  // A rejected request must not leave the previous suggestions on screen.
  if(prompt===null){write('');submit('');view('');note('');expand(false)}
  else if(prompt){write(prompt);submit(prompt);view('');note('');expand(true)}
 },[prompt])

 const q=sent??request
 const groups=useMemo(()=>current&&prompt&&q===prompt?current:q?planKit(q):[],[q,prompt,current])
 const batch=groups.length>1
 const result=groups[0]
 const title=batch?groups.length+'개 기능':result?.action
 const selected=unpack(value)
 const [receipt,note]=useState('')
 const [preview,tryIt]=useState('')
 function apply(id:string){
  const item=entries.find(e=>e.id===id)!
  if(locked||selected.some(s=>s==='ui:'+id))return
  const previous=replaceable(selected,item.actions[0])
  const rest=selected.filter(s=>s!==previous)
  onChange(['ui:'+id,...rest].join())
  note('홈에 연결했어요 · '+item.name)
 }
 const cards=task?entries.filter(e=>e.actions.includes(task)).map(e=>({id:e.id,name:e.name,reason:e.description})):batch?[]:result?.items||[]
 return <section className="kl">
  <button className="kl-open" aria-expanded={open} onClick={()=>expand(!open)}>
   <Layers size={17}/><strong>팀 학습 추천</strong><small>{title||'기능 찾기'}</small><ChevronDown size={15}/>
  </button>
  {open&&<>
   {(!batch||task)&&<><small>여러 기능을 한 문장에 적어도 돼요.</small>
   <form onSubmit={e=>{e.preventDefault();submit((source??request).trim());view('');note('')}}>
    <input aria-label="추천받을 동작" placeholder="대기 순번을 보여줘" value={source??request} onChange={e=>write(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'&&e.nativeEvent.isComposing)e.preventDefault()}}/>
    <button aria-label="요소 추천받기" disabled={!(source??request).trim()}><Search size={16}/></button>
   </form></>}
   {!result&&!task&&<>
    {q&&<small>어울리는 요소를 좁히기 어려워요. 한 가지 동작을 고르거나 직접 둘러보세요.</small>}
    {examples.map(text=><button className="kl-preset" key={text} onClick={()=>{write(text);submit(text);note('')}}>{text}<ArrowUpRight size={13}/></button>)}
   </>}
   {batch&&!task&&<PlanPicks key={q} app={app} v={v} shape={shape} groups={groups} selected={selected} onChange={onChange} locked={locked}/>}
   <select aria-label="동작별 요소 찾기" value={task} onChange={e=>{view(e.target.value);note('')}}>
    <option value="">{result?'추천 · '+title:'직접 둘러보기 · '+entries.length+'개'}</option>
    {tasks.map(t=><option key={t}>{t}</option>)}
   </select>
   {locked?<small>홈 바로가기 잠금을 풀면 추가할 수 있어요.</small>:cards.length>0&&<small>이름을 눌러 적용하거나 먼저 체험하세요. 같은 유형이 하나면 교체되고, 여러 개면 추가돼요. 교체 시 체험값은 사라져요.</small>}
   {cards.map(card=>{
    const key='ui:'+card.id
    const picked=selected.some(s=>s===key)
    return <div className="kl-option" key={key}><button data-suggest={card.id} className="kl-pick" aria-pressed={picked} disabled={locked||picked}
      onClick={()=>apply(card.id)}>
      <span><b>{card.name}</b><small>{card.reason}</small></span>
      {picked?<Check size={16}/>:<ArrowUpRight size={15}/>}
    </button>
    <button type="button" className="kl-try" data-preview={card.id} aria-label={card.name+' 미리 체험'} onClick={()=>tryIt(card.id)}><Play size={13}/>체험</button>
    </div>
   })}
   {batch&&!task&&<button type="button" className="kl-preset" onClick={()=>{submit('');write('');note('')}}>다른 요청 입력하기 <Search size={14}/></button>}
   {preview&&<KitPreview app={app} v={v} shape={shape} selected={selected} locked={locked} options={cards.map(c=>c.id)} start={preview} close={()=>tryIt('')} apply={apply}/>}
   <small role="status">{selected.some(s=>{const name=sampleInfo(s)?.name;return !!name&&receipt.endsWith(name)})?receipt:''}</small>
  </>}
 </section>
}