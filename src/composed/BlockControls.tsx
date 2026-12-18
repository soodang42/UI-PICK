import {useState} from 'react'
import {Columns2,Plus,RectangleHorizontal,X} from 'lucide-react'
import type {El} from '../types'
import {generated,type Block,type Kind} from './schema'
import './BlockControls.css'

const itemNames:Partial<Record<Kind,string>>={
 camera:'화면에 표시할 친구',people:'참여자',invite:'초대할 친구',timer:'시간 선택지 (분)',
 field:'입력 안내',chat:'대화',list:'목록',cards:'카드',choice:'선택지',vote:'투표 항목',
 checklist:'할 일',search:'검색 결과',chart:'그래프',counter:'시작 숫자',progress:'진행률',
 stats:'요약 항목',hero:'설명',text:'내용',map:'장소 메모',audio:'소리 메모',calendar:'일정 메모'
}

// Keep a temporarily empty input editable without saving an invalid block.
function Entry({label,value,update,max=90,minNumber,maxNumber,placeholder,optional=false}:{
 label:string;value:string;update:(s:string)=>void;max?:number;minNumber?:number;maxNumber?:number;placeholder?:string;optional?:boolean
}){
 const [draft,setDraft]=useState<string>()
 const numeric=minNumber!=null
 return <input aria-label={label} placeholder={placeholder} value={draft??value} maxLength={max}
   type={numeric?'number':'text'} min={minNumber} max={maxNumber}
   onBlur={()=>setDraft(undefined)} onKeyDown={e=>{if(e.key==='Enter'&&!e.nativeEvent.isComposing)e.currentTarget.blur()}}
   onChange={e=>{
     const next=e.currentTarget.value
     const invalid=numeric&&(!Number.isInteger(+next)||+next<minNumber||+next>(maxNumber??Infinity))
     if(invalid||!optional&&!next.trim()){setDraft(next);return}
     setDraft(undefined)
     update(next)
   }}/>
}

type Props={el:El;change:(next:El,reason?:string)=>void;web?:boolean}
export function BlockControls({el,change,web}:Props){
 const block=generated(el)
 if(!block)return null
 const {kind,items,span}=block
 const set=(patch:Partial<Block>,reason='구성 내용 수정')=>change({...el,label:patch.label??el.label,
  block:{...block,label:el.label,...patch}},reason)
 const participant=kind==='camera'||kind==='people'
 const names=participant||kind==='invite'
 const timer=kind==='timer'
 const canSplit=web||['button','text','photo'].includes(kind)
 const paired=['people','chat','stats','chart','progress','cards','list','checklist','vote','choice','search'].includes(kind)
 const rows=participant?items.filter(s=>s!=='나'):items
 const max=timer?3:kind==='counter'||kind==='field'?1:6
 const label=itemNames[kind]
 const editRows=(rows:string[])=>set({items:participant&&!rows.length?['나']:rows})
 const edit=(index:number,value:string)=>editRows(rows.map((s,j)=>index===j?value:s))
 function add(){
  const next=timer?[25,50,5,10,15,30].find(n=>!rows.some(s=>Number.parseInt(s,10)===n))!.toString():
    kind==='counter'?'0':names?'친구 '+(rows.length+1):kind==='field'?'여기에 입력해 주세요':
    kind==='chat'?'친구|안녕하세요!':kind==='chart'||kind==='progress'?'새 항목|50%':'새 항목 '+(rows.length+1)
  editRows([...rows,next])
 }
 return <div className="co-ctrl">
   <label>표시할 문구<Entry value={el.label} label={web?'UI 문구':'요소 문구'} max={64} update={label=>set({label},'문구 입력')}/></label>
   {kind==='illustration'&&<details open><summary>일러스트 색상</summary>
    {items.map((line,i)=>line.split('|').slice(0,2).map((c,j)=>!c.startsWith('#')?null:<input key={i+'-'+j} type="color" aria-label={(i+1)+'번 '+(j?'선':'채움')} value={c} onChange={e=>{
     const parts=line.split('|');parts[j]=e.target.value;edit(i,parts.join('|'))
    }}/>))}
   </details>}
   {kind==='layout'&&<details open><summary>화면 안의 문구와 색상</summary>{items.map((line,i)=>{
    const [level,type,title,attrs]=line.split('|')
    const replace=(text:string,style:string)=>edit(i,[level,type,text.replaceAll('|',' '),style].join('|'))
    const bg=attrs.match(/(?:^| )bg=(#[a-f0-9]{6})/i)?.[1]
    return title||bg?<div key={i} className="co-ctrl-item">
     {title&&<Entry value={title} max={Math.max(1,220-line.length+title.length)} label={'세부 문구 '+(i+1)} update={s=>replace(s,attrs)}/>}
     {bg&&<input aria-label={'세부 배경색 '+(i+1)} type="color" value={bg} onChange={e=>replace(title,attrs.replace('bg='+bg,'bg='+e.target.value))}/>}
    </div>:null
   })}</details>}
   {canSplit&&<div className="co-ctrl-span" role="group" aria-label="배치 너비">
    <button type="button" aria-pressed={span==='full'} onClick={()=>set({span:'full'},'배치 너비 변경')}><RectangleHorizontal size={15}/>한 줄 전체</button>
    <button type="button" aria-pressed={span==='half'} onClick={()=>set({span:'half'},'배치 너비 변경')}><Columns2 size={15}/>나란히</button>
   </div>}
   {canSplit&&!web&&span==='half'&&<small>옆 요소도 ‘나란히’로 설정하면 한 줄에 놓여요.</small>}
   {label&&<div className="co-ctrl-items">
    <div className="co-ctrl-top"><span>{label}</span>{rows.length<max&&
      <button type="button" aria-label={label+' 추가'} onClick={add}><Plus size={13}/>추가</button>}</div>
    {rows.map((value,i)=>{
      const [title,...rest]=value.split('|')
      const detail=rest.join('|')
      const aria=label+' '+(i+1)
      return <div key={i} className={'co-ctrl-item'+(paired?' paired':'')}>
       {timer||kind==='counter'?<Entry label={aria} value={String(Number.parseInt(value,10)||(timer?25:0))}
        minNumber={timer?1:0} maxNumber={timer?180:999999} update={n=>edit(i,n)}/>:
       paired?<><Entry label={aria} max={Math.max(0,Math.min(names?12:89,89-detail.length))} value={title} update={s=>edit(i,s.replaceAll('|',' ')+(detail?'|'+detail:''))}/>
         <Entry label={aria+' 설명'} placeholder={kind==='chat'?'메시지':kind==='chart'||kind==='progress'?'값 (%)':'설명'} optional
           max={Math.max(0,89-title.length)} value={detail} update={s=>edit(i,title+(s?'|'+s.replaceAll('|',' '):''))}/></>:
       <Entry label={aria} max={names?12:90} value={value} update={s=>edit(i,s)}/>}
       {(rows.length>1||participant||kind==='chat'||kind==='text'||kind==='hero'||kind==='field')&&
        <button type="button" aria-label={aria+' 삭제'} onClick={()=>editRows(rows.filter((_,j)=>i!==j))}><X size={15}/></button>}
      </div>
    })}
    {participant&&!rows.length&&<small>내 화면만 표시해요.</small>}
   </div>}
 </div>
}
