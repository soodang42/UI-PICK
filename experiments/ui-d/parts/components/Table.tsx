import {useState,Fragment} from 'react'
import {ArrowDown,ArrowUp,ArrowUpDown,ChevronDown,Check} from 'lucide-react'
import type {PartProps} from '../index'
const collator=new Intl.Collator('ko',{numeric:true})
function number(s:string){
 const v=s.replaceAll(',','').trim()
 return /^[+-]?(?:\d+\.?\d*|\.\d+)\s*(?:원|g|kg|mm|분|%)?$/.test(v)?parseFloat(v):NaN
}
const display=(v:string)=>v.trim()?v:'미정'
export function Comparison({label,variant,columns=[],rows=[],value,disabled,busy,onAction}:PartProps & {variant:number}){
 const [sort,order]=useState({col:-1,dir:1})
 const [expanded,toggle]=useState<string[]>([])
 if(!rows.length)return <small role="status">비교할 항목이 없습니다.</small>
 if(!columns.length||rows.some(r=>r.cells.length!==columns.length)||new Set(rows.map(r=>r.id)).size!==rows.length)
  return <div role="alert">비교할 열과 행 구성을 확인하세요.</div>
 const select=({id,cells}:typeof rows[number])=><button type="button" className="up-choose" aria-pressed={value===id}
  disabled={disabled||busy} onClick={()=>onAction('select',id)}>{value===id&&<Check size={16}/>}{display(cells[0])}</button>
 if(variant===3)return <div className="up-list">{rows.map(r=>{
    const active=expanded.includes(r.id)
    return <div key={r.id}>
     <div>{select(r)}{columns.length>1&&<strong>{display(r.cells[1])}</strong>}
     <button type="button" aria-expanded={active} aria-label={display(r.cells[0])+' 세부 정보'} onClick={()=>toggle(active?expanded.filter(id=>id!==r.id):[...expanded,r.id])}><ChevronDown size={18}/></button></div>
     {active&&<dl>{columns.slice(1).map((c,i)=><Fragment key={i}><dt>{c}</dt><dd>{display(r.cells[i+1])}</dd></Fragment>)}</dl>}
    </div>
 })}</div>
 const {col,dir}=sort
 const numeric=col>=0&&rows.every(r=>!r.cells[col]?.trim()||Number.isFinite(number(r.cells[col])))
 const sorted=col<0||col>=columns.length?rows:[...rows].sort((a,b)=>{
   const x=a.cells[col],y=b.cells[col]
   if(!x.trim()||!y.trim())return Number(!x.trim())-Number(!y.trim())
   return dir*(numeric?number(x)-number(y):collator.compare(x,y))
 })
 return <div className="up-grid" tabIndex={0} role="region" aria-label={label}>
  <table aria-label={label}>
   {variant===1?<><thead><tr>{columns.map((c,i)=>{
    const Icon=i===col?(dir===1?ArrowUp:ArrowDown):ArrowUpDown
    return <th key={i} scope="col" aria-sort={i===col?(dir===1?'ascending':'descending'):'none'}>
     <button type="button" onClick={()=>order({col:i,dir:i===col?-dir:1})}>{c}<Icon size={14}/></button></th>
   })}</tr></thead>
   <tbody>{sorted.map(r=><tr key={r.id}><th scope="row">{select(r)}</th>
    {r.cells.slice(1).map((c,i)=><td key={i}>{display(c)}</td>)}</tr>)}</tbody></>:
   <><thead><tr><th scope="col">{columns[0]}</th>{rows.map(r=><th key={r.id} scope="col">{select(r)}</th>)}</tr></thead>
   <tbody>{columns.slice(1).map((c,i)=><tr key={i}><th scope="row">{c}</th>
    {rows.map(r=><td key={r.id}>{display(r.cells[i+1])}</td>)}</tr>)}</tbody></>}
  </table></div>
}
