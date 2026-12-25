import {RotateCcw} from 'lucide-react'
import type {El} from '../types'
import {entranceSpeeds} from './entrance'
import {pressOptions,exitOptions,type Interaction} from './interactions'

type Props={
 el:El
 change:(e:El,reason:string)=>void
 preview:(kind:Interaction,style:NonNullable<El['style']>)=>void
}
export function InteractionControls({el,change,preview}:Props){
 const style=el.style??{}
 return (['press','exit'] as const).map(kind=>{
  const press=kind==='press',label=press?'클릭 효과':'사라지는 효과'
  const field=press?'pressEffect':'exitEffect',rate=press?'pressSpeed':'exitSpeed'
  const options=press?pressOptions:exitOptions
  const selected=style[field]??'없음',speed=style[rate]??1
  const locked=!!el.locks?.motion
  const patch=(value:NonNullable<El['style']>)=>{
   const next={...style,...value}
   change({...el,style:next},label+' 변경')
   preview(kind,next)
  }
  return <div className="ip-event" key={kind}>
   <div className="ins-line"><span>{label}</span>
    <div className="ip-motion">
     <select aria-label={label} value={selected} disabled={locked} onChange={e=>patch({[field]:e.target.value})}>
      {options.map(name=><option key={name} value={name}>{name}</option>)}
     </select>
     {selected!=='없음'&&<button aria-label={label+' 다시 보기'} title={label+' 다시 보기'} onClick={()=>preview(kind,style)}><RotateCcw size={14}/><span>다시 보기</span></button>}
    </div>
   </div>
   {selected!=='없음'&&<div className="ins-line"><span>속도</span>
    <div className="ip-speed" role="group" aria-label={label+' 속도'}>
     {entranceSpeeds.map(n=><button key={n} disabled={locked} aria-label={label+' '+n+'배'} aria-pressed={speed===n}
      onClick={()=>{if(speed!==n)patch({[rate]:n})}}>{n}×</button>)}
    </div>
   </div>}
   <p className="ip-hint">{press?'실행 중 이 요소를 누르면 재생돼요.':'다른 화면으로 넘어갈 때 재생돼요.'}</p>
  </div>
 })
}
