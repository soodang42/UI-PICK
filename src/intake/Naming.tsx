import {useState} from 'react'
import {Check,PenLine} from 'lucide-react'
import {Dialog} from '../Home'
import type {Project} from '../types'
import {nameIdeas} from './names'
import './naming.css'
import {profile} from '../planning/profiles'
import {brandNames} from '../open/design'

export function Naming({p,close,save}:{p:Project;close:()=>void;save:(name:string)=>void}){
 const [name,set]=useState(p.name)
 const options=p.planning?.composition?brandNames(p.planning.composition):profile(p.planning?.intent)?.names||nameIdeas(p.idea,p.planning?.blueprint?.name)
 return <Dialog title="이름 추천" width={472} close={close}>
   <form className="nm-form" onSubmit={e=>{e.preventDefault();if(name.trim()){save(name.trim());close()}}}>
    <p>마음에 드는 이름을 고르거나 직접 입력하세요.</p>
    <div>{options.map(value=><button key={value} type="button" aria-pressed={value===name} onClick={()=>set(value)}>
      {value===name&&<Check size={14}/>}{value}</button>)}</div>
    <label><PenLine size={15}/>프로젝트 이름<input className="u-field" maxLength={45} value={name} onChange={e=>set(e.target.value)}/></label>
    <small>시작 화면과 홈에도 반영해요. 직접 바꾼 문구와 잠긴 요소는 유지해요.</small>
    <footer><button className="btn" type="button" onClick={close}>취소</button>
      <button className="btn primary" disabled={!name.trim()||name.trim()===p.name}>이름 적용</button></footer>
   </form>
 </Dialog>
}
