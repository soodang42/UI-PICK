import {useState,type CSSProperties} from 'react'
import {Check,ChevronDown,Plus,Play} from 'lucide-react'
import {KitPreview} from './KitPreview'
import {type Block} from './assembly'
import {iconFor} from './kitIcons'
import {addPlans,blockFor,type Plan} from './recommendKit'
import {readable} from './visual/features'
import './plan-picks.css'

type Props={
 app:any,v:number,shape?:string,groups:Plan[],selected:Block[],locked?:boolean,
 onChange:(value:string)=>void,interview?:boolean
}
export function PlanPicks({app,v,shape,groups,selected,locked=false,onChange,interview}:Props){
 const [omit,skip]=useState<number[]>([])
 const [choice,pick]=useState<Record<number,string>>({})
 const [opened,show]=useState(-1)
 const [modal,preview]=useState<{row:number,id:string}>()
 const chosen=groups.map((g,i)=>g.items.find(c=>c.id===choice[i])||g.items[0])
 const ids=groups.map((g,i)=>blockFor(g,chosen[i].id))
 const fresh=ids.filter((id,i)=>!omit.includes(i)&&!selected.includes(id))
 const applied=ids.filter(id=>selected.includes(id)).length
 const style=app.specs[v].theme
 const palette=readable(style)
 function choose(row:number,id:string){
  pick({...choice,[row]:id})
  skip(omit.filter(i=>i!==row))
  show(-1)
 }
 return <article className="plan-picks" data-groups={groups.length}
  style={{'--pp-ink':palette.ink,'--pp-bg':palette.bg,'--pp-color':style.accent} as CSSProperties}>
  <div className="pp-grid">
   {groups.map((group,i)=>{
    const selectedId=ids[i],item=chosen[i],Icon=iconFor(selectedId)
    const present=selected.includes(selectedId),on=present||!omit.includes(i)
    return <div className="pp-unit" key={group.items[0].id} data-plan={selectedId} data-included={on}>
     <div className="pp-top">
      <button type="button" role="checkbox" aria-checked={on} className="pp-toggle" aria-label={item.name+' 선택'} disabled={locked||present}
       onClick={()=>skip(on?[...omit,i]:omit.filter(k=>k!==i))}>
       <span className="pp-check">{on&&<Check size={12} strokeWidth={3}/>}</span>
       <span className="pp-icon"><Icon size={20}/></span>
       <span><small>{String(i+1).padStart(2,'0')} · {group.native?'앱 기능':group.action}</small><b>{item.name}</b></span>
      </button>
      {!group.native&&<button type="button" className="pp-try" aria-label={item.name+' 미리 체험'} onClick={()=>preview({row:i,id:item.id})}><Play size={12}/>체험</button>}
     </div>
     <p title={group.text}>{item.reason}</p>
     <div className="pp-meta">
      {group.items.length>1?<button type="button" aria-expanded={opened===i} onClick={()=>show(opened===i?-1:i)}>
       {opened===i?'접기':'다른 디자인 '+(group.items.length-1)+'개'} <ChevronDown size={13}/>
      </button>:<span/>}
      {present&&<strong>{interview?'선택됨':'추가됨'}</strong>}
     </div>
     {opened===i&&<div className="pp-choices">{group.items.map(alt=>{
      const Mark=iconFor(blockFor(group,alt.id))
      return <div key={alt.id}>
       <button type="button" disabled={locked} aria-pressed={item.id===alt.id} onClick={()=>choose(i,alt.id)}>
        <Mark size={16}/><span><b>{alt.name}</b><small>{alt.reason}</small></span>
       </button>
       <button type="button" aria-label={alt.name+' 비교 체험'} onClick={()=>preview({row:i,id:alt.id})}><Play size={14}/></button>
      </div>
     })}</div>}
    </div>
   })}
  </div>
  <button type="button" disabled={locked||!fresh.length} className="pp-add" onClick={()=>onChange(addPlans(selected,fresh))}>
   {locked?'바로가기 잠금을 풀어 주세요':fresh.length?<><Plus size={16}/>선택한 {fresh.length}개 {interview?'담기':'홈에 추가'}</>:applied?<><Check size={16}/>{applied}개 {interview?'담았어요':'홈에 있어요'}</>:'원하는 기능을 선택하세요'}
  </button>
  <small className="pp-hint" role="status">{interview?'담은 기능은 고른 시안에 맞춰져요.':applied?'홈 바로가기에서 열어 보세요. 네 개부터는 ‘전체’에 모여요.':'기존 기능을 유지하고 선택한 바로가기를 추가해요.'}</small>
  {modal&&<KitPreview stage app={app} v={v} shape={shape} selected={selected} locked={locked} options={groups[modal.row].items.map(c=>c.id)}
   start={modal.id} close={()=>preview(undefined)} apply={id=>choose(modal.row,id)}/>}
 </article>
}
