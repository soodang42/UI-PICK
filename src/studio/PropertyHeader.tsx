import {useEffect,useRef,useState} from 'react'
import {ArrowLeftRight,BookmarkPlus,ChevronDown,Copy,Ellipsis,Lock,RotateCcw} from 'lucide-react'
import {LockOptions} from '../edits/LockControls'
import type {El} from '../types'

const tabs=['꾸미기','클릭 동작','효과'] as const
export type PropertyTab=typeof tabs[number]
type Props={
 el:El;tab:PropertyTab;select:(tab:PropertyTab)=>void
 change:(el:El,why:string)=>void;swap:()=>void;save:()=>void
 applyStyle:(all:boolean)=>void
}

export function PropertyHeader({el,tab,select,change,swap,save,applyStyle}:Props){
 const [open,setOpen]=useState<'locks'|'more'>()
 const tools=useRef<HTMLDivElement>(null)
 const count=Object.values(el.locks??{}).filter(Boolean).length
 useEffect(()=>{
  if(!open)return
  const outside=(e:Event)=>{if(!tools.current?.contains(e.target as Node))setOpen(undefined)}
  const escape=(e:KeyboardEvent)=>{
   if(e.key!=='Escape')return
   e.preventDefault()
   tools.current?.querySelector<HTMLButtonElement>('button[aria-expanded=true]')?.focus()
   setOpen(undefined)
  }
  document.addEventListener('pointerdown',outside)
  document.addEventListener('focusin',outside)
  document.addEventListener('keydown',escape)
  return ()=>{
   document.removeEventListener('pointerdown',outside)
   document.removeEventListener('focusin',outside)
   document.removeEventListener('keydown',escape)
  }
 },[open])
 const run=(action:()=>void)=>{setOpen(undefined);action()}
 return <div className="ip-head">
  <div className="ins-title"><b>속성</b>
   <div ref={tools} className="ip-tools">
    <button type="button" title="속성별 잠금" aria-label="속성별 잠금" aria-expanded={open==='locks'}
     onClick={()=>setOpen(open==='locks'?undefined:'locks')}>
     <Lock size={15}/>{count>0&&<span>{count}</span>}
    </button>
    <button type="button" title="속성 더보기" aria-label="속성 더보기" aria-expanded={open==='more'}
     onClick={()=>setOpen(open==='more'?undefined:'more')}><Ellipsis size={19}/></button>
    {open==='locks'&&<div className="ip-pop se-locks" role="group" aria-label="잠글 속성 선택">
     <b>속성별 잠금</b><LockOptions el={el} change={next=>change(next,'속성 잠금 변경')}/>
    </div>}
    {open==='more'&&<div className="ip-pop ip-menu" role="group" aria-label="속성 작업">
     <button onClick={()=>run(swap)}><ArrowLeftRight/>다른 UI 찾기</button>
     <button onClick={()=>run(save)}><BookmarkPlus/>내 조합 저장</button>
     <details><summary><Copy/>다른 요소에도 적용<ChevronDown/></summary>
      <button onClick={()=>run(()=>applyStyle(false))}>같은 종류</button>
      <button onClick={()=>run(()=>applyStyle(true))}>프로젝트 전체</button>
     </details>
     <button onClick={()=>run(()=>change({...el,style:{}},'속성 초기화'))}><RotateCcw/>속성 초기화</button>
    </div>}
   </div>
  </div>
  <div className="ins-tabs" role="group" aria-label="속성 설정">
   {tabs.map(name=><button key={name} aria-pressed={tab===name} className={tab===name?'on':''} onClick={e=>{
    const pane=e.currentTarget.closest('.ly-properties')
    if(pane)pane.scrollTop=0
    select(name)
   }}>{name}</button>)}
  </div>
 </div>
}
