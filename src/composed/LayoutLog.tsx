import {useState,type ReactNode} from 'react'
import {History,Search,Trash2} from 'lucide-react'
import {Stage} from './Stage'
import './layoutLog.css'

type Fields=[string,string][]
type Scene=Pick<Parameters<typeof Stage>[0],'stage'|'layers'|'ranges'>&{frozen:Map<string,string>}
export type Entry={text:string;values:Fields;restore:Fields;graphic?:Scene}
function ScenePreview({scene}:{scene:Scene}){
 return <Stage stage={scene.stage} layers={scene.layers} ranges={scene.ranges} read={key=>scene.frozen.get(key)??''} live={false} update={()=>{}}/>
}
export const numeric=(value:string)=>!!value.trim()&&Number.isFinite(+value)
export function series(entries:Entry[],key:string){
 return entries.map(row=>row.values.find(([name])=>name===key)?.[1]??'').filter(numeric).reverse()
}
export function calculate(raw:string[],op?:string){
 if(!raw.length||!raw.every(numeric))return ''
 const n=raw.map(Number).reduce((x,y)=>op==='sub'?x-y:op==='mul'?x*y:op==='div'?x/y:op==='min'?Math.min(x,y):op==='max'?Math.max(x,y):x+y)/(op==='avg'?raw.length:1)
 return Number.isFinite(n)?String(+n.toFixed(4)):''
}
type Props={
 selection:Entry[];choose:(items:Entry[])=>void;label:string;filter?:string;entries:Entry[];loaded?:Entry;titles:Map<string,string>;units:Map<string,string>
 load:(entry:Entry)=>void;remove:(entry:Entry)=>void;preview?:(entry:Entry,index:number)=>ReactNode
}
const clean=(s:string)=>s.normalize('NFKC').toLowerCase().replace(/\s+/g,'')
export function LayoutLog({selection,choose,label,filter,entries,loaded,titles,units,load,remove,preview}:Props){
 const [localQuery,search]=useState('')
 const query=filter??localQuery
 const selected=selection.filter(x=>entries.includes(x))
 const visible=entries.filter(x=>clean(x.text).includes(clean(query)))
 const index=(row:Entry)=>entries.length-entries.indexOf(row)
 const [a,b]=selected
 const left=new Map(a?.values),right=new Map(b?.values)
 const keys=new Set([...left.keys(),...right.keys()])
 return <>
  <b><History size={15}/>{label||'기록'}<span aria-live="polite">{query?visible.length+'/':''}{entries.length}</span></b>
  {filter===undefined&&(entries.length>1||query)&&<label className="fl-search"><Search size={15}/><input type="search" value={query} aria-label="기록 검색" placeholder="기록 검색" onChange={e=>search(e.target.value)}/></label>}
  {!!a&&<div className="fl-compare">
   <div><span aria-live="polite">{b?'두 번째 값의 변화':'비교할 기록을 하나 더 선택하세요'}</span>
    <button type="button" onClick={()=>choose([])}>해제</button></div>
   {b&&a.graphic&&b.graphic&&<div className="fl-pair" aria-hidden="true" inert>
    {[a,b].map(row=><div key={index(row)}><ScenePreview scene={row.graphic!}/><span>{index(row)}번</span></div>)}
   </div>}
   {b&&<table aria-label="선택한 두 기록 비교">
    <thead><tr><th scope="col">항목</th><th scope="col">{index(a)}번</th><th scope="col">{index(b)}번</th><th scope="col">차이</th></tr></thead>
    <tbody>{Array.from(keys,key=>{
     const x=left.get(key)??'',y=right.get(key)??'',unit=units.get(key)||''
     const diff=numeric(x)&&numeric(y)?calculate([y,x],'sub'):''
     return <tr key={key}><th scope="row">{titles.get(key)||key}</th>
      <td>{x?x+unit:'—'}</td><td>{y?y+unit:'—'}</td>
      <td>{diff?(+diff>0?'+':'')+diff+(unit==='%'?'%p':unit):'—'}</td></tr>
    })}</tbody>
   </table>}
  </div>}
  {!visible.length&&(!preview||query)&&<p>{query?'검색한 기록이 없어요.':'아직 기록이 없어요.'}</p>}
  {visible.map((entry,i)=>{
   const active=selected.includes(entry)
   return <div className="free-entry" data-loaded={entry===loaded||undefined} key={index(entry)}>
    {!preview&&<p>{entry.text}</p>}
    <button type="button" aria-label={preview?'불러오기 '+entry.text:undefined} onClick={()=>load(entry)}>
     {preview?<>{preview(entry,i)}<span>{entry.text}<small>불러오기</small></span></>:'불러오기'}
    </button>
    {entries.length>1&&<button className="fl-mark" type="button" aria-label={index(entry)+'번 기록 비교'} aria-pressed={active}
      onClick={()=>choose(active?selected.filter(x=>x!==entry):[...selected.slice(-1),entry])}>
      {active?'비교 '+(selected.indexOf(entry)+1):'비교'}
    </button>}
    <button type="button" aria-label="기록 삭제" onClick={()=>{remove(entry);if(entries.length<=2)search('')}}><Trash2 size={15}/></button>
   </div>
  })}
 </>
}
