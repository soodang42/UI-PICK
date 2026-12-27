import type { Actor, DesignEvent, Project, Requirement, Surface, WebDesign, WebPage, WebSection, WebWidth } from '../types'
import { uid, validProject } from '../data'
import {splitInboxFilters} from '../screens/social/inbox'
import {splitMenuLayers} from '../screens/social/menuLayers'
import { combine, platforms } from '../intake/model'
import { describePattern } from '../library/registry'
import { styles } from '../visual'
import {isPlanning} from '../planning/model'
import {isAvatar} from '../character/model'
import {cleanTaste} from '../preference/model'
import {canAct} from '../sim/engine'
import {webAction} from '../planning/access'

export const schemaVersion = 2
const widths:Record<WebWidth, [number, number]> = {
  desktop:[1024,1920], tablet:[600,1023], mobile:[320,599]
}
function newPage(name:string, sections:Omit<WebSection,'id'>[], id=uid()):WebPage {
  return {id, name, sections:sections.map(s=>({...s,id:uid()}))}
}

const writtenFeatures=(idea:string)=>Array.from(new Set(idea.split(/\n/).map(x=>x.trim())
  .filter(x=>/^[-*•]\s+/.test(x)).map(x=>x.slice(1).trim().slice(0,64)).filter(Boolean))).slice(0,6)
