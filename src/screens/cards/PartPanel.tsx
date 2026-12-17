import {ArrowLeft,ArrowUpRight,ChevronLeft,ChevronRight,Heart,Type,Dot,Ellipsis,Tag,UserRound,Hash,RotateCcw,Move,Scan} from 'lucide-react'
import {cardLayers,designKey,readPart,partNames} from './partNames'
import type {PartEditor} from './partNames'
import type {El,CardPartStyle} from '../../types'
import {NumberBox,Color} from '../../Inspector'
import type {LucideIcon} from 'lucide-react'

const icons:Record<string,LucideIcon>={title:Type,heart:Heart,edition:Tag,name:UserRound,status:Dot,arrow:ArrowUpRight,detail:ArrowUpRight,prev:ChevronLeft,dots:Ellipsis,next:ChevronRight,counter:Hash}
export function PartPanel({el,editor,label}:{el:El;editor:PartEditor;label:string}){
 const key=designKey(el),name=editor.active
 const s=readPart(el,name)
 const apply=(patch:CardPartStyle,reason:string)=>editor.change(name,{...s,...patch},reason)
 const copy=name==='title'?el.label:name==='edition'?(key==='poster'?'PHOTO CARD':'FAN PASS'):name==='status'?'교환 가능':undefined
 const ink=['poster','film'].includes(key)||name==='heart'?'#ffffff':'#17203a'
 return <div className="ins-element part-panel">
  {name&&<div className="ins-title"><button className="part-back" onClick={()=>editor.select('')}><ArrowLeft size={15}/>{label} 전체</button><strong>{partNames[name]}</strong></div>}
  <section className="part-select">
   <div className="ins-heading"><b>카드 안쪽 편집</b>{!name?<span>직접 눌러 선택</span>:<button className="ed-plain" onClick={()=>editor.change(name,{},'초기화')}><RotateCcw size={12}/>선택 부분 초기화</button>}</div>
   <div className="part-list">{cardLayers[key].map(id=>{
    const Icon=icons[id]
    return <button key={id} aria-pressed={name===id} data-pick={id} data-tweaked={!!el.parts?.[key+'.'+id]} onClick={()=>editor.select(name===id?'':id)}><Icon size={13}/>{partNames[id]}</button>
   })}</div>
   {!name&&<p>사진 위 글씨나 하트를 한 번 더 눌러 보세요.</p>}
  </section>
  {name&&<div key={name} className="ins-element">
   <section>
    <div className="ins-heading"><b>위치 조절</b><button className="ed-plain" onClick={()=>apply({x:0,y:0},'원위치')}>원위치 <RotateCcw size={13}/></button></div>
    <div className="ins-matrix">
     <NumberBox name="X" value={s.x||0} min={-1200} max={1200} set={x=>apply({x},'위치 입력')} unit="px"/>
     <NumberBox name="Y" value={s.y||0} min={-1200} max={1200} set={y=>apply({y},'위치 입력')} unit="px"/>
    </div>
    <div className="part-move">{['←','↑','↓','→'].map((arrow,i)=><button key={arrow} title={['왼쪽으로','위로','아래로','오른쪽으로'][i]+' 5px'} onClick={()=>apply({x:(s.x||0)+[-5,0,0,5][i],y:(s.y||0)+[0,-5,5,0][i]},'위치 조절')}>{arrow}</button>)}</div>
    <div className="ins-heading"><b>크기 조절</b><button className="ed-plain" onClick={()=>apply({scale:100},'크기 초기화')}>원래 크기 <RotateCcw size={13}/></button></div>
    <div className="part-size"><input aria-label="부분 배율" type="range" min={30} max={300} value={s.scale||100} onChange={e=>apply({scale:+e.target.value},'크기 입력')}/><NumberBox name="배율" value={s.scale||100} min={30} max={300} unit="%" set={scale=>apply({scale},'크기 입력')}/></div>
    <p>카드 안에 들어오는 범위까지 조절해요. 방향키로 1px, Shift와 함께 10px씩 움직여요.</p>
   </section>
   <section>
    {copy!==undefined&&<label className="ins-line">문구<input className="ins-text" maxLength={48} aria-label="부분 문구" value={s.text??copy} onChange={e=>apply({text:e.target.value},'문구 입력')}/></label>}
    <div className="ins-line"><span>{name==='heart'||name==='arrow'?'아이콘 색상':'색상'}</span>
     <button className="ed-plain" onClick={()=>apply({color:undefined},'색상 초기화')}>기본값</button>
     <Color value={s.color||ink} update={color=>apply({color},'색상 변경')} label="부분 색상"/>
    </div>
   </section>
   <section><button className="btn part-whole" onClick={()=>editor.select('')}><Scan size={14}/>카드 전체 편집으로 돌아가기</button></section>
  </div>}
 </div>
}
