import {preserveChecklist} from './composeFlow'
import {modelScope,planTurn} from './quickEdits'
import type {describeScreen,Operation} from './designOperations'
import {useEffect,useRef,useState} from 'react'
import {apiFetch,editorPreview} from '../ai/connection'
import {propertyLocked} from '../edits/locks'
import {deviceElement,writeElement} from '../edits/platform'
import type {Project,Screen} from '../types'
import {mutate,type Suggestion} from '../Suggestions'

export const tooBig=/(?:너무|좀|과하게|지나치게|엄청|많이|쓸데없이)\s*(?:크(?:[고네다지긴요]|$)|커|큼)|크기가?\s*(?:크다|크고|커|큼)|크기.{0,6}줄|작게|축소|한눈에.{0,6}더\s*(?:많|보)|[0-9]+\s*(?:개|곡|줄)밖에/
export const subjective=/구리|구려|별로|답답|촌스|어색|산만|눈에 안|안 예|안예|정신없|정신 없|마음에 안|맘에 안|왜.{0,12}(있|필요|넣)|고급스럽|세련|알아서|최선이야|이상해|빽빽|복잡|깔끔|너무 튀|예쁘게|허전|밋밋|안 보여|눈에 띄/
const titles={shrink:'크기 축소',soft:'부드러운 카드',space:'여백 확대',compact:'간격 축소',focus:'글자 강조',quiet:'보조 정보로 표시'}
type Preset=keyof typeof titles
const fields={scale:'배율',boxH:'높이',radius:'모서리',pad:'여백',weight:'글자 굵기',size:'글자 크기'}
type Field=keyof typeof fields
type Patch=Partial<Record<Field,number>>
const normalize=(s:string)=>s.replace(/\s/g,'').toLowerCase()

export function candidates(screen:Screen,selected:string|undefined,text:string,p:Project){
 const query=normalize(text)
 return screen.elements.flatMap(el=>{
  if(el.locked||el.navigationOnly)return []
  const s=deviceElement(el,p.device).style||{}
  const pad=s.pad??12
  const scale=s.scale??100
  const smaller=Math.max(35,Math.round(scale*.82))
  const shrink:Patch={scale:smaller}
  if(s.boxH)shrink.boxH=Math.max(24,Math.round(s.boxH*smaller/scale))
  if(s.pad!=null&&!propertyLocked(el,'pad')&&pad>4)shrink.pad=4
  const presets:Record<Preset,Patch>={
   shrink,soft:{radius:18,pad:14},space:{pad:Math.min(32,pad+6)},compact:{pad:Math.max(4,pad-6)},
   focus:{weight:700,size:Math.min(32,(s.size??15)+2)},quiet:{weight:400,size:Math.max(12,Math.min(14,(s.size??16)-2))}
  }
  const options=(Object.keys(presets) as Preset[]).filter(k=>{
   if(k==='shrink'&&scale<=35||k==='space'&&pad>=32||k==='compact'&&pad<=4||k==='focus'&&(s.size??0)>=32||k==='quiet'&&(s.size??16)<12)return false
   const keys=Object.keys(presets[k]) as Field[]
   return keys.every(f=>!propertyLocked(el,f))&&keys.some(f=>s[f]!==presets[k][f])
  })
  const label=(el.label||el.block?.label||el.type).slice(0,100)
  const name=normalize(label)
  const hit=name.length>=2&&(query.includes(name)||name.length>=4&&query.includes(name.slice(-4)))
  const layer={label,kind:el.block?.kind||el.type,selected:el.id===selected,options}
  return options.length?[{el,s,presets,layer,hit:!!hit}]:[]
 }).sort((a,b)=>Number(b.hit)-Number(a.hit)||Number(b.layer.selected)-Number(a.layer.selected)).slice(0,24)
}
type Scope=ReturnType<typeof candidates>
type PickRow={index:number;preset:Preset;reason:string}
export function review(scope:Scope,screen:Screen,rows:PickRow[]):Suggestion[]{
 if(!Array.isArray(rows)||rows.length>5||new Set(rows.map(r=>r.index)).size!==rows.length)throw Error()
 return rows.map(({index,preset,reason})=>{
  const item=scope[index]
  if(!Number.isInteger(index)||!item?.layer.options.includes(preset)||typeof reason!=='string'||!reason.trim()||reason.length>280)throw Error()
  const {layer,presets,s,el}=item,patch=presets[preset]
  const keys=Object.keys(patch) as Field[]
  const describe=(style:Patch)=>keys.map(f=>fields[f]+' '+(style[f]??'기본')).join(' · ')
  return {title:layer.label+' · '+titles[preset],before:describe(s),after:describe(patch),reason,
   apply:(p:Project)=>mutate(screen.id,el.id,current=>{
    if(keys.some(f=>propertyLocked(current,f)))return current
    return writeElement(current,{...current,style:{...current.style,...patch}},p.device,p.layoutScope==='device')
   })(p)}
 })
}
export function localPlan(scope:Scope,text:string){
 const named=scope.some(t=>t.hit)
 const whole=!named&&!scope.some(t=>t.layer.selected)&&/전체|화면 전반|다 알아서/.test(text)
 return scope.flatMap(({layer,hit},index)=>{
  if(!whole&&(named?!hit:!layer.selected))return []
  const tail=normalize(text).split(normalize(layer.label).slice(-4)).pop()!.split(/고|인데|[,。.]/)[0].slice(0,16)||normalize(text)
  const preset:Preset=tooBig.test(tail)||tooBig.test(text)&&scope.filter(t=>t.hit).length<=1?'shrink':/왜|필요없|과해|너무튀|덜띄/.test(tail)?'quiet':/답답|빽빽/.test(tail)?'space':/안보|강조|눈에띄/.test(tail)?'focus':/허전|너무넓/.test(tail)?'compact':'soft'
  return layer.options.includes(preset)?[{index,preset,reason:preset==='quiet'?'정보는 유지하고 시각적 비중을 낮춰요.':'선택한 영역의 가독성을 조정해요.'}]:[]
 }).slice(0,5)
}

