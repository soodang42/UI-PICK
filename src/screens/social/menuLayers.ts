import type {El,Project,Screen} from '../../types'
import {content} from '../../data'
import type {palette} from '../../visual'

export const photoApp=(p:Project)=>p.kind==='other'&&/포토\s*카드|포카|photocard/i.test(p.idea)
export const preferenceNames=['새 메시지 알림','목록에서 내용 미리보기','빠른 답장 제안','내 이름 숨기기']
export const preferenceParts=['notifications','preview','replies','privacy']
export const activityParts=['history','saved','messages']
export const accountParts=['settings','login']
export const headerParts=['title','alerts','options']
export const profileParts=['portrait','nickname','caption','editprofile']
const legacy=new Set(['app-my-heading','app-my-identity','app-my-links','app-my-more','app-settings-switches'])

export function menuDefaults(el:El,look:ReturnType<typeof palette>):NonNullable<El['style']>{
 const [,kind,part]=el.type.split('-'),v=Number(el.variant)||0
 const radius=Math.min(20,look.radius)
 if(kind==='my'&&activityParts.includes(part)){
  if(v===1)return {bg:look.bg,align:'left',radius:0,size:13,weight:610}
  const primary=v===2&&part==='history'
  return {bg:primary?'#d7f777':look.soft,color:primary?'#1b2d24':look.ink,align:'center',size:v===2?12:11,radius,weight:610}
 }
 if(kind==='my'&&accountParts.includes(part))return {bg:look.bg,align:'left',radius:0,size:13,weight:570}
 if(kind==='my'&&part==='title')return {bg:look.bg,align:'left',size:[20,24,19][v],weight:785,radius:0}
 if(kind==='my'&&(part==='nickname'||part==='caption')){
  const name=part==='nickname'
  return {bg:v===2?look.accent:look.bg,align:v===0?'center':'left',size:name?v===2?23:21:11,weight:name?785:480,radius:0}
 }
 if(kind==='my'&&part==='activity'||kind==='settings'&&part==='environment'){
  return {bg:look.bg,align:'left',size:v===1?12:14,weight:v===1?640:720,radius:0}
 }
 if(kind==='settings'&&preferenceParts.includes(part)){
  return {bg:v===2?part==='privacy'?look.card:look.soft:look.bg,align:'left',size:v===2?12:13,weight:v===2?660:550,radius:v===2?radius:0}
 }
 return {}
}

// Keep the original ID and any custom action on the button that owned that route.
// The other rows get their own IDs, so deleting one never rebuilds it on reload.
export function menuLayers(p:Project,el:El,uid:()=>string):El[]{
 if(!legacy.has(el.type))return [el]
 const card=photoApp(p)
 const prefix=el.type.startsWith('app-my-')?'app-my-':'app-settings-'
 function child(part:string,label:string,action:El['action']='none',target?:string):El{
  const {variant,locked,locks,frozen,group,zone}=el
  return {id:uid(),type:prefix+part,variant,locked,locks,frozen,group,zone,label,action,...(target?{target}:{})}
 }
 const keep=(part:string,label=el.label):El=>({...el,type:prefix+part,label})
 let layers:El[]
 switch(el.type){
  case 'app-my-heading':
   layers=[child('title',el.label),child('alerts','알림','navigate','app-alerts'),keep('options','설정')]
   break
  case 'app-my-identity':
   layers=[child('portrait','프로필 사진'),keep('nickname'),child('caption',p.name+' · 체험 계정'),child('editprofile','프로필 편집','demo')]
   break
  case 'app-my-links':
   layers=[child('activity',el.label),keep('history',card?'교환 현황':content[p.kind].primary+' 내역'),
    child('saved',card?'내 앨범':'저장한 항목','navigate',card?'app-collection':'app-saved'),
    child('messages','메시지','navigate','app-inbox')]
   break
  case 'app-my-more':
   layers=[keep('settings'),child('login','계정 전환','navigate','app-login')]
   break
  default:
   layers=[keep('environment'),...preferenceParts.map((part,i)=>child(part,preferenceNames[i],'demo'))]
 }
 // Preserve inherited styling and locks, without applying the old block's full
 // height and vertical offset to every row in a list or grid.
 const distribute=(style:NonNullable<El['style']>,i:number)=>{
  const next={...style}
  if(i>0)delete next.y
  if(el.type==='app-my-heading'&&i>0){delete next.width;delete next.pad}
  if(el.type==='app-my-identity'){
   delete next.boxH
   if(i!==1){delete next.size;delete next.weight;delete next.pad;delete next.height}
   return next
  }
  if(style.boxH){
   const height=style.boxH,v=el.variant
   const rows=el.type==='app-my-links'?(v==='1'?3:v==='2'?2:1):v==='2'?2:4
   if(el.type==='app-my-more')next.boxH=Math.round(height/2)
   else if(el.type!=='app-my-heading'){
    const title=Math.min(28,Math.round(height/4))
    const available=Math.max(1,height-title)
    next.boxH=i===0?title:el.type==='app-my-links'&&v==='2'&&i===1?available:Math.round(available/rows)
   }
  }
  return next
 }
 return layers.map((layer,i)=>{
  if(el.style)layer.style=distribute(el.style,i)
  if(el.platformStyle){
   layer.platformStyle={}
   for(const key of ['iOS','Android'] as const){
    const style=el.platformStyle[key]
    if(style)layer.platformStyle[key]=distribute(style,i)
   }
  }
  return layer
 })
}

export function splitMenuLayers(p:Project,screens:Screen[],uid:()=>string){
 const needsSplit=(s:Screen)=>s.elements.some(el=>legacy.has(el.type))
 if(!screens.some(needsSplit))return screens
 return screens.map(s=>needsSplit(s)?{...s,elements:s.elements.flatMap(el=>menuLayers(p,el,uid))}:s)
}

const sections=new Map([
 ...headerParts.map(part=>['app-my-'+part,'header'] as const),
 ...profileParts.map(part=>['app-my-'+part,'profile'] as const),
 ...activityParts.map(part=>['app-my-'+part,'activity'] as const),
 ...preferenceParts.map(part=>['app-settings-'+part,'preferences'] as const)
])

// Only adjacent items share layout. They remain normal editable elements.
export function sectionOf(el:El){
 return el.zone==='top'||el.zone==='bottom'?undefined:sections.get(el.type)
}

// Moving one cell should not resize the grid tracks or push its neighbours.
export function independentOffset(el:El){
 return !!sectionOf(el)||el.type==='app-my-settings'||el.type==='app-my-login'
}
