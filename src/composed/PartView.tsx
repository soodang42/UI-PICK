import {Faces,Shares,Voices} from './FriendView'
import {useState,useSyncExternalStore,type CSSProperties,type ReactNode} from 'react'
import {ArrowRight,Bath,CalendarDays,ChevronsUpDown,Bell,Bike,Bus,Check,ChevronLeft,ChevronRight,Clapperboard,ClipboardCheck,Coffee,Droplet,Dumbbell,Footprints,GlassWater,Hand,Heart,House,MapPin,Milk,Minus,Moon,Music,Palette,PenLine,PersonStanding,Pill,Plus,Search,ShoppingBag,Trash2,Smile,Sparkles,Stethoscope,Syringe,Trees,Utensils,Waves,Wind,type LucideIcon} from 'lucide-react'
import {goodsPictures,pictures} from './ShopArt'
import {PartArt} from './PartArt'
import {Room} from './Rooms'
import {goodsPhotos} from './goodsPhotos'
import {measure} from './goods'
import {contrast} from './colors'
import {clockOf,dueOf} from './plans'
import {ahead,grow,growRows,lineOf,onDay,tickEntry,useEntries,type Entry} from './entries'
import {All,Planner,Write} from './EntryView'
import {AddMore,Goods,Wish,useLikes} from './GoodsView'
import {Clock,Orbit,Flip,Goals,Lessons,People,Resume,Send,SendCheck,Sent,balanceOf,sendMoney} from './LifeView'
import {Comments,Friends,Gallery,Gather,Hot,Joined,Latest,Meets,Meetup,PostForm,Posts,Rooms,Talk,Threads,Topics} from './SocialView'
import {Arrivals,Called,Cars,Guide,MapView,Places,Saved,Soon,Spot,SpotInfo,Stops,Trips,Ways,Where} from './PlaceView'
import {Cover,Feature,Kept,Player,Playing,Reader,RecipeView,Shelf,Titles} from './ShowView'
import {HomeFormBlock} from './HomeForm'
import {drawnAs} from './homeForms'
import {goalOf,quantity,runOf,type Part,type PartView} from './blend'
import './part-view.css'

// Two parts of one home act together: the item picked above is the one the
// cart below counts, and the times below belong to the day picked above.
const shared=new Map<string,number>(),listeners=new Set<()=>void>()
export function useShared(session:string,what:string,start=0):[number,(n:number)=>void]{
 const key=session+'/'+what
 const value=useSyncExternalStore(f=>{listeners.add(f);return ()=>{listeners.delete(f)}},()=>shared.get(key)??start,()=>start)
 return [value,n=>{shared.set(key,n);listeners.forEach(f=>f())}]
}
export const setShared=(session:string,what:string,n:number)=>{shared.set(session+'/'+what,n);listeners.forEach(f=>f())}
// Money cannot be sent before there is an amount, nor more than there is.
export function useMoney(session:string,sums?:string[],saving?:boolean){
 const [n]=useShared(session,'won'),all=useEntries(session),left=saving?undefined:balanceOf(sums,all)
 return n>0&&(left==null||n<=left)
}
export const confirmMoney=(session:string,items:string[],saving:boolean)=>sendMoney(session,items,saving,shared.get(session+'/who')??0,shared.get(session+'/won')??0)
// One booking as a number: which row, day, time, people and nights.
const pack=(l:number[])=>l.reduce((n,v)=>n*40+v,1)
const unpack=(n:number)=>{const l:number[]=[];while(n>=40){l.unshift(n%40);n=Math.floor(n/40)}return l}
export function confirmBooking(session:string){
 const at=(k:string,d:number)=>shared.get(session+'/'+k)??d,on=at('day',1)
 shared.set(session+'/booked',pack([at('row',0),on,open(on,at('time',3)),at('people',2),at('nights',1)]))
 listeners.forEach(f=>f())
}
// The cart: how many of each row, kept across the home, a product and the cart.
const most=20,slots=[0,1,2,3,4,5]
const inBag=(session:string)=>slots.map(i=>shared.get(session+'/bag'+i)??0)
export function useBag(session:string){
 const now=useSyncExternalStore(f=>{listeners.add(f);return ()=>{listeners.delete(f)}},()=>inBag(session).join(),()=>'0')
 return now.split(',').map(Number)
}
export const putInBag=(session:string,i:number)=>setBag(session,i,inBag(session)[i]+1)
export const setBag=(session:string,i:number,n:number)=>{shared.set(session+'/bag'+i,Math.max(0,Math.min(most,n)));listeners.forEach(f=>f())}
export function fillBag(session:string){
 const i=shared.get(session+'/row')??0
 setBag(session,i,inBag(session)[i]+(shared.get(session+'/qty')??1));shared.set(session+'/qty',1);listeners.forEach(f=>f())
}
export function placeOrder(session:string,direct:boolean){
 const row=shared.get(session+'/row')??0,list=direct?slots.map(i=>i===row?shared.get(session+'/qty')??1:0):inBag(session)
 if(!list.some(Boolean))return
 shared.set(session+'/order',pack(list));shared.set(session+'/qty',1)
 if(!direct)slots.forEach(i=>shared.set(session+'/bag'+i,0))
 listeners.forEach(f=>f())
}
// Eight times a day; a home shows four of them. Two a day are taken.
const hours=['10:00','11:30','13:00','14:00','15:30','16:30','18:00','19:00'],few=[1,3,4,6]
const taken=(on:number,i:number)=>i===few[(on+2)%4]||i===[0,2,5,7][on%4]
const open=(on:number,i:number)=>{while(taken(on,i))i=(i+1)%8;return i}
type Row={name:string;detail:string;state:string}
export type Props={label:string;items:string[];part:Part;session:string;made:Entry[];all:Entry[];sums?:string[];lesson?:()=>void;open?:()=>void;talk?:()=>void;write?:()=>void;every?:()=>void;browse?:()=>void;people?:string[];topics?:string[];rows?:string[];tasks?:string[];home?:()=>void;live?:boolean;book?:()=>void;find?:()=>void;detail?:()=>void;bag?:()=>void}
export const read=(items:string[]):Row[]=>items.map(s=>{const [name,detail='',state='']=s.split('|');return {name,detail,state}})
const amount=(s:string)=>{const m=/^(\D*)([\d,]+(?:\.\d+)?)(.*)$/.exec(s);return m?{n:Number(m[2].replaceAll(',','')),unit:m[3]}:{n:0,unit:''}}
const show=(n:number,unit:string)=>(Number.isInteger(n)||n>=100?Math.round(n):Math.round(n*10)/10).toLocaleString('ko-KR')+unit
const names='일월화수목금토'
export const day=(n:number)=>{const d=new Date();d.setDate(d.getDate()+n);return {n:d.getDate(),name:names[d.getDay()],month:d.getMonth()+1}}
export const Title=({children,side,small}:{children:ReactNode;side?:ReactNode;small?:boolean})=><div className="pt-head"><strong className={small?'pt-sub':'pt-title'} data-edit-label="label">{children}</strong>{side&&<span>{side}</span>}</div>
const icons:[RegExp,LucideIcon][]=[[/스트레칭|균형|굽히기/,PersonStanding],[/스쿼트|플랭크|근력/,Dumbbell],[/호흡|바람/,Wind],[/비타민|오메가|소화제|약$/,Pill],[/물 한 잔|첫 잔/,GlassWater],[/산책|걷기|바퀴/,Footprints],[/종소리/,Bell],[/수유/,Milk],[/목욕/,Bath],[/식사|점심|저녁|도시락|국수|국숫집|분식|식당|덮밥|치킨|샐러드|피자|버거/,Utensils],[/커피|카페|찻집/,Coffee],[/버스|지하철|교통|택시/,Bus],[/문구|책|기록|일기/,PenLine],[/마트|장보기|쇼핑/,ShoppingBag],[/접종|백신/,Syringe],[/검진|검사/,ClipboardCheck],[/피부|클렌징|오일/,Droplet],[/진료|병원/,Stethoscope],
 [/스케일링|충치/,Smile],[/손톱|발톱/,Hand],[/네일|케어/,Sparkles],[/한옥|월세|관리비|집$/,House],[/바닷가|바다|강변|수영/,Waves],[/숲/,Trees],[/잠|밤|수면/,Moon],[/음악|공연|연주/,Music],[/영화|우편함/,Clapperboard],[/도예|도자기|공방|유약/,Palette],[/자전거/,Bike],[/역 |정류장|코스/,MapPin]]
// Signs for rows without pictures: a fitting icon for each, or else initials.
// The same icon three times would say nothing.
export function marks(names:string[]){
 const found=names.map(n=>icons.find(([cue])=>cue.test(n))?.[1]),all=found.every(Boolean)&&new Set(found).size===found.length
 return names.map((n,i)=>{const Icon=found[i];return <i className="pt-mark" key={i} aria-hidden>{all&&Icon?<Icon size={18}/>:n.replace(/^\d+\s*/,'').slice(0,1)}</i>})
}
const line=(r:Row)=>[r.detail,r.state].filter(Boolean).join(' · ')

