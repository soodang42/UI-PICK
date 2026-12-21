import type {ExtensionProps} from '../types'
import {CloudOff,RefreshCw} from 'lucide-react'
export default function Widget({variant,items=[],value='',label,disabled,busy,onAction}:ExtensionProps){
 const pick=(key:string)=>{if(!disabled&&!busy)onAction('select',key)}

 if(value==='retry')return <div role="status" className="block">모의 연결 복구 완료</div>
 const again=<button className="strong" onClick={()=>pick('retry')}><RefreshCw size={16}/>재시도</button>
 if(variant===1)return <div className="between"><span role="alert">전송 실패</span>{again}</div>
 if(variant===2)return <div className="stack block"><CloudOff size={28}/><h4>응답이 없어요.</h4><details><summary>확인할 내용</summary><div>연결 상태를 확인하고 같은 요청을 다시 보내세요.{again}</div></details></div>
 return <div className="stack"><p role="alert">{value==='draft'?'이 화면에서 입력을 유지하고 있어요.':'전송이 중단됐어요.'}</p><div className="wrap"><button onClick={()=>pick('draft')}>입력 유지</button>{again}</div></div>
}
