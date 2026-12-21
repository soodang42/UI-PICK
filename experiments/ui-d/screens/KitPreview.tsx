import {useLayoutEffect,useRef,useState,type CSSProperties} from 'react'
import {createPortal} from 'react-dom'
import {ArrowRight,Check,ChevronLeft,ChevronRight,X} from 'lucide-react'
import {entries} from './ranker/model'
import {sampleInfo,type Block} from './assembly'
import {shapeValue} from './styling'
import {Demo} from './kit/Demo'
import {presentation} from './visual'
import {replaceable} from './recommendKit'
import './kit-preview.css'

type Props={stage?:boolean,app:any,v:number,shape?:string,selected:Block[],locked:boolean,options:string[],start:string,close:()=>void,apply:(id:string)=>void}
export function KitPreview({stage,app,v,shape,selected,locked,options,start,close,apply}:Props){
 const [index,go]=useState(Math.max(0,options.indexOf(start)))
 const current=entries.find(item=>item.id===options[index])!
 const old=stage?undefined:sampleInfo(replaceable(selected,current.actions[0])||'')
 const dialog=useRef<HTMLDialogElement>(null)
 const area=useRef<HTMLDivElement>(null)
 const spec=app.specs[v]
 const craft=presentation(spec.theme)
 const tokens={...spec.theme,radius:shapeValue(shape)||spec.theme.radius}
 const style=Object.fromEntries(Object.entries(tokens).map(([k,val])=>['--ui-'+k.replace('onAccent','on-accent'),val])) as CSSProperties
 const move=(offset:number)=>go((index+offset+options.length)%options.length)
 useLayoutEffect(()=>{
  const el=dialog.current!
  el.showModal()
  return ()=>el.close()
 },[])
 useLayoutEffect(()=>{if(area.current)area.current.scrollTop=0},[index])
 const active=selected.includes('ui:'+current.id as Block)
 return createPortal(<dialog className="kit-preview" ref={dialog} aria-labelledby="kit-title"
  onCancel={e=>{e.preventDefault();close()}} onClick={e=>{if(e.target===e.currentTarget)close()}}>
  <div className="kp-inner">
   <header><span>{spec.title} · {current.actions[0]}</span><button type="button" onClick={close} aria-label="체험 닫기"><X size={19}/></button></header>
   <div className="kp-heading">
    <button type="button" disabled={options.length<2} aria-label="이전 요소" onClick={()=>move(-1)}><ChevronLeft size={20}/></button>
    <div aria-live="polite"><small>미리 체험 · {index+1} / {options.length}</small><h2 id="kit-title">{current.name}</h2></div>
    <button type="button" disabled={options.length<2} aria-label="다음 요소" onClick={()=>move(1)}><ChevronRight size={20}/></button>
   </div>
   <div className="hk-page kp-viewport" ref={area} data-craft={craft.style} style={{...style,...craft.contrast} as CSSProperties}>
    <div className="hk-content"><Demo sample={current} app={app} v={v} key={current.id}/></div>
   </div>
   <p>{current.description}</p>
   <footer><small>{locked?'잠금을 풀면 적용할 수 있어요.':active?'지금 적용된 디자인이에요.':stage?'지금은 선택만 해요. 나머지 기능과 함께 추가할 수 있어요.':old?old.name+' 교체 시 이전 체험값은 사라져요.':'홈에 바로가기를 추가해요. 체험 중 입력한 값은 옮기지 않아요.'}</small>
    <div><button type="button" onClick={close}>그대로 두기</button>
     <button type="button" className="kp-apply" disabled={locked||active} onClick={()=>{apply(current.id);close()}}>{active?<><Check size={17}/>적용 중</>:<>{stage?'이 요소 선택':old?'이걸로 교체':'홈에 추가'}<ArrowRight size={16}/></>}</button></div>
   </footer>
  </div>
 </dialog>,document.body)
}