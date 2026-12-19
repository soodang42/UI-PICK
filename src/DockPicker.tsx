import {ChevronDown,Heart,House,Plus,Search,UserRound} from 'lucide-react'
import type {Project,Commit} from './types'
import {IconPicker} from './composed/IconPicker'
import {CraftGlyph} from './composed/CraftGlyph'
import {visualCraft} from './composed/generate'
import {crafts,type Craft,dockStyles,type Dock} from './composed/schema'
import './dock-picker.css'

const options:Record<Dock,string>={
 classic:'아이콘과 글자',focus:'선택 메뉴 강조',split:'가운데 버튼',island:'떠 있는 메뉴',
 underline:'글자 밑줄',ribbon:'첫 메뉴 분리',stack:'말풍선',segment:'둥근 사각형',orbit:'원형 아이콘'
}

// These are non-interactive thumbnails. The actual app remains usable in the canvas.
function Thumbnail({dock}:{dock:Dock}){
 const spaced=dock==='focus'||dock==='ribbon'
 return <svg aria-hidden="true" viewBox="0 0 106 34" className="dock-picker-sample">
  {dock==='island'&&<rect x="2" y="5" width="102" height="24" rx="12" fill="var(--text)"/>}
  {dock==='focus'&&<rect x="1" y="7" width="36" height="20" rx="10" fill="var(--blue)"/>}
  {dock==='ribbon'&&<>
   <rect x="1" y="6" width="34" height="22" rx="7" fill="var(--blue)"/>
   <rect x="39" y="6" width="66" height="22" rx="7" fill="var(--panel)" stroke="var(--line)"/>
  </>}
  {dock==='segment'&&<>
   <rect x="1" y="5" width="104" height="24" rx="8" fill="var(--line)"/>
   <rect x="3" y="7" width="23" height="20" rx="6" fill="var(--panel)"/>
  </>}
  {dock==='stack'&&<path fill="var(--blue)" d="M6 1h17a4 4 0 0 1 4 4v3a4 4 0 0 1-4 4h-6l-3 3-3-3H6a4 4 0 0 1-4-4V5a4 4 0 0 1 4-4Z"/>}
  {dock==='split'&&<>
   <circle cx="53" cy="14" r="12" fill="var(--blue)"/>
   <Plus x={46} y={7} size={14} color="var(--panel)" strokeWidth={2.6}/>
  </>}
  {[House,Search,Heart,UserRound].map((Icon,i)=>{
   const x=spaced?[12,50,72,94][i]:dock==='split'?[9,29,77,97][i]:14+26*i
   const y=dock==='classic'||dock==='orbit'?13:dock==='stack'?24:dock==='split'?19:17
   const ink=i===0?'var(--blue)':'var(--muted)'
   if(dock==='orbit')return <g key={i}>
    {!i&&<circle cx={x} cy={y} r={11} stroke={ink} fill="none"/>}
    <circle cx={x} cy={y} r={9} fill={i?'var(--line)':ink}/>
    <Icon x={x-5.5} y={y-5.5} size={11} color={i?ink:'var(--panel)'}/>
    <rect x={x-5} y={27} width={10} height={2.5} rx={1.25} fill={ink}/>
   </g>
   if(dock==='underline')return <g key={i} fill={ink}>
    <text textAnchor="middle" x={x} y={19} fontSize={8} fontWeight={i===0?760:550}>{['홈','검색','저장','내 정보'][i]}</text>
    {i===0&&<rect x={4} y={24} width={20} height={2} rx={1}/>}
   </g>
   return <g key={i} color={dock==='island'||(spaced&&!i)?'var(--panel)':ink}>
    <Icon x={x-6} y={y-6} size={12} strokeWidth={i===0?2.4:2}/>
    {dock==='classic'&&<rect x={x-5} y={23} width={10} height={2.5} rx={1} fill="currentColor"/>}
    {i===0&&spaced&&<text x={22} y={20} fontSize={8} fontWeight={730} fill="currentColor">홈</text>}
    {i===0&&dock==='stack'&&<text textAnchor="middle" x={14} y={9} fontSize={7.5} fill="var(--panel)">홈</text>}
   </g>
  })}
 </svg>
}