const explain={shrink:'크기를 줄였어요.',soft:'모서리를 둥글게 하고 여백을 정리했어요.',space:'답답하지 않게 안쪽 여백을 넓혔어요.',compact:'빈 공간을 줄였어요.',focus:'글자를 키워 더 잘 보이게 했어요.',quiet:'내용은 유지하고 글자가 덜 튀게 했어요.'}
const defaults={scale:100,boxH:0,pad:12,radius:10,weight:500,size:16}
type Last={id:string;from:Patch;to:Patch}
type Turn={scope:Scope;rows:PickRow[];answer:string;history:Last[]}

export function turn(scope:Scope,rows:PickRow[]):Turn{
 const history=rows.map(({index,preset})=>{
  const {s,el,presets}=scope[index],to=presets[preset],from:Patch={}
  for(const k of Object.keys(to) as Field[])from[k]=s[k]??defaults[k]
  return {id:el.id,from,to}
 })
 return {scope,rows,history,answer:rows.map(r=>{
  const t=scope[r.index]
  if(r.preset!=='shrink')return '“'+t.layer.label+'” '+explain[r.preset]
  const count=t.el.block?.part?.view==='titles'?t.el.block.items.length:0
  return '“'+t.layer.label+'” 크기를 '+(t.s.scale??100)+'%에서 '+t.presets.shrink.scale+'%로 줄였어요.'+
   (count?' 현재 목록의 원본 항목은 '+count+'개예요.':'')
 }).join(' ')}
}

