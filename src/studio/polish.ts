import type {El,Project,Screen} from '../types'
import {generated} from '../composed/schema'
import {blend,contrast,readable} from '../composed/colors'
import {propertyLocked} from '../edits/locks'
import {deviceElement,screenGap,writeElement,writeScreenGap} from '../edits/platform'
import {measureLayer,renderedLayer} from '../studio-metrics'
import {mutate,type Suggestion} from '../Suggestions'
import {palette} from '../visual'
import {button} from './changes'

type Style=NonNullable<El['style']>
const compact=(s:string)=>s.normalize('NFKC').replace(/\s+/g,'')
const heading=(el:El)=>generated(el)?.kind==='text'||/^(title|text|label|caption)$/.test(el.type)
const gapLocked=(screen:Screen)=>screen.elements.some(el=>propertyLocked(el,'y')||propertyLocked(el,'pad'))

function spacing(p:Project,screen:Screen,compactLayout:boolean):Suggestion|undefined{
 if(screen.elements.length<2||screen.elements.some(el=>generated(el)?.plane))return
 const viewport=renderedLayer(screen.elements[0].id)?.closest('.ph-scroll')
 const base=viewport?parseFloat(getComputedStyle(viewport).rowGap):NaN
 const before=screenGap(screen,p.device)??(Number.isFinite(base)?base:12)
 const after=compactLayout?Math.min(before,Math.max(4,Math.round(before-4))):Math.max(before,Math.min(28,Math.round(before+5)))
 const onlyDevice=p.layoutScope==='device'
 return {title:'요소 사이 간격',before:before+'px',after:after+'px',locked:gapLocked(screen),same:before===after,
  apply:current=>({...current,screens:current.screens.map(s=>s.id===screen.id&&!gapLocked(s)?writeScreenGap(s,after,p.device,onlyDevice):s)})}
}

function styleChange(p:Project,screen:Screen,el:El,patch:Style,info:Omit<Suggestion,'apply'|'locked'>):Suggestion{
 const locked=(item:El)=>Object.keys(patch).some(key=>propertyLocked(item,key))
 return {...info,locked:locked(el),apply:mutate(screen.id,el.id,current=>{
  if(locked(current))return current
  const active=p.layoutScope==='device'?deviceElement(current,p.device):current
  return writeElement(current,{...active,style:{...active.style,...patch}},p.device,p.layoutScope==='device')
 })}
}

function legibility(p:Project,screen:Screen,raw:El,larger:boolean){
 const el=deviceElement(raw,p.device),shown=measureLayer(el,p)
 const size=el.style?.size??shown.size??16
 const tracking=el.style?.tracking??shown.tracking??0
 const nextSize=larger?Math.max(size,Math.min(32,Math.round(size)+2)):size
 const nextTracking=Math.max(tracking,0)
 const patch:Style={...(nextSize!==size?{size:nextSize}:{}),...(nextTracking!==tracking?{tracking:nextTracking}:{})}
 const description=(s:number,t:number)=>s+'px · 자간 '+t+'px'
 return styleChange(p,screen,raw,patch,{title:raw.label+' · 글자 가독성',
  before:description(size,tracking),after:description(nextSize,nextTracking),same:!Object.keys(patch).length})
}

function emphasis(p:Project,screen:Screen,raw:El,soft:boolean){
 const el=deviceElement(raw,p.device),shown=measureLayer(el,p),look=palette(p)
 const old=el.style?.bg??shown.bg??look.bg
 const bg=soft?blend(look.bg,look.accent,.25):readable(look.accent,look.bg,3)
 const color=contrast(bg)
 const weight=el.style?.weight??shown.weight??600
 const nextWeight=soft?Math.min(600,weight):Math.max(700,weight)
 return styleChange(p,screen,raw,{bg,color,weight:nextWeight},{title:raw.label+' · 버튼 강조',
  before:old.toUpperCase(),after:bg.toUpperCase(),colors:[old,bg],same:old.toLowerCase()===bg.toLowerCase()&&
   (el.style?.color??shown.color)?.toLowerCase()===color.toLowerCase()&&nextWeight===weight})
}

export function polishScreen(p:Project,screen:Screen,selected:El|undefined,request:string){
 const text=compact(request)
 if(/하지마|하지않|바꾸지|말고|제외|그대로둬|삭제|빼줘|#[a-f0-9]{6}|\d+(?:px|픽셀)/i.test(text))return
 const compactLayout=/너무휑|듬성듬성|좀더촘촘|조금더촘촘/.test(text)
 const tidy=/답답|빽빽|산만|덜복잡|깔끔하게|정돈해|심플하게|예쁘게|덜촌스럽|더세련|한눈에들어/.test(text)
 const readableText=/가독성|읽기(?:편|쉽|어려)|글자.{0,12}(?:너무작|잘안보|빽빽)|글이.{0,10}(?:빽빽|작아)/.test(text)
 const buttons=screen.elements.filter(el=>generated(el)?.kind==='button'||['button','primary-button','pro-go'].includes(el.type))
 const named=buttons.filter(el=>compact(el.label).length>1&&text.includes(compact(el.label)))
 const emphasisAsked=/눈에띄|눈에안띄|더튀|덜튀|너무튀|강조|잘안보/.test(text)&&
  (/버튼|cta|주동작/i.test(text)||named.length>0||!!selected&&button(selected))
 if(!tidy&&!readableText&&!emphasisAsked&&!compactLayout)return
 const changes:Suggestion[]=[]
 if(tidy||readableText||compactLayout){
  const space=spacing(p,screen,compactLayout)
  if(space)changes.push(space)
 }
 if(tidy||readableText){
  const texts=screen.elements.filter(heading).slice(0,3)
  changes.push(...texts.map(el=>legibility(p,screen,el,true)))
 }
 if(tidy||emphasisAsked){
  const matching=named.length?named:buttons.filter(el=>/예약|확인/.test(el.label)&&text.includes(/예약/.test(el.label)?'예약':'확인'))
  const active=matching.length===1?matching[0]:buttons.find(el=>el.id===selected?.id)??(buttons.length===1?buttons[0]:undefined)
  if(emphasisAsked&&matching.length!==1&&!active)return {message:'강조를 바꿀 버튼 이름을 적거나 화면에서 버튼을 골라 주세요.',changes}
  if(active)changes.push(emphasis(p,screen,active,/덜튀|너무튀/.test(text)))
 }
 return {changes:changes.filter(row=>!row.same),message:'지금 화면에서 바꿀 수 있는 간격, 글자 또는 버튼을 찾지 못했어요.'}
}
