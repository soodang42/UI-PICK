import type {Project,Screen,El,WebSection} from '../types'
import {type Suggestion,mutate,proposals} from '../Suggestions'
import {propertyLocked,elementProject} from '../edits/locks'
import {deviceElement,writeElement} from '../edits/platform'
import {isButton} from '../triggers'
import {palette} from '../visual'
import {contrast} from '../composed/generate'
import {buttonText} from '../web/WebPattern'

type Context={p:Project;screen:Screen;el?:El;webPart?:WebSection}
const colors:[RegExp,string][]=[
 [/보라|퍼플|라벤더|violet|purple/i,'#7656D4'],[/민트|청록|mint/i,'#108776'],[/남색|네이비/,'#24395E'],[/벽돌/,'#A6542C'],
 [/파란|파랑|파랗|파래|블루|blue/i,'#325EFF'],[/분홍|핑크|pink/i,'#D34F81'],[/초록|녹색|그린|green/i,'#19855F'],
 [/주황|오렌지|orange/i,'#D05B17'],[/빨강|빨간|붉은|레드|red/i,'#C93541'],[/노랑|노란|옐로|yellow/i,'#FFCF4F'],
 [/검정|검은|블랙|black/i,'#172033'],[/하얀|흰색|흰배경|화이트|white/i,'#FFFFFF']
]
export const button=(e:El)=>e.block?.kind==='button'||isButton(e)
const primary=(e:El)=>button(e)&&!['link','secondary-button','toggle-button','pro-love'].includes(e.type)&&!e.type.endsWith('-guest')
const colorDiff=(before:string,after:string)=>({before:before.toUpperCase(),after:after.toUpperCase(),colors:[before,after],same:before.toLowerCase()===after.toLowerCase()})
const patchDesign=(patch:Partial<Project['design']>)=>(p:Project)=>({...p,design:{...p.design,...patch}})
const patchSection=(pageId:string,id:string,change:(s:WebSection)=>WebSection)=>(p:Project):Project=>{
 if(!p.web)return p
 return {...p,web:{...p.web,pages:p.web.pages.map(page=>page.id!==pageId?page:
  {...page,sections:page.sections.map(s=>s.id===id?change(s):s)})}}
}
function sectionColor(p:Project,pageId:string,name:string,s:WebSection,tone:string,forButton:boolean):Suggestion{
 const part=s.pattern
 const old=(forButton&&part?.style?.bg)||s.accent||(part?.frozen&&(part.locked||part.locks?.color)&&part.frozen.design.accent)||s.frozen?.design.accent||p.design.accent
 const label=(forButton&&buttonText(s))||part?.label||s.title||'선택한 섹션'
 return {title:name+' · '+label,locked:!!s.locked||!!part&&propertyLocked(part,'bg'),...colorDiff(old,tone),
  apply:patchSection(pageId,s.id,item=>{
   if(forButton&&item.pattern&&button(item.pattern)){
    const pattern=item.pattern
    return {...item,accent:tone,pattern:{...pattern,style:{...pattern.style,bg:tone,color:contrast(tone)}}}
   }
   return {...item,accent:tone}
  })}
}

