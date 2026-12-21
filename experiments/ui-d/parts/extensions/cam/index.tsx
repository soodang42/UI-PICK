import type {ExtensionProps} from '../types'
import {Video,VideoOff,UserRound} from 'lucide-react'
import {useState} from 'react'
export default function Widget({variant,items=[],value='',label,disabled,busy,onAction}:ExtensionProps){
 const pick=(key:string)=>{if(!disabled&&!busy)onAction('select',key)}

 const [allowed,grant]=useState(false)
 const on=value==='on'
 const camera=<div className="stack center up-cam">
 {on?<UserRound size={42}/>:<VideoOff size={38}/>}
 <b>{on?'샘플 아이콘 · 실제 영상 없음':'카메라 꺼짐'}</b>
 {variant===1&&<button className="strong" onClick={()=>pick(on?'off':'on')}>{on?'끄기':'켜짐 체험'}</button>}</div>
 return <div className="stack"><small>권한이나 카메라를 사용하지 않는 모의 화면</small>
 {variant===3&&<div className="block stack"><div className="between"><Video/>테스트 카메라<button role="switch" aria-checked={on} onClick={()=>pick(on?'off':'on')}>{on?'끄기':'켜기'}</button></div></div>}
 {camera}
 {variant===2&&<><label className="checkline"><input type="checkbox" checked={allowed} onChange={()=>grant(!allowed)}/>미리보기 허용 체험</label><div className="cols"><button onClick={()=>pick('off')}>끄고 참여</button><button disabled={!allowed} className="strong" onClick={()=>pick('on')}>켜고 참여</button></div></>}
 </div>
}
