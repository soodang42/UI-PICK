import {useState} from 'react'
import type {CSSProperties} from 'react'
import {Album,ArrowLeft,ArrowLeftRight,ArrowRight,Check,ChevronLeft,ChevronRight,GalleryVerticalEnd,Heart,Hourglass,Image,MessageCircle,Repeat2,Search,Send,Star,X} from 'lucide-react'
import type {BlockProps} from '../shared'
import type {El,Project} from '../../types'
import {uid} from '../../data'
import {photos,photoNames,useCards} from '../photos'
import './trade.css'

export const tradeScenes=[
 {key:'cards',label:'포토카드 탐색',group:'포토카드',icon:GalleryVerticalEnd,desc:'이름으로 찾거나 대표 포토카드를 넘겨 보고 상세 정보로 이동해요.',variants:['에디션','갤러리','팬 다이어리']},
 {key:'carddetail',label:'포토카드 상세',group:'포토카드',icon:Image,desc:'개별 카드를 크게 살펴보고 관심 카드로 저장해요.',variants:['클래식 포토','풀 프레임','폴라로이드']},
 {key:'offer',label:'교환 제안',group:'포토카드',icon:ArrowLeftRight,desc:'받을 카드와 보낼 카드를 나란히 확인하고 교환 방법을 정해요.',variants:['나란히 보기','매거진','카드 스택']},
 {key:'collection',label:'내 앨범',group:'포토카드',icon:Album,desc:'멤버별 컬렉션에서 원하는 카드와 관심 카드를 모아 봐요.',variants:['앨범 그리드','커버 앨범','미니 갤러리']},
 {key:'exchanges',label:'교환 현황',group:'포토카드',icon:Repeat2,desc:'보낸 제안을 확인하고 대화를 시작하거나 제안을 취소해요.',variants:['교환 내역','페어 포스터','진행 단계']}
]
const routes:Record<string,[string,string,string]>={
 cards:['','카드 자세히','app-carddetail'],
 carddetail:['app-cards','교환 제안하기','app-offer'],
 offer:['app-carddetail','제안 보내기','app-exchanges'],
 collection:['app-cards','선택한 카드 보기','app-carddetail'],
 exchanges:['app-cards','채팅 시작하기','app-chat']
}
export function tradeBlocks(_p:Project,kind:string,v:number):El[]{
 const variant=String(v),parts:El[]=[]
 const scene=tradeScenes.find(x=>x.key===kind)
 if(!scene)return []
 const [,label,target]=routes[kind]
 parts.push({id:uid(),type:'app-'+kind+'-'+(kind==='cards'?'head':'body'),label:kind==='cards'?'포토카드':scene.label,action:'demo',variant})
 if(kind==='cards')parts.push({id:uid(),type:'app-cards-poster',label:'Blue Hour',action:'navigate',target:'app-carddetail',variant})
 parts.push({id:uid(),type:'app-'+kind+'-cta',label,action:'navigate',target,variant})
 return parts
}
type Deal={want:number;send:number;method:number;canceled:boolean}
const sent=new Map<string,Deal>(),drafts=new Map<string,Deal>()
const ways=['직거래','일반 우편','준등기']
const hex=['#c5dcff','#ffcfbf','#d9cafa','#c8f0dc','#ffd1e1','#b7bdf4']
const num=(i:number)=>String(i+1).padStart(2,'0')
function Pic({i}:{i:number}){
 return <img draggable={false} alt={photoNames[i]+' 포토카드'} src={photos[i]} style={{backgroundColor:hex[i]}}/>
}
function Pair({want,send}:{want:number;send:number}){
 return <div className="pc-pair">
  {[want,send].map((n,j)=><div key={j}>
   <Pic i={n}/><span><small>{j?'보낼 카드':'받을 카드'}</small><b>{photoNames[n]}</b></span>
  </div>)}
  <i><ArrowLeftRight size={17} strokeWidth={2.4}/></i>
 </div>
}
export function TradeBlock({p,el,go,info}:BlockProps){
 const {index:i,select,hearted,heart}=useCards(p)
 const [,k,part]=el.type.split('-'),v=Number(el.variant)||0
 const [search,show]=useState(false),[q,query]=useState(''),[only,filter]=useState(false)
 const [revision,refresh]=useState(0)
 const [back,label,target]=routes[k]
 const s=el.style||{},cta=part==='cta'
 const draft=drafts.get(p.id)
 const offer:Deal=draft&&draft.want===i?draft:{want:i,send:(i+1)%photos.length,method:0,canceled:false}
 const deal=sent.get(p.id)||offer
 function edit(patch:Partial<Deal>){
  drafts.set(p.id,{...offer,...patch});refresh(revision+1)
 }
 const style={
  '--pc-size':s.size?s.size+'px':undefined,'--pc-weight':s.weight,'--pc-r':s.radius!=null?s.radius+'px':undefined,
  '--p-accent':cta?s.bg:undefined,'--p-contrast':cta?s.color:undefined,'--p-ink':cta?undefined:s.color,
  '--pc-hue':hex[i],background:cta?undefined:s.bg,borderRadius:s.radius,padding:s.pad,fontFamily:s.font,minHeight:s.height,letterSpacing:s.tracking
 } as CSSProperties
 const matches=photoNames.map((_,j)=>j).filter(j=>!only||hearted.includes(j))
 const results=photoNames.map((_,j)=>j).filter(j=>photoNames[j].includes(q.trim())||num(j).includes(q.trim()))
 const toggleHeart=(index:number)=>{
  if(only&&i===index&&hearted.includes(index)){
   const next=hearted.find(n=>n!==index)
   if(next===undefined)filter(false)
   else select(next)
  }
  heart(index)
 }
 const like=(index:number)=><button className="pc-like" aria-pressed={hearted.includes(index)} aria-label={photoNames[index]+' 관심 카드'} onClick={()=>toggleHeart(index)}><Heart size={18} fill={hearted.includes(index)?'currentColor':'none'}/></button>
 const current=photoNames[i]
 const proceed=()=>{
  if(k==='offer'){
   const latest=drafts.get(p.id)
   sent.set(p.id,latest?.want===i?{...latest,canceled:false}:offer)
  }
  go(el.target||target)
 }
 const Action=k==='exchanges'?MessageCircle:k==='offer'?Send:k==='carddetail'?ArrowLeftRight:ArrowRight
 const heading=<div className="pc-nav">
  <button aria-label="이전 화면" onClick={()=>go(back)}><ArrowLeft size={19}/></button>
  <b data-edit-label="label">{el.label}</b>
  {k==='carddetail'?like(i):<button aria-label={k==='exchanges'?'내 앨범':'교환 현황'} onClick={()=>go(k==='exchanges'?'app-collection':'app-exchanges')}>{k==='exchanges'?<Album size={19}/>:<Repeat2 size={19}/>}</button>}
 </div>
 return <div className={'pc pc-'+k+' pc-'+part} data-layout={v} style={style}>
  {cta?<>{k==='cards'&&<button className="pc-album" onClick={()=>go('app-collection')}><Album size={17}/>내 앨범</button>}
   <button data-edit-label="label" className="pc-main" aria-label={el.label||label} onClick={proceed}>{el.label}<Action size={17}/></button>
  </>:k==='cards'?<>
   <div className="pc-bar">
    <div><small>FAN COLLECTION</small><b data-edit-label="label">{el.label}</b></div>
    <button aria-expanded={search} aria-label="포토카드 검색" onClick={()=>{show(!search);query('')}}>{search?<X size={19}/>:<Search size={19}/>}</button>
    <button aria-label="교환 현황" onClick={()=>go('app-exchanges')}><Repeat2 size={20}/></button>
   </div>
   {search&&<div className="pc-search">
    <input aria-label="멤버 이름 또는 카드 번호" value={q} onChange={e=>query(e.target.value)} onKeyDown={e=>{if(e.key==='Escape')show(false);if(e.key==='Enter'&&results.length){select(results[0]);show(false)}}} placeholder="이름 또는 카드 번호 검색" maxLength={16}/>
    <div>{results.map(j=><button key={j} onClick={()=>{select(j);show(false)}}><Pic i={j}/>{photoNames[j]}</button>)}
     {!results.length&&<small>일치하는 카드가 없어요.</small>}</div>
   </div>}
  </>:k==='carddetail'?<>
   {heading}
   <div className="pc-portrait">
    <Pic i={i}/><span>NO. {num(i)}</span>
    <button aria-label="이전 카드" onClick={()=>select((i+photos.length-1)%photos.length)}><ChevronLeft size={18}/></button>
    <button aria-label="다음 카드" onClick={()=>select((i+1)%photos.length)}><ChevronRight size={18}/></button>
   </div>
   <div className="pc-caption"><div><small>Blue Hour · Vol. 01</small><strong>{current}</strong></div><span>교환 가능</span></div>
   <div className="pc-details"><span>앨범 포카</span><i/>보관 상태 A<i/>직거래 · 우편</div>
  </>:k==='offer'?<>
   {heading}
   <Pair {...offer}/>
   <div className="pc-label"><b>내가 보낼 카드</b><small>Blue Hour</small></div>
   <div className="pc-picker">{photoNames.map((name,j)=>j!==i&&<button key={j} aria-pressed={offer.send===j} onClick={()=>edit({send:j})}>
    <Pic i={j}/><span>{name}</span>{offer.send===j&&<i><Check size={12} strokeWidth={3}/></i>}
   </button>)}</div>
   <div className="pc-label"><b>교환 방법</b></div>
   <div className="pc-methods">{ways.map((w,j)=><button key={j} aria-pressed={offer.method===j} onClick={()=>edit({method:j})}>{w}</button>)}</div>
  </>:k==='collection'?<>
   {heading}
   <div className="pc-shelf"><b>Blue Hour</b><small>{matches.length} / {photoNames.length}</small><button aria-pressed={only} onClick={()=>{filter(!only);if(!only&&hearted.length&&!hearted.includes(i))select(hearted[0])}}><Heart size={13} fill={only?'currentColor':'none'}/>관심 {hearted.length}</button></div>
   <div className="pc-grid">
    {matches.map(j=><div key={j} className="pc-cell">
     <button className="pc-thumb" aria-pressed={i===j} onClick={()=>select(j)}><Pic i={j}/><span>{photoNames[j]}<small>{num(j)}</small></span></button>
     {like(j)}
    </div>)}
   </div>
   {!matches.length&&<div className="pc-empty"><Heart size={32}/><b>관심 카드가 비어 있어요.</b><button onClick={()=>filter(false)}>전체 보기</button></div>}
  </>:<>
   {heading}
   <div className="pc-progress">
    <small><Star size={12} fill="currentColor"/> BLUE HOUR</small>
    <strong>{deal.canceled?'제안을 취소했어요':'답변을 기다리고 있어요'}</strong>
    <span>{ways[deal.method]} · {sent.has(p.id)?'시연용 제안':'예시 제안'}</span>
   </div>
   <Pair {...deal}/>
   <div className="pc-track"><b><Check size={13}/>제안</b><i/><b><Hourglass size={13}/>{deal.canceled?'취소':'응답 대기'}</b><i/><span>교환 완료</span></div>
   <button className="pc-cancel" onClick={()=>{sent.set(p.id,{...deal,canceled:!deal.canceled});refresh(revision+1);info(deal.canceled?'제안을 다시 보냈어요.':'제안을 취소했어요.')}}>{deal.canceled?'다시 제안하기':'제안 취소'}</button>
  </>}
 </div>
}
