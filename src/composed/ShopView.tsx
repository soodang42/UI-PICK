import {useState} from 'react'
import {Check,ChevronRight,Heart,Repeat2} from 'lucide-react'
import {goodsPictures} from './ShopArt'
import {measure,type Shop} from './goods'
import {useShared} from './PartView'
import './shop-view.css'

type Props={label:string;items:string[];shop:Shop;session:string;detail?:()=>void}
// Three ways to look at the same goods. Everything shown comes from the block,
// so an edit, an AI plan or another subject changes only the content.
export function Goods({label,items,shop:{form,columns},session,detail}:Props){
 const goods=items.map(line=>{const [name,detail='',state='']=line.split('|');return {name,detail,state,first:detail.split(' · ')[0],more:detail.split(' · ').slice(1).join(' · ')}})
 const art=goodsPictures(goods.map(g=>g.name),label)
 const [lead,choose]=useShared(session,'row'),[likes,like]=useState<number[]>([]),[group,filter]=useState(''),[pair,compare]=useState([0,1])
 const cover=(i:number)=><span className="gd-art" data-photo={art?.[i].photo} data-tint={i%3} aria-hidden>{art?art[i].view:<b className="gd-cover">{goods[i].name}</b>}</span>
 const heart=(i:number)=><button type="button" className="gd-like" aria-label={goods[i].name+' 찜'} aria-pressed={likes.includes(i)}
  onClick={()=>like(likes.includes(i)?likes.filter(n=>n!==i):[...likes,i])}><Heart aria-hidden size={17} fill={likes.includes(i)?'currentColor':'none'}/></button>
 const title=(count?:number)=><strong className="gd-title" data-edit-label="label">{label}{count!=null&&<em>{count}</em>}</strong>

 if(form==='shelf'){
  const groups=[...new Set(goods.map(g=>g.state).filter(Boolean))]
  const active=groups.includes(group)?group:''
  const shown=goods.map((g,i)=>({g,i})).filter(({g})=>!active||g.state===active)
  return <div className="gd" data-form={form}>{title(shown.length)}
   {groups.length>1&&groups.length<goods.length+1&&<div className="gd-chips" role="group" aria-label="상품 나누어 보기">
    {['',...groups].map(name=><button type="button" key={name} aria-pressed={name===active} onClick={()=>filter(name)}>{name||'전체'}</button>)}</div>}
   <div className="gd-grid">{shown.map(({g,i})=><div className="gd-item" key={i}>{cover(i)}{heart(i)}
    <button type="button" className="gd-copy" aria-label={g.name+(detail?' 자세히 보기':' 고르기')} onClick={()=>{choose(i);detail?.()}}><span>{g.name}</span>{g.first&&<b>{g.first}</b>}{(g.more||g.state)&&<small>{[g.more,g.state].filter(Boolean).join(' · ')}</small>}</button></div>)}</div>
  </div>
 }
 if(form==='versus'&&goods.length>1){
  const now=pair.map((n,k)=>n<goods.length?n:k)
  const cells=(i:number)=>{
   const values=goods[i].detail?goods[i].detail.split(' · '):[]
   const plain=columns.length-(goods.some(g=>g.state)?1:0)
   // An edited detail may no longer match the columns; show it whole then.
   return [...(values.length===plain?values:plain>0?[goods[i].detail,...Array(plain-1).fill('')]:[]),...(goods.some(g=>g.state)?[goods[i].state]:[])]
  }
  const all=goods.map((_,i)=>cells(i))
  const swap=(side:number)=>{let n=now[side];do n=(n+1)%goods.length;while(n===now[1-side]);if(lead===now[side])choose(n);compare(side?[now[0],n]:[n,now[1]])}
  return <div className="gd" data-form={form}>{title()}
   <div className="gd-pair">{now.map((i,side)=><button type="button" key={side} disabled={goods.length<3} aria-label={goods[i].name+(goods.length<3?'':' 대신 다른 상품 보기')} onClick={()=>swap(side)}>
    {cover(i)}{goods.length>2&&<i className="gd-swap" aria-hidden><Repeat2 size={14}/></i>}<b>{goods[i].name}</b></button>)}</div>
   <div className="gd-facts">{columns.map((name,c)=>{
    const values=now.map(i=>all[i][c]||'')
    if(!values.some(Boolean))return null
    const bars=measure(all.map(row=>row[c]||''))
    return <div key={name}><p><b>{values[0]||'–'}</b><small>{name}</small><b>{values[1]||'–'}</b></p>
     {bars&&<div className="gd-bars" aria-hidden>{now.map((i,side)=><i key={side}><u style={{width:bars[i]+'%'}}/></i>)}</div>}</div>
   })}</div>
   <div className="gd-choose" role="group" aria-label="마음에 드는 상품">{now.map((i,side)=><button type="button" key={side} aria-pressed={lead===i}
    onClick={()=>choose(i)}>{lead===i&&<Check aria-hidden size={15}/>}{goods[i].name}</button>)}</div>
  </div>
 }
 const main=goods[lead]?lead:0,top=goods[main]
 if(!top)return <div className="gd">{title()}</div>
 return <div className="gd" data-form="feature">{title()}
  <div className="gd-big">{cover(main)}{heart(main)}
   <span className="gd-copy">{top.state&&<em>{top.state}</em>}<b>{top.name}</b>{top.detail&&<span>{top.detail}</span>}</span></div>
  {goods.map((g,i)=>i===main?null:<button type="button" className="gd-row" key={i} onClick={()=>choose(i)}>{cover(i)}
   <span className="gd-copy"><b>{g.name}</b><small>{[g.detail,g.state].filter(Boolean).join(' · ')}</small></span><ChevronRight aria-hidden size={17}/></button>)}
 </div>
}
