import {useRef,useState,type PointerEvent} from 'react'
import {ArrowRight,ChevronsRight,LoaderCircle} from 'lucide-react'
import type {PartProps} from '../index'

export function Button({variant,label,items,value,busy,disabled,onAction}:PartProps & {variant:number}){
  const locked=!!(busy||disabled)
  const [x,setX]=useState(0)
  const drag=useRef<{id:number,start:number,max:number}|null>(null)
  const current=items?.find(i=>i.id===value)
  const firing=useRef(false)
  function activate(){
    if(locked||firing.current)return
    // Block re-entry until the parent can render busy, including synchronous clicks.
    firing.current=true
    queueMicrotask(()=>{firing.current=false})
    onAction('activate')
  }
  function reset(){drag.current=null;setX(0)}
  function end(e:PointerEvent){
    const d=drag.current
    if(d?.id!==e.pointerId)return
    reset()
    if(e.clientX-d.start>=d.max*.95)activate()
  }
  const context=variant===1&&current?.detail?.trim()
  const action=<button type="button" className="up-action" disabled={locked} aria-busy={!!busy}
    onClick={activate}>
    {busy?<><LoaderCircle className="up-spin" aria-hidden size={18}/>처리 중</>:
     <>{context&&<span className="up-context">{context}</span>}<span>{label}</span><ArrowRight aria-hidden size={18}/></>}
  </button>
  if(variant===1)return action
  if(variant===2)return <div className="up-dock">
    <div><strong>{current?.label??value}</strong>{current?.detail&&<small>{current.detail}</small>}</div>{action}
  </div>
  return <div className="up-slide" data-locked={locked}>
    <div className="up-track">
      <span>{busy?'처리 중':'밀어서 '+label}</span>
      <div aria-hidden className="up-thumb" style={{transform:'translateX('+(!locked?x:0)+'px)'}}
        onPointerDown={e=>{
          if(locked||!e.isPrimary||e.button!==0)return
          const el=e.currentTarget
          const max=el.parentElement!.clientWidth-el.offsetWidth-8
          if(max<=0)return
          el.setPointerCapture(e.pointerId)
          drag.current={id:e.pointerId,start:e.clientX,max}
        }}
        onPointerMove={e=>{const d=drag.current;if(d?.id===e.pointerId)setX(Math.max(0,Math.min(d.max,e.clientX-d.start)))}}
        onPointerCancel={reset} onLostPointerCapture={reset} onPointerUp={end}>
        <ChevronsRight size={22}/>
      </div>
    </div>{action}
  </div>
}
