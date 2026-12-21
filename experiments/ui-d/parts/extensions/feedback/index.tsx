import type {ExtensionProps} from '../types'
import {CheckCircle2,Undo2} from 'lucide-react'
export default function Widget({variant,items=[],value='',label,disabled,busy,onAction}:ExtensionProps){
 const pick=(key:string)=>{if(!disabled&&!busy)onAction('select',key)}

 if(value==='undo')return <div className="stack block" role="status">변경을 되돌렸어요.<button onClick={()=>pick('restore')}>다시 적용</button></div>
 const back=<button onClick={()=>pick('undo')}><Undo2 size={16}/>되돌리기</button>
 if(variant===1)return <div className="between block"><span role="status">목록 변경 완료</span>{back}</div>
 if(variant===2)return <div className="stack center block"><CheckCircle2 className="accent" size={42}/><h4 role="status">목록을 바꿨어요.</h4>{back}</div>
 return <details><summary>완료 · 변경 내역 확인</summary><div className="stack"><p>선택한 항목이 목록에 추가됐어요.</p>{back}</div></details>
}
