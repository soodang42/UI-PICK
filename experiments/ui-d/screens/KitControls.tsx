import {useMemo,useState} from 'react'
import {ArrowDown,ArrowUp,Check,ChevronDown,LockKeyhole,LockKeyholeOpen,Plus,X} from 'lucide-react'
import {blocks,canPin,pinned,getBlock,sampleInfo,unpack,type Block} from './assembly'
import {planKit,replaceable} from './recommendKit'
import {PlanPicks} from './PlanPicks'
import {widgets,widgetName,widgetFor,firstViews} from './widget'
import './kit-controls.css'
type Props={value:string,onChange:(next:string)=>void}
export function RequestBlocks({value,onChange,query,app,v}:Props&{query:string,app:any,v:number}){
 const groups=useMemo(()=>planKit(query),[query])
 const result=groups.length===1?groups[0]:null
 const [expand,show]=useState(false)
 const selected=unpack(value)
 const toggle=(id:Block)=>onChange((selected.includes(id)?selected.filter(k=>k!==id):[...selected,id]).join())
 return <div className="iv-features">
   <button type="button" onClick={()=>show(!expand)} aria-expanded={expand}><strong>홈에 바로가기 추가 {selected.length||''}</strong><span>{expand?'접기':'수정'}<ChevronDown size={14}/></span></button>
   {selected.length>0||expand?<div>{(expand?[...blocks,...selected.filter(k=>sampleInfo(k)).map(k=>getBlock(k)!)]:selected.map(id=>getBlock(id)!)).map(([id,name,detail])=>
    <button type="button" title={detail} key={id} data-choose-block={id} aria-pressed={selected.includes(id)} onClick={()=>toggle(id)}>{selected.includes(id)?<Check size={13}/>:<Plus size={13}/>}{sampleInfo(id)?.name||name}</button>)}</div>:null}
   {groups.length>1&&<details className="iv-multiple" open><summary>기능별 추천 · {groups.length}개</summary>
    <PlanPicks key={query} interview app={app} v={v} groups={groups} selected={selected} onChange={onChange}/>
   </details>}
   {result&&<details className="kr-picks"><summary>팀 학습 추천 · {result.action}</summary>
    {result.items.map(item=>{
      const value='ui:'+item.id as Block,active=selected.includes(value)
      const previous=active?value:replaceable(selected,result.action)
      const options=selected.filter(key=>key!==previous)
      return <button key={value} aria-pressed={active} onClick={()=>onChange((active?options:[...options,value]).join())}>
       {active?<Check size={14}/>:<Plus size={14}/>}<span>{item.name}<small>{item.reason}</small></span>
      </button>
    })}</details>}
   {expand&&<small>고른 기능은 홈에서 바로 열 수 있어요. 기존 바로가기와 잠금은 유지해요.</small>}
 </div>
}
type EditorProps=Props&{locked:boolean,lock:(on:boolean)=>void,change:(key:string,value:string)=>void,look:Record<string,string>}
export function KitControls({value,onChange,locked,lock,change,look}:EditorProps){
 const selected=unpack(value),all=blocks.every(([id])=>selected.includes(id))
 function move(i:number,n:number){
  const list=selected.slice()
  list.splice(i+n,0,...list.splice(i,1))
  onChange(list.join())
 }
 return <section className="kit-edit">
  <div><strong>홈 바로가기 {selected.length||''}</strong><button title="홈 바로가기 잠금" aria-pressed={locked} onClick={()=>lock(!locked)}>{locked?<LockKeyhole size={14}/>:<LockKeyholeOpen size={14}/>}</button></div>
  <label className="kit-start">홈에서 바로 쓸 위젯
   <select aria-label="홈 위젯" disabled={locked} value={widgetFor(look.kitWidget)||''} onChange={e=>change('kitWidget',e.target.value)}>
    <option value="">위젯 없이 보기</option>
    {widgets.map(id=><option key={id} value={id}>{widgetName(id)}</option>)}
   </select>
  </label>
  {firstViews.filter(view=>selected.includes(view.id)||look.kitWidget===view.id).map(view=>
   <label key={view.key} className="kit-start">{view.label}
    <select disabled={locked} aria-label={view.label} value={look[view.key]||''} onChange={e=>change(view.key,e.target.value)}>
     {view.choices.map(([id,name])=><option value={id} key={id}>{name}</option>)}
    </select>
   </label>)}
  {selected.map((id,i)=>{
   const [,action,detail]=getBlock(id)!
   const label=sampleInfo(id)?.name||action
   return <div key={id} className="kit-item" data-kit-item={id} draggable={!locked}
    onDragStart={e=>{e.dataTransfer.setData('application/x-pick-order',id);e.dataTransfer.effectAllowed='move'}}
    onDragOver={e=>{if(!locked&&e.dataTransfer.types.includes('application/x-pick-order'))e.preventDefault()}}
    onDrop={e=>{e.preventDefault();const from=selected.indexOf(e.dataTransfer.getData('application/x-pick-order') as Block);if(!locked&&from>=0&&from!==i)move(from,i-from)}}>
    <span title={detail}>{sampleInfo(id)?.name||label}</span>
    <button disabled={locked||!i} aria-label={label+' 앞으로'} onClick={()=>move(i,-1)}><ArrowUp size={13}/></button>
    <button disabled={locked||i===selected.length-1} aria-label={label+' 뒤로'} onClick={()=>move(i,1)}><ArrowDown size={13}/></button>
    <button disabled={locked} aria-label={label+' 바로가기 삭제'} onClick={()=>onChange(selected.filter(k=>k!==id).join())}><X size={14}/></button>
   </div>
  })}
  <select aria-label="홈에 기능 추가" disabled={locked||all} value="" onChange={e=>onChange([...selected,e.target.value].join())}>
   <option value="" disabled>{all?'모든 기능을 추가했어요':'＋  기능 추가하기'}</option>
   {blocks.map(([id,label,detail])=>selected.includes(id)?null:<option key={id} value={id}>{label} · {detail}</option>)}
  </select>
  {selected.length>0||widgetFor(look.kitWidget)?<><div className="kit-arrange" style={!selected.length?{gridTemplateColumns:"1fr"}:undefined}>
   <select aria-label="바로가기 위치" disabled={locked} value={look.kitPos||'top'} onChange={e=>change('kitPos',e.target.value)}><option value="top">맨 위</option><option value="bottom">맨 아래</option></select>
   {selected.length>0&&<select aria-label="바로가기 디자인" disabled={locked} value={look.kitStyle||''} onChange={e=>change('kitStyle',e.target.value)}><option value="">시안에 맞게</option><option value="pill">강조 버튼</option><option value="line">구분선</option><option value="icon">둥근 테두리</option></select>}
  </div>
  {selected.some(canPin)&&<label className="kit-start">앱을 열면 먼저 보여 줄 화면
   <select aria-label="첫 화면" disabled={locked} value={pinned(look)||''} onChange={e=>change('kitMain',e.target.value)}>
    <option value="">기존 홈</option>
    {selected.filter(canPin).map(k=><option key={k} value={k}>{sampleInfo(k)?.name||getBlock(k)![1]}</option>)}
   </select>
  </label>}
  <small>{widgetFor(look.kitWidget)?'홈에서 바로 입력하고 전체 보기로 이어서 편집하세요.':'휴대폰에서 바로가기를 눌러 보세요. 네 개부터는 ‘전체’에 모아 보여요.'}</small></>:<small>“표와 메모를 넣어줘”처럼 요청할 수 있어요.</small>}
 </section>
}
