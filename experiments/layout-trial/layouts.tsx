import {useState,type CSSProperties} from 'react'
import {ArrowRight,ArrowUpRight,Check,ChevronRight,Heart,Home,MessageCircle,ReceiptText,Repeat2,Search,ShoppingBag,User} from 'lucide-react'
import {Art} from './pictures'
import type {Content} from './content'

type Props={c:Content}
const icons=[Home,Search,Heart,ReceiptText,User]
const iconFor=(tab:string,i:number)=>tab==='채팅'?MessageCircle:/담은/.test(tab)?ShoppingBag:icons[i]
function Tabs({c,form}:Props&{form:string}){
 return <div className={'lt-tabs lt-tabs-'+form} aria-hidden>{c.tabs.map((t,i)=>{const I=iconFor(t,i);return <span key={t} data-on={i===0}><I size={19}/><small>{t}</small></span>})}</div>
}
function Top({c}:Props){return <header className="lt-top"><strong>{c.brand}</strong><Heart size={20}/><span><User size={17}/></span></header>}
function Like({on,flip,name}:{on:boolean;flip:()=>void;name:string}){
 return <button className="lt-like" aria-pressed={on} aria-label={name+' 찜'} onClick={flip}><Heart size={18} fill={on?'currentColor':'none'}/></button>
}
function useLikes(){const [likes,set]=useState<number[]>([]);return [likes,(i:number)=>set(p=>p.includes(i)?p.filter(x=>x!==i):[...p,i])] as const}

// From 동네 봉사활동 A: headline, one large picture, then two short rows.
export function Feature({c}:Props){
 const [lead,choose]=useState(0),[likes,flip]=useLikes(),main=c.items[lead]
 return <><div className="lt-page"><Top c={c}/>
  <div className="lt-intro"><h1>{c.headline[0]}<br/>{c.headline[1]}</h1></div>
  <div className="lt-big"><div className="lt-art"><Art {...main.art}/></div>
   <div className="lt-caption">{main.state&&<em>{main.state}</em>}<strong>{main.name}</strong><span>{main.price}<small> · {main.detail}</small></span><i><ArrowUpRight size={20}/></i></div>
   <Like on={likes.includes(lead)} flip={()=>flip(lead)} name={main.name}/></div>
  <h2>{c.listTitle}</h2>
  {c.items.map((x,i)=>i===lead?null:<button className="lt-row" key={x.name} onClick={()=>choose(i)}><div className="lt-art"><Art {...x.art}/></div>
   <span>{x.state&&<em>{x.state}</em>}<b>{x.name}</b><small>{x.price} · {x.detail}</small></span><ChevronRight size={17}/></button>)}
 </div><Tabs c={c} form="block"/></>
}
// From 동네 가구 나눔 B: a count, filters and a two-column shelf.
export function Shelf({c}:Props){
 const groups=['전체',...new Set(c.items.map(x=>x.group))],[group,pick]=useState('전체'),[likes,flip]=useLikes()
 const shown=c.items.map((x,i)=>({x,i})).filter(({x})=>group==='전체'||x.group===group)
 return <><div className="lt-page"><Top c={c}/>
  <h1>{c.shelfTitle} <b>{shown.length}</b></h1>
  <div className="lt-filters" role="group" aria-label="분류">{groups.map(g=><button key={g} aria-pressed={g===group} onClick={()=>pick(g)}>{g}</button>)}</div>
  <div className="lt-grid">{shown.map(({x,i})=><section key={x.name}><div className="lt-art"><Art {...x.art}/></div><Like on={likes.includes(i)} flip={()=>flip(i)} name={x.name}/>
   <b>{x.name}</b><strong>{x.price}</strong><small>{x.detail}</small></section>)}</div>
 </div><Tabs c={c} form="pill"/></>
}
// From 필름 카메라 대여 C: two subjects, facts on one axis, then a choice.
export function Versus({c}:Props){
 const [pair,set]=useState([0,1]),[chosen,choose]=useState(0)
 const swap=(side:number)=>set(p=>{let n=p[side];do n=(n+1)%c.items.length;while(n===p[1-side]);return side?[p[0],n]:[n,p[1]]})
 const two=pair.map(i=>c.items[i])
 return <><div className="lt-page"><Top c={c}/>
  <h1>{c.compareTitle}</h1>
  <div className="lt-pair">{two.map((x,k)=><button key={k} onClick={()=>swap(k)} aria-label={x.name+' 대신 다른 것 보기'}><div className="lt-art"><Art {...x.art}/><i><Repeat2 size={14}/></i></div><b>{x.name}</b></button>)}</div>
  <div className="lt-facts">{c.facts.map((f,n)=><div key={f}><p><b>{two[0].facts[n].value}</b><small>{f}</small><b>{two[1].facts[n].value}</b></p>
   {two[0].facts[n].size!=null&&<div>{two.map((x,k)=><i key={k}><u style={{width:x.facts[n].size+'%'}}/></i>)}</div>}</div>)}</div>
  <div className="lt-choose">{two.map((x,k)=><button key={k} aria-pressed={k===chosen} onClick={()=>choose(k)}>{k===chosen&&<Check size={15}/>}{x.name}</button>)}</div>
  <div className="lt-main">{c.action}<ArrowRight size={18}/></div>
 </div><Tabs c={c} form="cells"/></>
}
export const layouts=[
 {name:'큰 사진 + 추천 목록',from:'동네 봉사활동 A',shot:'volunteer',View:Feature},
 {name:'두 줄 진열 + 분류',from:'동네 가구 나눔 B',shot:'shelf',View:Shelf},
 {name:'두 개 나란히 비교',from:'필름 카메라 대여 C',shot:'film',View:Versus}]
export function Phone({c,index}:Props&{index:number}){
 const {View}=layouts[index]
 return <div className={'lt-phone lt-v'+index} style={{'--tone':c.tone[index]} as CSSProperties}><div className="lt-status"><b>9:41</b></div><View c={c}/></div>
}
