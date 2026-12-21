import {useLayoutEffect,useRef,useState,type ReactNode} from 'react'
import {ArrowDownAZ,ArrowUpLeft,Check,Clock3,Compass,MapPin,Search,SearchX,SlidersHorizontal,X} from 'lucide-react'
import {colors,type Piece} from './glass'
import coast from '../../assets/glass4.webp'
import './shelf.css'

const consonants='ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'
const aliases=['비취 녹색 초록 민트 청록 옥색 그린','파랑 파란 푸른 남색 파란색 네이비 코발트 블루','하늘색 연파랑 물빛 스카이','진주 흰색 하양 아이보리 투명 베이지','노란 노랑 주황 갈색 브라운 호박 금빛','연두 초록 녹색 그린 올리브 이끼']
const compact=(s:string)=>s.normalize('NFC').toLowerCase().replace(/[\s._/·-]+/g,'')
const initial=(s:string)=>Array.from(s,c=>{
 const code=c.charCodeAt(0)-0xac00
 return code>=0&&code<=11171?consonants[Math.floor(code/588)]:c
}).join('')
function matches(label:string,term:string){
 const text=compact(label),q=compact(term)
 if(!q||text.includes(q))return true
 if(/[ㄱ-ㅎ]/.test(q)){
  const head=initial(text)
  return Array.from(text).some((_,i)=>Array.from(q).every((ch,j)=>text[i+j]===ch||head[i+j]===ch))
 }
 return text.normalize('NFD').includes(q.normalize('NFD'))
}
function contains(p:Piece,term:string){
 const [month,date]=p.date.split('.').map(Number)
 const values=[p.name,p.beach,p.note,p.date,month+'월'+date+'일',colors[p.color].name,aliases[p.color]]
 return term.trim().split(/\s+/).every(token=>values.some(field=>matches(field,token)))
}
const defaults={query:'',color:-1,place:'',order:0}
export function useShelf(){
 const [filters,update]=useState(defaults),[recent,save]=useState<string[]>([])
 const scroll=useRef(0)
 function set(changes:Partial<typeof defaults>){scroll.current=0;update(old=>({...old,...changes}))}
 function remember(term:string){
  const next=term.trim().replace(/\s+/g,' ')
  if(next)save(old=>[next,...old.filter(w=>compact(w)!==compact(next))].slice(0,8))
 }
 return {filters,set,recent,save,scroll,remember}
}
export function Shelf({pieces,all,shelf,open,photo,selector}:{pieces:Piece[],all:number[],shelf:ReturnType<typeof useShelf>,open:(i:number)=>void,photo:(p:Piece)=>ReactNode,selector:(i:number,fn:(k:number)=>void)=>ReactNode}){
 const {filters,set,recent,save,scroll,remember}=shelf,{query,color,place,order}=filters
 const [expanded,show]=useState(false),[focused,focus]=useState(false),[cursor,point]=useState(-1)
 const field=useRef<HTMLInputElement>(null),root=useRef<HTMLDivElement>(null),ime=useRef(false)
 useLayoutEffect(()=>{if(root.current)root.current.scrollTop=scroll.current},[])
 const raw=all.filter(i=>contains(pieces[i],query))
 const shown=raw.filter(k=>(color<0||color===pieces[k].color)&&(!place||place===pieces[k].beach))
 if(order===1)shown.reverse()
 if(order===2)shown.sort((a,b)=>pieces[a].name.localeCompare(pieces[b].name,'ko'))
 const places=Array.from(new Set(all.map(k=>pieces[k].beach)))
 const suggestions=focused&&query.trim()?Array.from(new Set([...places,...colors.map(c=>c.name),...all.map(k=>pieces[k].name)])).filter(x=>matches(x,query)&&compact(x)!==compact(query)).slice(0,3):[]
 const active=Number(!!place)+Number(color>=0)
 const change=(q:string)=>{set({query:q});point(-1);root.current?.scrollTo(0,0)}
 function submit(term:string){
  change(term.trim());remember(term);field.current?.blur();focus(false)
 }
 const reset=()=>{root.current?.scrollTo(0,0);set(defaults);point(-1);show(false);focus(false);field.current?.blur()}
 const pick=(q:string)=>{set(defaults);submit(q)}
 const remove=(q:string)=>save(recent.filter(r=>r!==q))
 return <div className="ti-shelf-content" ref={root} onScroll={e=>{scroll.current=e.currentTarget.scrollTop}}>
  <div className="ti-tools">
   <form role="search" className="ti-search" onSubmit={e=>{e.preventDefault();if(!ime.current)submit(suggestions[cursor]||query)}}>
    <input type="search" aria-label="조각 검색" placeholder="조각, 해변, 색, 메모 검색" enterKeyHint="search" autoComplete="off"
     ref={field} value={query} onFocus={()=>{root.current?.scrollTo(0,0);focus(true);show(false)}} onBlur={()=>{focus(false);point(-1)}}
     onCompositionStart={()=>{ime.current=true}} onCompositionEnd={()=>{ime.current=false}}
     onKeyDown={e=>{
      if(e.nativeEvent.isComposing||ime.current||e.keyCode===229)return
      if(e.key==='Escape'){e.preventDefault();if(query)change('');else field.current?.blur()}
      if(suggestions.length&&(e.key==='ArrowDown'||e.key==='ArrowUp')){
       e.preventDefault();point(e.key==='ArrowDown'?(cursor+1)%suggestions.length:cursor<=0?suggestions.length-1:cursor-1)
      }
     }}
     onChange={e=>change(e.target.value)}/>
    <button type="submit" aria-label="검색 실행"><Search size={18}/></button>
    {query&&<button className="ti-clean" type="button" aria-label="검색어 지우기" onClick={()=>{change('');field.current?.focus()}}><X size={16}/></button>}
   </form>
   <button data-ti="narrow" aria-label="검색 조건" aria-expanded={expanded} data-on={!!active} onClick={()=>{root.current?.scrollTo(0,0);show(!expanded)}}><SlidersHorizontal size={18}/>{active||null}</button>
  </div>
  {suggestions.length>0&&<div className="ti-suggest" onMouseDown={e=>e.preventDefault()} onPointerDown={e=>e.preventDefault()}>
   {suggestions.map((word,i)=><button key={word} data-cursor={cursor===i} onClick={()=>submit(word)}><Search size={15}/><span>{word}</span><ArrowUpLeft size={17}/></button>)}</div>}
  {!query&&recent.length>0&&<section className="ti-history">
   <div className="ti-line"><b>최근 검색</b><button onClick={()=>save([])}>전체 삭제</button></div>
   <div className="ti-chips">{recent.map(term=><span key={term}><button onClick={()=>submit(term)}><Clock3 size={14}/><span>{term}</span></button><button aria-label={term+' 검색 기록 삭제'} onClick={()=>remove(term)}><X size={13}/></button></span>)}</div>
  </section>}
  {expanded?<section className="ti-tray">
   <div className="ti-line"><b>색상{color>=0?' · '+colors[color].name:''}</b><button onClick={()=>set({color:-1,place:''})}>조건 초기화</button></div>
   {selector(color,k=>set({color:color===k?-1:k}))}
   <b>발견한 해변</b><div className="ti-chips">
    {['',...places].map(p=><button key={p} aria-pressed={p===place} onClick={()=>set({place:place===p?'':p})}>{p===place&&<Check size={14}/>}{p||'모든 해변'}</button>)}
   </div>
   <button className="ti-primary" onClick={()=>{root.current?.scrollTo(0,0);show(false)}}>조각 {shown.length}개 보기</button>
  </section>:active>0?<div className="ti-chips ti-applied">
    {color>=0&&<button aria-pressed="true" aria-label="색상 조건 해제" onClick={()=>set({color:-1})}><i style={{background:colors[color].hex}}/>{colors[color].name}<X size={14}/></button>}
    {place&&<button aria-pressed="true" aria-label="해변 조건 해제" onClick={()=>set({place:''})}><MapPin size={14}/><span>{place}</span><X size={14}/></button>}
   </div>:null}
  <div className="ti-line ti-result">
   <b role="status" aria-live="polite">조각 {shown.length}개</b>
   <button aria-label="결과 정렬" onClick={()=>set({order:(order+1)%3})}><ArrowDownAZ size={16}/>{['최근순','오래된 순','이름순'][order]}</button>
   {(query||active>0||order>0)&&<button onClick={reset}>모두 보기</button>}
  </div>
  {!shown.length?<div className="ti-none">
    <SearchX size={27}/><b>조건에 맞는 조각이 없어요</b>
    {raw.length>0&&active>0?<><p>해변이나 색상 조건을 빼면 {raw.length}개를 볼 수 있어요.</p><button data-ti="relax" onClick={()=>{set({place:'',color:-1});show(false)}}>검색어만 남기기</button></>:<>
    <p>짧은 이름이나 초성으로 찾아보세요.<br/>‘ㅎㅈ’만 입력해도 협재해변이 나와요.</p>
    <button onClick={reset}>전체 조각 다시 보기</button></>}
    <div className="ti-chips">{['협재해변','코발트 블루','진주'].map(q=><button key={q} onClick={()=>pick(q)}>{q}</button>)}</div>
   </div>:<div className="ti-finds">{shown.map(i=><button key={i} data-ti="piece" onClick={()=>{remember(query);open(i)}}>
     <div>{photo(pieces[i])}</div><b>{pieces[i].name}</b><small>{pieces[i].beach} · {pieces[i].date}</small>
    </button>)}</div>}
  {shown.length>0&&<div className="ti-land"><img src={coast} alt="해변"/><span><Compass size={20}/>{new Set(shown.map(i=>pieces[i].beach)).size}곳에서 찾은 바다 유리</span></div>}
 </div>
}
