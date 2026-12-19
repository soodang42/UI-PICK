import {useState,type KeyboardEvent,type PointerEvent} from 'react'
import {CalendarDays,ChevronDown,Clock3,Search,Star,X} from 'lucide-react'
import './FormField.css'

type Attrs=Map<string,string>
type Props={
 kind:'input'|'date'|'time'|'rating';label:string;value:string;unit:string
 min:number;max:number;step:number;attrs:Attrs;update:(s:string)=>void;live:boolean
}
export function isRating({title,attrs}:{title:string;attrs:Attrs}){
 const key=attrs.get('key')||'',unit=attrs.get('unit')||''
 const max=Number(attrs.get('max')||5)
 if(!Number.isInteger(max)||max<1||max>10||Number(attrs.get('min')||0)<0)return false
 return attrs.get('role')==='rating'||/(?:rating|stars?|starScore|starCount)$/i.test(key)&&!/^(?:start|restart)$/i.test(key)
  ||/별점|평점|만족도|평가\s*점수|\b(?:rating|stars?)\b/i.test(title)&&!/메모|댓글|후기|검색|이유/.test(title)
  ||/^(?:★|☆|⭐|stars?|별)$/i.test(unit)
}

function Rating({label,value,min,max,step,unit,update,live}:Props){
 const [hover,preview]=useState<number>()
 const top=max>0&&max<=10?max:5,low=Math.max(0,Math.min(min,top))
 const interval=step>0?step:1
 const snap=(v:number)=>Math.min(top,Math.max(low,+(low+Math.round((v-low)/interval)*interval).toFixed(4)))
 const score=snap(Number(value)||0),current=hover??score
 function at(e:PointerEvent<HTMLDivElement>){
  const rect=e.currentTarget.getBoundingClientRect()
  const x=(e.clientX-rect.left)/Math.max(1,rect.width)
  // Any position in the left half of star N selects N−½, right half selects N.
  return snap(Math.ceil(Math.max(0,Math.min(1,x))*top/interval)*interval)
 }
 function adjust(e:KeyboardEvent<HTMLDivElement>){
  if(!live)return
  let next=score
  switch(e.key){
   case 'ArrowRight':case 'ArrowUp': next+=interval;break
   case 'ArrowLeft':case 'ArrowDown': next-=interval;break
   case 'PageUp':next+=Math.max(1,interval);break
   case 'PageDown':next-=Math.max(1,interval);break
   case 'Delete':case 'Home':next=low;break
   case 'End':next=top;break
   default:return
  }
  e.preventDefault();e.stopPropagation();preview(undefined);update(String(snap(next)))
 }
 const suffix=unit||'점'
 return <div className="ff-field ff-rating" style={{maxWidth:top*44}}>
  <div className="ff-caption">{label}
   <button type="button" className="ff-score" aria-label={label+' 초기화'} title="초기화" disabled={!live||score===low}
    onClick={()=>{preview(undefined);update(String(low))}}>
    <strong>{current}</strong> / {top}{suffix}{score>low&&<X size={12} aria-hidden/>}
   </button>
  </div>
  <div className="ff-stars" role="slider" aria-label={label} aria-valuemin={low} aria-valuemax={top}
   aria-valuenow={score} aria-valuetext={top+suffix+' 만점에 '+score+suffix} tabIndex={live?0:-1} aria-disabled={!live}
   onKeyDown={adjust}
   onPointerDown={e=>{
    if(!live||!e.isPrimary||e.button!==0)return
    e.currentTarget.focus({preventScroll:true});e.currentTarget.setPointerCapture(e.pointerId)
    preview(at(e))
   }}
   onPointerMove={e=>{if(live&&(e.pointerType==='mouse'||e.currentTarget.hasPointerCapture(e.pointerId)))preview(at(e))}}
   onPointerUp={e=>{
    if(!live||!e.currentTarget.hasPointerCapture(e.pointerId))return
    update(String(at(e)));preview(undefined)
   }}
   onPointerCancel={()=>preview(undefined)}
   onPointerLeave={e=>{if(!e.currentTarget.hasPointerCapture(e.pointerId))preview(undefined)}}>
   {Array.from({length:top},(_,i)=>{
    const pct=Math.max(0,Math.min(1,current-i))*100
    return <div key={i} data-filled={pct>0||undefined} aria-hidden>
     <Star fill="currentColor" strokeWidth={1.6}/>
     <Star fill="currentColor" strokeWidth={1.6} style={{clipPath:'inset(0 '+(100-pct)+'% 0 0)'}}/>
    </div>
   })}
  </div>
 </div>
}

function textRole(label:string,attrs:Attrs,unit:string){
 const role=attrs.get('role'),key=attrs.get('key')||''
 if(role==='memo'||role==='title'||role==='search')return role
 if(unit)return 'plain'
 if(/search|query/i.test(key)||/검색|찾기/.test(label))return 'search'
 if(/(?:memo|notes?|comment|description|reflection|review)$/i.test(key)||/메모|감상|후기|소감|긴 글|상세 설명/.test(label))return 'memo'
 if(/title$/i.test(key)&&!/subtitle$/i.test(key)||/제목$/.test(label))return 'title'
 if(/(?:author|artist|creator)$/i.test(key)||/^(?:지은이|저자|작가|감독|아티스트)$/.test(label))return 'byline'
 return 'plain'
}

function dateLabel(kind:'date'|'time',value:string){
 if(!value)return kind==='date'?'날짜 선택':'시간 선택'
 if(kind==='time')return value.slice(0,5)
 const parts=value.split('-')
 return parts.length===3?parts.join('. '):value
}
export function FormField(props:Props){
 const {kind,label,unit,value,attrs,update,live}=props
 if(kind==='rating')return <Rating {...props}/>
 const input={'aria-label':label,value,readOnly:!live}
 if(kind==='date'||kind==='time'){
  const Icon=kind==='date'?CalendarDays:Clock3
  return <label className="ff-field ff-temporal">
   <div className="ff-caption">{label}</div>
   <div className="ff-temporal-box">
    <Icon size={16} aria-hidden/>
    <div aria-hidden>{dateLabel(kind,value)}</div>
    <ChevronDown size={14} aria-hidden/>
    <input {...input} type={kind} onChange={e=>live&&update(e.target.value)}/>
   </div>
  </label>
 }
 const role=textRole(label,attrs,unit)
 const hint=attrs.get('placeholder')||({title:'제목을 입력하세요',memo:'자유롭게 적어 보세요',search:label,byline:'이름을 입력하세요',plain:''})[role]
 return <label className={'ff-field ff-'+role}>
  {role!=='search'&&<div className="ff-caption">{label}</div>}
  {role==='memo'?<textarea {...input} rows={3} placeholder={hint} onChange={e=>live&&update(e.target.value)}/>:
   <div className="ff-editor">
    {role==='search'&&<Search size={16} aria-hidden/>}
    <input {...input} type="text" placeholder={hint} inputMode={unit?'decimal':role==='search'?'search':undefined}
     onChange={e=>live&&update(e.target.value)}/>
    {unit&&<div className="ff-unit">{unit}</div>}
   </div>}
 </label>
}
