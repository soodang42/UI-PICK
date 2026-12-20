import type {CSSProperties} from 'react'
import type {El,Project,Screen,WebPage} from '../types'
import {briefName} from '../intake/model'
import {newWeb,normalizeProject} from '../project/model'
import {connectPages} from './routes'
import {withoutTabEcho} from './tabEcho'
import {rhythm} from './spacing'
import {pattern,type Block,type Composition} from './schema'

function luminance(color:string){
 const [r,g,b]=[1,3,5].map(i=>parseInt(color.slice(i,i+2),16)/255).map(n=>n<=.04045?n/12.92:((n+.055)/1.055)**2.4)
 return r*.2126+g*.7152+b*.0722
}
export function contrast(bg:string,ink?:string){
 const y=luminance(bg),z=luminance(ink||bg)
 if(ink&&(Math.max(y,z)+.05)/(Math.min(y,z)+.05)>=4.5)return ink
 return y>.179?'#08090A':'#FFFFFF'
}
export const selectedVariant=(p:Project)=>p.composed?.design.variants[p.composed.index]
const defaultFont='Pretendard, -apple-system, sans-serif'
export function visualCraft(v?:import('./schema').Variant){
 if(!v)return undefined
 if(v.craft||v.suggestedCraft)return v.craft||v.suggestedCraft
 if(v.round<=6||v.font==='mono'||v.nav==='rail')return 'cut'
 if(v.suggestedDock==='focus'||v.suggestedDock==='island'||v.round>=23)return 'solid'
 return v.nav==='tabs'||v.suggestedDock==='split'?'duo':'line'
}

export function compositionVars(p:Project,blocks?:(Block|undefined)[]){
 const v=selectedVariant(p)
 if(!v)return {}
 const bg=p.design.canvas||v.bg,ink=contrast(bg,v.ink),accent=p.design.accent
 return {...(blocks?rhythm(blocks):{}),'--co-bg':bg,'--co-ink':ink,'--co-muted':'color-mix(in srgb, var(--co-ink) 68%, var(--co-bg))',
 '--co-card':luminance(bg)<.18?'color-mix(in srgb, var(--co-bg) 93%, white)':'#ffffff',
 '--co-line':'color-mix(in srgb, var(--co-ink) 14%, var(--co-bg))','--co-accent':accent,
 '--co-on':contrast(accent),'--co-r':(p.design.radius??v.round)+'px','--co-font':p.design.font||defaultFont} as CSSProperties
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
  design:{palette:'Minimal',shape:'Minimal',canvas:v.bg,accent:v.accent,dark:luminance(v.bg)<.18,radius:v.round},
  screens,selectedScreen:screens.find(s=>s.name==='홈')?.id||'home',journey:screens.map(s=>s.id),journeyName:v.title,mode:'composed',
  web:p.surface==='web'||p.surface==='both'?{...(p.web||newWeb(p)),pages,selectedPage:(pages.find(s=>s.name==='홈')??pages[0]).id}:undefined,
  requirements:features.map((text,i)=>({id:'co-req-'+i,text,source:origin==='ai'?'ai':'rule',
   screenIds:v.pages.flatMap((x,n)=>x.blocks.some(b=>b.label===text)?[pageId(n)]:[])})),
  updated:Date.now()})
}
