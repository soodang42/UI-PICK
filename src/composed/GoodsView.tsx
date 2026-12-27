import {useState} from 'react'
import {ChevronRight,Heart,Plus,ShoppingBag} from 'lucide-react'
import {Thumb,Title,costOf,linesOf,putInBag,read,useBag,useShared,type Props} from './PartView'
import {goodsPictures} from './ShopArt'

// Hearts are shared: what is liked on the home is on the page of liked goods.
export function useLikes(session:string):[(i:number)=>boolean,(i:number)=>void]{
 const [mask,set]=useShared(session,'likes',0)
 return [i=>!!(mask>>i&1),i=>set(mask^1<<i)]
}
const picturesOf=({items,part}:Props)=>goodsPictures(read(items).map(r=>r.name),part.fields?.[0])
function Wares({only,...props}:Props&{only:number[]}){
 const {items,session,detail}=props,rows=read(items),art=picturesOf(props),[liked,like]=useLikes(session),[,pick]=useShared(session,'row')
 return <div className="pt-wares">{only.map(i=>{const r=rows[i],sum=r.detail.split(' · ').find(d=>/\d원/.test(d)),rest=[...r.detail.split(' · ').filter(d=>d!==sum),r.state].filter(Boolean).join(' · ')
  return <div key={i}><button type="button" aria-label={r.name+' 자세히 보기'} onClick={()=>{pick(i);detail?.()}}><Thumb art={art} i={i} name={r.name}/><span><b>{r.name}</b>{rest&&<small>{rest}</small>}<strong data-long={(sum||'').length>10||undefined}>{sum}</strong></span></button>
   <button type="button" className="pt-like" aria-label={r.name+' 찜'} aria-pressed={liked(i)} onClick={()=>like(i)}><Heart aria-hidden size={19} fill={liked(i)?'currentColor':'none'}/></button></div>})}</div>
}
export function Goods(props:Props){
 const rows=read(props.items),[group,filter]=useState(''),groups=[...new Set(rows.map(r=>r.state).filter(Boolean))],now=groups.includes(group)?group:'',only=rows.flatMap((r,i)=>!now||r.state===now?[i]:[])
 return <div><Title small side={only.length+'개'}>{props.label}</Title>{groups.length>1&&<div className="pt-chips" role="group" aria-label="나누어 보기">{['',...groups].map(g=><button type="button" key={g} aria-pressed={g===now} onClick={()=>filter(g)}>{g||'전체'}</button>)}</div>}<Wares {...props} only={only}/></div>
}
export function Wish(props:Props){
 const rows=read(props.items),[liked]=useLikes(props.session),all=rows.map((_,i)=>i),mine=all.filter(liked),rest=all.filter(i=>!liked(i))
 return <div><Title side={mine.length?mine.length+'개':undefined}>{props.label}</Title>{mine.length?<Wares {...props} only={mine}/>:<div className="pt-empty" role="status"><Heart aria-hidden size={30}/><b>아직 찜한 상품이 없어요</b><p>하트를 누르면 여기에 모여요.</p></div>}
  {rest.length>0&&<div className="pt-ideas"><Title small>이런 상품은 어때요?</Title><Wares {...props} only={rest}/></div>}</div>
}
// What is not in the cart yet can be added without leaving it.
export function AddMore(props:Props&{shown:number[]}){
 const rows=read(props.items),art=picturesOf(props),bag=useBag(props.session),rest=rows.map((_,i)=>i).filter(i=>!props.shown.includes(i))
 if(!rest.length)return null
 return <div className="pt-ideas"><Title small>{linesOf(rows,bag).length?'함께 담아 보세요':'이런 건 어때요?'}</Title><div className="pt-adds">{rest.slice(0,3).map(i=><button type="button" key={i} aria-label={rows[i].name+' 담기'} onClick={()=>putInBag(props.session,i)}><Thumb art={art} i={i} name={rows[i].name}/><b>{rows[i].name}</b><small>{costOf(rows[i]).n.toLocaleString('ko-KR')}원</small><i aria-hidden><Plus size={15}/></i></button>)}</div></div>
}
// The product a buyer and a seller are talking about.
export function Deal(props:Props&{lines:string[]}){
 const rows=read(props.lines),[at]=useShared(props.session,'row'),i=at<rows.length?at:0,r=rows[i],art=goodsPictures(rows.map(x=>x.name),undefined)
 if(!r)return null
 return <button type="button" className="pt-deal" aria-label={r.name+' 상품 보기'} onClick={props.detail}><Thumb art={art} i={i} name={r.name}/><span><b>{r.name}</b><strong>{r.detail.split(' · ').find(d=>/\d원/.test(d))}</strong></span>{props.detail?<ChevronRight aria-hidden size={18}/>:<ShoppingBag aria-hidden size={18}/>}</button>
}
