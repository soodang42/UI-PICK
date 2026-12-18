import {useState} from 'react'
import {Check,ChevronDown,Columns2,Smartphone,Monitor,MonitorSmartphone} from 'lucide-react'
import type {Project,Screen,Commit,Surface} from '../types'
import {Dialog} from '../Home'
import Dual from './Dual'
import {both,platforms,withTargets,type OS} from './model'
import './intake.css'

const surfaces=[
 {id:'app',label:'앱',icon:Smartphone},
 {id:'web',label:'웹사이트',icon:Monitor},
 {id:'both',label:'앱 + 웹',icon:MonitorSmartphone},
] as const

export function ProjectTargets({surface,setSurface,targets,setTargets}:{
 surface:Surface;setSurface:(v:Surface)=>void;targets:OS[];setTargets:(v:OS[])=>void
}){
 return <div className="ip-project-targets">
  <div className="ip-surfaces" role="group" aria-label="제작 대상">
   {surfaces.map(({id,label,icon:Icon})=>
    <button type="button" key={id} data-surface={id} aria-pressed={surface===id} onClick={()=>setSurface(id)}>
     <Icon size={16}/>{label}
    </button>
   )}
  </div>
  {surface==='web'
   ? <span className="ip-web-widths">PC · 태블릿 · 휴대폰</span>
   : <label className="ip-phone-choice">
     <select aria-label="사용할 휴대폰" value={targets.length===2?'both':targets[0]}
      onChange={e=>{const os=e.currentTarget.value;setTargets(os==='both'?both:[os as OS])}}>
      <option value="both">아이폰 + 안드로이드</option>
      <option value="iOS">아이폰만</option>
      <option value="Android">안드로이드만</option>
     </select><ChevronDown size={14}/>
    </label>}
 </div>
}

export function Targets({value,change}:{value:OS[],change:(os:OS[])=>void}){
 return <div className="ip-systems" role="group" aria-label="개발 대상">
  <span>개발 대상</span>
  <div>{[...both.map(o=>[o]),both].map((option,i)=>{
   const active=value.length===option.length&&value.includes(option[0])
   return <button key={i} type="button" aria-pressed={active} title={i===2?'iOS와 Android 동시 개발':option[0]+' 앱 개발'} onClick={()=>change(option)}>
    {active&&<Check size={13} strokeWidth={2.8}/>}{i===2?'둘 다':option[0]}
   </button>
  })}</div>
 </div>
}
type Props={p:Project;screen:Screen;update:Commit;edit:(id:string)=>void;board?:boolean}
export function DeviceControl({p,screen,update,edit,board}:Props){
 const [modal,show]=useState(''),[value,choose]=useState(platforms(p)),[device,preview]=useState(p.device||'iOS')
 const selected=platforms(p),dual=selected.length===2
 const open=()=>{choose(selected);preview(p.device||selected[0]);show('settings')}
 const close=()=>show('')
 const apply=(compare=false)=>{
  if(value.join()!==selected.join()||device!==p.device)update(withTargets(p,value,device),'개발 대상과 미리보기 변경')
  show(compare?'compare':'')
 }
 return <>
  <button className={board?'ip-board':'ed-drop ip-os'} title="개발 대상 및 미리보기 설정" onClick={open}>
   {board?<><Smartphone size={13}/>{selected.join(' + ')}</>:<>{p.device||selected[0]}{dual&&<small>+1</small>}</>}
   <ChevronDown size={13}/>
  </button>
  {board&&dual&&<button className="ip-compare" onClick={()=>show('compare')}><Columns2 size={13}/>기기 비교</button>}
  {modal==='settings'&&<Dialog title="개발 대상과 미리보기" close={close} width={460}>
   <div className="ip-settings">
    <Targets value={value} change={v=>{choose(v);if(!v.some(x=>x===device))preview(v[0])}}/>
    <p>{value.length===2?'문구·데이터·동작은 공유하고, 요소 속성의 배치 적용 범위에서 위치·크기·여백을 기기별로 저장할 수 있어요.':value[0]+'용으로 화면을 확인하고 개발 지시서를 만들어요.'}</p>
    <h3>편집기에 표시할 기기</h3>
    <div className="ip-preview">{value.map(os=><button key={os} aria-pressed={device===os} onClick={()=>preview(os)}>
     <i className={'ip-phone '+(os==='iOS'?'ios':'android')}/>{os}{device===os&&<Check size={15}/>}</button>)}</div>
    <footer>{value.length===2&&<button className="btn" onClick={()=>apply(true)}><Columns2 size={16}/>적용 후 기기 비교</button>}
    <button className="btn primary" onClick={()=>apply()}>적용</button></footer>
   </div>
  </Dialog>}
  {modal==='compare'&&<Dual p={p} screen={screen} close={close} edit={sid=>{close();edit(sid)}}/>}
 </>
}
