import type {ExtensionProps} from '../types'
import {LoaderCircle} from 'lucide-react'
export default function Widget({variant,items=[],value='',label,disabled,busy,onAction}:ExtensionProps){
 const pick=(key:string)=>{if(!disabled&&!busy)onAction('select',key)}

 const stop=<button className="link" onClick={()=>pick('stop')}>불러오기 중단</button>
 if(value==='stop')return <div className="block stack" role="status">불러오기를 중단했어요.<button onClick={()=>pick('retry')}>다시 시작</button></div>
 if(variant===1)return <div className="stack"><small role="status">목록 불러오는 중</small>{[1,2].map(n=><div key={n} className="line block" aria-hidden><span className="tile"/><div className="fill stack"><div className="ruler" style={{height:12}}/><div className="ruler" style={{height:10,width:'64%'}}/></div></div>)}{stop}</div>
 if(variant===2)return <div className="stack"><progress aria-label={label}/><div className="between"><small>응답 대기 중</small>{stop}</div></div>
 return <div className="stack center block"><LoaderCircle className="up-spin accent" size={34}/><b role="status">데이터 요청 중</b>{stop}</div>
}