export function changesFor(q:string,{p,screen,el,webPart}:Context):Suggestion[]{
 const val=q.replace(/\s/g,'')
 if(!val||/하지마|하지않|말고|취소해|그대로둬|바꾸지|^취소$/.test(val))return []
 const web=p.activeSurface==='web'
 const tone=val.match(/#[0-9a-f]{6}(?![0-9a-f])/i)?.[0]||colors.find(([r])=>r.test(val))?.[1]
 const current=palette(p)
 const bulk=/모든|전체|모두|전부|다같이|버튼(?:은|을|이|들|들은|들을)?다(?!크)/.test(val)
 const here=/이화면|현재화면|이페이지|현재페이지/.test(val)
 const selected=!bulk&&/선택한|선택된|이요소|이버튼|이섹션/.test(val)
 const asksButtons=/버튼/.test(val)
 const matches=/주요|메인|핵심/.test(val)?primary:button
 const explicitCancel=/취소버튼/.test(val)
 if(/다크모드|어두운모드|라이트모드|밝은모드/.test(val)){
  const dark=/다크|어두/.test(val)
  return [{title:'전체 화면 · 밝기',before:p.design.dark?'다크 모드':'라이트 모드',after:dark?'다크 모드':'라이트 모드',
   same:dark===p.design.dark,apply:patchDesign({dark,canvas:dark?'#151927':'#FFFFFF'})}]
 }
 if(web&&p.web&&(asksButtons||/섹션/.test(val))){
  if(asksButtons&&tone&&!selected){
   return p.web.pages.flatMap(page=>here&&page.id!==p.web!.selectedPage?[]:
    page.sections.filter(s=>((s.pattern&&matches(s.pattern))||!!buttonText(s))&&
     (!explicitCancel||/취소/.test(buttonText(s)||s.pattern?.label||'')))
     .map(s=>sectionColor(p,page.id,page.name,s,tone,true)))
  }
  const page=p.web.pages.find(pg=>pg.id===p.web?.selectedPage)
  if(!page||!webPart)return []
  const align=/가운데|중앙/.test(val)?'center' as const:/왼쪽/.test(val)?'left' as const:undefined
  if(align)return [{title:page.name+' · 섹션 정렬',before:webPart.align==='center'?'가운데':'왼쪽',after:align==='center'?'가운데':'왼쪽',
    same:align===(webPart.align||'left'),locked:webPart.locked||!!webPart.pattern&&propertyLocked(webPart.pattern,'align'),
    apply:patchSection(page.id,webPart.id,s=>({...s,align}))}]
  return tone?[sectionColor(p,page.id,page.name,webPart,tone,asksButtons)]:[]
 }
 if(tone&&!/버튼|선택|배경|글자|요소|텍스트/.test(val)){
  return [{title:'전체 포인트 색상',...colorDiff(p.design.accent,tone),apply:patchDesign({accent:tone})}]
 }
 if(tone&&/배경/.test(val)&&!/(요소|버튼|선택)/.test(val)){
  if(tone!=='#FFFFFF')return []
  return [{title:'전체 배경',...colorDiff(current.bg,tone),apply:patchDesign({canvas:tone,dark:false})}]
 }
 const size=val.match(/(\d{1,3})px/i)
 const radius=/둥글|둥근|둥그|모서리|각지|각진/.test(val)
 const value=size?Number(size[1]):/각지|각진/.test(val)?2:22
 if(radius&&value>60)return []
 if(radius&&!asksButtons&&!selected&&!/요소/.test(val)&&(!el||bulk)){
  return [{title:'전체 모서리',before:current.radius+'px',after:value+'px',same:current.radius===value,apply:patchDesign({radius:value})}]
 }
 if(web)return tone||selected?[]:proposals({p,screen},val).filter(row=>row.title.startsWith('앱 전체'))
 const dimension=radius||!!size&&/글자|여백/.test(val)
 if(dimension||tone&&/버튼|요소|선택|배경|글자|텍스트/.test(val)){
  if(selected&&!el)return []
  const useSelection=el&&!bulk&&!here&&(!asksButtons||button(el))&&(!explicitCancel||el.action==='cancel'||el.label.includes('취소'))
  const text=/글자|텍스트/.test(val)
  const field=dimension?radius?'radius':text?'size':'pad':text?'color':'bg'
  if(dimension&&(value>60||field==='size'&&value<8))return []
  const rows:Suggestion[]=[]
  for(const s of p.screens){
   if((here||useSelection)&&s.id!==screen.id)continue
   for(const item of s.elements){
    if(useSelection?item.id!==el!.id:!asksButtons||!matches(item))continue
    if(explicitCancel&&item.action!=='cancel'&&!item.label.includes('취소'))continue
    if(selected&&!useSelection)continue
    const e=p.layoutScope==='device'?deviceElement(item,p.device):item
    const style=e.style||{},inherit=palette(elementProject(p,item))
    const title=s.name+' · '+(e.label||'이름 없는 요소')
    const locked=propertyLocked(item,field)
    if(dimension){
     const old=field==='radius'?style.radius??inherit.radius:field==='size'?style.size:style.pad
     const label=field==='radius'?'모서리':field==='size'?'글자 크기':'여백'
     rows.push({title:title+' · '+label,before:old==null?'기본값':old+'px',after:value+'px',same:old===value,locked,
      apply:mutate(s.id,item.id,x=>writeElement(x,{...x,style:{...x.style,[field]:value}},p.device,p.layoutScope==='device'))})
    }else if(tone){
     const old=text?style.color||inherit.ink:style.bg||inherit.accent
     rows.push({title:title+(text?' · 글자색':''),locked,...colorDiff(old,tone),
      apply:mutate(s.id,item.id,x=>({...x,style:{...x.style,...(text?{color:tone}:{bg:tone,color:contrast(tone)})}}))})
    }
   }
  }
  return rows
 }
 return proposals({p,screen,el},val)
}
