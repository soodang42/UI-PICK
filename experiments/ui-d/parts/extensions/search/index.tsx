import type {ExtensionProps} from '../types'
import {useState} from 'react'
import {ChevronLeft,ChevronRight,Search,X} from 'lucide-react'

const initials='ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'
function initial(char:string){
 const offset=char.charCodeAt(0)-0xac00
 return offset>=0&&offset<11172?initials[Math.floor(offset/588)]:char.toUpperCase()
}
const normalize=(s:string)=>s.normalize('NFC').replace(/\s+/g,'').toUpperCase()
function matches(name:string,query:string){
 const key=normalize(query)
 const source=normalize(name)
 if(source.includes(key))return true
 return /[ㄱ-ㅎ]/.test(key)&&Array.from(source,initial).join('').includes(key)
}
export default function SearchPanel({variant,items=[],value='',label,disabled,busy,onAction}:ExtensionProps){
 const [draft,edit]=useState(value)
 const [cursor,move]=useState(0)
 const pick=(key:string)=>{
   if(disabled||busy)return
   move(0)
   onAction('select',key)
 }
 const q=variant===2?draft:value
 const results=items.filter(t=>matches(t.label,value))
 const clear=()=>{edit('');pick('')}
 const letters=Array.from(new Set(items.map(t=>initial(Array.from(normalize(t.label))[0]||'')).filter(Boolean))).sort()
 const index=Math.min(cursor,results.length-1)
 const current=results[index]
 return <div className="stack up-find">
  <form className="line" onSubmit={e=>{e.preventDefault();if(variant===2)pick(q)}}>
   <label className="up-search-field">
    <Search size={17} aria-hidden/>
    <input type="search" aria-label={label} value={q} placeholder="이름 또는 초성 검색"
      onChange={e=>variant===2?edit(e.target.value):pick(e.target.value)}/>
   </label>
   {variant===2?<button type="submit" aria-label="검색 실행" className="strong">검색</button>:
     <button type="button" className="ghost" aria-label="검색 지우기" onClick={clear}><X size={17}/></button>}
  </form>
  {variant===3&&<div className="wrap">{items.map(t=><button className="pill" key={t.id} onClick={()=>pick(t.label)}>{t.label||'이름 없음'}</button>)}</div>}
  {variant===4&&letters.length>0&&<div className="stack block">
    <b>첫 글자로 찾기</b>
    <div className="wrap">{letters.map(l=><button key={l} className="up-initial" aria-pressed={value===l} onClick={()=>pick(l)}>{l}</button>)}</div>
    <small>글자를 누른 뒤 검색창에 이어서 입력할 수 있어요.</small>
  </div>}
  <small role="status">검색 결과 {results.length}건</small>
  {variant===5&&current?<div className="stack up-match">
    <div className="between">
     <button aria-label="이전 결과" disabled={index===0} onClick={()=>move(index-1)}><ChevronLeft size={17}/></button>
     <span>{index+1} / {results.length}</span>
     <button aria-label="다음 결과" disabled={index===results.length-1} onClick={()=>move(index+1)}><ChevronRight size={17}/></button>
    </div>
    <div aria-live="polite"><h4>{current.label||'이름 없음'}</h4><p>{current.detail}</p></div>
   </div>:results.map(t=><p key={t.id} className="ruled">{t.label||'이름 없음'}<small>{t.detail}</small></p>)}
  {items.length===0?<p className="empty">검색할 항목이 없습니다.</p>:
    (!results.length||variant===2&&value)&&<button onClick={clear}>전체 보기</button>}
 </div>
}
