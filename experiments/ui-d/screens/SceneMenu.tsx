import {useState,useRef,useEffect} from 'react'
import {Grid2X2,Layers3,ChevronRight,X,Search,Check,ArrowRight} from 'lucide-react'
import {indexOfScenes,scenes,suggestions} from './stories'
import './scene-menu.css'
function normal(x:string){return x.toLowerCase().replace(/\s/g,'')}
export function SceneMenu({app,pick,current}:{app:any,pick:(key:string)=>void,current:string}){
 const [filter,edit]=useState(''),[section,set]=useState(''),modal=useRef<HTMLDialogElement>(null)
 const order=['base',...suggestions(app.key),...Object.keys(indexOfScenes)].filter((k,i,a)=>a.indexOf(k)===i)
 const q=normal(filter)
 const active=order.filter(s=>!section||section===s).map(s=>{
  const g=indexOfScenes[s]
  const all=!q||normal(g.name).includes(q),matches=Object.entries(g.items).filter(([id,t])=>all||normal(t+' '+id).includes(q))
  return {s,...g,matches:matches.length?matches:normal(g.match).includes(q)?Object.entries(g.items):[]}
 }).filter(x=>x.matches.length>0)
 const select=(value:string)=>{pick(value);modal.current?.close()}
 useEffect(()=>{modal.current?.querySelector('.sc-rows')?.scrollTo(0,0)},[filter,section])
 return <>
  <button type="button" className="sc-pick" aria-label="화면 모음 열기" data-scenes title="상황별 화면 모음" onClick={()=>{edit('');set('');modal.current?.showModal();modal.current?.querySelector('.sc-rows')?.scrollTo(0,0);modal.current?.querySelector('nav')?.scrollTo(0,0)}}><Layers3 size={16}/><span>화면 모음</span></button>
  <dialog ref={modal} className="sc-modal" aria-label="상황별 화면 모음" onClick={e=>{if(e.target===modal.current)modal.current.close()}} onKeyDown={e=>e.stopPropagation()}>
   <div className="sc-inside">
    <header><div><b>화면 모음</b><small>{app.title} · 상황 {Object.keys(scenes).length}개</small></div>
     <label><Search size={18}/><input type="search" placeholder="결제 실패, 프로필, 채팅…" value={filter} onChange={e=>{edit(e.target.value);set('')}}/></label>
     <button aria-label="화면 모음 닫기" onClick={()=>modal.current?.close()}><X size={20}/></button></header>
    <div className="sc-main">
    <nav aria-label="화면 분류">
     <button aria-pressed={!section} onClick={()=>{edit('');set('')}}><Grid2X2 size={16}/>전체 화면</button>
     {order.map(s=>{const {name,Icon}=indexOfScenes[s];return <button aria-pressed={section===s} key={s} onClick={()=>{edit('');set(s)}}><Icon size={16}/>{name}<small>{Object.keys(indexOfScenes[s].items).length}</small></button>})}
    </nav>
    <div className="sc-rows">
     {!section&&!q&&<div className="sc-quick"><b>이 앱과 함께 보기</b><p>상황을 고르면 현재 앱의 세 디자인으로 열려요. 화면 안에서 다음 단계까지 눌러 보세요.</p><div>
      {suggestions(app.key).map(s=>{const {Icon,items}=indexOfScenes[s],k=Object.keys(items)[0];return <button key={s} onClick={()=>select(k)}><Icon size={19}/>{items[k]}<ArrowRight size={15}/></button>})}
     </div></div>}
     {active.map(({name,Icon,s,matches})=><section key={s}><h2><Icon size={18}/>{name}</h2>
      <div>{matches.map(([id,label])=><button key={id} data-scene-id={id} aria-pressed={current===id} onClick={()=>select(id)}>{label}{current===id?<Check size={14}/>:<ChevronRight size={14}/>}</button>)}</div></section>)}
     {!active.length&&<div className="sc-none">찾는 화면이 없어요.<button onClick={()=>{edit('');set('')}}>전체 화면 보기</button></div>}
    </div></div>
   </div>
  </dialog>
 </>
}
