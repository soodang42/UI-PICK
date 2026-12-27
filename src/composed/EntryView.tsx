import {useState} from 'react'
import {Check,ChevronRight,Minus,Plus,Trash2} from 'lucide-react'
import {Month,Title,Week,day,marks,useShared,type Props} from './PartView'
import {addEntry,dropEntry,dueText,fieldsOf,lineOf,onDay,sayOf,sizeOf,type Entry,type Field} from './entries'
import {clockOf,dueOf} from './plans'

const steps=(unit:string,clock:boolean)=>clock?10:({원:500,ml:50,분:5,쪽:5,kcal:10} as Record<string,number>)[unit]||(/^(?:kg|%|km|℃|°C|L)$/.test(unit)?.1:1)
function Size({field,value,set}:{field:Field;value:string;set:(s:string)=>void}){
 const now=sizeOf(value)||{n:0},{unit,clock}=sizeOf(field.values[0])!,by=steps(unit,field.values.some(v=>sizeOf(v)!.clock)),long=clock||field.values.some(v=>sizeOf(v)!.clock)
 const go=(n:number)=>set(sayOf(Math.max(0,Math.min(9999999,n)),unit,long))
 return <span className="pt-step pt-size"><button type="button" aria-label={field.name+' 줄이기'} disabled={now.n<=0} onClick={()=>go(now.n-by)}><Minus size={16}/></button>
  {long?<b aria-live="polite">{sayOf(now.n,unit,true)}</b>:<label><input inputMode="decimal" aria-label={field.name} value={value===''?'':now.n.toLocaleString('ko-KR',{maximumFractionDigits:1})} size={Math.max(2,now.n.toLocaleString('ko-KR').length)}
   onChange={e=>{const s=e.target.value.replace(/[^\d.]/g,'');s?go(Number(s)||0):set('')}}/><b>{unit}</b></label>}
  <button type="button" aria-label={field.name+' 늘리기'} onClick={()=>go(now.n+by)}><Plus size={16}/></button></span>
}
const iso=(n:number)=>{const d=new Date();d.setDate(d.getDate()+n);return [d.getFullYear(),d.getMonth()+1,d.getDate()].map(v=>String(v).padStart(2,'0')).join('-')}
const daysTo=(s:string)=>{const [y,m,d]=s.split('-').map(Number),now=new Date();return Math.round((Date.UTC(y,m-1,d)-Date.UTC(now.getFullYear(),now.getMonth(),now.getDate()))/864e5)}
const clockText=(v:string)=>{const [h,m]=v.split(':').map(Number);return `${h<12?'오전':'오후'} ${h%12||12}:${String(m).padStart(2,'0')}`}
// Writing something down asks for exactly what the rows of this app show.
export function Write({label,items,part,session,made,rows=[],tasks=[],home}:Props){
 const past=!!part.past,own=fieldsOf(rows,part.fields),fields:Field[]=own.length||!past||part.scene!=='book'?own:[{name:'공부한 시간',kind:'size',values:['30분']}],timed=fields.some(f=>f.kind==='clock'),due=fields.some(f=>f.kind==='due')
 const [name,call]=useState(''),[picked,pick]=useState<Record<number,string>>({}),[time,clock]=useState('14:00'),[at,move]=useShared(session,'write',0),[saved,tell]=useState('')
 // Sizes start from a likely value; what is chosen starts empty.
 const valueOf=(f:Field,k:number)=>f.kind==='clock'?clockText(time||'14:00'):f.kind==='due'?dueText(at,f.values[0]):picked[k]??(f.kind==='size'||f.kind==='text'&&f.name!=='뜻'?f.values[0]:'')
 const store=()=>{
  const title=name.replaceAll('|',' ').trim()||(past&&fields[0]?.name!=='뜻'?'오늘의 기록':'');if(!title)return
  const values=fields.map(valueOf),stated=rows.some(r=>r.split('|')[2]),state=stated?values.pop()||'':''
  const same=tasks.some(t=>rows.some(r=>t.startsWith(r.split('|')[0])))
  addEntry(session,{name:title,detail:values.filter(Boolean).join(' · ').replaceAll('|',' '),state,day:past?0:at,past,task:!past&&(!rows.length||same),latest:/^(?:sleep|weight|heart)$/.test(part.scene||'')})
  tell(title);call('');pick({})
 }
 return <div className="pt-write"><Title>{label}</Title><form onSubmit={e=>{e.preventDefault();store()}}>
  <label className="pt-ask"><span>{past?/원$/.test(fields[0]?.values[0]||'')?'어디에 썼나요?':fields[0]?.name==='뜻'?'어떤 단어인가요?':'어떤 기록인가요?':'무엇을 추가할까요?'}</span><input value={name} maxLength={28} placeholder={items[0]||'예: '+(rows[0]?.split('|')[0]||'')} onChange={e=>{call(e.target.value);tell('')}}/></label>
  {!past&&(timed||due||!!part.tight)&&<div className="pt-ask"><div className="pt-when-row"><span>{due&&!/^남은/.test(fields.find(f=>f.kind==='due')!.name)?fields.find(f=>f.kind==='due')!.name:'날짜'}</span><input type="date" aria-label="날짜 직접 고르기" value={iso(at)} min={iso(0)} max={iso(365)} onChange={e=>{const n=daysTo(e.target.value);if(n>=0&&n<=365)move(n)}}/></div><Week session={session} what="write" today/></div>}
  {fields.map((f,k)=>f.kind==='due'?null:<div className="pt-ask" data-row={f.kind==='size'||f.kind==='clock'||undefined} key={k}><span>{f.name}</span>
   {f.kind==='clock'?<input type="time" aria-label={f.name} value={time} onChange={e=>clock(e.target.value)}/>:f.kind==='size'?<Size field={f} value={valueOf(f,k)} set={s=>pick({...picked,[k]:s})}/>:
    f.kind==='text'?<input aria-label={f.name} value={valueOf(f,k)} placeholder={f.name==='뜻'?'예: '+f.values[0]:undefined} maxLength={f.name==='뜻'?28:12} onChange={e=>pick({...picked,[k]:e.target.value})}/>:
    <div className="pt-chips" role="group" aria-label={f.name}>{f.values.slice(0,4).map(v=><button type="button" key={v} aria-pressed={picked[k]===v} onClick={()=>pick({...picked,[k]:picked[k]===v?'':v})}>{v}</button>)}</div>}</div>)}
  <button type="submit" className="pt-go" disabled={(!past||fields[0]?.name==='뜻')&&!name.trim()}><Check aria-hidden size={18}/>저장하기</button></form>
  {saved&&<p className="pt-saved" role="status"><span>‘{saved}’ 저장했어요.</span>{home&&<button type="button" className="pt-more" onClick={home}>홈에서 보기<ChevronRight aria-hidden size={14}/></button>}</p>}
  {part.page&&past&&rows.some(r=>r.includes('|'))&&fields[0]?.name!=='뜻'&&<div className="pt-ideas"><Title small>최근에 적은 것</Title></div>}
  {(made.length>0||part.page&&past&&fields[0]?.name!=='뜻')&&<div className="pt-rows">{made.slice(0,3).map(e=><Own key={e.id} entry={e} session={session}/>)}{part.page&&past&&fields[0]?.name!=='뜻'&&rows.filter(r=>r.includes('|')).slice(0,Math.max(0,3-made.length)).map((r,i)=>{const [n,d='',s='']=r.split('|');return <div key={'r'+i}><span><b>{n}</b><small>{[d,s].filter(Boolean).join(' · ')}</small></span></div>})}</div>}</div>
}
const Remove=({entry,session}:{entry:Entry;session:string})=><button type="button" className="pt-drop" aria-label={entry.name+' 지우기'} onClick={()=>dropEntry(session,entry.id)}><Trash2 aria-hidden size={16}/></button>
const Own=({entry,session}:{entry:Entry;session:string})=><div><span><b>{entry.name}</b>{(entry.detail||entry.state)&&<small>{[entry.detail,entry.state].filter(Boolean).join(' · ')}</small>}</span><Remove entry={entry} session={session}/></div>
// What the rows come to: money in and out, or one sum of what adds up.
function addUp(lines:string[]):[string,string][]{
 const firsts=lines.map(l=>(l.split('|')[1]||'').split(' · ')[0]),sizes=firsts.map(f=>sizeOf(f.replace(/^[-+]/,'')))
 if(lines.length<2||sizes.some(s=>!s||s.unit!==sizes[0]!.unit))return []
 const unit=sizes[0]!.unit,long=sizes.some(s=>s!.clock),sum=(on:(f:string)=>boolean)=>sizes.reduce((n,s,i)=>n+(on(firsts[i])?s!.n:0),0)
 if(firsts.some(f=>/^[-+]/.test(f)))return [['들어온 돈',sayOf(sum(f=>f[0]==='+'),unit,long)],['나간 돈',sayOf(sum(f=>f[0]==='-'),unit,long)]]
 return long?[['평균',sayOf(Math.round(sum(()=>true)/lines.length),unit,true)],['가장 긴 날',sayOf(Math.max(...sizes.map(s=>s!.n)),unit,true)]]:/^(?:원|분|쪽|km|kcal|ml|잔|권|회)$/.test(unit)?[['모두 더하면',sayOf(sum(()=>true),unit,false)],['한 번에 평균',sayOf(Math.round(sum(()=>true)/lines.length),unit,false)]]:[]
}
// Everything written down so far, by day, with what is new on top.
export function All({label,items,part,session,made}:Props){
 const [group,filter]=useState(''),lines:{line:string;own?:Entry;day?:number}[]=[...made.map(e=>({line:lineOf(e),own:e,day:e.day})),...items.map((line,i)=>({line,day:part.past?-i*2:dueOf(line.split('|')[1]||'')??(clockOf(line.split('|')[1]||'')?i:undefined)}))]
 const fields=fieldsOf(items),k=fields.map(f=>f.kind).lastIndexOf('pick'),stated=items.some(s=>s.split('|')[2]),names=k<0||part.tight?[]:fields[k].values
 const kindOf=(line:string)=>{const [,detail='',state='']=line.split('|');return stated&&k===fields.length-1?state:detail.split(' · ')[k]||''}
 const now=names.includes(group)?group:'',added=part.page&&part.past?addUp(lines.map(l=>l.line)):[],shown=lines.filter(l=>!now||kindOf(l.line)===now),sign=marks(lines.map(l=>l.line.split('|')[0]))
 return <div><Title side={shown.length+'개'}>{label}</Title>{added.length>0&&<div className="pt-sums">{added.map(([n,v])=><span key={n}><small>{n}</small><strong>{v}</strong></span>)}</div>}{names.length>1&&<div className="pt-chips" role="group" aria-label="나누어 보기">{['',...names.slice(0,4)].map(g=><button type="button" key={g} aria-pressed={g===now} onClick={()=>filter(g)}>{g||'전체'}</button>)}</div>}
  <div className="pt-rows pt-all">{shown.map(({line,own,day:n},i)=>{const [name,detail='',state='']=line.split('|'),d=n!=null&&day(n),[first,...more]=detail.split(' · '),big=!!sizeOf(first.replace(/^[-+]/,'')),rest=[...(big?more:[detail]),state].filter(Boolean).join(' · ')
   return <div key={own?'n'+own.id:i} data-new={own?true:undefined}>{d?<time><small>{d.name}</small><b>{d.n}</b></time>:sign[lines.findIndex(l=>l.line===line)]}<span><b>{name}</b>{rest&&<small>{rest}</small>}</span>{big&&<strong>{first}</strong>}{own&&<Remove entry={own} session={session}/>}</div>})}</div></div>
}
// A month to pick a day on, and what is on that day.
export function Planner({label,items,session,made}:Props){
 // Opens on the first day that has something on it.
 const has=(n:number)=>onDay(items,made,n).length>0,near=Math.max(0,Array.from({length:39},(_,n)=>n).findIndex(has)),[at]=useShared(session,'day',near),d=day(at),list=onDay(items,made,at)
 return <div><Title>{label}</Title><Month session={session} start={near} marked={has}/>
  <div className="pt-head pt-gap"><strong className="pt-sub">{d.month}월 {d.n}일 ({d.name})</strong><span>{list.length}개</span></div>
  <div className="pt-cards" role="status">{list.length?list.map(({line,made:own},i)=>{const [name,detail='',state='']=line.split('|'),t=clockOf(detail),rest=[...detail.split(' · ').filter(s=>s&&s!==t),state].filter(Boolean).join(' · ')
   return <div key={own?'n'+own.id:i}>{t&&<time>{t}</time>}<span><b>{name}</b>{rest&&<small>{rest}</small>}</span>{own&&<Remove entry={own} session={session}/>}</div>}):<p>이날은 비어 있어요.</p>}</div></div>
}
