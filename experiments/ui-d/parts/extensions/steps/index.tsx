import type {ExtensionProps} from '../types'
import {useState} from 'react'
export default function Widget({variant,items=[],value='',label,disabled,busy,onAction}:ExtensionProps){
 const pick=(key:string)=>{if(!disabled&&!busy)onAction('select',key)}

 const [step,go]=useState(0)
 const [fields,edit]=useState<string[]>(()=>{try{const a=JSON.parse(value);if(Array.isArray(a)&&a.length===2&&a.every(x=>typeof x==='string'))return a}catch{}return ['','']})
 const valid=fields.every(x=>x.trim())
 const submit=<button className="strong" disabled={!valid} onClick={()=>pick(JSON.stringify(fields))}>입력 완료</button>
 const inputs=['이름','메모'].map((name,i)=><label key={i}>{name}<input value={fields[i]} onChange={e=>edit(fields.map((t,k)=>k===i?e.target.value:t))}/></label>)
 if(variant===1)return <div className="stack"><progress value={step+1} max={2}/>{inputs[step]}{step===0?<button onClick={()=>go(1)} disabled={!fields[0].trim()}>다음</button>:<div className="cols"><button onClick={()=>go(0)}>이전</button>{submit}</div>}</div>
 if(variant===2)return <div className="stack">{inputs.map((el,i)=><details key={i}><summary>{i+1}단계 · {i?'메모':'이름'} {fields[i]&&'✓'}</summary><div>{el}</div></details>)}{submit}</div>
 return <div className="stack"><div className="block"><b>{fields[0]||'이름'}</b><p>{fields[1]||'메모'}</p></div>{inputs}{submit}</div>
}
