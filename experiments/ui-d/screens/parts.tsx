import {createContext,useContext,useEffect,useRef} from 'react'
import {Check,ArrowUpRight,ArrowRight} from 'lucide-react'
import {parts,Part} from 'studio:registry'
import './team-parts.css'

export const names:Record<string,string>={table:'비교표',button:'주요 버튼',nav:'목록 메뉴',dialog:'확인창'}
const presets:Record<string,string[]>={table:['비교표','항목별 비교','목록 카드'],button:['채움','테두리','화살표'],nav:['분할','밑줄','칩'],dialog:['팝업','하단 시트','강조형']}
const bases:Record<string,string>={table:'pro-compare-table',button:'primary-button',nav:'bottom-navigation',dialog:'modal'}
export const list=(family:string,os='ios')=>Part?parts.filter(p=>p.family===family&&p.devices.includes(os==='ios'?'iOS':'Android')):presets[family].map((name,i)=>({name,id:'local-'+family+'-'+i,baseId:bases[family]}))
export const Families:Record<string,string[]>={film:Object.keys(names),stage:Object.keys(names),route:Object.keys(names),press:['button','nav','dialog'],audio:['button','nav','dialog']}
export const Pref=createContext<{os:string,screenId?:string,selected:Record<string,string>}>({os:'ios',selected:{}})
type Props={family:string,label:string,summary?:string,detail?:string,confirmText?:string,columns?:string[],items?:{label:string,id:string}[],rows?:{id:string,cells:string[]}[],open?:boolean,value?:string,busy?:boolean,disabled?:boolean,onAction:(type:string,key?:string)=>void}
function Dialog({label,onAction,kind}:{label:string,onAction:Props['onAction'],kind:number}){
 const box=useRef<HTMLDivElement>(null)
 useEffect(()=>{const old=document.activeElement as HTMLElement;box.current?.querySelector('button')?.focus({preventScroll:true});return ()=>old?.focus({preventScroll:true})},[])
 return <div className={'ux-mask kind'+kind} onKeyDown={e=>{if(e.key==='Escape'){e.stopPropagation();onAction('cancel')}if(e.key==='Tab'){e.preventDefault();let nodes=box.current!.querySelectorAll('button');nodes[document.activeElement===nodes[0]?1:0]?.focus()}}}>
 <div role="alertdialog" aria-modal="true" ref={box} aria-label={label}><strong>{label}</strong><div><button data-qa="back" onClick={()=>onAction('cancel')}>취소</button><button data-qa="confirm" onClick={()=>onAction('confirm')}>확인</button></div></div></div>
}
export function Slot({family,summary,detail,confirmText,...p}:Props){
 const {os,selected,screenId}=useContext(Pref),choices=list(family,os)
 const item=choices.find(x=>x.id===selected[family])||choices[0]
 const kind=choices.indexOf(item),{columns=[],items=[],value,rows=[],onAction,disabled,busy,label}=p
 if(Part){
  const isConfirm=family==='dialog'
  const showContext=isConfirm||family==='button'&&kind===1&&!!summary
  const content=showContext?{value:'current',items:[{id:'current',label:isConfirm?label:summary,detail}]}:{}
  return <div data-slot={family} data-slot-id={screenId+'-'+family} data-base-id={item.baseId} data-variant={kind+1} data-rows={rows.length||undefined}>
   <Part {...p} {...content} id={item.id} label={isConfirm?confirmText||'확인':label}/>
  </div>
 }
 if(family==='dialog')return p.open?<Dialog label={label} kind={kind} onAction={onAction}/>:null
 if(family==='button')return <button className={'ux-cta kind'+kind} data-slot="button" disabled={disabled||busy} onClick={()=>onAction('activate')}>{busy?'처리 중…':label}{kind===2&&<ArrowRight size={20}/>}</button>
 if(family==='nav')return <div className={'ux-tabs kind'+kind} data-slot="nav" aria-label={label}>{items.map(x=><button key={x.id} aria-pressed={x.id===value} onClick={()=>onAction('navigate',x.id)}>{x.label}</button>)}</div>
 const grid={gridTemplateColumns:'repeat('+columns.length+',minmax(0,1fr))'}
 return <div className={'ux-table kind'+kind} data-slot="table" aria-label={label}>
 {kind===0&&<div style={grid}>{columns.map(c=><small key={c}>{c}</small>)}</div>}
 {kind===1?<div className="ux-trans"><div>{columns.map(c=><small key={c}>{c}</small>)}</div>{rows.map(r=><button key={r.id} aria-pressed={r.id===value} data-row={r.id} onClick={()=>onAction('select',r.id)}>{r.cells.map((s,i)=><span key={i}>{s}</span>)}</button>)}</div>:rows.map(r=><button key={r.id} data-row={r.id} style={kind===0?grid:undefined} aria-pressed={r.id===value} onClick={()=>onAction('select',r.id)}>{r.cells.map((s,i)=><span key={i}>{kind===2&&i!==0&&<small>{columns[i]} </small>}{s}</span>)}{kind===2&&(r.id===value?<Check size={16}/>:<ArrowUpRight size={16}/>)}</button>)}
 </div>
}
