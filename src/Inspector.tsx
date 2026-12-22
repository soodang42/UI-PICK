import {measureLayer,renderedLayer} from './studio-metrics'
import {Locks} from './edits/LockControls'
import {isButton} from './triggers'
import {generated} from './composed/schema'
import {BlockControls} from './composed/BlockControls'
import {ConceptPicker} from './concepts/Gallery'
import {DockPicker,CraftPicker} from './DockPicker'
import {ordered} from './screens/flow'
import {propertyLocked} from './edits/locks'
import './studio-inspector.css'
import {Lock,Unlock,AlignLeft,AlignCenter,AlignRight} from 'lucide-react'
import {OverlaySettings} from './Overlay'
import {useState,useEffect,useLayoutEffect} from 'react'
import {ArrowDown,ArrowUp,ArrowLeftRight,Check,ChevronRight,ChevronDown,Copy,Trash2,Plus,Minus,Sparkles,MousePointerClick,Palette,SwatchBook,X,ArrowUpRight,CornerDownRight,Play,Undo2,Sun,Moon,RotateCcw,Paintbrush,PanelTop,Settings2} from 'lucide-react'
import type {Project,El,Action,Screen,Commit} from './types'
import {palette,styles,setLook,uxName} from './visual'
import {Switch} from './Home'
import {suited} from './Styles'
import {extraIcons,contrast,ratio} from './Phone'
import {pattern,Tile,catalog,makeEl} from './Picker'
import {motions,positions} from './library/Demo'
import type {Pattern} from './library/catalog'
import {canAct} from './sim/engine'
export type Go=(view:'pick'|'screens'|'plan'|'styles'|'library'|'simulation'|'export'|'compare'|'home'|'projects'|'editor')=>void
type Props={floating?:boolean;hover?:(e?:El)=>void;saveCombo:()=>void;p:Project;el?:El;screen:Screen;go:Go;commit:Commit;change:(e:El,reason?:string)=>void;clear:()=>void;swap:(e?:El)=>void;remove:()=>void;copy:()=>void;move:(step:number)=>void;preview:(it:Pattern)=>void;play:()=>void}
const fonts=['Pretendard','Malgun Gothic','Gungsuh','Batang','Arial','Georgia','monospace']
const fontName=(v:string)=>({Batang:'바탕',Gungsuh:'궁서','Malgun Gothic':'맑은 고딕',monospace:'고정폭'}[v]||v)
const types:Record<string,string>={hero:'대표 카드',button:'버튼',link:'텍스트 링크',title:'제목',status:'상태 카드',times:'시간 선택',field:'입력란',detail:'설명 문구'}
export function typeName(el:El){return generated(el)||el.type.startsWith('app-')?el.label:types[el.type]||pattern(el.type)?.name||el.type}
const actions:Record<Action,string>={request:'신청하기',approve:'승인하기',reject:'거절하기',cancel:'취소하기',navigate:'화면 이동',notify:'안내 띄우기',none:'동작 없음',demo:'요소 자체 동작'}
export const hues=['#315eff','#8857ec','#e45388','#ff8141','#12a88c','#162237']
export function Color({value,update,label}:{value:string;update:(s:string)=>void;label:string}){
 return <label className="ed-color" title={label}><span style={{background:value}}/>{value.toUpperCase()}<input type="color" aria-label={label} value={value} onChange={e=>update(e.target.value)}/></label>
}
export function NumberBox({name,value,set,min=0,max=100,step=1,unit=''}:{name:string;value:number;set:(v:number)=>void;min?:number;max?:number;step?:number;unit?:string}){
 const [edit,setEdit]=useState<string>()
 return <label className="ed-num"><span>{name}</span><input type="number" aria-label={name} value={edit??value} step={step} min={min} max={max} onFocus={e=>e.target.select()} onBlur={()=>setEdit(undefined)} onKeyDown={e=>{if(e.key==='Enter')e.currentTarget.blur()}} onChange={e=>{setEdit(e.target.value);if(e.target.value!=='')set(Math.min(max,Math.max(min,Number(e.target.value))))}}/>{unit}</label>
}
type Appearance=NonNullable<El['style']>
type NumberKey='size'|'weight'|'tracking'|'radius'

