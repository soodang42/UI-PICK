import type {ExtensionProps} from '../types'
import {useState} from 'react'
import {Camera} from 'lucide-react'
export default function Widget({variant,items=[],value='',label,disabled,busy,onAction}:ExtensionProps){
 const pick=(key:string)=>{if(!disabled&&!busy)onAction('select',key)}

 const [ready,show]=useState(false)
 const buttons=<div className="cols"><button onClick={()=>pick('skip')}>직접 입력</button><button className="strong" onClick={()=>pick('allow')}>허용 체험</button></div>
 if(value)return <div className="stack block" role="status">{value==='skip'?'권한 없이 입력하는 경로':'사용 허용 시의 경로'} · 모의 선택{buttons}</div>
 const message=<p>기기 정보를 사진으로 등록할 때 카메라가 필요해요. 실제 권한은 요청하지 않아요.</p>
 if(variant===1)return <div className="stack block"><Camera size={28}/>{message}{buttons}</div>
 if(variant===2)return <div className="stack"><h4>등록 방법을 고르세요.</h4><button className="row" onClick={()=>pick('allow')}><Camera size={22}/>카메라 허용 체험</button><button className="row" onClick={()=>pick('skip')}>직접 입력</button><small>실제 기기는 사용하지 않아요.</small></div>
 return ready?<div className="stack">{message}{buttons}</div>:<button className="row" onClick={()=>show(true)}>카메라를 쓰는 이유 보기</button>
}
