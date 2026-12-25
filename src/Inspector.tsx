import {PropertyHeader,type PropertyTab} from './studio/PropertyHeader'
import {menuDefaults} from './screens/social/menuLayers'
import {filterLabels,filterType,renameFilter,summaryType} from './screens/social/inbox'
import {isButton} from './triggers'
import {generated} from './composed/schema'
import {BlockControls} from './composed/BlockControls'
import {PartCompare} from './composed/PartCompare'
import {formOf,formsFor,withForm} from './composed/forms'
import {ConceptPicker} from './concepts/Gallery'
import {DockPicker,CraftPicker} from './DockPicker'
import {AlignLeft,AlignCenter,AlignRight,Lock,Unlock,LayoutGrid} from 'lucide-react'
import {propertyLocked} from './edits/locks'
import {OverlaySettings} from './Overlay'
import {useState,useEffect,useLayoutEffect,useRef,type RefObject} from 'react'
import {Check,ChevronRight,ChevronDown,Plus,Minus,Sparkles,MousePointerClick,Palette,SwatchBook,X,ArrowUpRight,CornerDownRight,Play,Undo2,Sun,Moon,RotateCcw,Paintbrush,PanelTop} from 'lucide-react'
import type {Project,El,Action,Screen,Commit} from './types'
import {palette,styles,setLook,uxName,ratio} from './visual'
import {Switch} from './Home'
import {suited} from './Styles'
import {hues,LayerColors} from './studio/LayerColors'
import EntranceSelect from './studio/EntranceSelect'
import {entranceFor,entranceSpeeds} from './studio/entrance'
import {pattern,Tile,catalog,makeEl} from './Picker'
import {InteractionControls} from './studio/InteractionControls'
import type {Interaction} from './studio/interactions'
import type {Pattern} from './library/catalog'
import {canAct} from './sim/engine'
export type Go=(view:'pick'|'screens'|'plan'|'styles'|'library'|'simulation'|'export'|'compare'|'home'|'projects'|'editor')=>void
type Props={workspace:RefObject<HTMLDivElement|null>;applyStyle:(all:boolean)=>void;replayMotion:()=>void;previewInteraction:(kind:Interaction,style:NonNullable<El['style']>)=>void;hover?:(e?:El)=>void;saveCombo:()=>void;p:Project;el?:El;screen:Screen;screens:Screen[];go:Go;commit:Commit;change:(e:El,reason?:string)=>void;swap:(e?:El)=>void;preview:(it:Pattern)=>void;play:()=>void}
const fonts=['Pretendard','Malgun Gothic','Gungsuh','Batang','Arial','Georgia','monospace']
const fontName=(v:string)=>({Batang:'바탕',Gungsuh:'궁서','Malgun Gothic':'맑은 고딕',monospace:'고정폭'}[v]||v)
const types:Record<string,string>={hero:'대표 카드',button:'버튼',link:'텍스트 링크',title:'제목',status:'상태 카드',times:'시간 선택',field:'입력란',detail:'설명 문구'}
export function typeName(el:El){return generated(el)||el.type.startsWith('app-')?el.label:types[el.type]||pattern(el.type)?.name||el.type}
const actions:Record<Action,string>={request:'신청하기',approve:'승인하기',reject:'거절하기',cancel:'취소하기',navigate:'화면 이동',notify:'안내 띄우기',none:'동작 없음',demo:'요소 자체 동작'}
export {Color,hues} from './studio/LayerColors'
export function NumberBox({name,value,set,min=0,max=100,step=1,unit=''}:{name:string;value:number;set:(v:number)=>void;min?:number;max?:number;step?:number;unit?:string}){
 const [edit,setEdit]=useState<string>()
 return <label className="ed-num"><span>{name}</span><input type="number" aria-label={name} value={edit??value} step={step} min={min} max={max} onFocus={e=>e.target.select()} onBlur={()=>setEdit(undefined)} onKeyDown={e=>{if(e.key==='Enter')e.currentTarget.blur()}} onChange={e=>{setEdit(e.target.value);if(e.target.value!=='')set(Math.min(max,Math.max(min,Number(e.target.value))))}}/>{unit}</label>
}
type Style=NonNullable<El['style']>
const alignments=[['left','왼쪽',AlignLeft],['center','가운데',AlignCenter],['right','오른쪽',AlignRight]] as const
function TextStyleFields({workspace,el,defaults,set}:Pick<Props,'workspace'>&{el:El;defaults:Style;set:(patch:Style,reason:string)=>void}){
 const s=el.style??{}
 const [rendered,read]=useState<Style>({})
 // Variants can set different alignment and type sizes in CSS. Read the selected
 // label without saving the computed values as overrides in the project.
 useLayoutEffect(()=>{
  const layer=workspace.current?.querySelector<HTMLElement>('.ph-el[data-selected=true]')
  const label=layer?.querySelector<HTMLElement>('.pn-content [data-edit-label]')
  if(!label||layer?.dataset.element!==el.id){read({});return}
  const css=getComputedStyle(label)
  const direction=css.display.includes('flex')&&css.flexDirection==='row'&&['center','flex-start','flex-end'].includes(css.justifyContent)
   ?css.justifyContent:css.textAlign
  const align=direction==='center'?'center':direction==='right'||direction==='end'||direction==='flex-end'?'right':'left'
  read({align,size:parseFloat(css.fontSize),weight:Number(css.fontWeight),tracking:Math.round((parseFloat(css.letterSpacing)||0)*100)/100})
 },[workspace,el])
 const summary=el.type===summaryType,filters=el.type===filterType
 const align=s.align??rendered.align??defaults.align??(summary?'left':'center')
 const number=(key:'size'|'weight'|'tracking',name:string,base:number,min:number,max:number,step:number,unit='px')=>{
  const value=s[key]??rendered[key]??defaults[key]??base
  const update=(n:number,action='입력')=>set({[key]:Math.max(min,Math.min(max,Number(n.toFixed(2))))},name+' '+action+' · '+typeName(el))
  return <div className="ins-line ip-type"><span>{name}</span>
   <fieldset className="ip-stepper" aria-label={name+' 조절'} disabled={propertyLocked(el,key)}>
    <button type="button" aria-label={name+' 줄이기'} disabled={value<=min} onClick={()=>update(value-step,'줄이기')}><Minus size={14}/></button>
    <NumberBox name={name} value={value} min={min} max={max} step={key==='tracking'?0.01:1} unit={unit} set={update}/>
    <button type="button" aria-label={name+' 늘리기'} disabled={value>=max} onClick={()=>update(value+step,'늘리기')}><Plus size={14}/></button>
   </fieldset>
  </div>
 }
 return <>
  {number('size','글자 크기',summary?18:filters?12:15,9,52,1)}
  {number('weight','굵기',summary?750:600,100,900,50,'')}
  {number('tracking','자간',0,-3,8,.1)}
  <div className="ins-line ip-type"><span>글자 정렬</span>
   <div className="ip-text-align" role="group" aria-label="글자 정렬">
    {alignments.map(([side,name,Icon])=><button type="button" key={side} disabled={propertyLocked(el,'align')}
     title={'글자 '+name+' 정렬'} aria-label={'글자 '+name+' 정렬'} aria-pressed={align===side}
     onClick={()=>{if(align!==side)set({align:side},'글자 '+name+' 정렬')}}><Icon size={16}/><span>{name}</span></button>)}
   </div>
  </div>
 </>
}
export default function Inspector({p,workspace,applyStyle,replayMotion,previewInteraction,saveCombo,hover,el,screen,screens,change,commit,go,swap,preview,play}:Props){
 const look=palette(p)
 const design=(patch:Partial<Project['design']>,r:string)=>commit({...p,design:{...p.design,...patch}},r)
 const [tab,setTab]=useState<PropertyTab>('꾸미기')
 const [trying,tryForms]=useState(false)
 const requestedMotion=useRef<{motion:string;speed:number}|undefined>(undefined)
 // Wait for the phone to show the chosen effect. Other changes (undo, loading
 // a project or selecting a different layer) should not trigger a preview.
 useLayoutEffect(()=>{
  const requested=requestedMotion.current
  requestedMotion.current=undefined
  if(!requested||!el)return
  const current=entranceFor(p,el)
  if(requested.motion===current.motion&&requested.speed===current.speed)replayMotion()
 })
 const currentPage=styles.findIndex(s=>s.name===p.design.shape)>=12?1:0
 const [page,setPage]=useState(currentPage)
 useEffect(()=>setPage(currentPage),[currentPage,p.design.shape])
 const toggleDark=()=>{
  const theme=styles.find(s=>s.name===p.design.palette),dark=!p.design.dark
  const accent=theme?.lightAccent&&[theme.lightAccent,theme.color].includes(p.design.accent)?(dark?theme.color:theme.lightAccent):p.design.accent
  design({dark,accent,canvas:undefined},'앱 다크 모드 전환')
 }
 if(!el)return <div className="ins-global">
  <div className="ins-title"><b>앱 전체 스타일</b>
   <ConceptPicker p={p} commit={commit} label="다른 시안 보기"/>
  </div>
  <div className="style-scope"><LayoutGrid size={14} aria-hidden="true"/><span>{p.name}의 {screens.length}개 화면에 모두 적용돼요</span></div>
  <section>
   <div className="ins-sets" role="group" aria-label="스타일 모음">{['기본','테마'].map((v,i)=><button key={v} aria-pressed={page===i} onClick={()=>setPage(i)}>{v} <span>12</span>{i!==page&&i===currentPage&&<i title="적용한 스타일"/>}</button>)}</div>
   <div className="ins-themes">{styles.slice(page*12,page*12+12).map((s,i)=><button key={s.name} aria-label={s.name} title={s.ko+' · '+s.desc} aria-pressed={p.design.shape===s.name} onClick={()=>commit(setLook(p,s.name),s.name+' 스타일 적용')}>
    <div className={'ins-art theme-'+(page*12+i)}><strong>Aa</strong><i/><em/></div>
    <span>{s.ko}</span>{s.name===suited(p)&&<small>추천</small>}{p.design.shape===s.name&&<u><Check size={12} strokeWidth={3}/></u>}
   </button>)}</div>
  </section>
  <section>
   <div className="ins-heading"><b>포인트 색상</b><span>{p.design.accent.toUpperCase()}</span></div>
   <div className="ins-hues">{hues.map(h=><button key={h} aria-label={h} style={{background:h}} aria-pressed={h===p.design.accent} onClick={()=>design({accent:h},'전체 색상 변경')}>{h===p.design.accent&&<Check size={15} strokeWidth={3}/>}</button>)}
   <label title="직접 색상 선택"><Plus size={15}/><input type="color" value={look.accent} aria-label="앱 포인트 색상" onChange={e=>design({accent:e.target.value},'전체 색상 변경')}/></label></div>
   {ratio(look.accent,look.bg)<3&&<p className="u-sub">배경과 포인트 색이 비슷해요. <button className="ed-plain" onClick={()=>design({accent:p.design.dark?'#9ebaff':'#254acc'},'포인트 색상 대비 개선')}>대비 높이기</button></p>}
   <details className="ins-fold" open><summary>글꼴과 모서리 · 다크 모드<ChevronDown size={15}/></summary>
   <div className="ins-line"><span>글꼴</span><select value={p.design.font||'Pretendard'} aria-label="전체 글꼴" onChange={e=>design({font:e.target.value},'전체 글꼴 변경')}>{fonts.map(f=><option key={f} value={f}>{fontName(f)}</option>)}</select></div>
   <div className="ins-line"><label htmlFor="all-radius">모서리</label><input type="range" min="0" max="32" id="all-radius" value={look.radius} onChange={e=>design({radius:+e.target.value},'모서리 수치 변경')}/><span className="ins-val">{look.radius} px</span></div>
   <div className="ins-line"><span>앱 다크 모드</span><Switch checked={p.design.dark} label="앱 다크 모드" onChange={toggleDark}/></div>
   </details>
  </section>
  <DockPicker p={p} commit={commit}/>
  <CraftPicker p={p} commit={commit}/>
 </div>
 const custom=generated(el),forms=formsFor(el)
 const s=el.style||{},it=pattern(el.type),demo=!custom&&!!it&&!it.id.startsWith('pro-')&&!el.type.startsWith('app-')
 const set=(patch:El['style'],reason?:string)=>change({...el,style:{...s,...patch}},reason)
 const filters=el.type===filterType
 const defaults=menuDefaults(el,look)
 const trigger=isButton(el)
 const entrance=entranceFor(p,el)
 const canReplay=entrance.duration!==undefined
 const speed=entrance.speed
 // Number the full screen list before hiding destinations unavailable to this role.
 const destinations=tab==='클릭 동작'?screens.map((sc,i)=>({sc,number:String(i+1).padStart(2,'0')}))
  .filter(({sc})=>sc.roles.includes(screen.roles[0])):[]
 if(el.locked)return <div className="ins-element"><div className="ins-title"><b>속성</b></div>
  <section className="ins-locked">
   <Lock size={24}/><b>잠긴 요소예요</b>
   <button className="btn" title="잠금 해제" onClick={()=>change({...el,locked:false},'요소 잠금 해제')}><Unlock size={15}/>잠금 해제</button>
  </section>
 </div>
 return <div className="ins-element">
  <PropertyHeader el={el} change={change} tab={tab} select={setTab} swap={()=>swap()} save={saveCombo} applyStyle={applyStyle}/>
  {tab==='꾸미기'&&
  <section className="ins-quick">
   {forms.length>0&&<div className="pc-forms"><span>날짜 고르는 방식</span>
    <div role="group" aria-label="날짜 고르는 방식">{forms.map(f=><button type="button" key={f.id} aria-pressed={f.id===formOf(el)}
     onClick={()=>{if(f.id!==formOf(el))change(withForm(el,f.id),f.name+'으로 변경')}}>{f.name}</button>)}</div>
    <button type="button" className="btn small" onClick={()=>tryForms(true)}>두 방식 나란히 써 보기</button>
   </div>}
   {trying&&forms.length>0&&<PartCompare p={p} screen={screen} el={el} close={()=>tryForms(false)}
    apply={(next,name)=>{tryForms(false);change(next,name+'으로 변경')}}/>}
   {filters?<div className="ins-tab-labels">
    <div className="ins-line"><span>탭 이름</span>
     <div role="group" aria-label="탭 이름">{filterLabels(el).map((text,i)=>
      <input key={i} aria-label={['첫 번째','두 번째','세 번째'][i]+' 탭 이름'} className="ins-text" value={text} maxLength={80}
       onChange={e=>change(renameFilter(el,i,e.target.value),(i+1)+'번 탭 이름 입력')}/>
     )}</div>
    </div>
    <small>폰에서 탭을 더블클릭해도 이름을 바꿀 수 있어요.</small>
   </div>:custom?<BlockControls key={el.id} el={el} change={change}/>:<div className="ins-line"><span>문구</span><input aria-label="요소 문구" className="ins-text" value={el.parts?.[el.type.slice(10)+'.title']?.text??el.label} maxLength={80} onChange={e=>{
    const key=el.type.slice(10)+'.title',parts={...el.parts}
    if(parts[key]?.text!=null)parts[key]={...parts[key],text:undefined}
    change({...el,label:e.target.value,parts:el.parts?parts:undefined},'문구 입력')
   }}/></div>}
   {demo&&<div className="ins-line"><span>스타일</span><select aria-label="요소 스타일" value={el.variant||p.design.shape} onChange={e=>change({...el,variant:e.target.value},'요소 스타일 교체')}>{styles.map(s=><option key={s.name} value={s.name}>{s.ko}</option>)}</select></div>}
   <LayerColors p={p} items={[el]} commit={([next],why)=>change(next,why)}/>
   <div className="ins-line"><span>글꼴</span><select disabled={propertyLocked(el,'font')} value={s.font||p.design.font||'Pretendard'} aria-label="요소 글꼴" onChange={e=>set({font:e.target.value})}>{fonts.map(f=><option key={f} value={f}>{fontName(f)}</option>)}</select></div>
   <TextStyleFields workspace={workspace} el={el} defaults={defaults} set={set}/>
   <div className="ins-line ip-radius"><span>모서리</span>
    <input aria-label="모서리 조절" type="range" min="0" max="100" value={s.radius??defaults.radius??look.radius} onChange={e=>set({radius:+e.target.value})}/>
    <NumberBox name="모서리" value={s.radius??defaults.radius??look.radius} set={radius=>set({radius})} unit="px"/>
   </div>
   <div className="ins-line"><span>그림자</span><Switch checked={!!s.shadow} label="그림자" onChange={()=>set({shadow:!s.shadow})}/></div>
  </section>}
  {tab==='효과'&&<section className="ins-quick ip-effects">
   <div className="ins-line"><span>등장 효과</span>
    <div className="ip-motion">
     <EntranceSelect value={entrance} disabled={el.locks?.motion} onChange={(motion,selected)=>{
      requestedMotion.current=selected==='없음'?undefined:{motion:selected,speed}
      set({motion})
     }}/>
     {canReplay&&<button type="button" aria-label="등장 효과 다시 보기" title="등장 효과 다시 보기" onClick={replayMotion}><RotateCcw size={14}/><span>다시 보기</span></button>}
    </div>
   </div>
   {canReplay&&<div className="ins-line"><span>속도</span>
    <div className="ip-speed" role="group" aria-label="등장 효과 속도">
     {entranceSpeeds.map(rate=><button key={rate} type="button" aria-label={rate+'배'} aria-pressed={speed===rate}
      title={el.locks?.motion?'등장 효과가 잠겨 있어요':rate+'배 속도'} disabled={el.locks?.motion} onClick={()=>{
       if(rate===speed)return
       requestedMotion.current={motion:entrance.motion,speed:rate}
       change({...el,style:{...s,entrySpeed:rate}},'등장 효과 속도 변경')
      }}>{rate}×</button>)}
    </div>
   </div>}
   <p className="ip-hint">요소가 화면에 처음 나타날 때 재생돼요.</p>
   <InteractionControls el={el} change={change} preview={previewInteraction}/>
  </section>}
  {tab==='클릭 동작'&&<section>
   {trigger&&<OverlaySettings el={el} change={change} play={play}/>}
   <div className="ins-heading"><b>누르면 어떻게 될까요?</b></div>
   <select className="ins-wide" aria-label="클릭 동작" value={el.action} onChange={e=>{
    const action=e.target.value as Action
    const target=action==='navigate'?destinations.find(({sc})=>sc.id!==screen.id)?.sc.id:undefined
    change({...el,action,target},'클릭 동작 변경')
   }}>
    {(Object.keys(actions) as Action[]).filter(a=>canAct(screen.roles[0],a)&&(a!=='demo'||it||el.type.startsWith('app-'))).map(a=><option key={a} value={a}>{actions[a]}</option>)}
   </select>
   {el.action==='navigate'&&<div className="ins-line"><span>이동할 화면</span>
    <select aria-label="이동할 화면" value={el.target||''} onChange={e=>change({...el,target:e.target.value},'연결 변경')}>
     <option value="" disabled>선택</option>
     {destinations.map(({sc,number})=><option key={sc.id} value={sc.id}>{number} {sc.name}</option>)}
    </select>
   </div>}
   {el.action==='cancel'&&<div className="ins-line"><span>확인 방식</span><button className="ed-plain" onClick={()=>go('compare')}>{uxName[p.ux]} 비교<ChevronRight size={14}/></button></div>}
   {!custom&&it&&<button className="ed-plain ins-try" onClick={()=>preview(it)}><MousePointerClick size={15}/>동작 체험 및 설명</button>}
   <button className="btn primary" style={{marginTop:16}} onClick={play}><Play size={15}/>직접 눌러보기</button>
  </section>}
 </div>
}
