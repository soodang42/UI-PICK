import {useState} from 'react'
import {ArrowRight,Check,PencilLine,Plus,X} from 'lucide-react'
import {colorsIn,readColor,swatches} from '../composed/colorWords'
import {palettes,writeLook} from '../composed/looks'
import './quick-brief.css'

const most=3
// Two choices of colour before the drafts are made, both optional. Whatever the
// request already says about colour is ticked and can be changed or taken out.
export function QuickBrief({idea,finish}:{idea:string,finish:(look?:string)=>void}){
 const [written]=useState(()=>colorsIn(idea))
 const [point,pick]=useState(written.point||''),[typed,type]=useState('')
 const [colors,choose]=useState(written.colors)
 const own=!!point&&!swatches.some(([,hex])=>hex===point)
 const unknown=!!typed.trim()&&!point
 const write=(text:string)=>{type(text);pick(readColor(text)||'')}
 const select=(hex:string)=>{type('');pick(point===hex?'':hex)}
 const toggle=(name:string)=>choose(list=>list.includes(name)?list.filter(x=>x!==name):list.length<most?[...list,name]:list)
 const chosen=!!point||!!colors.length
 // Taking out the colours of the request is an answer too.
 const cleared=!chosen&&(!!written.point||!!written.colors.length)
 return <form className="qb" onSubmit={e=>{e.preventDefault();if(chosen&&!unknown)finish(writeLook({point:point||undefined,colors,moods:[],rest:''}))}}>
  <p>고르거나 직접 적어 주세요. 나머지는 AI가 정해요.</p>
  <fieldset aria-labelledby="qb-color-title">
   <div className="qb-row">
    <label id="qb-color-title" htmlFor="qb-color">대표 색상 <small>버튼처럼 눈에 띄는 곳</small></label>
    <div className="qb-entry">
     <PencilLine size={13} aria-hidden="true"/>
     <input id="qb-color" aria-label="대표색 직접 입력" placeholder="색 이름 또는 코드" autoComplete="off" value={typed}
      aria-invalid={unknown} aria-describedby={unknown?'qb-unknown':undefined} onChange={e=>write(e.target.value)}/>
     {typed&&<button type="button" aria-label="대표 색상 입력 지우기" onClick={()=>write('')}><X size={14}/></button>}
    </div>
   </div>
   <div className="qb-colors">
    {swatches.map(([name,hex])=><button type="button" key={name} aria-label={name} title={name}
     aria-pressed={point===hex} style={{backgroundColor:hex}} onClick={()=>select(hex)}>
      {point===hex&&<Check size={17} strokeWidth={3}/>}</button>)}
    <label title="색상표에서 선택" className={own?'custom':''} style={{backgroundColor:own?point:undefined}}>
     {own?<Check size={17} strokeWidth={3}/>:<Plus size={18}/>}<input aria-label="대표색 직접 선택" type="color" value={point||'#3565E5'}
      onChange={e=>{type('');pick(e.target.value.toUpperCase())}}/>
    </label>
   </div>
   {own&&!typed&&<button type="button" className="qb-clear" onClick={()=>pick('')}><X size={13}/>직접 고른 색 빼기</button>}
   {unknown&&<small id="qb-unknown" role="status">모르는 색 이름이에요. 다른 이름을 적거나 + 버튼으로 골라 주세요.</small>}
  </fieldset>
  <fieldset aria-labelledby="qb-family-title">
   <div className="qb-row"><b id="qb-family-title">전체 색감 <small>배경과 화면 전체 · {most}개까지</small></b></div>
   <div className="qb-families">{palettes.map(p=>{const on=colors.includes(p.name)
    return <button type="button" key={p.name} aria-label={p.name} aria-pressed={on} disabled={!on&&colors.length>=most} onClick={()=>toggle(p.name)}>
     <span style={{background:p.bg}}>{p.accents.map(a=><i key={a} style={{background:a}}/>)}</span>
     <b>{on&&<Check size={13} strokeWidth={3}/>}{p.name}</b><small>{p.hint}</small></button>})}</div>
   {colors.length>1&&<small role="status">고른 색감을 시안마다 나눠서 보여 드려요.</small>}
  </fieldset>
  <div className="qb-actions">
   <button type="button" className={chosen?'btn':'btn primary'} onClick={()=>finish(cleared?'':undefined)}>없어요, AI에 맡길게요</button>
   <button type="submit" className={chosen?'btn primary':'btn'} disabled={!chosen||unknown}>선택 반영하기 <ArrowRight size={16}/></button>
  </div>
 </form>
}