function Measure({label,name=label,value,min,max,step=1,unit='',disabled,set}:{
 label:string;name?:string;value:number;min:number;max:number;step?:number;unit?:string;disabled:boolean;set:(n:number)=>void
}){
 const [draft,write]=useState<string>()
 const change=(n:number)=>{if(Number.isFinite(n))set(Math.min(max,Math.max(min,Number(n.toFixed(2)))))}
 return <div className="ins-line si-field"><span>{label}</span>
  <div className="si-count">
   <button title={label+' 줄이기'} disabled={disabled||value<=min} onClick={()=>change(value-step)}><Minus size={14}/></button>
   <label><input type="number" min={min} max={max} step={step>=1?1:.01} disabled={disabled} aria-label={name} value={draft??value}
    onFocus={e=>e.target.select()} onChange={e=>{write(e.target.value);if(e.target.value!=='')change(e.target.valueAsNumber)}}
    onBlur={()=>write(undefined)} onKeyDown={e=>{if(e.key==='Enter')e.currentTarget.blur()}}/>{unit}</label>
   <button title={label+' 늘리기'} disabled={disabled||value>=max} onClick={()=>change(value+step)}><Plus size={14}/></button>
  </div>
 </div>
}

function useMetrics(el:El|undefined,p:Project){
 const [sample,set]=useState<Appearance>({})
 useLayoutEffect(()=>{
  if(el)set(measureLayer(el,p))
 },[el?.id,el?.type,el?.label,el?.style,p.design,p.device,p.layoutScope])
 return sample
}
function Tone({value,active,background,disabled,set}:{
 value:string;active?:string; background?:boolean;disabled:boolean;set:(color?:string)=>void
}){
 const name=background?'배경색':'글자색'
 return <div className="ins-line si-field"><span>{name}</span>
  <div className="si-swatches" role="group" aria-label={name+' 고르기'}>
   <button className="si-default" title={name+' 기본값으로 복원'} disabled={disabled} aria-pressed={!active} onClick={()=>set()}>기본</button>
   {[...hues,'#ffffff'].map((h,i)=><button key={h} disabled={disabled} aria-label={['파랑','보라','분홍','주황','민트','남색','흰색'][i]+(background?' 배경':' 글자')}
    aria-pressed={h===active?.toLowerCase()} style={{background:h,color:contrast(h)}} onClick={()=>set(h)}>{h===active?.toLowerCase()&&<Check size={13} strokeWidth={3}/>}</button>)}
   <label title={'다른 '+name}><Plus size={14}/><input type="color" aria-label={background?'요소 배경색':name} disabled={disabled}
     value={/^#[0-9a-f]{6}$/i.test(value)?value:'#000000'} onChange={e=>set(e.target.value)}/></label>
  </div>
 </div>
}
function Effects({el,set,play,preview,it,change}:{el:El;change:Props['change'];set:(patch:Appearance)=>void;play:()=>void;preview:(it:Pattern)=>void;it?:Pattern}){
 const s=el.style||{},motion=s.motion||'기본',speed=s.speed||1
 const [epoch,replay]=useState(0)
 const animated=motion!=='기본'&&motion!=='없음'
 const locked=propertyLocked(el,'motion')
 function restart(){
  replay(e=>e+1)
  const layer=renderedLayer(el.id)
  if(!layer||matchMedia('(prefers-reduced-motion: reduce)').matches)return
  for(const a of layer.getAnimations()){
   if('animationName' in a&&String(a.animationName).startsWith('ph')){a.currentTime=0;a.play()}
  }
 }
 return <section className="si-effects">
  <div className="ins-line si-field"><span>등장 효과</span>
   <select value={motion} disabled={locked} aria-label="요소 애니메이션" onChange={e=>set({motion:e.target.value})}>
    {motions.map(m=><option key={m}>{m}</option>)}
   </select>
  </div>
  <div className="ins-line"><span>재생 속도</span><input type="range" aria-label="효과 속도" min={.5} max={2} step={.1}
   disabled={locked||!animated} value={speed} onChange={e=>set({speed:+e.target.value})}/><span className="ins-val">{speed}×</span></div>
  <div className="si-preview">
   <span className="pick-live" key={[motion,speed,epoch].join('-')} data-effect={motion}
    style={{animationDuration:((motion==='바운스'?460:550)/speed)+'ms'}}>{el.label||typeName(el)}</span>
   <button className="btn small" disabled={!animated} onClick={restart}><Play size={13}/>다시 보기</button>
  </div>
  {locked&&<p className="u-sub">애니메이션이 잠겨 있어요.</p>}
  {el.overlay&&<OverlayEffects el={el} play={play} change={change}/>}
  {!generated(el)&&it?.category===0&&<div className="ins-line"><span>팝업 위치</span><select aria-label="팝업 위치" value={el.placement||'기본'} onChange={e=>change({...el,placement:e.target.value})}>{positions.map(l=><option key={l}>{l}</option>)}</select></div>}
  {!generated(el)&&it&&<button className="ed-plain ins-try" onClick={()=>preview(it)}><MousePointerClick size={15}/>동작 체험 및 설명</button>}
 </section>
}
function OverlayEffects({el,change,play}:{el:El;change:Props['change'];play:()=>void}){
 const o=el.overlay!
 const update=(patch:Partial<NonNullable<El['overlay']>>)=>change({...el,overlay:{...o,...patch}},'팝업 효과 변경')
 const locked=propertyLocked(el,'motion')||propertyLocked(el,'action')
 const kinds=['확대','아래','위','왼쪽','오른쪽','페이드']
 const start=o.direction||(o.motion==='페이드'?'페이드':o.type==='bottom-sheet'||o.motion==='슬라이드'?'아래':'확대')
 return <div className="si-overlay">
  <div className="ins-heading"><b>클릭 시 팝업</b><button className="ed-plain" onClick={play}><Play size={14}/>실행하기</button></div>
  {o.type!=='snackbar'&&<div className="ins-line"><span>나타날 때</span><select disabled={locked} aria-label="팝업 등장 효과" value={o.motion==='없음'?'없음':start}
   onChange={e=>update(e.target.value==='없음'?{motion:'없음'}:{motion:'기본',direction:e.target.value})}>{[...kinds,'없음'].map(k=><option key={k}>{k}</option>)}</select></div>}
  {o.motion!=='없음'&&<>
   <div className="ins-line"><span>등장 시간</span><input aria-label="팝업 등장 시간" disabled={locked} type="range" min={50} max={800} step={10}
    value={o.duration??260} onChange={e=>update({duration:+e.target.value})}/><span className="ins-val">{o.duration??260}ms</span></div>
   {o.type!=='snackbar'&&<>
    <div className="ins-line"><span>사라질 때</span><select aria-label="팝업 퇴장 효과" disabled={locked} value={o.exitDirection||start} onChange={e=>update({exitDirection:e.target.value})}>{kinds.map(k=><option key={k}>{k}</option>)}</select></div>
    <div className="ins-line"><span>퇴장 시간</span><input aria-label="팝업 퇴장 시간" disabled={locked} type="range" min={50} max={800} step={10}
      value={o.exitDuration??o.duration??260} onChange={e=>update({exitDuration:+e.target.value})}/><span className="ins-val">{o.exitDuration??o.duration??260}ms</span></div>
   </>}
  </>}
 </div>
}

export default function Inspector({p,floating=false,saveCombo,hover,el,screen,change,commit,go,clear,swap,remove,copy,move,preview,play}:Props){
 const look=palette(p)
 const design=(patch:Partial<Project['design']>,r:string)=>commit({...p,design:{...p.design,...patch}},r)
 const [tab,chooseTab]=useState('꾸미기')
 useEffect(()=>chooseTab('꾸미기'),[el?.id])
 const sample=useMetrics(el,p)
 const currentPage=styles.findIndex(s=>s.name===p.design.shape)>=12?1:0
 const [page,setPage]=useState(currentPage)
 useEffect(()=>setPage(currentPage),[currentPage,p.design.shape])
 const toggleDark=()=>{
  const theme=styles.find(s=>s.name===p.design.palette),dark=!p.design.dark
  const accent=theme?.lightAccent&&[theme.lightAccent,theme.color].includes(p.design.accent)?(dark?theme.color:theme.lightAccent):p.design.accent
  design({dark,accent,canvas:undefined},'앱 다크 모드 전환')
 }
 if(!el)return <div className="ins-global">
  <ConceptPicker p={p} commit={commit}/>
  <DockPicker p={p} commit={commit}/>
  <CraftPicker p={p} commit={commit}/>
  <div className="ins-title"><b>전체 스타일</b><button className="ed-plain" onClick={()=>go('styles')}>스타일 비교<ChevronRight size={15}/></button></div>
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
   <details className="ins-fold"><summary>글꼴과 모서리 · 다크 모드<ChevronDown size={15}/></summary>
   <div className="ins-line"><span>글꼴</span><select value={p.design.font||'Pretendard'} aria-label="전체 글꼴" onChange={e=>design({font:e.target.value},'전체 글꼴 변경')}>{fonts.map(f=><option key={f} value={f}>{fontName(f)}</option>)}</select></div>
   <div className="ins-line"><label htmlFor="all-radius">모서리</label><input type="range" min="0" max="32" id="all-radius" value={look.radius} onChange={e=>design({radius:+e.target.value},'모서리 수치 변경')}/><span className="ins-val">{look.radius} px</span></div>
   <div className="ins-line"><span>앱 다크 모드</span><Switch checked={p.design.dark} label="앱 다크 모드" onChange={toggleDark}/></div>
   </details>
  </section>
  <section className="ins-goto">
   <button onClick={()=>go('plan')}><Settings2/>기획 및 운영 규칙<ChevronRight/></button>
   <button onClick={()=>go('compare')}><ArrowLeftRight/>취소 UX 비교<ChevronRight/></button>
  </section>
 </div>
 const custom=generated(el)
 const s=el.style||{},it=pattern(el.type),demo=!custom&&!!it&&!it.id.startsWith('pro-')&&!el.type.startsWith('app-')
 const set=(patch:El['style'])=>change({...el,style:{...s,...patch}})
 const num=(key:keyof typeof s,name:string,v:number,min=0,max=100,unit='',step=1)=><NumberBox name={name} value={Number(s[key]??v)} min={min} max={max} unit={unit} step={step} set={n=>set({[key]:n})}/>
 const index=screen.elements.findIndex(item=>item.id===el.id)
 const plane=custom?.plane
 const minY=plane?-Math.min(1200,plane.y):index===0?0:-300
 const bg=s.bg||(plane?(plane.fill==='none'?p.design.canvas||look.bg:plane.fill):sample.bg||(el.type==='button'||custom?.kind==='button'?look.accent:look.card))
 const fg=s.color||(s.bg?contrast(bg):plane?.color||sample.color||(el.type==='button'||custom?.kind==='button'?contrast(bg):look.ink))
 const order=ordered(p)
 const destinations=[...order,...p.screens.filter(sc=>!order.includes(sc))].map((sc,i)=>({sc,n:String(i+1).padStart(2,'0')})).filter(({sc})=>sc.roles.includes(screen.roles[0]))
 const regular=(key:NumberKey,label:string,value:number,min:number,max:number,step:number,unit='px')=><Measure label={label} name={key==='size'?'크기':label} value={s[key]??value} min={min} max={max} step={step} unit={unit} disabled={propertyLocked(el,key)} set={n=>set({[key]:n})}/>
 const align=s.align||(plane?({l:'left',c:'center',r:'right'} as const)[plane.align]:sample.align||'center')
 const trigger=isButton(el)
 const title=<div className="ins-title"><b title={typeName(el)}>속성</b>
  <span className="u-spacer"/>
  {!el.locked&&<button className="icon-btn" title="요소 잠금" onClick={()=>change({...el,locked:true},'요소 잠금')}><Lock size={16}/></button>}
  <button className="icon-btn" title="선택 해제" onClick={clear}><X size={17}/></button>
 </div>
 if(el.locked)return <div className="ins-element si-inspector">{title}
  <section className="ins-locked">
   <Lock size={24}/><b>잠긴 요소예요</b>
   <button className="btn" title="잠금 해제" onClick={()=>change({...el,locked:false},'요소 잠금 해제')}><Unlock size={15}/>잠금 해제</button>
  </section>
 </div>
 return <div className="ins-element si-inspector">
  {title}
  <div className="ins-tabs" role="group" aria-label="속성 메뉴">{['꾸미기','클릭 동작','효과'].map(name=>
   <button key={name} aria-pressed={tab===name} className={tab===name?'on':''} onClick={()=>chooseTab(name)}>{name}</button>
  )}</div>
  {tab==='효과'?<Effects el={el} set={set} change={change} play={play} preview={preview} it={it}/>:tab==='클릭 동작'?<section>
   {trigger&&<OverlaySettings el={el} change={change} play={play}/>}
   <div className="ins-heading"><b>누르면 어떻게 될까요?</b></div>
   <select className="ins-wide" aria-label="클릭 동작" value={el.action} onChange={e=>{const action=e.target.value as Action;change({...el,action,target:action==='navigate'?destinations.find(({sc})=>sc.id!==screen.id)?.sc.id:undefined},'클릭 동작 변경')}}>
    {(Object.keys(actions) as Action[]).filter(a=>canAct(screen.roles[0],a)&&(a!=='demo'||it||custom||el.type.startsWith('app-'))).map(a=><option key={a} value={a}>{actions[a]}</option>)}
   </select>
   {el.action==='navigate'&&<div className="ins-line"><span>이동할 화면</span><select aria-label="이동할 화면" value={el.target||''} onChange={e=>change({...el,target:e.target.value},'연결 변경')}><option value="" disabled>선택</option>{destinations.map(({sc,n})=><option key={sc.id} value={sc.id}>{n}　{sc.name}</option>)}</select></div>}
   {el.action==='cancel'&&<div className="ins-line"><span>확인 방식</span><button className="ed-plain" onClick={()=>go('compare')}>{uxName[p.ux]} 비교<ChevronRight size={14}/></button></div>}
   <button className="btn primary" style={{marginTop:16}} onClick={play}><Play size={15}/>직접 눌러보기</button>
  </section>:<>
  <section className="ins-quick">
   {custom?<BlockControls key={el.id} el={el} change={change}/>:<div className="ins-line"><span>문구</span><input aria-label="요소 문구" className="ins-text" value={el.parts?.[el.type.slice(10)+'.title']?.text??el.label} maxLength={80} onChange={e=>{
    const key=el.type.slice(10)+'.title',parts={...el.parts}
    if(parts[key]?.text!=null)parts[key]={...parts[key],text:undefined}
    change({...el,label:e.target.value,parts:el.parts?parts:undefined},'문구 입력')
   }}/></div>}
   {demo&&<div className="ins-line"><span>스타일</span><select aria-label="요소 스타일" value={el.variant||p.design.shape} onChange={e=>change({...el,variant:e.target.value},'요소 스타일 교체')}>{styles.map(s=><option key={s.name} value={s.name}>{s.ko}</option>)}</select></div>}
   <Tone background value={bg} active={s.bg} disabled={propertyLocked(el,'bg')} set={bg=>set({bg})}/>
   <Tone value={fg} active={s.color} disabled={propertyLocked(el,'color')} set={color=>set({color})}/>
   {ratio(fg,bg)<4.5&&<p className="u-sub" role="status">글자와 배경의 대비가 낮아요. <button className="ed-plain" disabled={propertyLocked(el,'color')} onClick={()=>set({color:contrast(bg)})}>글자색 추천 적용</button></p>}
   <details className="si-type ins-fold" open><summary>글꼴 · 아이콘 · 그림자<ChevronDown size={15}/></summary>
    <div className="ins-line si-field"><span>글꼴</span><select value={s.font||p.design.font||'Pretendard'} disabled={propertyLocked(el,'font')} aria-label="요소 글꼴" onChange={e=>set({font:e.target.value})}>{fonts.map(f=><option key={f} value={f}>{fontName(f)}</option>)}</select></div>
    {regular('size','글자 크기',plane?.size||sample.size||15,9,plane?96:52,1)}
    {regular('weight','굵기',plane?.weight||sample.weight||600,100,plane?950:900,10,'')}
    {regular('tracking','자간',sample.tracking??0,-3,8,.1)}
    <div className="ins-line si-field"><span>글자 정렬</span><div className="si-align" role="group" aria-label="글자 정렬">
     {([['left','왼쪽',AlignLeft],['center','가운데',AlignCenter],['right','오른쪽',AlignRight]] as const).map(([key,title,Icon])=><button key={key}
      aria-pressed={align===key} aria-label={title+' 정렬'} disabled={propertyLocked(el,'align')} onClick={()=>set({align:key})}><Icon size={14}/>{title}</button>)}
    </div></div>
   {!plane&&(!custom||(!custom.panel&&!['photo','camera','timer','people','invite','layout','map','calendar','audio'].includes(custom.kind)))&&<div className="ins-line"><span>아이콘</span><select value={s.icon||''} aria-label="아이콘" onChange={e=>set({icon:e.target.value})}><option value="">기본</option>{Object.keys(extraIcons).map(ico=><option key={ico}>{ico}</option>)}</select></div>}
   <div className="ins-line"><span>그림자</span><Switch checked={!!s.shadow} label="그림자" onChange={()=>set({shadow:!s.shadow})}/></div>
   </details>
   {regular('radius','모서리',plane?.radius??sample.radius??look.radius,0,plane?180:100,1)}
  </section>
  {!floating&&<section className="si-placement">
   <details className="ins-fold">
    <summary>위치 · 크기 · 여백<ChevronDown size={15}/></summary>
   <div className="ins-heading"><b>위치 조절</b><button className="ed-plain" onClick={()=>set({x:0,y:0})}>원위치<RotateCcw size={13}/></button></div>
   <div className="ins-matrix">{num('x','X',0,plane?-360:-130,plane?360:130,'px')}{num('y','Y',0,minY,1200,'px')}</div>
   <div className="pk-pos"><button onClick={()=>set({y:Math.max(minY,(s.y||0)-10)})}><ArrowUp size={14}/>위로 10px</button><button onClick={()=>set({y:Math.min(1200,(s.y||0)+10)})}><ArrowDown size={14}/>아래로 10px</button></div>
   <div className="pk-spacer"><input type="range" aria-label="위아래 위치" min={Math.max(minY,Math.min(-60,s.y||0))} max={Math.max(240,s.y||0)} value={s.y||0} onChange={e=>set({y:Number(e.target.value)})}/></div>
   <div className="ins-heading"><b>크기 조절</b><button className="ed-plain" onClick={()=>set({scale:undefined,width:undefined,boxH:undefined,height:undefined})}>원래 크기<RotateCcw size={13}/></button></div>
   <div className="ins-matrix">{num('width','너비',100,20,plane?400:100,'%')}{num('boxH','높이',0,0,1200,'px')}</div>
   <div className="size-help">모서리를 끌면 비율이 바뀌어요. 높이 0은 자동이에요.</div>
   <div className="ins-line"><span>전체 크기</span><input aria-label="요소 크기 비율" type="range" min="35" max="150" step="1" value={s.scale??100} onChange={e=>{const scale=+e.target.value;set({scale,...(s.boxH?{boxH:Math.max(24,Math.min(1200,Math.round(s.boxH*scale/(s.scale||100))))}:{})})}}/><span className="ins-val">{s.scale??100}%</span></div>
   {!plane&&<div className="ins-line"><span>배치 영역</span><select value={el.zone||'body'} onChange={e=>change({...el,zone:e.target.value},'배치 영역 변경')}><option value="body">스크롤 본문</option><option value="top">상단 고정</option><option value="bottom">하단 고정</option></select></div>}
    <div className="si-pad">{num('pad','여백',0,0,60,'px')}</div>
  <label className="se-owner">배치 적용 범위<select aria-label="배치 적용 범위" value={p.layoutScope||'common'} onChange={e=>commit({...p,layoutScope:e.target.value as 'common'|'device'},'기기별 배치 편집 범위')}><option value="common">공통 배치</option><option value="device">{p.device||'iOS'} 배치만</option></select></label>
  <p className="u-sub">위치·크기·여백을 기기별로 저장할 수 있어요. 문구·색상·글꼴·동작은 공통이에요.</p>
   </details>
  </section>}
  <section className="si-secondary">
   {trigger&&el.overlay&&<OverlaySettings el={el} change={change} play={play}/>}
   <div className="ins-shortcuts">
    <button onClick={()=>swap()}><ArrowLeftRight size={15}/>다른 UI 찾기</button>
    <button onClick={saveCombo}><Plus size={15}/>내 조합 저장</button>
   </div>
   <div className="ins-buttons"><button className="icon-btn" title="앞으로 이동" disabled={index===0} onClick={()=>move(-1)}><ArrowUp size={16}/></button><button className="icon-btn" title="뒤로 이동" disabled={index===screen.elements.length-1} onClick={()=>move(1)}><ArrowDown size={16}/></button><button className="icon-btn" title="복제" onClick={copy}><Copy size={16}/></button><button className="icon-btn" title="속성 초기화" onClick={()=>change({...el,style:{}},'속성 초기화')}><RotateCcw size={16}/></button><button className="icon-btn" title="요소 삭제" onClick={remove}><Trash2 size={16}/></button></div>
  </section>

  </>}
  <Locks el={el} change={next=>change(next,'속성 잠금 변경')}/>
 </div>
}
