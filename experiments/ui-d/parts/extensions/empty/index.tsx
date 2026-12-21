import type {ExtensionProps} from '../types'
import {Plus,ListPlus} from 'lucide-react'
export default function Widget({variant,items=[],value='',label,disabled,busy,onAction}:ExtensionProps){
 const pick=(key:string)=>{if(!disabled&&!busy)onAction('select',key)}

 if(value)return <p className="block" role="status">{value==='create'?'새 항목 작성 요청':'예시 불러오기 요청'}을 보냈어요.</p>
 const add=<button className="strong" onClick={()=>pick('create')}><Plus size={16}/>새로 만들기</button>
 if(variant===1)return <div className="between"><small>목록이 비어 있어요.</small>{add}</div>
 if(variant===2)return <div className="stack center block"><ListPlus size={32}/><h4>첫 목록을 만들어 보세요.</h4><p>제목부터 정하고 항목은 나중에 넣어도 돼요.</p>{add}</div>
 return <div className="tiles"><button className="column" onClick={()=>pick('example')}><b>예시 불러오기</b><small>준비된 양식</small></button>{add}</div>
}
