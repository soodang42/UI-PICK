import {Check,Plus} from 'lucide-react'
import {elementProject,propertyLocked} from '../edits/locks'
import {summaryType} from '../screens/social/inbox'
import {menuDefaults} from '../screens/social/menuLayers'
import type {El,Project} from '../types'
import {contrast,palette,ratio} from '../visual'

export const hues=['#315eff','#8857ec','#e45388','#ff8141','#12a88c','#162237']
const swatches=[...hues.filter(h=>h!=='#ff8141'),'#ffffff']
const names=['파랑','보라','분홍','민트','남색','흰색']
type Field='bg'|'color'
type Props={p:Project;items:El[];commit:(items:El[],reason:string)=>void}

// The native color input needs a six-digit RGB value even for a short theme color.
function rgb(hex:string){
 return (hex.length===4?hex.replace(/[^#]/g,c=>c+c):hex.slice(0,7)).toLowerCase()
}
export function Color({value,update,label,disabled,mixed}:{value:string;update:(s:string)=>void;label:string;disabled?:boolean;mixed?:boolean}){
 return <label className="ed-color" title={label}>
  {mixed?'혼합':<><span style={{background:value}}/>{value.toUpperCase()}</>}
  <input type="color" aria-label={label} disabled={disabled} value={rgb(value)} onChange={e=>update(e.target.value)}/>
 </label>
}

function displayedColors(p:Project,el:El){
 const look=palette(elementProject(p,el)),defaults=menuDefaults(el,look)
 const start=/^app-(splash|onboard|login)-start$/.test(el.type)
 const inverse=start&&Number(el.variant)>0
 const accent=el.type==='button'||el.type===summaryType||start
 const onAccent=el.variant==='2'&&['app-my-caption','app-my-nickname'].includes(el.type)
 const bg=el.style?.bg??defaults.bg??(inverse?look.ink:accent?look.accent:el.type.startsWith('app-splash-')?look.bg:look.card)
 const color=el.style?.color??(el.style?.bg?contrast(bg):inverse?look.bg:accent||onAccent?contrast(bg):defaults.color??look.ink)
 return {bg:rgb(bg),color:rgb(color)}
}

export function LayerColors({p,items,commit}:Props){
 if(!items.length)return null
 const many=items.length>1,locked=items.some(el=>propertyLocked(el,'color'))
 const colors=items.map(el=>displayedColors(p,el))
 const {bg,color}=colors[0]
 // A sampled color can match the theme exactly while still being a fixed override.
 const setting=(key:Field)=>{
  const values=items.map(el=>el.style?.[key]?rgb(el.style[key]):undefined)
  return values.every(v=>v===values[0])?values[0]:null
 }
 const background=setting('bg'),text=setting('color')
 const custom=background&&!swatches.includes(background)?background:undefined
 function set(key:Field,value?:string){
  if(locked||setting(key)===value)return
  const next=items.map(el=>{
   const style={...el.style}
   if(value===undefined)delete style[key]
   else style[key]=value
   return {...el,style}
  })
  commit(next,(key==='bg'?'배경색':'글자색')+(value?' 변경':' 기본값으로 복원'))
 }
 const auto=(key:Field,active:boolean)=>{
  const label=key==='bg'?'배경색':'글자색'
  return <button type="button" className="ins-auto-color" aria-label={label+' 기본'} aria-pressed={active}
   title={locked?'색상 잠금을 먼저 풀어 주세요':label+'을 각 요소의 기본색으로 되돌리고 앱 스타일을 따라가요'}
   disabled={locked} onClick={()=>set(key)}>기본</button>
 }
 return <>
  <div className="ins-line ins-swatches"><span>배경색{background===null&&<small className="ly-mixed">혼합</small>}</span>
   <div role="group" aria-label={many?'공통 배경색':'배경색 고르기'}>
    {auto('bg',background===undefined)}
    {swatches.map((h,i)=><button type="button" key={h} aria-label={names[i]+' 배경'} aria-pressed={background===h}
     disabled={locked} style={{background:h,color:contrast(h)}} onClick={()=>set('bg',h)}>
     {background===h&&<Check size={13} strokeWidth={3}/>}
    </button>)}
    <label title={custom?'다른 배경색 · '+custom.toUpperCase():'다른 배경색'} data-custom={!!custom}
     style={custom?{background:custom,color:contrast(custom)}:undefined}>
     <Plus size={14}/><input type="color" disabled={locked} aria-label={many?'다른 공통 배경색':'요소 배경색'}
      value={background===null?rgb(palette(p).bg):bg} onChange={e=>set('bg',e.target.value)}/>
    </label>
   </div>
  </div>
  <div className="ins-line"><span>글자색</span>
   <div className="ins-ink">
    {auto('color',text===undefined)}
    <Color value={color} mixed={text===null||colors.some(c=>c.color!==color)} disabled={locked}
     label={many?'공통 글자색':'글자색'} update={v=>set('color',v)}/>
   </div>
  </div>
  {!many&&ratio(color,bg)<4.5&&<p className="u-sub" role="status">글자와 배경의 대비가 낮아요. <button className="ed-plain" disabled={locked} onClick={()=>set('color',contrast(bg))}>글자색 추천 적용</button></p>}
 </>
}
