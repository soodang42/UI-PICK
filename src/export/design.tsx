import {Phone} from '../Phone'
import Website from '../web/Website'
import {ordered} from '../screens/flow'
import type {Project,Screen,WebPage} from '../types'

export type DesignPage={id:string;name:string;title:string;width:number;app?:Screen;site?:WebPage}
export const pageNumber=(index:number)=>String(index+1).padStart(2,'0')

export function pagesOf(p:Project,web:boolean):DesignPage[]{
  const items=ordered(p)
  const app=[...items,...p.screens.filter(s=>!items.includes(s))]
  const width=p.web?.layouts[p.web.viewport].width
  return (web?p.web?.pages||[]:app).map((item,i)=>({
    id:item.id,name:item.name,title:pageNumber(i)+'  '+item.name,
    ...(web?{site:item as WebPage,width:width||1280}:{app:item as Screen,width:306})
  }))
}
const noop=()=>{}
export function DesignView({p,item}:{p:Project;item:DesignPage}){
  if(item.app)return <Phone p={p} screen={item.app}/>
  return <div style={{width:item.width,background:'#fff',color:'#15213a'}}>
    <Website p={p} web={p.web!} page={item.site!} running={false} navigate={noop} inspect={noop} insert={noop}/>
  </div>
}

export function prepareView(root:HTMLElement,p:Project,item:DesignPage,all:DesignPage[],expand:boolean){
  const identify=(node:HTMLElement,name?:string,route?:string)=>{
    if(name)node.dataset.exportLabel=name
    const index=all.findIndex(s=>s.id===route)
    if(index>=0&&route!==item.id){
      node.dataset.goto=String(index+1)
      if(!node.matches('button,a,input,select')&&!node.querySelector('button,a,input,select')){
        node.tabIndex=0
        node.setAttribute('role','link')
      }
    }
  }
  const external=p.routeSettings?.external||[]
  root.querySelectorAll<HTMLElement>('[inert],[tabindex="-1"]').forEach(n=>{
    n.removeAttribute('inert');n.removeAttribute('tabindex')
  })
  if(item.app){
    root.querySelectorAll('.ph-stats,.ph-line').forEach(n=>n.remove())
    root.style.cssText+=';border:none;box-shadow:none;border-radius:0;width:306px;height:547px;'
    root.querySelectorAll<HTMLElement>('[data-element]').forEach(n=>{
      const el=item.app!.elements.find(e=>e.id===n.dataset.element)
      if(el)identify(n,el.label,!external.includes(el.id)&&el.action==='navigate'?el.target:undefined)
    })
    root.querySelectorAll<HTMLElement>('.pk-tabbar [data-tab]').forEach(n=>identify(n,undefined,'app-'+n.dataset.tab))
    const menu=p.composed&&item.name!=='시작 화면'&&p.screens.some(s=>s.name==='홈')?p.screens.filter(s=>s.name!=='시작 화면'):p.screens
    root.querySelectorAll<HTMLElement>('.co-nav nav > button').forEach((n,i)=>identify(n,undefined,menu[i]?.id))
    const dock=(p.composed?.outline?.tabs||[]).filter(t=>p.screens.some(s=>s.name===t.target))
    root.querySelectorAll<HTMLElement>('.uip-dock button').forEach((n,i)=>identify(n,undefined,p.screens.find(s=>s.name===dock[i]?.target)?.id))
    const back=root.querySelector<HTMLElement>('.ph-nav [aria-label="처음 화면"]')
    if(back){
      const actor=item.app.roles[0]||'a'
      const home=p.planning?'plan-app-'+(actor==='admin'?'admin':'a')+'-home':'home'
      const target=p.screens.find(s=>s.id===home)||all.find(s=>s.app?.roles.includes(actor))
      identify(back,undefined,target?.id)
    }
    const body=root.querySelector<HTMLElement>('.ph-scroll')
    if(body&&expand){
      const more=Math.max(0,body.scrollHeight-body.clientHeight)
      if(more)root.style.height=(root.offsetHeight+more+1)+'px'
    }
  }else{
    root.querySelectorAll('.wb-blank button').forEach(n=>n.remove())
    const brand=root.querySelector<HTMLElement>('.wb-wordmark')
    const pages=p.web!.pages
    if(brand)identify(brand,undefined,(p.composed&&pages.find(x=>x.name==='홈')||pages[0]).id)
    root.querySelectorAll<HTMLElement>('.wb-site > header nav button').forEach((n,i)=>identify(n,undefined,pages[i]?.id))
    root.querySelectorAll<HTMLElement>('article[data-web-section]').forEach(n=>{
      n.removeAttribute('role');n.removeAttribute('aria-pressed');n.removeAttribute('tabindex')
      const section=item.site!.sections.find(s=>s.id===n.dataset.webSection)
      if(!section)return
      identify(n,section.title)
      if(!external.includes(section.id))identify(n.querySelector<HTMLElement>('.wb-site-cta')||n,undefined,section.target)
    })
  }
  root.querySelectorAll<HTMLSelectElement>('nav select').forEach(select=>{
    for(const option of Array.from(select.options)){
      const index=all.findIndex(s=>s.id===option.value)
      if(index>=0)option.dataset.goto=String(index+1)
    }
  })
  root.querySelectorAll('option').forEach(n=>n.toggleAttribute('selected',n.selected))
}