const familyNames:Record<Craft,string>={line:'가느다란 선',solid:'볼드',duo:'두 가지 톤',cut:'기하학'}
export function CraftPicker({p,commit}:{p:Project;commit:Commit}){
 const composed=p.composed
 if(!composed)return null
 const {design,index}=composed
 const variant=design.variants[index],active=variant?.craft
 if(!variant)return null
 const suggested=visualCraft({...variant,craft:undefined})!
 function change(next?:Craft){
  if(active===next||!composed)return
  const variants=design.variants.map((v,i)=>i===index?{...v,craft:next}:v)
  commit({...p,composed:{...composed,design:{...design,variants}}},'아이콘과 요소 스타일 변경 · '+(next?familyNames[next]:'자동'))
 }
 const menu=composed.outline?.tabs||[]
 const icons=menu.slice(0,3)
 function changeIcon(target:string,name?:string){
  if(!composed)return
  const tabIcons={...variant.tabIcons}
  if(name)tabIcons[target]=name
  else delete tabIcons[target]
  const variants=design.variants.map((v,i)=>i===index?{...v,tabIcons}:v)
  commit({...p,composed:{...composed,design:{...design,variants}}},'메뉴 아이콘 변경 · '+target)
 }
 return <details className="ins-fold craft-picker">
  <summary aria-label="아이콘과 요소">아이콘과 요소<small>{active?familyNames[active]:'자동 · '+familyNames[suggested]}</small><ChevronDown size={15}/></summary>
  <div className="craft-picker-list" role="group" aria-label="아이콘과 요소 스타일">
   <button type="button" className="craft-picker-auto" aria-pressed={!active} onClick={()=>change()}>자동<small>추천 스타일로 돌아가기</small></button>
   {crafts.map(key=><button type="button" key={key} data-craft={key} aria-pressed={active===key} onClick={()=>change(key)}>
    <span>{icons?.length?icons.map(t=><CraftGlyph key={t.target} name={variant.tabIcons?.[t.target]||t.icon} fixed={!!variant.tabIcons?.[t.target]} label={t.label} size={20}/>):['home','chat','bookmark'].map(name=><CraftGlyph key={name} name={name} size={20}/>)}</span>
    {familyNames[key]}</button>)}
  </div>
  {menu.length>=2&&<div className="craft-links" data-craft={active||suggested}>
   <p>{(variant.dock??variant.suggestedDock)==='underline'?'현재 메뉴는 글자만 보여요. 하단 메뉴 모양을 바꾸면 아이콘이 나타나요.':'메뉴별 아이콘 바꾸기'}</p>
   {menu.map(t=><IconPicker key={t.target} label={t.label+' 아이콘'} hint={t.label} base={t.icon}
    value={variant.tabIcons&&Object.hasOwn(variant.tabIcons,t.target)?variant.tabIcons[t.target]:undefined} choose={n=>changeIcon(t.target,n)}/>)}
  </div>}
 </details>
}

export function DockPicker({p,commit}:{p:Project;commit:Commit}){
 const composed=p.composed
 if(!composed||(composed.outline?.tabs?.length??0)<2)return null
 const {design,index}=composed
 const {dock,suggestedDock}=design.variants[index]
 const suggestion=suggestedDock?options[suggestedDock]:undefined
 const auto=suggestion?'자동 · '+suggestion:'자동'
 const choose=(next?:Dock)=>{
  if(next===dock)return
  const variants=design.variants.map((v,i)=>i===index?{...v,dock:next}:v)
  commit({...p,composed:{...composed,design:{...design,variants}}},'하단 메뉴 변경 · '+(next?options[next]:auto))
 }
 return <details className="ins-fold dock-picker">
  <summary aria-label="하단 메뉴">하단 메뉴<small>{dock?options[dock]:auto}</small><ChevronDown size={15}/></summary>
  <div className="dock-picker-list" role="group" aria-label="하단 메뉴 모양">
   <button type="button" className="dock-picker-auto" aria-pressed={!dock} onClick={()=>choose()}>
    자동<small>{suggestion?suggestion+' 추천':'시안에 맞게'}</small>
   </button>
   {dockStyles.map(key=><button type="button" key={key} data-dock={key} aria-pressed={dock===key} onClick={()=>choose(key)}>
    <Thumbnail dock={key}/>{options[key]}
   </button>)}
  </div>
 </details>
}
