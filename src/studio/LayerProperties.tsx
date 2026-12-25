import {useState,type ReactNode} from 'react'
import {AlignCenter,AlignVerticalSpaceAround,ChevronDown} from 'lucide-react'
import type {El,Project,LockProperty} from '../types'
import {LayerColors} from './LayerColors'
import {palette} from '../visual'
import {lockNames,propertyLocked} from '../edits/locks'
import {deviceElement} from '../edits/platform'
import {Dialog} from '../Home'

type PanelProps={mode:'screens'|'layers'|'style';layers:ReactNode;children:ReactNode;selection:string}
export function InspectorPanel({mode,layers,children,selection}:PanelProps){
 const [split,setSplit]=useState<number>()
 if(mode==='screens')return <div key="screens" className="dr-overview">{children}</div>
 if(mode==='style')return <div key="style" className="dr-app-style">{children}</div>
 const initial=37
 const height=split!=null?split+'%':'min(37%, 295px)'
 const resize=(n?:number)=>setSplit(n==null?undefined:Math.max(22,Math.min(70,Math.round(n))))
 return <div className="ly-pane" style={{gridTemplateRows:height+' 13px minmax(0,1fr)'}}>
  <div className="ly-top">{layers}</div>
  <div className="ly-divider" role="separator" tabIndex={0} aria-label="레이어와 속성 높이 조절" aria-orientation="horizontal"
   aria-valuenow={split??initial} aria-valuemin={22} aria-valuemax={70} title="드래그로 높이 조절 · 두 번 누르면 원래 높이"
   onDoubleClick={()=>resize()}
   onPointerDown={e=>{if(e.button===0){e.preventDefault();e.currentTarget.setPointerCapture(e.pointerId)}}}
   onPointerMove={e=>{if(e.currentTarget.hasPointerCapture(e.pointerId)){
    const bounds=e.currentTarget.parentElement!.getBoundingClientRect()
    resize((e.clientY-bounds.top-6)/bounds.height*100)
   }}}
   onKeyDown={e=>{
    if(e.key!=='ArrowUp'&&e.key!=='ArrowDown')return
    e.stopPropagation();e.preventDefault();resize((split??initial)+(e.key==='ArrowUp'?-4:4))
   }}><span/></div>
  <div className="ly-properties" key={selection}>{children}</div>
 </div>
}

type Style=NonNullable<El['style']>
type CommonProps={p:Project;elements:El[];ids:string[];align:(axis:'x'|'y')=>void;commit:(items:El[],reason:string)=>void;save:(items:El[],reason:string)=>void}
export function CommonProperties({p,elements,ids,align,commit,save}:CommonProps){
 const group=elements.filter(el=>ids.includes(el.id)&&!el.locked)
 const items=group.map(a=>p.layoutScope==='device'?deviceElement(a,p.device):a)
 const look=palette(p)
 const locked=(key:keyof Style)=>items.some(e=>propertyLocked(e,key))
 function common<K extends keyof Style>(key:K,base:NonNullable<Style[K]>){
  const values=items.map(e=>e.style?.[key]??base)
  return values.every(v=>v===values[0])?values[0]:null
 }
 const commitSelection=(next:El[],reason:string)=>{
  const replacements=new Map(next.map(el=>[el.id,el]))
  commit(elements.map(el=>replacements.get(el.id)??el),'공통 속성 · '+reason)
 }
 const apply=(patch:Style,reason:string)=>{
  commitSelection(items.map(el=>{
   const style={...el.style,...patch}
   if(patch.scale!=null&&el.style?.boxH)style.boxH=Math.max(24,Math.min(1200,Math.round(el.style.boxH*patch.scale/(el.style.scale||100))))
   return {...el,style}
  }),reason)
 }
 function range(key:'size'|'scale'|'radius'|'pad',label:string,base:number,min:number,max:number,unit='px'){
  const value=common(key,base)
  return <label className="ins-line"><span>{label}</span><input type="range" aria-label={'공통 '+label} min={min} max={max} disabled={locked(key)}
   value={value??base} onChange={e=>apply({[key]:e.target.valueAsNumber},label)}/><span className="ins-val">{value==null?'혼합':value+unit}</span></label>
 }
 const toggle=(key:LockProperty,on:boolean)=>save(elements.map(el=>ids.includes(el.id)&&!el.locked?{...el,locks:{...el.locks,[key]:on}}:el),'속성 잠금 변경 · '+lockNames[key])
 return <div className="ins-element ly-common">
  <div className="ins-title"><b>공통 속성</b><small>{items.length}개에 함께 적용</small></div>
  <section className="ins-quick">
   <div className="ly-actions">
    <button disabled={locked('x')} onClick={()=>align('x')}><AlignCenter/>가운데 정렬</button>
    <button disabled={items.length<3||locked('y')} title="세 요소 이상 선택하면 세로 간격을 맞출 수 있어요." onClick={()=>align('y')}><AlignVerticalSpaceAround/>균등 간격</button>
   </div>
   <LayerColors p={p} items={items} commit={commitSelection}/>
   {range('size','글자 크기',15,9,52)}
   {range('scale','전체 크기',100,35,150,'%')}
   {range('radius','모서리',look.radius,0,100)}
   {range('pad','여백',0,0,60)}
   {items.some(e=>Object.values(e.locks||{}).some(Boolean))&&<p className="u-sub">잠긴 속성은 잠금을 푼 뒤 함께 수정할 수 있어요.</p>}
  </section>
  <details className="ins-fold se-locks"><summary>속성별 잠금<ChevronDown size={15}/></summary>
   <div className="se-properties">{(Object.keys(lockNames) as LockProperty[]).map(key=>{
    const count=items.filter(el=>el.locks?.[key]).length
    return <label key={key}><input type="checkbox" aria-label={lockNames[key]+' 잠금'} checked={count===items.length} ref={node=>{if(node)node.indeterminate=!!count&&count<items.length}} onChange={e=>toggle(key,e.target.checked)}/>{lockNames[key]}</label>
   })}</div>
  </details>
 </div>
}

export type LayerRemoval={screenId:string;ids:string[];name:string}
export function ConfirmLayerRemoval({pending,cancel,confirm}:{pending:LayerRemoval;cancel:()=>void;confirm:()=>void}){
 const many=pending.ids.length>1
 return <Dialog title={many?'여러 요소 삭제':'레이어 삭제'} close={cancel} width={398}>
  <div className="dr-delete-dialog ly-confirm">
   <p>{many?<> <strong>‘{pending.name}’</strong>에 포함된 요소 {pending.ids.length}개를 모두 삭제할까요?</>:<><strong>‘{pending.name}’</strong> 레이어를 정말 삭제할까요?</>}</p>
   <p className="u-sub">삭제한 요소는 실행 취소로 복원할 수 있어요.</p>
   <div className="dr-delete-actions">
    <button className="btn" autoFocus onClick={cancel}>취소</button>
    <button className="btn dr-confirm-delete" onClick={confirm}>삭제</button>
   </div>
  </div>
 </Dialog>
}
