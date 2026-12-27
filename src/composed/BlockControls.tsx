import {IconPicker} from './IconPicker'
import {photoNames,type Plane} from './CanvasModel'
import {Photo as Plate} from './PhotoPlate'
import {iconNames} from './CraftGlyph'
import {propertyLocked} from '../edits/locks'
import {tree} from './FreeLayout'
import {surface} from './Relief'
import {useState} from 'react'
import {Columns2,Plus,RectangleHorizontal,X} from 'lucide-react'
import type {El} from '../types'
import {generated,looks,buttons,buttonLooks,type Look,type Block,type Kind} from './schema'
import {shopForms,type ShopForm} from './goods'
import {partViews,viewsFor,type PartView} from './blend'
import {formsFor,shapeOf,drawnAs,type HomeForm} from './homeForms'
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
function PhotoPicker({plane,update}:{plane:Plane;update:(p:Plane)=>void}){
 const shade=plane.shade??[0,0]
 // Keep a single undo choice for the lifetime of this layer's picker. Stock
 // photos never carry the artwork bytes into a saved project.
 const [original,remember]=useState<Pick<Plane,'artwork'|'photo'|'shade'|'technique'|'manualShade'>>()
 function replace(photo?:string){
  const {photo:prev,shade:prevShade,artwork,technique,manualShade,...rest}=plane
  if(artwork)remember({artwork,technique,photo:prev,shade:prevShade,manualShade})
  update(photo?{...rest,photo,shade,manualShade:true}:rest)
 }
 return <details className="plate-picker">
  <summary>{plane.photo?'사진 교체 · 밝기':'이미지로 바꾸기'}</summary>
  {plane.photo&&<>
    <div className="plate-preview"><Plate id={plane.photo} shade={shade} artwork={plane.artwork}/></div>
    {['위쪽 어둡게','아래쪽 어둡게'].map((label,i)=><label key={i}>
     <span>{label} · {shade[i]}%</span>
     <input type="range" aria-label={label} min={0} max={100} value={shade[i]} onChange={e=>{
      const n=e.currentTarget.valueAsNumber
      update({...plane,manualShade:true,shade:i?[shade[0],n]:[n,shade[1]]})
     }}/>
    </label>)}
    <button type="button" onClick={()=>replace()}>{plane.paths.length?'그림으로 복원':'사진 빼기'}</button>
  </>}
  {original&&!plane.artwork&&<button type="button" onClick={()=>update({...plane,...original})}>처음 만든 이미지로 복원</button>}
  {Object.entries(photoNames).map(([group,labels])=><div key={group} className="plate-list">
   {labels.map((label,i)=>{
    const id=group+(i+1)
    return <button key={id} type="button" title={label} aria-label={label} aria-pressed={plane.photo===id}
     onClick={()=>replace(id)}><Plate id={id}/></button>
   })}
  </div>)}
 </details>
}
export function BlockControls({el,change,web}:Props){
 const block=generated(el)
 if(!block)return null
 const {kind,items,span}=block
 const set=(patch:Partial<Block>,reason='구성 내용 수정')=>change({...el,label:patch.label??el.label,
  block:{...block,label:el.label,...patch}},reason)
 if(block.plane){
  const plane=block.plane,style=el.style||{}
  const pinned=!!el.locked||Object.values(el.locks||{}).some(Boolean)
  const put=(patch:El['style'])=>change({...el,style:{...style,...patch}},'레이어 꾸미기')
  const pigments=plane.paths.flatMap((path,i)=>path.split('|').slice(0,2).flatMap((paint,j)=>
   paint==='none'?[]:paint.split(':').map((value,n)=>({i,j,n,value}))))
  const tint=(i:number,j:number,n:number,value:string)=>{
   const paths=plane.paths.slice()
   const parts=paths[i].split('|'),paint=parts[j].split(':')
   paint[n]=value;parts[j]=paint.join(':');paths[i]=parts.join('|')
   set({plane:{...plane,paths}},'그림 색상 변경')
  }
  const numeric=(key:'x'|'y'|'width'|'boxH'|'size'|'weight',label:string,base:number,min:number,max:number)=>
   <label>{label}<Entry label={'레이어 '+label} value={String(style[key]??base)} minNumber={min} maxNumber={max}
     update={raw=>put({[key]:key==='boxH'&&!+raw?undefined:+raw})}/></label>
  const icon=style.icon??plane.icon
  return <div className="co-ctrl co-plane-ctrl">
   <label>{plane.size?'표시할 문구':'레이어 이름'}<Entry value={el.label} label={web?'UI 문구':'요소 문구'} max={64}
    update={label=>pinned?change({...el,label},'문구 입력'):set({label},'문구 입력')}/></label>
   {!pinned&&!plane.size&&!icon&&Math.min(plane.w,plane.h)>=18&&<PhotoPicker key={el.id} plane={plane} update={plane=>set({plane},'사진 디자인 수정')}/>}
   {!propertyLocked(el,'icon')&&<label>아이콘<select aria-label="레이어 아이콘" value={icon}
     onChange={e=>put({icon:e.target.value})}><option value="">없음</option>
     {Object.entries(iconNames).map(([name,ko])=><option key={name} value={name}>{ko}</option>)}</select></label>}
   {web&&<>
    <div className="co-plane-grid">
     {numeric('x','좌우 이동',0,-360,360)}{numeric('y','상하 이동',0,-900,1800)}
     {numeric('width','너비 (%)',100,10,400)}{numeric('boxH','높이 (0은 자동)',0,0,1800)}
     {!!plane.size&&<>{numeric('size','글자 크기',plane.size,9,96)}{numeric('weight','굵기',plane.weight,300,950)}</>}
    </div>
    <div className="co-plane-colors">
     <label>배경색<input type="color" aria-label="레이어 배경색" value={style.bg||(plane.fill==='none'?'#ffffff':plane.fill)} onChange={e=>put({bg:e.target.value})}/></label>
     <label>글자색<input type="color" aria-label="레이어 글자색" value={style.color||plane.color} onChange={e=>put({color:e.target.value})}/></label>
     <button type="button" onClick={()=>put({color:undefined,bg:undefined})}>색상 초기화</button>
    </div>
   </>}
   {(pigments.length>0||plane.end!=='none'||plane.stroke!=='none')&&<details>
    <summary>그림과 테두리 색상</summary>
    {pinned?<small>잠금을 해제하면 원본 그림을 수정할 수 있어요.</small>:
     <div className="co-plane-colors">
      {plane.end!=='none'&&<label>끝색<input type="color" aria-label="배경 끝색" value={plane.end} onChange={e=>set({plane:{...plane,end:e.target.value}})}/></label>}
      {plane.stroke!=='none'&&<label>테두리<input type="color" aria-label="테두리 색상" value={plane.stroke} onChange={e=>set({plane:{...plane,stroke:e.target.value}})}/></label>}
      {pigments.map(({i,j,n,value})=>{
       const name=(i+1)+'번 '+(j?'선':'채움')+(n?' 끝색':'')
       return <input key={[i,j,n].join('-')} aria-label={name} title={name} type="color" value={value} onChange={e=>tint(i,j,n,e.target.value)}/>
      })}
     </div>}
   </details>}
  </div>
 }
 // A liked home shows rows, whichever tool it stands for.
 const shelf=block.part?.view==='browse'
 const participant=!shelf&&(kind==='camera'||kind==='people')
 const names=participant||!shelf&&kind==='invite'
 const timer=!shelf&&kind==='timer'
 const canSplit=web||['button','text','photo'].includes(kind)
 const paired=shelf||['people','chat','stats','chart','progress','cards','list','checklist','vote','choice','search'].includes(kind)
 const rows=participant?items.filter(s=>s!=='나'):items
 const max=timer?3:!shelf&&kind==='counter'||!shelf&&kind==='field'&&!/^(?:people|send)$/.test(block.part?.view||'')?1:6
 const label=block.shop?'상품':shelf?itemNames[kind==='cards'?'cards':'list']:itemNames[kind]
 const editRows=(rows:string[])=>set({items:participant&&!rows.length?['나']:rows})
 const edit=(index:number,value:string)=>editRows(rows.map((s,j)=>index===j?value:s))
 function add(){
  const next=timer?[25,50,5,10,15,30].find(n=>!rows.some(s=>Number.parseInt(s,10)===n))!.toString():
    shelf?'새 항목 '+(rows.length+1):kind==='counter'?'0':names?'친구 '+(rows.length+1):kind==='field'?'여기에 입력해 주세요':
    kind==='chat'?'친구|안녕하세요!':kind==='chart'||kind==='progress'?'새 항목|50%':'새 항목 '+(rows.length+1)
  editRows([...rows,next])
 }
 return <div className="co-ctrl">
   <label>표시할 문구<Entry value={el.label} label={web?'UI 문구':'요소 문구'} max={64} update={label=>set({label},'문구 입력')}/></label>
   {block.panel&&<>
    {(['eyebrow','detail','action'] as const).map(k=><label key={k}>{{eyebrow:'분류 문구',detail:'설명',action:'동작 문구'}[k]}
     <input value={block.panel![k]} maxLength={k==='detail'?100:40} onChange={e=>set({panel:{...block.panel!,[k]:e.target.value}})}/></label>)}
    {!block.panel.art.length&&!['stat','headline','section'].includes(block.panel.role)&&
      <IconPicker label="요소 아이콘" hint={el.label} base={block.panel.role==='search'?'search':block.panel.icon}
       value={block.panel.customIcon} choose={customIcon=>set({panel:{...block.panel!,customIcon}},'요소 아이콘 변경')}/>}
    <label>카드 배경<select value={block.panel.tone} onChange={e=>set({panel:{...block.panel!,tone:e.target.value}})}>
     {Object.entries({paper:'기본',tint:'연한 강조색',solid:'강조색',ink:'진한 글자색',clean:'투명'}).map(([key,t])=><option value={key} key={key}>{t}</option>)}
    </select></label>
   </>}
   {kind==='button'&&!block.panel&&<label>버튼 모양<select value={block.look||''} onChange={e=>set({look:e.target.value as Look||undefined},'버튼 모양 변경')}>
    <option value="">자동</option>{Object.entries(buttonLooks).map(([key,name])=><option key={key} value={key}>{buttons[name]}</option>)}
   </select></label>}
   {block.shop&&<label>상품 배치<select value={block.shop.form} onChange={e=>set({shop:{...block.shop!,form:e.target.value as ShopForm}},'상품 배치 변경')}>
    {Object.entries(shopForms).map(([key,name])=><option key={key} value={key}>{name}</option>)}
   </select></label>}
   {block.part&&viewsFor(kind).length>1&&(!shelf||viewsFor(kind).includes('browse'))&&<label>보여 주는 방식<select value={block.part.view} onChange={e=>set({part:{...block.part!,view:e.target.value as PartView,...(block.part!.form?{form:e.target.value==='browse'?block.part!.form:undefined}:{})}},'보여 주는 방식 변경')}>
    {viewsFor(kind).filter(key=>key!=='tool'||block.part!.view==='tool').map(key=><option key={key} value={key}>{partViews[key]}</option>)}
   </select></label>}
   {block.part&&formsFor(block.part.view,kind).length>0&&<label>홈 모양<select value={drawnAs(block.part)||''} onChange={e=>set({part:{...block.part!,form:(e.target.value||undefined) as HomeForm|undefined}},'홈 모양 변경')}>
    {!['browse','tool'].includes(block.part.view)&&<option value="">기본 모양</option>}{formsFor(block.part.view,kind).map(key=><option key={key} value={key}>{shapeOf(key).name}</option>)}
   </select></label>}
   {!block.shop&&!block.part&&['timer','hero','cards'].includes(kind)&&<label>그래픽 스타일<select value={block.look||''} onChange={e=>set({look:e.target.value as Look||undefined},'그래픽 변경')}>
    <option value="">자동</option>{Object.entries(looks).map(([key,name])=><option key={key} value={key}>{name}</option>)}
   </select></label>}
   {kind==='illustration'&&<details open><summary>일러스트 색상</summary>
    {items.map((line,i)=>line.split('|').slice(0,2).map((c,j)=>!c.startsWith('#')?null:<input key={i+'-'+j} type="color" aria-label={(i+1)+'번 '+(j?'선':'채움')} value={c} onChange={e=>{
     const parts=line.split('|');parts[j]=e.target.value;edit(i,parts.join('|'))
    }}/>))}
   </details>}
   {kind==='layout'&&<details open><summary>화면 안의 문구와 색상</summary>{items.map((line,i)=>{
    const [level,type,title,attrs]=line.split('|')
    const replace=(text:string,style:string)=>edit(i,[level,type,text.replaceAll('|',' '),style].join('|'))
    const swatches=Array.from(attrs.matchAll(/(?:^| )(bg|fg|fill|end|stroke|active)=(#[a-f0-9]{6})/gi))
    const scene=type==='stage'?tree(items.slice(i).map(s=>String(Math.max(0,+s[0]-Number(level)))+s.slice(1)))[0]:undefined
    const canProject=scene&&surface(scene.children,scene.attrs.get('bg')||'#ffffff')
    const symbol=type==='icon'&&line.replace(/(?:^| )glyph=\w+/g,'').length<=202
    return title||swatches.length||canProject||symbol?<div key={i} className="co-ctrl-item">
     {symbol&&<IconPicker label={'화면 아이콘 '+(i+1)} base={attrs.match(/(?:^| )value=(\w+)/)?.[1]||'star'}
      hint={title} value={attrs.match(/(?:^| )glyph=(\w+)/)?.[1]}
      choose={choice=>replace(title,(attrs.replace(/(?:^| )glyph=\w+/g,'')+(choice?' glyph='+choice:'')).trim())}/>}
     {title&&<Entry value={title} max={Math.max(1,(type==='mark'?600:220)-line.length+title.length)} label={'세부 문구 '+(i+1)} update={s=>replace(s,attrs)}/>}
     {['save','set','reset'].includes(type)&&<select aria-label={'버튼 모양 '+(i+1)} value={attrs.match(/(?:^| )form=(\w+)/)?.[1]||''} onChange={e=>{
      const next=(attrs.replace(/(?:^|\s)form=\S+/g,'')+(e.target.value?' form='+e.target.value:'')).trim()
      if(next.length+line.length-attrs.length<=220)replace(title,next)
     }}>
      <option value="">자동</option>{Object.entries(buttons).filter(([k])=>k!=='arrow').map(([k,s])=><option key={k} value={k}>{s}</option>)}
     </select>}
     {canProject&&<select aria-label={'그래픽 표현 '+(i+1)} value={scene.attrs.get('finish')||''} onChange={e=>{
      const next=attrs.replace(/(?:^|\s)finish=\S+/g,'').trim()+(e.target.value?' finish='+e.target.value:'')
      if(next.length+line.length-attrs.length<=220)replace(title,next)
     }}>
      <option value="">자동 표현</option><option value="relief">곡면</option><option value="flat">원본 선</option>
      <option value="polar">원형 등고선</option><option value="depth">입체 레이어</option><option value="disc">원형 프레임</option>
     </select>}
     {swatches.map(([,field,hex],j)=><input key={j} aria-label={({'bg':'세부 배경색','fg':'글자색','fill':'채움색','end':'끝 색','stroke':'선 색','active':'선택 색'}[field]||field)+' '+(i+1)} type="color" value={hex} onChange={e=>replace(title,attrs.replace(field+'='+hex,field+'='+e.target.value))}/>)}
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
