import {memo,useState} from 'react'
import {Reply} from './DraftRoom'
import {ChevronLeft,ChevronRight,Plus,X} from 'lucide-react'
import type {El,Project,Screen} from '../types'
import {catalog,makeEl,Tile} from '../Picker'
import {searchCatalog} from '../library/search'
import type {ImageSelection} from '../recommendation/Screenshot'

type Reference=Pick<ImageSelection,'query'|'features'>
export type MatchRequest={text:string;reference?:Reference}
type Props={p:Project;screen:Screen;request:MatchRequest;add:(el:El)=>void}

export function CropChip({crop,remove}:{crop:ImageSelection;remove:()=>void}){
 const {density,radius}=crop.features
 return <div className="dr-crop">
  <img src={crop.thumbnail} alt="첨부한 이미지의 선택 영역"/>
  <div><b>{crop.query}</b>
   <small>{/^#[0-9a-f]{6}$/i.test(crop.color)&&<i style={{backgroundColor:crop.color}}/>}
    {density==='compact'?'촘촘하게':'여백 넉넉하게'}{radius==='round'?' · 둥글게':radius==='square'?' · 각지게':''}</small>
  </div>
  <button type="button" aria-label="이미지 첨부 취소" onClick={remove}><X size={15}/></button>
 </div>
}

// Use an explicit element name when present, otherwise use the confirmed crop.
function subject(text:string){
 return text.trim().replace(/(?:이런|이렇게|이거랑|이것과|이\s*(?:사진|이미지|스크린샷)(?:에서|의|처럼|와|과|속)?|비슷한|같은|닮은)\s*/g,' ')
  .replace(/(?:찾아|검색해|보여|추천해?)\s*(?:줘|주세요)?[.!? ]*$/,'')
  .trim().replace(/(?:을|를|좀)$/,'').trim()
}
export const ImageMatches=memo(function ImageMatches({p,screen,request,add}:Props){
 const [page,move]=useState(0)
 const {text,reference}=request
 const find=(query:string)=>searchCatalog(catalog,{query,project:p,screen,
  surface:p.activeSurface==='web'?'web':'app',visualDensity:reference?.features.density,dedupe:true})
 const name=subject(text)
 const fallback=reference?.query||name
 if(!fallback)return <Reply>찾을 요소의 이름이나 이미지를 보내 주세요. 예를 들어 “날짜 선택 찾아줘”라고 입력해 보세요.</Reply>
 const typed=name&&!fallback.includes(name)?find(name):undefined
 const query=typed?.results.length?name:fallback
 const {results,emptyReason}=typed?.results.length?typed:find(query)
 const pages=Math.ceil(results.length/2),current=Math.min(page,pages-1)
 if(!results.length)return <Reply>{emptyReason} 예를 들어 “날짜 선택 찾아줘”라고 입력해 보세요.</Reply>
 return <>
 <Reply>원하는 요소를 누르면 현재 {p.activeSurface==='web'?'페이지':'화면'}에 추가돼요.</Reply>
 <section className="dr-matches" aria-label="비슷한 디자인 요소">
  <div><strong>{query}</strong><span>{results.length}개</span>
   {pages>1&&<nav aria-label="추천 요소 둘러보기">
    <button aria-label="이전 요소" disabled={!current} onClick={()=>move(current-1)}><ChevronLeft size={16}/></button>
    {current+1} / {pages}
    <button aria-label="다음 요소" disabled={current===pages-1} onClick={()=>move(current+1)}><ChevronRight size={16}/></button>
   </nav>}
  </div>
  <div className="dr-pairs">{results.slice(current*2,current*2+2).map(({item})=>
   <div key={item.id}>
    <Tile it={item} p={p}/>
    <button aria-label={item.name+' 추가'} title={item.name+' 추가 · '+item.description} onClick={()=>add(makeEl(p,item))}>
     <span>{item.name}</span><Plus size={16}/>
    </button>
   </div>)}
  </div>
 </section></>
})