// A film or a show without a picture gets a cover drawn from its title.
export const drawn=(rows:Row[],label:string,scene?:string):{photo?:string;view:ReactNode}[]|undefined=>pictures(rows.map(r=>r.name),label)||(scene==='stage'||scene==='gallery'?rows.map(r=>({photo:'cover',view:<Cover title={r.name}/>})):undefined)
function Hero({label,items,part,session,detail}:Props){
 const rows=read(items),art=part.big?goodsPictures(rows.map(r=>r.name),part.fields?.[0]):pictures(rows.map(r=>r.name),label),[at,pick]=useShared(session,'row'),i=at<rows.length?at:0,row=rows[i]
 return <div className="pt-hero" data-big={part.big||undefined} data-tight={part.big&&part.tight||undefined}><Title small>{label}</Title><b className="pt-name">{row?.name}</b><p>{row&&line(row)}{detail&&<button type="button" className="pt-more" onClick={detail}>자세히 보기<ChevronRight aria-hidden size={14}/></button>}</p>
  <div className="pt-big" data-photo={art?.[i]?.photo}><i aria-hidden/>{art?.[i]?.view}</div>
  {rows.length>1&&<div className="pt-dots">{rows.map((r,k)=><button type="button" key={k} aria-label={r.name} aria-pressed={k===i} data-tint={k%3} data-photo={art?.[k].photo} onClick={()=>pick(k)}>{art?art[k].view:r.name.slice(0,1)}</button>)}</div>}</div>
}
// The last card of an odd number leads on instead of leaving a hole.
const More=({find,bag,detail}:Pick<Props,'find'|'bag'|'detail'>)=>{const go=find||bag||detail,to=find||!bag&&!detail?'더 찾아보기':bag?'담은 상품 보기':'자세히 보기',Sign=find||!bag?Search:ShoppingBag
 return <div className="pt-hunt"><button type="button" onClick={go}><i aria-hidden><Sign size={26}/></i><b>{to}</b><ArrowRight aria-hidden size={16}/></button></div>
}
const Likes=({on,name,set}:{on:boolean;name:string;set:()=>void})=><button type="button" className="pt-like" aria-label={name+' 찜'} aria-pressed={on} onClick={set}><Heart aria-hidden size={16} fill={on?'currentColor':'none'}/></button>
// Goods two by two at the size of the shelf, or with a counter under each.
function Shelves({label,items,session,part,detail,find,bag}:Props){
 const rows=read(items),art=goodsPictures(rows.map(r=>r.name),part.fields?.[0]),sign=marks(rows.map(r=>r.name)),[group,filter]=useState(''),[liked,like]=useLikes(session),[,pick]=useShared(session,'row'),mine=useBag(session),count=part.view==='market'
 const groups=[...new Set(rows.map(r=>r.state).filter(Boolean))],now=!count&&groups.includes(group)?group:'',shown=rows.map((r,i)=>({r,i})).filter(({r})=>!now||r.state===now)
 const open=(i:number)=>{pick(i);detail?.()}
 return <div className="pt-shelves" data-big data-count={count||undefined} data-tight={part.tight||undefined}><Title small={count}>{label}</Title>{!count&&groups.length>1&&<div className="pt-chips" role="group" aria-label="나누어 보기">{['',...groups].map(g=><button type="button" key={g} aria-pressed={g===now} onClick={()=>filter(g)}>{g||'전체'}</button>)}</div>}
  <div className="pt-pairs">{shown.map(({r,i})=>{const sum=priceOf(r),rest=r.detail.split(' · ').filter(d=>d!==sum)
   return <div key={i}><button type="button" className="pt-shot" data-tint={i%3} data-photo={art?.[i].photo} aria-label={r.name+' 보기'} onClick={()=>open(i)}>{art?art[i].view:sign[i]}</button>{!count&&<Likes on={liked(i)} name={r.name} set={()=>like(i)}/>}
    {count?<><span><b>{r.name}</b><strong>{sum||r.detail}</strong></span><Amount n={mine[i]||0} least={0} name={r.name} set={v=>setBag(session,i,v)}/></>:<button type="button" className="pt-open" aria-label={r.name+' 자세히 보기'} onClick={()=>open(i)}><b>{r.name}</b>{r.detail&&<small>{sum?<><em>{sum}</em>{rest[0]&&' · '+rest[0]}</>:r.detail}</small>}</button>}</div>})}{shown.length%2===1&&shown.length>1&&<More find={find} bag={bag} detail={detail}/>}</div></div>
}
function Grid({label,items,session,detail}:Props){
 const rows=read(items),art=pictures(rows.map(r=>r.name),label),[group,filter]=useState(''),[liked,like]=useLikes(session),[at,pick]=useShared(session,'row'),sign=marks(rows.map(r=>r.name))
 const groups=[...new Set(rows.map(r=>r.state).filter(Boolean))],now=groups.includes(group)?group:''
 return <div><Title>{label}</Title>{groups.length>1&&<div className="pt-chips" role="group" aria-label="나누어 보기">{['',...groups].map(g=><button type="button" key={g} aria-pressed={g===now} onClick={()=>filter(g)}>{g||'전체'}</button>)}</div>}
  <div className="pt-grid">{rows.map((r,i)=>now&&r.state!==now?null:<div key={i} data-on={at===i||undefined}><button type="button" className="pt-shot" data-tint={i%3} data-photo={art?.[i].photo} aria-label={r.name+' 고르기'} aria-pressed={at===i} onClick={()=>pick(i)}>{art?art[i].view:sign[i]}</button>
   <button type="button" className="pt-like" aria-label={r.name+' 찜'} aria-pressed={liked(i)} onClick={()=>like(i)}><Heart aria-hidden size={15} fill={liked(i)?'currentColor':'none'}/></button>
   {detail?<button type="button" className="pt-open" aria-label={r.name+' 자세히 보기'} onClick={()=>{pick(i);detail()}}><b>{r.name}</b>{r.detail&&<small>{r.detail}</small>}</button>:<span><b>{r.name}</b>{r.detail&&<small>{r.detail}</small>}</span>}</div>)}</div></div>
}
const smear='M52 174C60 122 118 82 190 66c52-12 100-18 116-4 14 13-14 27-42 40-60 28-104 42-138 80-22 24-78 30-74-8z'
function Swatch({label,items,part,session,detail}:Props){
 const rows=read(items),[at,pick]=useShared(session,'row'),i=at<rows.length?at:0,row=rows[i]
 const tone=(k:number)=>part.tones?.[(k+(part.tones.length||1))%part.tones.length]||'#B93A50',lips=/립|틴트/.test(label+rows.map(r=>r.name))
 const go=(n:number)=>pick((n+rows.length)%rows.length)
 return <div className="pt-swatch" data-big={part.big||undefined}><Title small side={rows.length>1&&<span className="pt-arrows"><button type="button" aria-label="이전 색" onClick={()=>go(i-1)}><ChevronLeft size={17}/></button><button type="button" aria-label="다음 색" onClick={()=>go(i+1)}><ChevronRight size={17}/></button></span>}>{label}</Title>
  <div className="pt-smear"><svg viewBox="6 0 390 236" aria-hidden>{[2,1].map(k=><path key={k} transform={`rotate(${-k*11} 70 190)`} d={smear} fill={tone(i+k)} opacity=".85"/>)}<path d={smear} transform="translate(4 18)" fill={tone(i)}/><path d="M82 178c30-42 90-66 150-88M100 188c30-34 72-52 122-74" stroke="#fff" strokeOpacity=".28" strokeWidth="4" fill="none" strokeLinecap="round"/></svg>{lips&&<span><PartArt name="lipstick" tone={tone(i)}/></span>}</div>
  <b className="pt-name">{row?.name}</b><p>{row&&line(row)}{detail&&<button type="button" className="pt-more" onClick={detail}>자세히 보기<ChevronRight aria-hidden size={14}/></button>}</p>
  <div className="pt-cols">{rows.map((r,k)=><button type="button" key={k} aria-label={r.name} aria-pressed={k===i} onClick={()=>pick(k)}><i style={{background:tone(k)}}/></button>)}</div></div>
}
function Choices({label,items,part,session,book}:Props){
 const rows=read(items),art=part.big?drawn(rows,label,part.scene):pictures(rows.map(r=>r.name),label),sign=marks(rows.map(r=>r.name)),[at,pick]=useShared(session,'row')
 const [on]=useShared(session,'day',1),[time]=useShared(session,'time',3),[nights]=useShared(session,'nights',1)
 if(part.big&&part.tight){
  const i=at<rows.length?at:0,r=rows[i],sum=priceOf(r),rest=(r?.detail||'').split(' · ').filter(d=>d!==sum),when=nightly(part.scene)?nights+'박':clockOf(r?.detail||'')||hours[open(on,time)],long=(r?.name+when).length>11
  return <button type="button" className="pt-fast" aria-label={r?.name+', 다른 것 보기'} onClick={()=>pick((i+1)%Math.max(1,rows.length))}>{art?<i aria-hidden data-photo={art[i].photo}>{art[i].view}</i>:sign[i]}<span><small data-edit-label="label">{label}</small><b>{r?.name}{!long&&' · '+when}</b></span><strong>{sum||rest.find(d=>!clockOf(d))}{long&&<small>{when}</small>}</strong>{rows.length>1&&<ChevronsUpDown aria-hidden size={16}/>}</button>
 }
 // Four equal cards; with an odd number the last one leads to the calendar.
 if(part.big)return <div><Title>{label}</Title><div className="pt-choice" data-big>{rows.map((r,i)=>{const [first,...more]=r.detail.split(' · '),both=[first,r.state||more[0]].filter(Boolean).join(' · ');return <button type="button" key={i} aria-pressed={at===i} onClick={()=>pick(i)}>{art?<i aria-hidden data-photo={art[i].photo}>{art[i].view}</i>:sign[i]}
  <span><b>{r.name}</b><small>{both.length<14?both:first}</small></span>{at===i?<Check aria-hidden size={17}/>:<Plus aria-hidden size={17}/>}</button>})}{rows.length%2===1&&<button type="button" className="pt-other" onClick={book}><i aria-hidden><PartArt name="calendar"/></i><span><b>날짜 먼저 고르기</b><small>달력에서 볼게요</small></span><ArrowRight aria-hidden size={17}/></button>}</div></div>
 return <div><Title>{label}</Title><div className="pt-choice" data-tight={part.tight||undefined}>{rows.map((r,i)=><button type="button" key={i} aria-pressed={at===i} onClick={()=>pick(i)}>{art?<i aria-hidden data-photo={art[i].photo}>{art[i].view}</i>:sign[i]}
  <span><b>{r.name}</b>{r.detail&&<small>{part.tight?r.detail.split(' · ')[0]:r.detail}</small>}{r.state&&!part.tight&&<small>{r.state}</small>}</span>{at===i?<Check aria-hidden size={16}/>:<Plus aria-hidden size={16}/>}</button>)}</div></div>
}
export const priceOf=(r?:Row)=>r?.detail.split(' · ').find(d=>/\d원/.test(d))
const nightly=(scene?:string)=>scene==='stay'||scene==='camp'
const samples=['14:00','11:30','16:30']
// What a booked row says about itself, for the shapes that show it their own way.
export function useTicket({items,part,session}:Props){
 const rows=read(items),[k,show]=useState(0),at=k<rows.length?k:0,[made]=useShared(session,'booked'),mine=!at&&made?unpack(made):undefined,row=rows[mine?mine[0]:at]||rows[0],when=day(mine?mine[1]:2+at*5)
 const own=row?.detail.split(' · ').find(d=>/\d\s*시(?!간)|\d{1,2}:\d\d|\d\s*월/.test(d)),sure=!at||!!mine
 return {rows,at,row,sure,show,next:()=>show((at+1)%Math.max(1,rows.length)),status:row?.state||(sure?'예약 확정':'예약 대기'),time:own||(nightly(part.scene)?(mine?mine[4]:1)+'박':mine?hours[mine[2]]:samples[at%3]),date:`${when.month}월 ${when.n}일 (${when.name})`,info:(row?.detail||'').split(' · ').filter(d=>d!==own).join(' · ')}
}
function Ticket({label,items,part,session}:Props){
 const rows=read(items),[at,go]=useState(0),i=at<rows.length?at:0,[made]=useShared(session,'booked'),mine=!i&&made?unpack(made):undefined,row=rows[mine?mine[0]:i]||rows[0],when=day(mine?mine[1]:2+i*5),[from,to]=part.tones||[]
 // A visit time written into the row wins over the sample one.
 const own=row?.detail.split(' · ').find(d=>/\d\s*시(?!간)|\d{1,2}:\d\d|\d\s*월/.test(d))
 return <div><Title side={rows.length>1&&(i+1)+' / '+rows.length}>{label}</Title>
  <div className="pt-ticket" data-big={part.big||undefined} data-long={part.big&&(row?.name.length||0)>5||undefined} style={from?{background:`linear-gradient(130deg,${from},${to||from})`,color:contrast(from),'--pt-cut':contrast(from)} as CSSProperties:undefined}>
   <span className="pt-pill">{row?.state||(i&&!mine?'예약 대기':'예약 확정')}</span>{part.big&&<><em>NO. {2103+i*14}</em><p>{row?.detail.split(' · ').filter(d=>d!==own).join(' · ')}</p></>}<b className="pt-name">{row?.name}</b>{part.big?<><strong>{own||(nightly(part.scene)?(mine?mine[4]:1)+'박':mine?hours[mine[2]]:samples[i%3])}</strong><p>{when.month}월 {when.n}일 ({when.name})</p></>:<><strong>{own||`${when.month}월 ${when.n}일 (${when.name}) ${mine?hours[mine[2]]:samples[i%3]}`}</strong>
   <p>{row?.detail.split(' · ').filter(d=>d!==own).join(' · ')}</p></>}<svg className="pt-coil" viewBox="0 0 150 150" aria-hidden>{part.big?Array.from({length:24},(_,k)=><ellipse key={k} cx="75" cy="75" rx="68" ry={(23+Math.sin(k*.25)*6).toFixed(1)} transform={`rotate(${k*5+110+i*20} 75 75)`} fill="none" stroke="currentColor" strokeWidth="1.2"/>):Array.from({length:18},(_,k)=><path key={k} d={`M${28+k*4.4} 4C${2+k*6} 48 ${74+k*3.2} 82 ${22+k*5.6} 146`} fill="none" stroke="currentColor" strokeWidth="1.5"/>)}</svg>
   <div className="pt-cut"/><div className="pt-foot"><i aria-hidden/>{rows.length>1&&<button type="button" onClick={()=>go((i+1)%rows.length)}>다음 예약{part.big?<i aria-hidden><ArrowRight size={18}/></i>:<ChevronRight aria-hidden size={16}/>}</button>}</div></div></div>
}
// Rows with a picture as wide as the one they come from; each leads on to its day.
function Wide({label,items,part,session,book}:Props){
 const rows=read(items),art=drawn(rows,label,part.scene),sign=marks(rows.map(r=>r.name)),[,pick]=useShared(session,'row')
 return <div><Title small side={<b>{rows.length}</b>}>{label}</Title><div className="pt-wide">{rows.map((r,i)=>{const all=r.detail.split(' · '),sum=priceOf(r)||all[0],rest=all.filter(d=>d!==sum).join(' · ')
  return <button type="button" key={i} onClick={()=>{pick(i);book?.()}}><i aria-hidden data-photo={art?.[i].photo}>{art?art[i].view:sign[i]}</i><span>{rest&&<small>{rest}</small>}<b>{r.name}</b><strong>{sum}</strong></span>{r.state&&<em>{r.state}</em>}<ChevronRight aria-hidden size={17}/></button>})}</div></div>
}
function Rows({label,items,part,view}:Props&{view:PartView}){
 const rows=read(part.tight?items.slice(0,part.fields?1:2):items),sign=marks(rows.map(r=>r.name)),art=view==='list'?pictures(rows.map(r=>r.name),label):undefined
 return <div data-big={part.big||undefined}><Title small>{label}</Title><div className="pt-rows">{rows.map((r,i)=>{const [first,...more]=r.detail.split(' · '),sub=[...more,r.state].filter(Boolean).join(' · ')
  return <div key={i}>{art?<i className="pt-thumb" data-tint={i%3} data-photo={art[i].photo} aria-hidden>{art[i].view}</i>:sign[i]}<span><b>{r.name}</b>{sub&&<small>{sub}</small>}</span><strong>{first}</strong></div>})}</div></div>
}
function Bars({label,items,part}:Props){
 const rows=read(part.tight?items.slice(0,2):items),first=rows.map(r=>r.detail.split(' · ')[0]),size=measure(first),sign=marks(rows.map(r=>r.name))
 return <div data-big={part.big||undefined}><Title small>{label}</Title><div className="pt-rows pt-bars">{rows.map((r,i)=><div key={i}>{sign[i]}<span><b>{r.name}</b><strong>{first[i]}</strong>{size&&<i aria-hidden><i style={{width:size[i]+'%'}}/></i>}</span></div>)}</div></div>
}
const spread=(detail:string,i:number)=>dueOf(detail)??(clockOf(detail)?i:1+i*3)
function Days({label,items,part,made}:Props){
 const list=part.past?[...made.map(e=>({line:lineOf(e),day:0})),...items.map((line,i)=>({line,day:-i*2}))]:ahead(items,made,spread)
 return <div data-big={part.big||undefined}><Title small>{label}</Title><div className="pt-rows pt-days">{read((part.fields?made.length&&!part.past?list.filter(l=>l.line===lineOf(made[0])).slice(0,1):list.slice(0,1):list.slice(0,part.tight?2:99)).map(l=>l.line)).map((r,i)=>{const d=day(list[i].day);return <div key={i}><time><small>{d.name}</small><b>{d.n}</b></time><span><b>{r.name}</b>{(r.detail||r.state)&&<small>{line(r)}</small>}</span></div>})}</div></div>
}
export const costOf=(r?:Row)=>amount(r?.detail.split(' · ').find(d=>/\d원/.test(d))||'')
function Cart({label,items,part,session,bag,detail}:Props){
 const rows=read(items),[at]=useShared(session,'row'),[n,count]=useShared(session,'qty',1),added=useBag(session).slice(0,rows.length).reduce((a,b)=>a+b,0),row=rows[at]||rows[0]
 const price=amount(row?.detail.split(' · ').find(d=>/\d원/.test(d))||''),lines=linesOf(rows,useBag(session))
 // Under a shelf with counters: everything in the cart, as one bar.
 if(part.big&&!part.tight)return <button type="button" className="pt-bar" aria-label={`장바구니 보기, ${added}개`} onClick={bag}><ShoppingBag aria-hidden size={20}/><span>장바구니</span><em aria-live="polite">{added}</em><strong>{added?sumOf(lines):'골라 담아 보세요'}</strong><ArrowRight aria-hidden size={17}/></button>
 if(part.big)return <div className="pt-cart" data-line><Amount n={n} set={count} name="수량"/><button type="button" className="pt-go" onClick={()=>fillBag(session)}><ShoppingBag aria-hidden size={18}/><span data-edit-label="label">{label}</span>{added>0&&<em>{added}</em>}<strong>{price.n?show(price.n*n,price.unit):''}</strong></button></div>
 return <div className="pt-cart"><div><span><b>{price.n?show(price.n*n,price.unit):row?.name}</b>{!!price.n&&(detail?<button type="button" className="pt-link" aria-label={row?.name+' 자세히 보기'} onClick={detail}>{row?.name}<ChevronRight aria-hidden size={13}/></button>:<small>{row?.name}</small>)}</span><span className="pt-step"><button type="button" aria-label="하나 빼기" disabled={n<2} onClick={()=>count(n-1)}><Minus size={16}/></button><b aria-live="polite">{n}</b><button type="button" aria-label="하나 더" onClick={()=>count(n+1)}><Plus size={16}/></button></span></div>
  <button type="button" className="pt-go" onClick={()=>fillBag(session)}><ShoppingBag aria-hidden size={18}/><span data-edit-label="label">{label}</span>{added>0&&<em>{added}</em>}</button>{added>0&&bag&&<button type="button" className="pt-more" data-wide onClick={bag}>담은 상품 {added}개 보기<ChevronRight aria-hidden size={14}/></button>}</div>
}
export function Week({session,round,today,what='day',selectedWeek}:{session:string;round?:boolean;today?:boolean;what?:string;selectedWeek?:boolean}){
 const [at,pick]=useShared(session,what,today?0:1)
 const start=selectedWeek?Math.floor(at/7)*7:0
 return <div className="pt-week" data-round={round||undefined} role="group" aria-label="날짜">{[0,1,2,3,4,5,6].map(i=>{const k=start+i,d=day(k);return <button type="button" key={k} disabled={selectedWeek&&k>38} aria-pressed={at===k} aria-label={`${d.month}월 ${d.n}일`} onClick={()=>pick(k)}><small>{d.name}</small>{d.n}</button>})}</div>
}
function BookingCalendar({part,session,round,today}:{part:Part;session:string;round?:boolean;today?:boolean}){
 return (part.calendar??(part.view==='month'?'month':'week'))==='month'
  ?<Month session={session} start={today?0:1}/>
  :<Week session={session} round={round} today={today} selectedWeek={part.calendar==='week'}/>
}
const places:Record<string,string>={tennis:'courtTennis',futsal:'courtFutsal',indoor:'courtIndoor',fitness:'courtGym'}
const Dates=({label,part,session}:Props)=><div className="pt-dates" data-big={part.big||undefined}><Title>{label}</Title><div className="pt-scene" aria-hidden>{part.big?<Room name={part.scene||'desk'} tone="var(--co-accent)"/>:places[part.scene||'']?<img src={goodsPhotos[places[part.scene!]]} alt="" draggable={false}/>:<PartArt name={part.scene||'desk'} tone="var(--co-accent)"/>}</div>{part.big&&part.calendar!=='month'&&<MonthRow session={session}/>}<BookingCalendar part={part} session={session} round today={part.tight}/></div>
function MonthRow({session}:{session:string}){const [at]=useShared(session,'day',1);return <div className="pt-moon"><b>{day(at).month}월</b><small>이번 주</small></div>}
const spans=['오전','오후','저녁'],spanOf=(time:number)=>time<2?0:time<6?1:2
function Strip({label,session,part:format}:Props){
 const {tight,big,scene,calendar}=format
 const [part,pick]=useState(1),[at]=useShared(session,'day',1),[time,go]=useShared(session,'time',3),[nights,stay]=useShared(session,'nights',1),from=day(at),to=day(at+nights)
 if(big&&tight)return <div data-big><Title side={calendar!=='month'&&day(0).month+'월'}>{label}</Title><BookingCalendar part={format} session={session} round today/></div>
 if(big)return <div className="pt-strip"><Title side={calendar!=='month'&&<>{from.month}월<CalendarDays aria-hidden size={16}/></>}>{label}</Title><BookingCalendar part={format} session={session} round/>
  {!/^(?:stage|train|plane|gallery)$/.test(scene||'')&&<div className="pt-span"><b>{nightly(scene)?`${from.n}일 – ${to.n}일`:hours[open(at,time)]+' 가능'}</b><div className="pt-seg" role="group" aria-label={nightly(scene)?'며칠':'시간대'}>{nightly(scene)?[1,2,3].map(n=><button type="button" key={n} aria-pressed={n===nights} onClick={()=>stay(n)}>{n}박</button>):spans.map((t,i)=><button type="button" key={t} aria-pressed={spanOf(time)===i} onClick={()=>go([0,3,6][i])}>{t}</button>)}</div></div>}</div>
 return <div><Title side={calendar!=='month'&&day(0).month+'월'}>{label}</Title><BookingCalendar part={format} session={session} today={tight}/>{!tight&&<div className="pt-seg" role="group" aria-label="시간대">{['오전','오후','저녁'].map((t,i)=><button type="button" key={t} aria-pressed={part===i} onClick={()=>pick(i)}>{t}</button>)}</div>}</div>
}
function Times({label,session,part:{scene}}:Props){
 const [nights,stay]=useShared(session,'nights',1)
 const [at]=useShared(session,'day',1),[time,pick]=useShared(session,'time',3),d=day(at),now=open(at,time)
 if(nightly(scene))return <div><Title small side={`${d.month}월 ${d.n}일 (${d.name})부터`}>{label}</Title><div className="pt-times" data-nights>{[1,2,3,4].map(n=><button type="button" key={n} aria-pressed={n===nights} onClick={()=>stay(n)}><b>{n}박</b></button>)}</div></div>
 return <div><Title small side={`${d.month}월 ${d.n}일 (${d.name})`}>{label}</Title><div className="pt-times">{few.map(i=><button type="button" key={i} disabled={taken(at,i)} aria-pressed={i===now} onClick={()=>pick(i)}><b>{hours[i]}</b><small>{taken(at,i)?'마감':'가능'}</small></button>)}</div></div>
}
const Step=({name,unit,n,set,max}:{name:string;unit:string;n:number;set:(n:number)=>void;max:number})=><div className="pt-count"><b>{name}</b><span className="pt-step"><button type="button" aria-label={name+' 줄이기'} disabled={n<2} onClick={()=>set(n-1)}><Minus size={16}/></button><b aria-live="polite">{n}{unit}</b><button type="button" aria-label={name+' 늘리기'} disabled={n>=max} onClick={()=>set(n+1)}><Plus size={16}/></button></span></div>
const clock=(r?:Row)=>r&&clockOf(r.detail)
const together=(scene?:string)=>/^(?:table|stay|stage|cafe|camp|gallery|train|plane|desk)$/.test(scene||'')
export function Month({session,start:from0=1,marked}:{session:string;start?:number;marked?:(n:number)=>boolean}){
 const [at,pick]=useShared(session,'day',from0),chosen=new Date();chosen.setDate(chosen.getDate()+at)
 const now=new Date(),start=new Date(now.getFullYear(),now.getMonth(),now.getDate()),gap=(chosen.getFullYear()-now.getFullYear())*12+chosen.getMonth()-now.getMonth(),[shift,move]=useState(gap)
 const first=new Date(now.getFullYear(),now.getMonth()+shift,1),count=new Date(first.getFullYear(),first.getMonth()+1,0).getDate()
 // Weeks that are over give way to the days that can still be picked.
 const weeks=Math.ceil((first.getDay()+count)/7),skip=shift?0:Math.min(Math.floor((first.getDay()+now.getDate()-1)/7),weeks-3),from=Math.max(0,skip*7-first.getDay())
 return <div className="pt-month"><div className="pt-head"><strong className="pt-sub">{first.getFullYear()}년 {first.getMonth()+1}월</strong><span className="pt-arrows"><button type="button" aria-label="이전 달" disabled={!shift} onClick={()=>move(shift-1)}><ChevronLeft size={17}/></button><button type="button" aria-label="다음 달" disabled={shift>0} onClick={()=>move(shift+1)}><ChevronRight size={17}/></button></span></div>
  <div role="group" aria-label="날짜">{[...names].map(n=><small key={n}>{n}</small>)}{Array.from({length:skip?0:first.getDay()},(_,k)=><i key={'e'+k}/>)}{Array.from({length:count},(_,k)=>{if(k<from)return null
   const n=Math.round((new Date(first.getFullYear(),first.getMonth(),k+1).getTime()-start.getTime())/864e5)
   return <button type="button" key={k} disabled={n<0||n>38} aria-label={`${first.getMonth()+1}월 ${k+1}일`} aria-pressed={n===at} data-mark={n>=0&&n<=38&&marked?.(n)||undefined} onClick={()=>pick(n)}>{k+1}</button>})}</div></div>
}
function Slots({label,items,session,part}:Props){
 const {view,scene,calendar}=part
 const [row]=useShared(session,'row'),[at]=useShared(session,'day',1),[time,pick]=useShared(session,'time',3),[people,seat]=useShared(session,'people',2),[nights,stay]=useShared(session,'nights',1)
 const rows=read(items),own=clock(rows[row]||rows[0]),d=day(at),now=open(at,time),out=day(at+nights)
 return <div><Title side={(calendar??(view==='month'?'month':'week'))==='week'&&d.month+'월'}>{label}</Title><BookingCalendar part={part} session={session}/>
  {nightly(scene)?<><p className="pt-when">{d.month}월 {d.n}일 ({d.name}) 도착 · {out.month}월 {out.n}일 ({out.name}) 출발</p><div className="pt-counts"><Step name="숙박" unit="박" n={nights} set={stay} max={7}/><Step name="인원" unit="명" n={people} set={seat} max={8}/></div></>:
   <><div className="pt-head pt-gap"><strong className="pt-sub">{own||'시간'}</strong><span>{d.month}월 {d.n}일 ({d.name})</span></div>{own?null:
    <div className="pt-times">{hours.map((t,i)=><button type="button" key={t} disabled={taken(at,i)} aria-pressed={i===now} onClick={()=>pick(i)}><b>{t}</b><small>{taken(at,i)?'마감':'가능'}</small></button>)}</div>}</>}
  {together(scene)&&!nightly(scene)&&<Step name="인원" unit="명" n={people} set={seat} max={8}/>}</div>
}
// The lines of a booking, for checking it and for keeping it.
function facts(rows:Row[],[row,on,time,people,nights]:number[],scene?:string){
 const item=rows[row]||rows[0],d=day(on),out=day(on+nights),price=amount(item?.detail.split(' · ').find(s=>/\d원/.test(s))||'')
 const date=(x:typeof d)=>`${x.month}월 ${x.n}일 (${x.name})`,stay=nightly(scene)
 return {item,date:stay?`${d.month}월 ${d.n}일 ~ ${out.month}월 ${out.n}일`:date(d),time:stay?nights+'박':clock(item)||hours[time],people:together(scene)?people+'명':'',
  rest:item?.detail.split(' · ').filter(s=>!/\d원|남음$/.test(s)&&s!==clock(item)).join(' · ')||'',price:price.n?show(price.n*(stay?nights:1),price.unit):''}
}
function Review({label,items,session,part:{scene}}:Props){
 const [row]=useShared(session,'row'),[at]=useShared(session,'day',1),[time]=useShared(session,'time',3),[people]=useShared(session,'people',2),[nights]=useShared(session,'nights',1)
 const rows=read(items),f=facts(rows,[row,at,open(at,time),people,nights],scene),art=pictures(rows.map(r=>r.name),label),i=rows[row]?row:0
 return <div><Title>{label}</Title><div className="pt-check"><div>{art?<i className="pt-thumb" data-tint={i%3} data-photo={art[i].photo} aria-hidden>{art[i].view}</i>:<i className="pt-seal" data-photo={places[scene||'']?'scene':undefined} aria-hidden>{places[scene||'']?<img src={goodsPhotos[places[scene!]]} alt="" draggable={false}/>:<PartArt name={scene||'desk'} tone="var(--co-accent)"/>}</i>}<span><b className="pt-name">{f.item?.name||'예약'}</b>{f.rest&&<small>{f.rest}</small>}</span></div>
  <dl><div><dt>날짜</dt><dd>{f.date}</dd></div><div><dt>{nightly(scene)?'기간':'시간'}</dt><dd>{f.time}</dd></div>{f.people&&<div><dt>인원</dt><dd>{f.people}</dd></div>}{f.price&&<div data-sum><dt>금액</dt><dd>{f.price}</dd></div>}</dl></div></div>
}
function Mine({label,items,session,part}:Props){
 const [made,keep]=useShared(session,'booked'),rows=read(items),scene=part.scene
 // Two sample bookings, the same as on a ticket home; a new one goes on top.
 const list=[...(made?[{mine:true,at:unpack(made)}]:[]),...rows.slice(0,2).map((_,i)=>({mine:false,at:[i,2+i*5,i?1:3,2,1]})).filter(b=>!made||b.at[0]!==unpack(made)[0])],[top,...rest]=list,f=top&&facts(rows,top.at,scene)
 return <div><Title side={list.length+'건'}>{label}</Title>{f&&<div className="pt-ticket" role="status"><span className="pt-pill">예약 확정</span><b className="pt-name">{f.item?.name||'예약'}</b><strong>{f.date} {f.time}</strong><p>{[f.people,f.rest,f.price].filter(Boolean).join(' · ')}</p><svg viewBox="0 0 150 150" aria-hidden>{Array.from({length:18},(_,k)=><path key={k} d={`M${28+k*4.4} 4C${2+k*6} 48 ${74+k*3.2} 82 ${22+k*5.6} 146`} fill="none" stroke="currentColor" strokeWidth="1.5"/>)}</svg>
   <div className="pt-cut"/><div className="pt-foot"><i aria-hidden/>{top.mine&&<button type="button" onClick={()=>keep(0)}>예약 취소</button>}</div></div>}
  {rest.length>0&&<><div className="pt-head pt-gap"><strong className="pt-sub">다른 예약</strong></div><div className="pt-rows pt-days">{rest.map((b,i)=>{const x=facts(rows,b.at,scene),d=day(b.at[1]);return <div key={i}><time><small>{d.name}</small><b>{d.n}</b></time><span><b>{x.item?.name}</b><small>{x.time} · {b.at[0]?'예약 대기':'예약 확정'}</small></span></div>})}</div></>}
  <p className="pt-hint">체험용 화면이라 실제로 예약되지는 않아요.</p></div>
}
// One product up close. The number chosen here is what goes into the cart.
export const Thumb=({art,i,name}:{art:ReturnType<typeof pictures>;i:number;name:string})=><i className="pt-thumb" data-tint={i%3} data-photo={art?.[i]?.photo} aria-hidden>{art?.[i]?art[i].view:(name.split(' ').at(-1)||name).slice(0,1)}</i>
export const Amount=({n,set,least=1,name}:{n:number;set:(n:number)=>void;least?:number;name:string})=><span className="pt-step"><button type="button" aria-label={name+(n===1&&!least?' 빼기':' 하나 빼기')} disabled={n<=least} onClick={()=>set(n-1)}>{n===1&&!least?<Trash2 size={15}/>:<Minus size={16}/>}</button><b aria-live="polite">{n}</b><button type="button" aria-label={name+' 하나 더'} disabled={n>=most} onClick={()=>set(n+1)}><Plus size={16}/></button></span>
function Detail({part,items,label,session,bag}:Props){
 const rows=read(items),art=goodsPictures(rows.map(r=>r.name),part.fields?.[0]),[at,pick]=useShared(session,'row'),[n,count]=useShared(session,'qty',1),i=at<rows.length?at:0,row=rows[i],cost=costOf(row)
 const notes=row?[...row.detail.split(' · ').filter(d=>!/\d원/.test(d)),row.state].filter(Boolean):[]
 return <div className="pt-detail"><div className="pt-cover" data-tint={i%3} data-photo={art?.[i]?.photo}>{art?.[i]?art[i].view:<b>{row?.name}</b>}</div>
  <b className="pt-name">{row?.name}</b>{notes.length>0&&<div className="pt-notes">{notes.map((d,k)=><span key={k}>{d}</span>)}</div>}
  <div className="pt-price"><strong>{show(cost.n*(bag?n:1),cost.unit)}</strong>{bag&&<Amount n={n} set={count} name={row?.name||'상품'}/>}</div>
  {rows.length>1&&<div className="pt-others" role="group" aria-label="다른 상품">{rows.map((r,k)=><button type="button" key={k} aria-label={r.name} aria-pressed={k===i} onClick={()=>{pick(k);count(1)}}><Thumb art={art} i={k} name={r.name}/></button>)}</div>}</div>
}
type Line={row:Row;i:number;n:number}
export const linesOf=(rows:Row[],list:number[]):Line[]=>rows.flatMap((row,i)=>list[i]?[{row,i,n:list[i]}]:[])
const sumOf=(lines:Line[])=>show(lines.reduce((s,l)=>s+costOf(l.row).n*l.n,0),'원'),pieces=(lines:Line[])=>lines.reduce((s,l)=>s+l.n,0)
// While editing, an example shows what the page will look like once used.
const example=[1,1]
function Bag(props:Props){
 const {part,label,items,session,live}=props
 const rows=read(items),art=goodsPictures(rows.map(r=>r.name),part.fields?.[0]),bag=useBag(session),mine=linesOf(rows,bag),lines=mine.length||live?mine:linesOf(rows,example)
 if(!lines.length)return <div><Title>{label}</Title><div className="pt-empty" role="status"><ShoppingBag aria-hidden size={30}/><b>아직 담은 것이 없어요</b><p>홈에서 마음에 드는 것을 담아 보세요.</p></div>{part.page&&<AddMore {...props} shown={[]}/>}</div>
 return <div><Title side={pieces(lines)+'개'}>{label}</Title><div className="pt-bag">{lines.map(({row,i,n})=><div key={i}><Thumb art={art} i={i} name={row.name}/><span><b>{row.name}</b><small>{show(costOf(row).n*n,'원')}</small></span><Amount n={n} least={0} name={row.name} set={v=>setBag(session,i,v)}/></div>)}</div>
  <div className="pt-sum"><span>합계</span><strong aria-live="polite">{sumOf(lines)}</strong></div>{part.page&&<AddMore {...props} shown={lines.map(l=>l.i)}/>}</div>
}
function Placed({part,label,items,session,live}:Props){
 const rows=read(items),art=goodsPictures(rows.map(r=>r.name),part.fields?.[0]),[made]=useShared(session,'order'),mine=made?linesOf(rows,unpack(made)):[],lines=mine.length||live?mine:linesOf(rows,example)
 if(!lines.length)return <div><Title>주문 내역</Title><div className="pt-empty" role="status"><ShoppingBag aria-hidden size={30}/><b>아직 주문한 것이 없어요</b></div></div>
 const minutes=Math.max(...lines.map(l=>Number(/(\d+)분/.exec(l.row.detail)?.[1]||0)))
 return <div className="pt-placed" role="status"><i className="pt-done" aria-hidden><Check size={28}/></i><Title>{label}</Title>{minutes>0&&<p>약 {minutes}분 걸려요.</p>}
  <ol className="pt-steps">{(minutes?['주문 접수','조리 중','도착']:['주문 접수','상품 준비','배송']).map((s,k)=><li key={s} data-on={!k||undefined}>{s}</li>)}</ol>
  <div className="pt-check"><div className="pt-bag">{lines.map(({row,i,n})=><div key={i}><Thumb art={art} i={i} name={row.name}/><span><b>{row.name}</b><small>{n}개</small></span><b>{show(costOf(row).n*n,'원')}</b></div>)}</div><dl><div data-sum><dt>합계</dt><dd>{sumOf(lines)}</dd></div></dl></div>
  <p className="pt-hint">체험용 화면이라 실제로 주문되지는 않아요.</p></div>
}
function Total({label,items,part,every}:Props){
 const rows=read(items),[from,to]=part.tones||[]
 return <div className="pt-total" data-big={part.big||undefined} style={from?{background:`linear-gradient(132deg,${from},${to||from})`,color:contrast(from)}:undefined}><svg viewBox="0 0 360 244" preserveAspectRatio="none" aria-hidden>{Array.from({length:36},(_,j)=><path key={j} d={`M-5 ${184+j*3} C70 ${277+j*3} ${145+j*3} 21 ${200+j*3} ${114+j} S351 ${201-j*3} 423 30`} fill="none" stroke="currentColor" opacity={.1+j*.008}/>)}</svg>
  <span data-edit-label="label">{label}</span><small>{rows[0]?.name}</small><strong>{rows[0]?.detail}</strong>{rows.length>1&&<div data-long={rows.slice(1,3).map(r=>r.name+r.detail).join('').length>27||undefined}>{rows.slice(1,3).map((r,i)=><span key={i}><small>{r.name}</small><b>{r.detail}</b></span>)}</div>}{part.big&&every&&<button type="button" className="pt-all" onClick={every}>내역 모두 보기<ChevronRight aria-hidden size={15}/></button>}</div>
}
const Figure=({children}:{children:string})=><>{children.split(/([\d.,/+-]+)/).filter(Boolean).map((s,i)=>/\d/.test(s)?<b key={i}>{s}</b>:<em key={i}>{s}</em>)}</>
const Dust=()=><>{Array.from({length:54},(_,k)=>{const a=k*2.4,d=74+k*7%19;return <circle key={k} cx={80+d*Math.cos(a)} cy={80+d*Math.sin(a)} r={.5+k%3*.35} fill="var(--co-accent)" opacity={.25+k%4*.15}/>})}</>
function Ring({label,items,part}:Props){
 const rows=read(items),share=goalOf(items)??0,[at,pick]=useState(0),row=rows[at]||rows[0],goal=rows.find(r=>r.name==='목표')
 const full=row===goal?1:share,turn=full*2*Math.PI,X=80+68*Math.sin(turn),Y=80-68*Math.cos(turn)
 return <div className="pt-ring" data-big={part.big||undefined}><Title small={part.big} side={goal&&'목표의 '+Math.round(share*100)+'%'}>{label}</Title>
  <div><svg viewBox="0 0 160 160" aria-hidden>{part.big&&<Dust/>}<circle cx="80" cy="80" r="68" fill="none" stroke="var(--co-line)" strokeWidth="9"/><circle cx="80" cy="80" r="68" fill="none" stroke="var(--co-accent)" strokeWidth="9" strokeLinecap="round" pathLength="100" strokeDasharray={full*100+' 100'} transform="rotate(-90 80 80)"/>{part.big?<><circle cx={X} cy={Y} r="17" fill="var(--co-accent)" opacity=".18"/><path transform={`translate(${X} ${Y})`} d="M0-13C2-3 3-2 13 0 3 2 2 3 0 13-2 3-3 2-13 0-3-2-2-3 0-13z" fill="var(--co-bg)" stroke="var(--co-accent)" strokeWidth="2"/></>:<circle cx={X} cy={Y} r="8" fill="var(--co-bg)" stroke="var(--co-accent)" strokeWidth="4"/>}</svg>
   <p aria-live="polite"><small>{row?.name}</small><strong data-long={(n=>n>9?'most':n>6||undefined)(row?.detail.length||0)}><Figure>{row?.detail||''}</Figure></strong></p></div>
  <div className="pt-pick" role="group" aria-label={label}>{rows.map((r,i)=><button type="button" key={i} aria-pressed={r===row} onClick={()=>pick(i)}>{r.name}</button>)}</div></div>
}
function Big({label,items,part}:Props){
 const rows=read(items),[at,pick]=useState(0),row=rows[at]||rows[0]
 return <div className="pt-huge" data-big={part.big||undefined}><Title small>{label}</Title><div><strong data-wide={(row?.detail.length||0)>4||undefined} data-long={(row?.detail.length||0)>6||row?.detail.includes('/')||undefined} aria-live="polite"><Figure>{row?.detail||''}</Figure></strong><span aria-hidden><PartArt name={part.scene||'streak'}/></span>{part.big&&<svg viewBox="0 0 120 40" aria-hidden><path d="M44 8h56M20 20h34M66 32h46" stroke="currentColor" strokeWidth="3" strokeLinecap="round"/></svg>}</div>
  <div className="pt-pick" role="group" aria-label={label}>{rows.map((r,i)=><button type="button" key={i} aria-pressed={r===row} onClick={()=>pick(i)}>{r.name}</button>)}</div></div>
}
function Streak({label,items,part,all:made}:Props){
 const rows=read(items),run=runOf(items),[ticked,mark]=useState(false),done=ticked||made.length>0,rest=rows.filter(r=>r.name!=='연속').slice(0,2)
 return <div className="pt-streak" data-big={part.big||undefined}><div><span><small data-edit-label="label">{label}</small><strong aria-live="polite">{run+(done?1:0)}<em>일째</em></strong><small>{rest.map(r=>r.name+' '+r.detail).join(' · ')}</small></span><i aria-hidden><PartArt name="streak"/></i></div>
  <div className="pt-week" data-round>{[-6,-5,-4,-3,-2,-1,0].map(k=>{const d=day(k),on=k?-k<=run:done;return k?<span key={k} data-on={on||undefined}><small>{d.name}</small><i>{on&&<Check aria-hidden size={15}/>}</i></span>:<button type="button" key={k} aria-label="오늘 체크하기" aria-pressed={done} onClick={()=>mark(!done)}><small>오늘</small><i>{on?<Check aria-hidden size={15}/>:<Plus aria-hidden size={15}/>}</i></button>})}</div></div>
}
function Trio({label,items,part}:Props){
 return <div data-big={part.big||undefined} aria-label={label}>{!part.tight&&<Title small>{label}</Title>}<div className="pt-trio" data-long={(n=>n>8?'rows':n>7||undefined)(Math.max(...read(items).slice(0,3).map(r=>r.detail.length)))}>{read(items).slice(0,3).map((r,i)=><span key={i}><small>{r.name}</small><strong><Figure>{r.detail}</Figure></strong></span>)}</div></div>
}
// Ticks are shared, so a banner above and boxes below never disagree.
function Tasks({label,items,part,session,view,made}:Props&{view:PartView}){
 const own=made.filter(e=>e.task).reverse(),old=items.length,rows=read([...items,...own.map(lineOf)]),[mask,set]=useShared(session,'done',1),sign=marks(rows.map(r=>r.name)),isOn=(i:number)=>i<old?!!(mask>>i&1):!!own[i-old].done,n=rows.filter((_,i)=>isOn(i)).length
 return <div data-big={part.big||undefined}>{view==='pack'?<div className="pt-pack"><b className="pt-name" data-edit-label="label">{label}</b><small aria-live="polite">{rows.length}개 중 {n}개 했어요</small><i aria-hidden><PartArt name={part.scene||'suitcase'}/></i></div>:view==='today'?<div className="pt-cheer"><span><b className="pt-name" data-edit-label="label">{label}</b><small aria-live="polite">{rows.length}개 중 {n}개 했어요</small><i aria-hidden><i style={{width:n/Math.max(1,rows.length)*100+'%'}}/></i></span><i aria-hidden><PartArt name={part.scene||'streak'}/></i></div>:<Title small side={n+' / '+rows.length}>{label}</Title>}
  <div className="pt-tasks" data-plain={view==='pack'||undefined}>{rows.map((r,i)=>{const on=isOn(i);return part.big&&part.tight&&i<old&&(part.fields?i!==Math.min(1,old-1):i>1)?null: <button type="button" key={i} aria-pressed={on} onClick={()=>i<old?set(mask^1<<i):tickEntry(session,own[i-old].id)}>{sign[i]}<span><b>{r.name}</b>{line(r)&&<small>{line(r)}</small>}</span><i className="pt-box">{on&&<Check aria-hidden size={15}/>}</i></button>})}</div></div>
}
function useDay(items:string[],session:string,made:Entry[]){
 const [at]=useShared(session,'day',0)
 return {at,d:day(at),rows:read(onDay(items,made,at).map(l=>l.line))}
}
const whereOf=(r:Row)=>[...r.detail.split(' · ').filter(d=>d!==clockOf(r.detail)&&!clockOf(d)),r.state].filter(Boolean).join(' · ')
function Next({label,items,part,made}:Props){
 const list=ahead(items,made,(detail,i)=>clockOf(detail)?i:dueOf(detail.split(' · ')[0])??i),rows=read(list.map(l=>l.line)),[at,go]=useState(0),i=at<rows.length?at:0,row=rows[i],clock=row&&clockOf(row.detail),[first='',...more]=row?.detail.split(' · ')||[],d=day(list[i]?.day??0)
 return <div className="pt-next" data-big={part.big||undefined}><span className="pt-pill" data-edit-label="label">{label}</span><small>{d.month}월 {d.n}일 {d.name}요일</small><strong>{clock||first}</strong><b>{row?.name}</b><p>{row&&(clock?whereOf(row):[...more,row.state].filter(Boolean).join(' · '))}</p>
  <i aria-hidden><PartArt name={part.scene||'desk'} tone="#E5735A"/></i>{rows.length>1&&<button type="button" onClick={()=>go((i+1)%rows.length)}>그다음 보기<ChevronRight aria-hidden size={15}/></button>}</div>
}
function Agenda({label,items,part,session,made}:Props){
 const {d,rows}=useDay(items,session,made)
 return <div data-big={part.big||undefined}><Title side={d.month+'월'}>{label}</Title><Week session={session} today/><div className="pt-cards" role="status">{rows.length?rows.map((r,i)=><div key={i}><time>{clockOf(r.detail)||r.detail}</time><span><b>{r.name}</b>{whereOf(r)&&<small>{whereOf(r)}</small>}</span></div>):<p>이날은 일정이 없어요.</p>}</div></div>
}
function Timeline({label,items,part,session,made}:Props){
 const {at,d,rows:every}=useDay(items,session,made),rows=part.tight?every.slice(0,part.fields?1:2):every
 return <div data-big={part.big||undefined}><Title small side={at?`${d.month}월 ${d.n}일`:'오늘'}>{label}</Title><div className="pt-line">{rows.length?rows.map((r,i)=><div key={i} data-tone={i%3}><time>{clockOf(r.detail)}</time><span><b>{r.name}</b>{whereOf(r)&&<small>{whereOf(r)}</small>}</span></div>):<p>이날은 일정이 없어요.</p>}</div></div>
}
function Dday({label,items,part,made}:Props){
 const rows=read(ahead(items,made,(d,i)=>dueOf(d)??i).map(l=>l.line)),[at,pick]=useState(0),i=at<rows.length?at:0,row=rows[i],left=dueOf(row?.detail||'')??0,d=day(left),share=Math.max(.04,1-Math.min(left,30)/30),turn=share*2*Math.PI
 return <div className="pt-ring" data-big={part.big||undefined}><Title>{label}</Title>
  <div><svg viewBox="0 0 160 160" aria-hidden>{part.big&&<Dust/>}<circle cx="80" cy="80" r="72" fill="none" stroke="var(--co-line)" strokeWidth="3"/><circle cx="80" cy="80" r="72" fill="none" stroke="var(--co-accent)" strokeWidth="5" strokeLinecap="round" pathLength="100" strokeDasharray={share*100+' 100'} transform="rotate(-90 80 80)"/><path transform={`translate(${80+72*Math.sin(turn)} ${80-72*Math.cos(turn)})`} d="M0-13 3.500-3.500 13 0 3.500 3.500 0 13-3.500 3.500-13 0-3.500-3.500z" fill="var(--co-accent)"/></svg>
   <p aria-live="polite"><small>{row?.name}</small><strong className="pt-left">{left?'D-'+left:'D-Day'}</strong><small>{d.month}월 {d.n}일 ({d.name})</small></p></div>
  <div className="pt-pick" role="group" aria-label={label}>{rows.map((r,k)=><button type="button" key={k} aria-pressed={k===i} onClick={()=>pick(k)}>{r.name}</button>)}</div></div>
}
function Notes({label,items,part,made}:Props){
 const rows=read([...made.map(lineOf),...items]),back=(k:number)=>k<made.length?0:(made.length-k)*2,[at,pick]=useState(0),i=at<rows.length?at:0,row=rows[i],d=day(back(i))
 // Two cards on the table; the one below comes up when it is picked.
 if(part.big)return <div className="pt-letters" data-big><Title side={rows.length+'장'}>{label}</Title>{[0,1].map(k=>{const n=(i+k)%rows.length,r=rows[n],w=day(back(n)),body=<><span><small>{w.month}월 {w.n}일 {w.name}요일</small><b className="pt-name">{r?.name}</b><em>{r&&line(r)}</em></span><i aria-hidden><PartArt name={part.scene||'diary'}/></i></>
  return k?rows.length>1&&<button type="button" className="pt-post" key={k} aria-label={'다음 기록, '+r.name} onClick={()=>pick(n)}>{body}</button>:<div className="pt-post" key={k} aria-live="polite">{body}</div>})}</div>
 return <div><Title>{label}</Title><div className="pt-post"><span><small>{d.month}월 {d.n}일 {d.name}요일</small><b className="pt-name">{row?.name}</b><p>{row&&line(row)}</p></span><i aria-hidden><PartArt name={part.scene||'diary'}/></i></div>
  {rows.length>1&&<div className="pt-slips">{rows.slice(0,6).map((r,k)=>{const w=day(back(k));return <button type="button" key={k} aria-pressed={k===i} onClick={()=>pick(k)}><small>{w.month}월 {w.n}일</small><b>{r.name}</b></button>})}</div>}</div>
}
function useSeries(items:string[],label=''){
 const cells=read(items),clock=cells.some(r=>/^\d+시간(?: \d+분)?$/.test(r.detail)),[at,pick]=useState<number>()
 const rows=cells.map(r=>({name:r.name,...clock&&quantity(r.detail)||amount(r.detail)}))
 // Hours are added up in minutes and written back as hours.
 const say=(n:number)=>{const m=Math.round(n);return clock?[m>=60&&Math.floor(m/60)+'시간',(m%60||m<60)&&m%60+'분'].filter(Boolean).join(' '):show(unit==='원'?Math.round(n/100)*100:n,unit)}
 const i=at!=null&&at<rows.length?at:rows.length-1,sum=rows.reduce((s,r)=>s+r.n,0),unit=rows[0]?.unit||''
 return {rows,i,pick,say,max:Math.max(1,...rows.map(r=>r.n)),low:Math.min(...rows.map(r=>r.n)),mean:sum/Math.max(1,rows.length),
  // A weight or a temperature does not add up over a week.
  head:!/수면/.test(label)&&/^(?:원|분|시간|건|개|회|잔|km|ml|쪽|편|알)$/.test(unit)?['모두',sum] as const:['최근',rows[rows.length-1]?.n||0] as const}
}
function Chart({label,items,part}:Props){
 const {rows,i,pick,say,max,low,mean,head}=useSeries(items,label),floor=low>max*.6?low-(max-low):0
 const X=(k:number)=>14+k*(244/Math.max(1,rows.length-1)),base=part.big?94:92,Y=(v:number)=>base-(v-floor)/Math.max(1,max-floor)*(base-12),d=rows.map((r,k)=>(k?'L':'M')+X(k)+' '+Y(r.n)).join('')
 const turn=(n:number)=>pick((n+rows.length)%rows.length)
 return <div className="pt-chart" data-big={part.big||undefined}><Title small side={'평균 '+say(mean)}>{label}</Title>{part.big?<div className="pt-lead"><p data-long={say(head[1]).length>6||undefined}><small>{head[0]}</small><strong><Figure>{say(head[1])}</Figure></strong></p>{rows[i]&&<div className="pt-note"><button type="button" aria-label="이전 날" onClick={()=>turn(i-1)}><ChevronLeft size={16}/></button><span aria-live="polite"><small>{rows[i].name}</small><b>{say(rows[i].n)}</b></span><button type="button" aria-label="다음 날" onClick={()=>turn(i+1)}><ChevronRight size={16}/></button></div>}</div>:<p>{head[0]} <strong>{say(head[1])}</strong></p>}
  <svg viewBox={`0 0 272 ${base+24}`} role="group" aria-label={label}>{part.big&&rows[i]&&<path d={`M${X(i)} 4V${base}`} stroke="var(--co-muted)" strokeDasharray="3 4"/>}{[12,(base+12)/2,base].map(y=><path key={y} d={`M0 ${y}H272`} stroke="var(--co-line)" strokeDasharray="2 5"/>)}{rows.length>1&&<path d={d+`L${X(rows.length-1)} ${base}L14 ${base}Z`} fill="var(--co-accent)" opacity=".16"/>}<path d={d} fill="none" stroke="var(--co-accent)" strokeWidth="2.4" strokeLinejoin="round"/>
   {rows.map((r,k)=><g key={k} onClick={()=>pick(k)}><rect x={X(k)-20} width="40" height={base+24} fill="transparent"/><circle cx={X(k)} cy={Y(r.n)} r={k===i?6.5:3.5} fill={k===i?'var(--co-ink)':'var(--co-accent)'}/><text x={X(k)} y={base+19} textAnchor="middle" fontSize="12.5" fill={k===i?'var(--co-ink)':'var(--co-muted)'}>{r.name}</text></g>)}</svg>
  {!part.big&&rows[i]&&<div className="pt-note"><b>{rows[i].name}</b><b>{say(rows[i].n)}</b></div>}</div>
}
function Bar({label,items,part}:Props){
 const {rows,i,pick,say,max,low,mean}=useSeries(items),floor=low>max*.6?low-(max-low)*.5:0
 return <div data-big={part.big||undefined}><Title side={'평균 '+say(mean)}>{label}</Title><div className="pt-day"><small>{rows[i]?.name}</small><strong>{rows[i]&&say(rows[i].n)}</strong>
  <div role="group" aria-label={label}>{rows.map((r,k)=><button type="button" key={k} aria-label={r.name+' '+say(r.n)} aria-pressed={k===i} onClick={()=>pick(k)}><i style={{height:`calc(${12+(r.n-floor)/Math.max(1e-6,max-floor)*(part.big?64:62)}px*var(--pt-tall,1))`}}/><small>{r.name}</small></button>)}</div></div>{part.page==='roomy'&&rows.length>2&&max>low&&rows.every(r=>/^[월화수목금토일]$/.test(r.name))&&<div className="pt-peaks"><span><small>가장 {/kg|°C|℃|%|mmHg/.test(rows[0].unit)?'높은':'많은'} 날</small><b>{rows.find(r=>r.n===max)!.name}요일</b><strong>{say(max)}</strong></span><span><small>가장 {/kg|°C|℃|%|mmHg/.test(rows[0].unit)?'낮은':'적은'} 날</small><b>{rows.find(r=>r.n===low)!.name}요일</b><strong>{say(low)}</strong></span></div>}</div>
}
function Find({label,items,part,open,session}:Props){
 const rows=read(items),[value,type]=useState(''),q=value.trim(),hits=q?rows.filter(r=>[r.name,r.detail,r.state].join(' ').includes(q)):[],tags=[...new Set(rows.map(r=>r.state||r.name))].slice(0,3)
 return <div><label className="pt-find"><Search aria-hidden size={17}/><input type="search" aria-label={label} placeholder={label} value={value} onChange={e=>type(e.target.value)}/></label>
  {q&&(hits.length||!tags.includes(q))?<div className="pt-hits" role="status">{hits.length?hits.map((r,i)=>open?<button type="button" key={i} onClick={()=>{setShared(session,'row',rows.indexOf(r));open()}}><b>{r.name}</b><small>{r.detail}</small></button>:<span key={i}><b>{r.name}</b><small>{r.detail}</small></span>):'검색 결과가 없어요.'}</div>:null}
  {!part.tight&&<div className="pt-chips">{tags.map(t=><button type="button" key={t} aria-pressed={q===t} onClick={()=>type(q===t?'':t)}>{t}</button>)}</div>}
  {part.page&&!part.tight&&!q&&<div className="pt-rows pt-all">{rows.map((r,i)=><div key={i}>{marks(rows.map(x=>x.name))[i]}<span><b>{r.name}</b><small>{[r.detail,r.state].filter(Boolean).join(' · ')}</small></span></div>)}</div>}</div>
}
// New entries join the rows and today's numbers of every page.
export function PartBlock(input:Omit<Props,'made'|'all'>){
 const view=input.part.view,all=useEntries(input.session),made=all.filter(e=>!e.into&&!e.quiet)
 const props:Props={...input,made,all,items:!all.length?input.items:/^(?:total|ring|big|trio|streak)$/.test(view)?grow(input.items,all):/^(?:chart|week)$/.test(view)?grow(input.items,all,true):/^(?:ledger|bars)$/.test(view)?[...made.map(lineOf),...growRows(input.items,all)].slice(0,8):growRows(input.items,all)}
 const body={hero:Hero,grid:input.part.big?Shelves:Grid,market:Shelves,swatch:Swatch,choices:Choices,ticket:Ticket,bars:Bars,days:Days,cart:Cart,dates:Dates,strip:Strip,times:Times,slots:Slots,month:Slots,review:Review,mine:Mine,detail:Detail,goods:Goods,wish:Wish,bag:Bag,placed:Placed,write:Write,all:All,planner:Planner,playing:Playing,feature:Feature,shelf:Shelf,titles:Titles,kept:Kept,player:Player,reader:Reader,recipe:RecipeView,mapview:MapView,places:Places,spot:Spot,saved:Saved,spotinfo:SpotInfo,where:Where,ways:Ways,guide:Guide,cars:Cars,called:Called,trips:Trips,soon:Soon,arrivals:Arrivals,stops:Stops,rooms:Rooms,latest:Latest,friends:Friends,shares:Shares,faces:Faces,voices:Voices,posts:Posts,gallery:Gallery,hot:Hot,topics:Topics,threads:Threads,gather:Gather,meets:Meets,meetup:Meetup,joined:Joined,talk:Talk,comments:Comments,post:PostForm,people:People,send:Send,sendcheck:SendCheck,sent:Sent,goals:Goals,resume:Resume,lessons:Lessons,flip:Flip,clock:Clock,orbit:Orbit,total:Total,chart:Chart,week:Bar,find:Find,ring:Ring,big:Big,streak:Streak,trio:Trio,today:undefined,todo:undefined,pack:undefined,next:Next,agenda:Agenda,timeline:Timeline,dday:Dday,notes:Notes,browse:undefined,tool:undefined,list:undefined,ledger:undefined}[view]
 const Body=body,form=drawnAs(input.part)
 if(form)return <div className="pt" data-view={view} data-form={form} data-page={input.part.page}><div data-big><HomeFormBlock {...props} form={form}/></div></div>
 return <div className="pt" data-view={view} data-page={input.part.page}>{Body?<Body {...props}/>:view==='list'&&input.part.big?<Wide {...props}/>:view==='today'||view==='todo'||view==='pack'?<Tasks {...props} view={view}/>:<Rows {...props} view={view}/>}</div>
}
