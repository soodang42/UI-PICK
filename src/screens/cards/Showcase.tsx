import {useCardParts} from './useCardParts'
import {readPart} from './partNames'
import {useRef} from 'react'
import type {CSSProperties} from 'react'
import {ArrowUpRight,Check,ChevronLeft,ChevronRight,Heart,Sparkle,Star} from 'lucide-react'
import {photos,photoNames,useCards} from '../photos'
import type {BlockProps} from '../shared'
import './showcase.css'

export const showcaseOptions=[
  {key:'poster',label:'커버 포스터',reason:'사진 한 장을 크게 보여 주고 싶을 때',pro:'인물과 앨범 이름이 첫눈에 들어와요.',con:'다른 멤버를 보려면 한 장씩 넘겨야 해요.'},
  {key:'stack',label:'홀로그램 스택',reason:'실물 포토카드를 한 장씩 꺼내 보듯',pro:'겹친 카드와 반짝이는 테두리가 소장하는 재미를 줘요.',con:'뒤쪽 카드의 표정은 앞에 꺼내야 보여요.'},
  {key:'grid',label:'컬렉션 그리드',reason:'원하는 멤버를 한 번에 찾고 싶을 때',pro:'여섯 장을 비교하고 원하는 사진을 바로 고를 수 있어요.',con:'표정과 사진 상태는 상세 화면에서 더 잘 보여요.'},
  {key:'carousel',label:'가로 캐러셀',reason:'앞뒤 사진을 비교하면서 넘길 때',pro:'가운데 사진에 집중하면서 옆 카드도 미리 볼 수 있어요.',con:'양쪽 사진의 일부가 잘려 보여요.'},
  {key:'ticket',label:'콘서트 티켓',reason:'공연 기념품 같은 특별한 한 장',pro:'시리즈와 멤버, 카드 번호를 따로 구분해 읽기 쉬워요.',con:'티켓 정보가 차지하는 만큼 사진 면적이 줄어요.'},
  {key:'film',label:'필름 스트립',reason:'사진과 나머지 후보를 함께 볼 때',pro:'큰 사진 옆에서 다른 멤버를 바로 골라 볼 수 있어요.',con:'작은 미리보기는 세밀한 차이를 비교하기 어려워요.'}
]

const tone=['#9ad9ff','#ffbb9d','#c9aaef','#89d9bc','#f5adc6','#95a7e7']
const two=(n:number)=>String(n+1).padStart(2,'0')