export function refine(scope:Scope,last:Last[],q:string){
 const less=/덜|과해|과했|너무 많이/.test(q)
 const rows:PickRow[]=[]
 const named=scope.some(t=>t.hit)
 scope.forEach((item,index)=>{
  const prev=last.find(h=>h.id===item.el.id)
  if(!prev||named&&!item.hit)return
  const patch:Patch={}
  for(const k of Object.keys(prev.to) as Field[]){
   const a=prev.from[k]!,b=prev.to[k]!
   if(propertyLocked(item.el,k)||item.s[k]!==b)return
   if(a===b)continue
   const delta=Math.sign(b-a)*(less?-1:1)*Math.max(1,Math.round(Math.abs(b-a)/2))
   const limits={weight:[100,900],radius:[0,48],size:[12,32],pad:[0,32],scale:[35,150],boxH:[24,1200]}
   const [min,max]=limits[k]
   const value=Math.min(max,Math.max(min,b+delta))
   if(value!==b)patch[k]=value
  }
  if(!Object.keys(patch).length)return
  const preset=item.layer.options[0]
  scope[index]={...item,presets:{...item.presets,[preset]:patch}}
  rows.push({index,preset,reason:'직전 변경의 강도 조절'})
 })
 const result=turn(scope,rows)
 // Keep the original direction for consecutive adjustments.
 result.history.forEach(h=>{h.from=last.find(old=>old.id===h.id)!.from})
 result.answer=rows.map(r=>scope[r.index].layer.label).join(', ')+' 부분을 '+(less?'조금 더 은은하게':'조금 더 확실하게')+' 조절했어요.'
 return result
}

