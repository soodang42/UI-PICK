import type {ExtensionProps} from '../types'
import {useRef,useState} from 'react'
import {UploadCloud} from 'lucide-react'
export default function Widget({variant,items=[],value='',label,disabled,busy,onAction}:ExtensionProps){
 const pick=(key:string)=>{if(!disabled&&!busy)onAction('select',key)}

 const input=useRef<HTMLInputElement>(null)
 const [name,stage]=useState('')
 function choose(file?:File){if(file){if(variant===2)stage(file.name);else pick(file.name)}}
 return <div className="stack"><small>파일명만 표시하며 전송하지 않습니다.</small>
 <input aria-label={label} ref={input} type="file" style={{display:variant===1?'block':'none'}} onChange={e=>{choose(e.target.files?.[0]);e.target.value=''}}/>
 {variant===2&&<><button onClick={()=>input.current?.click()}>파일 찾기</button>{name&&<div className="block stack">{name}<div className="cols"><button onClick={()=>stage('')}>취소</button><button className="strong" onClick={()=>{pick(name);stage('')}}>첨부</button></div></div>}</>}
 {variant===3&&<button className="tall" onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();choose(e.dataTransfer.files[0])}} onClick={()=>input.current?.click()}><UploadCloud/>끌어 놓거나 눌러 선택</button>}
 {value&&<div className="between"><span>{value}</span><button onClick={()=>pick('')}>해제</button></div>}</div>
}