export function Showcase({p,el,live,go,info,parts}:BlockProps){
  const {index,select,hearted,heart}=useCards(p)
  const start=useRef<{x:number;y:number}|null>(null)
  const lastSwipe=useRef(0)
  const key=el.type.slice('app-cards-'.length),s=el.style||{}
  const edit=useCardParts(el,parts)
  const part=edit.bind
  const text=(name:string,base:string)=>readPart(el,name).text||base
  const count=photos.length,num=(delta:number)=>(index+delta+count)%count
  const name=photoNames[index],saved=hearted.includes(index)
  const open=()=>{if(live)go(el.target||'app-carddetail')}
  const change=(i:number)=>{if(live)select(i)}
  const photo=(i:number,cls='')=><img className={cls} src={photos[i]} draggable={false} alt={photoNames[i]+' 포토카드'}/>
  const fav=<button {...part('heart')} className="pcs-fav" type="button" aria-pressed={saved} aria-label={name+' 카드 찜'} onClick={()=>{
    if(!live)return
    heart(index)
    info(name+(saved?' 카드를 찜에서 뺐어요.':' 카드를 찜했어요.'))
  }}><Heart size={18} strokeWidth={2} fill={saved?'currentColor':'none'}/></button>
  const status=<span {...part('status')} className="pcs-status"><i/>{text('status','교환 가능')}</span>
  const heading=<b {...part('title')} className="pcs-title">{text('title',el.label)}</b>
  const counter=<span {...part('counter')} className="pcs-count">{two(index)} <i/> {String(count).padStart(2,'0')}</span>
  const prev=<button type="button" {...part('prev')} className="pcs-prev" aria-label="이전 포토카드" onClick={()=>change(num(-1))}><ChevronLeft size={17}/></button>
  const next=<button type="button" {...part('next')} className="pcs-next" aria-label="다음 포토카드" onClick={()=>change(num(1))}><ChevronRight size={17}/></button>
  const dots=<div {...part('dots')} className="pcs-dots">{photos.map((_,i)=><button key={i} type="button" aria-label={photoNames[i]+' 카드 보기'} aria-pressed={index===i} onClick={()=>change(i)}><span/></button>)}</div>
  const side=(delta:number)=>{
    const i=num(delta)
    return <button key={i} type="button" className={delta===1?'pcs-right':'pcs-left'} aria-label={photoNames[i]+' 카드 보기'} onClick={()=>change(i)}>{photo(i)}</button>
  }
  const thumbs=<div className="pcs-thumbs">{photos.map((_,i)=><button key={i} aria-label={photoNames[i]+' 카드 선택'} type="button"
     aria-pressed={index===i} onClick={()=>index===i?open():change(i)}>
      {photo(i)}{key==='grid'&&<><span>{photoNames[i]}</span>{index===i?<Check size={13} strokeWidth={3}/>:hearted.includes(i)?<Heart size={12} fill="currentColor"/>:null}</>}
    </button>)}</div>
  const member=<span className="pcs-member"><strong {...part('name')}>{name}</strong>{status}</span>
  const detail=<button {...part('detail')} className="pcs-open" aria-label={name+' 포토카드 상세 보기'} type="button" onClick={open}>상세 보기 <ArrowUpRight size={14}/></button>
  const label=name+' '+text('title',el.label)+' 상세 보기'
  const body=key==='stack'?<>
    <div className="pcs-stage">
      <Sparkle size={25} className="pcs-spark" fill="currentColor"/>
      <Star size={13} className="pcs-star" fill="currentColor"/>
      {side(-1)}{side(1)}
      <button key={index} className="pcs-main" aria-label={label} type="button" onClick={open}>{photo(index)}<span>✦ {two(index)} / 06</span></button>
      {prev}{next}{fav}
    </div>
    <div className="pcs-foot"><div>{heading}{member}</div>{detail}</div>
  </>:key==='grid'?<>
    <div className="pcs-bar">{heading}{counter}</div>
    {thumbs}
    <div className="pcs-foot">{member}{fav}{detail}</div>
  </>:key==='carousel'?<>
    <div className="pcs-bar">{heading}{counter}</div>
    <div className="pcs-stage">
      {side(-1)}{side(1)}
      <button key={index} type="button" aria-label={label} className="pcs-main" onClick={open}>{photo(index)}{member}<ArrowUpRight size={19}/></button>
      {fav}{prev}{next}
    </div>
    {dots}
  </>:key==='ticket'?<>
    <div className="pcs-pass">
      <button className="pcs-main" type="button" aria-label={label} onClick={open}>{photo(index)}
        <span {...part('edition')} className="pcs-print"><Sparkle size={12} fill="currentColor"/> {text('edition','FAN PASS')}</span>{heading}</button>
      <div className="pcs-stub">{fav}<i/><span>NO. {two(index)}</span></div>
      <div className="pcs-cut">{member}{detail}</div>
    </div>
    <div className="pcs-controls">{prev}{dots}{next}</div>
  </>:key==='film'?<>
    <div className="pcs-bar">{heading}{counter}</div>
    <div className="pcs-strip">
      <button key={index} className="pcs-main" type="button" aria-label={label} onClick={open}>{photo(index)}<span>FRAME {two(index)}</span></button>
      {thumbs}{fav}
    </div>
    <div className="pcs-foot">{member}{detail}</div>
  </>:<>
    <div className="pcs-cover">
      <button type="button" className="pcs-main" aria-label={label} onClick={open}>{photo(index)}
        <span {...part('edition')} className="pcs-edition"><Sparkle size={11} fill="currentColor"/> {text('edition','PHOTO CARD')}</span>
        <span className="pcs-copy">{heading}{member}</span>
        <span {...part('arrow')} className="pcs-arrow"><ArrowUpRight size={23}/></span>
      </button>
      {fav}
    </div>
    <div className="pcs-controls">{prev}{dots}{next}</div>
  </>
  return <div className={'pcs pcs-'+key} ref={edit.root} inert={!live&&!parts} data-parts={!!parts} data-selected={index} onPointerDownCapture={edit.start} style={{
    '--pcs-tone':tone[index],'--pcs-radius':s.radius==null?undefined:s.radius+'px','--pcs-size':s.size?s.size+'px':undefined,
    '--pcs-weight':s.weight,'--pcs-color':s.color,'--pcs-bg':s.bg,'--pcs-track':s.tracking==null?undefined:s.tracking+'px',
    fontFamily:s.font,color:s.color,background:s.bg,padding:s.pad,borderRadius:s.radius,minHeight:s.height,
    boxShadow:s.shadow?'0 8px 20px #14131d25':undefined,textAlign:s.align
  } as CSSProperties}
    onPointerDown={e=>{if(live)start.current={x:e.clientX,y:e.clientY}}}
    onPointerCancel={()=>{start.current=null}}
    onPointerUp={e=>{
      const from=start.current
      start.current=null
      if(!from)return
      const dx=e.clientX-from.x
      if(Math.abs(dx)>30&&Math.abs(dx)>Math.abs(e.clientY-from.y)){
        lastSwipe.current=Date.now()
        change(num(dx<0?1:-1))
      }
    }}
    onClickCapture={e=>{if(parts){e.preventDefault();e.stopPropagation();return}if(e.detail&&Date.now()-lastSwipe.current<250){e.stopPropagation();e.preventDefault()}}}>
    {body}{edit.frame}
  </div>
}
