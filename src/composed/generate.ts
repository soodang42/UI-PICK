import {profileVars} from './proportions'
import type {CSSProperties} from 'react'
import type {El,Project,Screen,WebPage} from '../types'
import {briefName} from '../intake/model'
import {newWeb,normalizeProject} from '../project/model'
import {connectPages} from './routes'
import {withoutTabEcho} from './tabEcho'
import {rhythm} from './spacing'
import {pattern,type Block,type Composition} from './schema'

import {luminance,contrast,compositionCard} from './colors'
export {contrast} from './colors'
export const selectedVariant=(p:Project)=>p.composed?.design.variants[p.composed.index]
const defaultFont='Pretendard, -apple-system, sans-serif'
export function visualCraft(v?:import('./schema').Variant){
 if(!v)return undefined
 if(v.craft||v.suggestedCraft)return v.craft||v.suggestedCraft
 if(v.round<=6||v.font==='mono'||v.nav==='rail')return 'cut'
 if(v.suggestedDock==='focus'||v.suggestedDock==='island'||v.round>=23)return 'solid'
 return v.nav==='tabs'||v.suggestedDock==='split'?'duo':'line'
}

type AppPalette={bg:string;ink:string;card:string;radius:number}
export function compositionVars(p:Project,blocks?:(Block|undefined)[],palette?:AppPalette){
 const v=selectedVariant(p)
 if(!v)return {}
 // buildComposition pins the original paper. A theme or dark-mode change
 // deliberately clears it, so respect the new app palette in that case.
 const look=p.design.canvas?undefined:palette
 const bg=(p.design.canvas||look?.bg||v.bg).replace(/^#([a-f\d])([a-f\d])([a-f\d])$/i,'#$1$1$2$2$3$3')
 const ink=contrast(bg,look?.ink||v.ink),accent=p.design.accent
 const radius=p.design.radius??look?.radius??v.round
 const tones=bg===v.bg&&accent===v.accent&&!look?v.tones:undefined
 const card=look?.card||compositionCard(bg,tones?.surface)
 return {...profileVars(v,radius),...(blocks?rhythm(blocks):{}),'--co-bg':bg,'--co-ink':ink,'--co-muted':tones?.muted||'color-mix(in srgb, var(--co-ink) 68%, var(--co-bg))',
 '--co-card':card,'--row-radius':look||radius!==v.round?radius+'px':'initial',
 '--co-line':tones?.line||'color-mix(in srgb, var(--co-ink) 14%, var(--co-bg))','--co-accent':accent,
 '--co-on':tones?.onAccent||contrast(accent),'--co-r':radius+'px','--co-font':p.design.font||defaultFont} as CSSProperties
}
export function buildComposition(p:Project,composed:Composition){
 const {design,index,origin}=composed
 const selected=design.variants[index]
 const tabs=composed.outline?.tabs
 const nav=tabs?.filter(tab=>selected.pages.length===1||selected.pages.some(page=>page.name===tab.target))
 const drawn=selected.canvas&&nav&&nav.length>=2&&p.surface!=='web'
  ?selected.pages.map(page=>withoutTabEcho(page,nav,selected.canvas!.height)):selected.pages
 const v={...selected,pages:connectPages(drawn,tabs)}
 const name=briefName(composed.prompt||p.idea)||design.name
 const names=v.pages.map(s=>s.name)
 const dest=(b:Block)=>b.kind==='button'&&b.items[0]?names.indexOf(b.items[0]):-1
 const home=Math.max(0,names.indexOf('홈'))
 const pageId=(n:number)=>n===home?'home':'co-view-'+n
 const element=(block:Block,id:string,web=false):El=>{
  const target=dest(block)
  return {id,block,type:pattern[block.kind],label:block.label,action:web||target<0?'demo':'navigate',
    target:!web&&target>=0?pageId(target):undefined}
 }
 const screens:Screen[]=v.pages.map((page,i)=>({id:pageId(i),name:page.name,roles:['a'],
   elements:page.blocks.map((b,j)=>element(b,'co-a-'+i+'-'+j))}))
 const pages:WebPage[]=v.pages.map((page,i)=>({id:'co-web-'+i,name:page.name,sections:page.blocks.map((b,j)=>({
   id:'co-s-'+i+'-'+j,kind:'pattern',title:'',body:'',pattern:element(b,'co-w-'+i+'-'+j,true),
   target:dest(b)>=0?'co-web-'+dest(b):undefined
 }))}))
 const features=[...new Set(v.pages.flatMap(x=>x.blocks.map(b=>b.label)))]
 return normalizeProject({...p,composed,name,kind:'other',source:origin==='ai'?'AI 생성':'기기에서 조합',sample:false,
  plan:{...p.plan,kind:'other',name,purpose:v.reason,roles:['사용자'],screens:names,flow:v.pages.map(x=>x.journey?.action||x.name),features,ui:features,
   optional:[],exceptions:v.pages.flatMap(x=>x.journey?.recovery?[x.journey.recovery]:[]),cautions:v.pages.flatMap(x=>x.journey?.external?[x.journey.external]:[]),question:'',approval:false},roles:[{id:'a',name:'사용자'}],
  concept:undefined,originalLook:undefined,planning:undefined,taste:undefined,routeSettings:undefined,
  design:{palette:'Minimal',shape:'Minimal',canvas:v.bg,accent:v.accent,dark:luminance(v.bg)<.18,radius:v.round,
    font:v.font==='mono'?'Consolas, "D2Coding", monospace':v.font==='serif'?'"Noto Serif KR", Batang, serif':undefined},
  screens,selectedScreen:screens.find(s=>s.name==='홈')?.id||'home',journey:screens.map(s=>s.id),journeyName:v.title,mode:'composed',
  web:p.surface==='web'||p.surface==='both'?{...(p.web||newWeb(p)),pages,selectedPage:(pages.find(s=>s.name==='홈')??pages[0]).id}:undefined,
  requirements:features.map((text,i)=>({id:'co-req-'+i,text,source:origin==='ai'?'ai':'rule',
   screenIds:v.pages.flatMap((x,n)=>x.blocks.some(b=>b.label===text)?[pageId(n)]:[])})),
  updated:Date.now()})
}