export function webIntro(p:Pick<Project,'idea'|'typedIdea'>){
  const lines=(p.typedIdea?.trim()||p.idea).split('\n').map(t=>t.trim())
  return lines.filter(l=>l&&!/^[#*•-]|^(?:웹사이트|앱|프로젝트|서비스)\s*(?:이름|명)\s*[:：]/.test(l))
}
export function newWeb(p:Project):WebDesign {
  const home=uid(), detail=uid()
  const lines=webIntro(p)
  const intro=lines[0]?.slice(0,150)||p.name
  const features=p.plan.features.filter(Boolean).slice(0,6).join('\n')
  const pages=p.mode==='blank'?[newPage('홈',[],home)]:[
    newPage('홈',[
      {kind:'hero',title:p.name,body:intro,button:'시작하기',target:detail},
      {kind:'features',title:'주요 기능',body:features},
      ...(lines.length>1?[{kind:'text' as const,title:'소개',body:lines.slice(1,4).join(' ').slice(0,240)}]:[]),
      {kind:'cta',title:p.name,body:'',button:'자세히 보기',target:detail},
      {kind:'footer',title:p.name,body:''},
    ],home),
    newPage('상세',[
      {kind:'text',title:p.name,body:features||intro},
      {kind:'cta',title:'다시 둘러보기',body:'',button:'홈으로',target:home}
    ],detail)
  ]
  return {pages,selectedPage:home,viewport:'desktop',layouts:{
    desktop:{width:1440,columns:3,gap:24,gutter:72},
    tablet:{width:820,columns:2,gap:20,gutter:32},
    mobile:{width:390,columns:1,gap:16,gutter:20}
  }}
}

export function startDesign(p:Project,surface:Surface):Project {
  const activeSurface=surface==='web'?'web':'app'
  if(surface==='app')return normalizeProject({...p,surface,activeSurface})
  // Web-only records keep a minimal root for compatibility with the v1 Project contract.
  const features=writtenFeatures(p.idea)
  if(features.length)p={...p,plan:{...p.plan,features}}
  if(surface==='web'){
    const purpose=webIntro(p)[0]?.slice(0,160)||p.name
    p={...p,device:undefined,launch:undefined,targets:undefined,journey:undefined,journeyName:undefined,
      screens:[{id:'home',roles:['a'],elements:[],name:'홈'}], selectedScreen:'home',
      plan:{...p.plan,purpose,screens:[],flow:[],features:features.length?features:['서비스 소개','주요 콘텐츠','이용 안내']}}
  }
  return normalizeProject({...p,surface,activeSurface,web:newWeb(p)})
}

// IDs are scoped to one project. Names, list indices and viewport are never used as keys.
function requirements(p:Project):Requirement[]{
  if(p.composed&&p.requirements)return p.requirements
  if(p.planning)return p.planning.items.map(({id,text,source,status,history,screenIds})=>({id,text,source,status,history,screenIds}))
  const previous=new Map<string,string>()
  for(const item of Array.isArray(p.requirements)?p.requirements:[]){
    if(typeof item?.text==='string'&&typeof item.id==='string'&&item.id)previous.set(item.text,item.id)
  }
  const ids=new Set<string>()
  return Array.from(new Set(p.plan.features.map(t=>t.trim()).filter(Boolean)),text=>{
    let id=previous.get(text)
    if(!id||ids.has(id))id=uid()
    ids.add(id)
    return {id,text}
  })
}

function buildGraph(p:Project):DesignEvent[]{
  const events:DesignEvent[]=[]
  function add(area:string,owner:string,element:string,action:DesignEvent['action'],roles:Actor[],target?:string) {
    const key=JSON.stringify([area,owner,element])
    events.push({id:'event:'+key,owner,element,action,roles,...(target?{target}:{}),
      stateId:'state:'+key,conditionId:'condition:'+key,testId:'test:'+key,changeId:'change:'+key})
  }
  if(p.surface!=='web')for(const s of p.screens)for(const e of s.elements){
    if(p.planning?.inactive?.includes(s.id)||e.target&&p.planning?.inactive?.includes(e.target))continue
    if(e.action==='none'&&!e.overlay)continue
    const dest=p.screens.find(x=>x.id===e.target)
    const allowed=s.roles.filter(r=>p.roles.some(x=>x.id===r)&&(!dest||dest.roles.includes(r))&&(!p.planning||canAct(r,e.action)))
    add('app',s.id,e.id,e.action,allowed,e.target)
  }
  if(p.web)for(const page of p.web.pages)for(const s of page.sections){
    if(p.planning?.inactive?.includes(page.id)||s.target&&p.planning?.inactive?.includes(s.target))continue
    const allowed=p.roles.map(r=>r.id).filter(id=>!page.roles||page.roles.includes(id))
    const dest=p.web.pages.find(x=>x.id===s.target)
    if(s.pattern){
      const action=p.planning&&webAction(s.pattern)||'demo'
      add('web-ui',page.id,s.pattern.id,action,allowed.filter(r=>canAct(r,action)))
    }
    if(s.button||s.target)add('web',page.id,s.id,s.target?'navigate':'none',allowed.filter(id=>!dest?.roles||dest.roles.includes(id)),s.target)
  }
  return events
}

export function normalizeProject(p:Project):Project{
  const screens=splitMenuLayers(p,splitInboxFilters(p.screens,uid),uid)
  if(screens!==p.screens)p={...p,screens}
  const surface=p.surface??'app'
  const activeSurface=surface==='both'?p.activeSurface==='web'?'web':'app':surface
  const revision=p.revision&&Number.isSafeInteger(p.revision)&&p.revision>0?p.revision:1
  const next:Project={...p,schemaVersion,revision,surface,activeSurface,requirements:requirements(p)}
  const screen=(id?:string)=>p.screens.some(s=>s.id===id)?id!:p.screens[0].id
  next.selectedScreen=screen(p.selectedScreen)
  if(surface!=='web'){
    const target=platforms(p)
    const os=target.find(x=>x===p.device)??target[0]
    next.targets=target
    next.device=os
    next.appViews={}
    for(const key of ['iOS','Android'] as const){
      if(key===os||p.appViews?.[key])next.appViews[key]={screenId:key===os?next.selectedScreen:screen(p.appViews?.[key]?.screenId)}
    }
  }else{
    delete next.targets
    delete next.device
    delete next.appViews
  }
  if(surface==='app')delete next.web
  else {
    next.web=p.web??newWeb(p)
    if(!next.web.pages.some(page=>page.id===next.web!.selectedPage))
      next.web={...next.web,selectedPage:next.web.pages[0].id}
  }
  next.graph=buildGraph(next)
  return next
}

const fail=(reason:string):never=>{throw new Error(reason)}
const object=(x:unknown):x is Record<string,unknown>=>!!x&&typeof x==='object'&&!Array.isArray(x)
const unique=(items:{id:string}[])=>items.every(x=>typeof x?.id==='string'&&x.id.trim())&&new Set(items.map(x=>x.id)).size===items.length
const range=(n:number,lo:number,hi:number)=>Number.isFinite(n)&&n>=lo&&n<=hi

import {validBlock,generated} from '../composed/schema'
function checkWeb(web:WebDesign){
  if(!web||!Array.isArray(web.pages)||!web.pages.length||web.pages.length>5000||!unique(web.pages))fail('웹 페이지 번호가 없거나 중복돼요.')
  if(!Object.hasOwn(widths,web.viewport)||!object(web.layouts))fail('웹 미리보기 너비를 확인해 주세요.')
  for(const key of Object.keys(widths) as WebWidth[]){
    const l=web.layouts[key]
    if(!l||!range(l.width,...widths[key])||!Number.isInteger(l.columns)||!range(l.columns,1,6)||!range(l.gap,0,64)||!range(l.gutter,0,96))
      fail('저장된 웹 레이아웃 값이 허용 범위를 벗어났어요.')
  }
  for(const page of web.pages){
    if(page?.roles!==undefined&&(!Array.isArray(page.roles)||!page.roles.length||
       new Set(page.roles).size!==page.roles.length||page.roles.some(id=>!['a','b','admin'].includes(id))))
      fail('웹 페이지의 이용자 권한을 확인해 주세요.')
    if(typeof page.name!=='string'||!Array.isArray(page.sections)||page.sections.length>5000)fail('웹 페이지 구성이 올바르지 않아요.')
    for(const s of page.sections){
      if(s?.frozen!==undefined&&(!object(s.frozen)||!object(s.frozen.design)||!/^#[0-9a-f]{6}$/i.test(s.frozen.design.accent)||typeof s.frozen.design.shape!=='string'||typeof s.frozen.design.palette!=='string'||typeof s.frozen.design.dark!=='boolean'||s.frozen.taste!==undefined&&!cleanTaste(s.frozen.taste)))fail('웹 섹션의 잠금 기준 스타일을 확인해 주세요.')
      if(!s||!['hero','features','text','cta','footer','pattern'].includes(s.kind)||typeof s.title!=='string'||typeof s.body!=='string'
        ||(s.align!==undefined&&!['left','center'].includes(s.align))||(s.accent!==undefined&&(typeof s.accent!=='string'||!/^#[0-9a-f]{6}$/i.test(s.accent)))
        ||(s.button!==undefined&&typeof s.button!=='string')||(s.locked!==undefined&&typeof s.locked!=='boolean'))
          fail('웹 섹션의 내용 또는 스타일을 확인해 주세요.')
      const el=s.pattern
      if(el?.locks!==undefined&&(!object(el.locks)||Object.entries(el.locks).some(([k,v])=>!['position','size','color','font','spacing','action','motion'].includes(k)||typeof v!=='boolean')))fail('웹 UI의 속성 잠금이 올바르지 않아요.')
      if(el?.frozen!==undefined&&(!object(el.frozen)||!object(el.frozen.design)||!/^#[0-9a-f]{6}$/i.test(el.frozen.design.accent)||typeof el.frozen.design.shape!=='string'||typeof el.frozen.design.palette!=='string'||typeof el.frozen.design.dark!=='boolean'||el.frozen.taste!==undefined&&!cleanTaste(el.frozen.taste)))fail('웹 UI의 잠금 기준 스타일을 확인해 주세요.')
      if(s.kind==='pattern'){
        if(!el||!describePattern(el.type)||el.action!=='demo'||typeof el.label!=='string'||(el.block!==undefined&&!validBlock(el.block))||
          (el.variant!==undefined&&!styles.some(style=>style.name===el.variant))||
          [el.placement,el.style?.motion].some(v=>v!==undefined&&typeof v!=='string')||
          (el.style!==undefined&&(!object(el.style)||Object.keys(el.style).some(key=>!(generated(el)?['motion','speed','scale','color','bg','size','font','pad','radius']:['motion','speed','scale','color','font','pad','radius']).includes(key))))||
          (el.style?.font!==undefined&&!['Pretendard','Arial','Georgia','monospace','Malgun Gothic','Batang','Gungsuh'].includes(el.style.font))||
          [el.style?.pad,el.style?.radius].some(v=>v!==undefined&&(!Number.isFinite(v)||v<0||v>100))||
          (el.style?.color!==undefined&&(typeof el.style.color!=='string'||!/^#[0-9a-f]{6}$/i.test(el.style.color)))||
          (el.style?.bg!==undefined&&(typeof el.style.bg!=='string'||!/^#[0-9a-f]{6}$/i.test(el.style.bg)))||
          (el.style?.size!==undefined&&(!Number.isFinite(el.style.size)||el.style.size<8||el.style.size>120))||
          (el.style?.speed!==undefined&&(!Number.isFinite(el.style.speed)||el.style.speed<=0||el.style.speed>10))||
          (el.style?.scale!==undefined&&(!Number.isFinite(el.style.scale)||el.style.scale<25||el.style.scale>300)))
          fail('실행할 수 없는 웹 UI 또는 잘못된 옵션이 있어요.')
      }else if(el!==undefined)fail('웹 UI와 섹션의 종류가 일치하지 않아요.')
      if(s.target&&!web.pages.some(x=>x.id===s.target))fail('웹 섹션에 연결된 페이지가 없어요.')
    }
  }
  if(!unique(web.pages.flatMap(s=>s.sections)))fail('웹 섹션 번호가 중복됐어요.')
  if(!unique(web.pages.flatMap(page=>page.sections.flatMap(s=>s.pattern?[s.pattern]:[]))))fail('웹 UI 번호가 없거나 중복됐어요.')
}

export function linkWarnings(p:Project):string[] {
  const warnings:string[]=[]
  if(p.surface==='web')return warnings
  for(const s of p.screens)for(const e of s.elements){
    if(e.action!=='navigate')continue
    const t=p.screens.find(x=>x.id===e.target)
    if(!t)warnings.push(s.name+' · '+e.label+' — 도착 화면을 연결해 주세요.')
    else if(!s.roles.some(r=>t.roles.includes(r)&&p.roles.some(x=>x.id===r)))
      warnings.push(s.name+' · '+e.label+' — 권한이 맞는 화면을 선택해 주세요.')
  }
  return warnings
}

export function readProject(raw:unknown):Project{
  if(!object(raw))fail('프로젝트 내용이 비어 있어요.')
  if(!validProject(raw))throw new Error('프로젝트 형식과 화면·요소의 중복 번호를 확인해 주세요. UI PICK에서 내보낸 프로젝트 JSON을 선택해 주세요.')
  const p:Project=raw
  if(p.planning!==undefined&&!isPlanning(p.planning))fail('기획 항목의 출처와 상태를 확인해 주세요.')
  if(p.avatar!==undefined&&!isAvatar(p.avatar))fail('캐릭터 설정을 확인해 주세요.')
  if(p.taste!==undefined&&!cleanTaste(p.taste))fail('디자인 취향 값을 확인해 주세요.')
  if(p.routeSettings!==undefined&&(!object(p.routeSettings)||[p.routeSettings.ends,p.routeSettings.auth,p.routeSettings.external]
      .some(ids=>!Array.isArray(ids)||ids.some(id=>typeof id!=='string'))))fail('흐름도 설정을 확인해 주세요.')
  if(!p.id.trim()||typeof p.sample!=='boolean'||(p.schemaVersion!==undefined&&![1,2].includes(p.schemaVersion)))fail('지원하지 않는 프로젝트 버전이에요.')
  if(p.surface!==undefined&&!['app','web','both'].includes(p.surface))fail('제작 대상을 확인해 주세요.')
  if(p.surface==='web'||p.surface==='both')checkWeb(p.web!)
  if(!unique(p.screens.flatMap(s=>s.elements)))fail('서로 다른 화면에 같은 요소 번호가 있어요.')
  const roles=new Set(p.roles.map(r=>r.id))
  const inactive=(id:string)=>p.planning?.inactive?.includes(id)
  if(p.web?.pages.some(page=>!inactive(page.id)&&page.roles&&!page.roles.some(id=>roles.has(id))))
    fail('접근할 수 있는 역할이 없는 웹 페이지예요.')
  for(const s of p.screens){
    if(s.contentGap!==undefined&&!range(s.contentGap,0,40)||s.deviceGap!==undefined&&
       (!object(s.deviceGap)||Object.entries(s.deviceGap).some(([os,gap])=>!['iOS','Android'].includes(os)||!range(gap,0,40))))
      fail('화면의 요소 간격을 확인해 주세요.')
    if(inactive(s.id))continue
    if(!s.roles.some(r=>roles.has(r)))fail('접근할 수 있는 역할이 없는 화면이 있어요.')
    for(const e of s.elements){
      if(e.action!=='navigate'||!e.target)continue
      const dest=p.screens.find(x=>x.id===e.target)
      // Drafts may have missing destinations. Keep the design and surface them in settings.
      if(!dest||inactive(dest.id)||p.routeSettings?.external.includes(e.id))continue
      if(!s.roles.some(r=>roles.has(r)&&dest.roles.includes(r)))fail('역할에 허용되지 않은 화면 연결이 있어요.')
    }
  }
  const known=new Set(p.screens.map(s=>s.id))
  const journey=p.journey?[...new Set(p.journey.filter(x=>known.has(x)))]:undefined
  return normalizeProject({...p,journey})
}

export function readBackup(json:string):Project{
  let data:unknown
  try{data=JSON.parse(json)}catch{throw new Error('프로젝트 JSON을 읽을 수 없어요.')}
  if(!object(data)||(data.version!==1&&data.version!==2))throw new Error('UI PICK에서 내보낸 프로젝트 JSON을 선택해 주세요.')
  return readProject(data.project)
}

export function storedProject(input:unknown):Project {
  if(object(input)&&input.compactBrief===true&&Array.isArray(input.attachments)&&validProject(input)){
    const {compactBrief,...p}=input as Project&{compactBrief?:boolean}
    return readProject({...p,idea:combine(p.typedIdea||'',p.attachments||[])})
  }
  return readProject(input)
}