export function useConversation(identity:string){
 const [enabled,enable]=useState(false),[busy,setBusy]=useState(false)
 const active=useRef<AbortController|null>(null)
 const previous=useRef<string|undefined>(undefined)
 const context=useRef<string[]>([])
 const [pending,hold]=useState<{request:string;plan:ReturnType<typeof planTurn>;ids:string[]}>()
 const reset=()=>{context.current=[];previous.current=undefined;last.current=[];hold(undefined)}
 const last=useRef<Last[]>([])
 const cancel=()=>{active.current?.abort();active.current=null;setBusy(false)}
 useEffect(()=>{
  setBusy(false)
  return ()=>{active.current?.abort();active.current=null}
 },[identity])
 function toggle(on:boolean){
  cancel();reset();enable(on)
 }
 async function send(layers:ReturnType<typeof describeScreen>,text:string,project:string,brief:string,screen:string,
  done:(rows:Operation[],question:string)=>string,fail:(message:string)=>void){
  if(active.current)return
  const ctl=active.current=new AbortController(),timer=setTimeout(()=>ctl.abort(),editorPreview?360000:35000)
  setBusy(true)
  let message='AI에 연결하지 못했어요. 입력한 요청은 남겨 뒀어요.'
  try{
   function apply(changes:Operation[],question:string){
    const reply=done(changes,question)
    if(question)hold({request:pending?.request??text,plan,ids:layers.map(l=>l.id)})
    else hold(undefined)
    previous.current=changes.length&&changes.every(c=>c.index===changes[0].index)?layers[changes[0].index].id:undefined
    context.current=[...context.current,text.slice(0,280),reply.slice(0,280)].slice(-6)
   }
   if(pending&&(pending.ids.length!==layers.length||pending.ids.some((id,i)=>layers[i].id!==id))){
    reset();fail('화면이 바뀌어 이전 요청을 취소했어요. 다시 요청해 주세요.');return
   }
   const plan=pending?{...pending.plan,remaining:text,layers:pending.plan.layers.flatMap(old=>{
    const current=layers.find(l=>l.id===old.id)
    if(!current)return []
    const options=current.options.filter(f=>old.options.includes(f))
    return options.length?[{...current,options}]:[]
   })}:planTurn(layers,text,previous.current)
   if(pending&&!plan.layers.length){reset();fail('수정 가능한 대상이 바뀌었어요. 다시 요청해 주세요.');return}
   if(plan.question){done([],plan.question);return}
   if(!plan.remaining){
    message='값이 허용 범위를 벗어났거나 변경이 충돌해 원본을 유지했어요.'
    apply(plan.fixed,'')
    return
   }
   const available=pending?plan.layers:modelScope(plan.layers,plan.remaining)
   const status=await apiFetch('/api/status',{signal:ctl.signal})
   const info=status.ok&&await status.json()
   if(!info?.available||!info.token)throw Error()
   let res=await apiFetch('/api/recommend',{method:'POST',signal:ctl.signal,headers:{'Content-Type':'application/json','X-UI-Pick':info.token},
    body:JSON.stringify({task:'feedback',project_id:project,text:plan.remaining,brief,screen,context:context.current,layers:available.map(({id,...layer})=>layer),consent:true})})
   if(editorPreview&&res.status===202){
    const {job}=await res.json()
    if(typeof job!=='string')throw Error()
    const stop=()=>{void apiFetch('/api/recommend',{method:'DELETE',keepalive:true,headers:{'X-UI-Pick':info.token,'X-Edit-Job':job}}).catch(()=>{})}
    if(ctl.signal.aborted){stop();return}
    ctl.signal.addEventListener('abort',stop,{once:true})
    while(res.status===202){
     await new Promise(resolve=>setTimeout(resolve,600))
     if(ctl.signal.aborted)throw Error()
     res=await apiFetch('/api/recommend',{signal:ctl.signal,headers:{'X-UI-Pick':info.token,'X-Edit-Job':job}})
    }
   }
   if(res.status===429)message='앞선 요청을 처리 중이에요. 잠시 후 다시 보내 주세요.'
   if(res.status===422)message='요청과 화면에 개인정보나 외부 주소가 있는지 확인해 주세요.'
   if(res.status===404)message='요청이 만료됐어요. 입력한 내용을 다시 보내 주세요.'
   if(res.status===413)message='화면 정보가 너무 길어요. 요청을 나눠 주세요.'
   const data=await res.json()
   if(data.error==='model')message='AI의 수정안을 검증하지 못해서 원본을 유지했어요. 다시 요청해 주세요.'
   if(data.error==='budget')message='AI 사용 한도에 도달했어요.'
   if(!res.ok||data.source!=='ai'||!Array.isArray(data.changes)||typeof data.question!=='string'||!!data.changes.length===!!data.question)throw Error()
   if(active.current!==ctl)return
   message='지금 화면에 적용할 수 없는 변경이 있어 원본을 유지했어요. 원하는 결과를 다시 말해 주세요.'
   if(data.question){
    if(data.question.length>200||!data.question.trim())throw Error('invalid question')
    apply([],data.question);return
   }
   const extra=data.changes.map((op:Operation)=>{
    if(!Number.isInteger(op.index)||typeof op.value!=='string')throw Error('invalid operation')
    const layer=available[op.index]
    if(!layer?.options.includes(op.field))throw Error('scope')
    const intent=pending?.plan.remaining??plan.remaining
    if(['scale','size','boxH','width'].includes(op.field)&&tooBig.test(intent)&&!/늘려|키워|크게|넓혀|줄이지/.test(intent)){
     const current=layer.state.split(' ').find(s=>s.startsWith(op.field+'='))?.split('=')[1]
     if(current&&Number(op.value)>Number(current)){
      message='크기를 줄여 달라는 요청과 반대되는 제안이라 적용하지 않았어요. 원하는 크기나 개수를 알려 주세요.'
      throw Error('direction')
     }
    }
    const value=op.field==='page'||op.field==='section'?preserveChecklist(op.value,text):op.value
    return {...op,value,index:layers.findIndex(l=>l.id===layer.id)}
   })
   if(ctl.signal.aborted)return
   apply([...plan.fixed,...extra],'')
  }catch{if(active.current===ctl)fail(ctl.signal.aborted?'응답 시간이 초과됐어요. 원본은 유지했어요.':message)}
  finally{clearTimeout(timer);if(active.current===ctl){active.current=null;setBusy(false)}}
 }
 return {enabled,toggle,busy,cancel,last,send,previous,reset,pending}
}
