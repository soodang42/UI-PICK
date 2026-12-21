import {chromium} from 'playwright'
import {readFileSync,writeFileSync} from 'node:fs'
import {tsImport} from 'tsx/esm/api'
const {routes,settingLinks}=await tsImport('./member-routes.ts',import.meta.url)
const apps=JSON.parse(readFileSync('manifest.json','utf8')).apps
const url=new URL(process.argv.includes('--trial')?'preview.trial.html':'preview.html',import.meta.url)
const issues=[],tested=[],b=await chromium.launch({channel:'chrome',headless:true})
const run=async(w,h,os)=>{
 const p=await b.newPage({offline:true,reducedMotion:'reduce',viewport:{width:1440,height:1020}})
 let key=''
 p.on('pageerror',e=>issues.push([key,w,e.message.slice(0,130)]))
 p.setDefaultTimeout(6300)
 await p.goto(url+'?board=1&w='+w+'&h='+h+'&os='+os+'#film')
 await p.waitForSelector('.an-frame')
 await p.evaluate(()=>document.fonts.ready)
 for(const app of apps){
   key=app.key
   try{
   await p.selectOption('#project',key,{force:true})
   await p.waitForFunction(k=>document.querySelector('main')?.dataset.key===k,key)
   const result=await p.evaluate(async({key,actions,common})=>{
    const frames=[...document.querySelectorAll('.stage-wrap:not([hidden]) .phone')]
    if(frames.length!==3)throw Error('missing screens')
    const step=()=>new Promise(r=>requestAnimationFrame(r))
    const observe=(q,fn)=>frames.forEach(el=>{
      const c=el.querySelector(q)
      if(!c)throw Error(el.dataset.id+' missing '+q)
      fn(c,el)
    })
    const problems=[],done=[]
    async function hit(q){
     observe(q,(c,el)=>{
       c.scrollIntoView({block:'center',behavior:'instant'})
       const r=c.getBoundingClientRect(),pt=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)
       if(!r.width||!c.contains(pt))problems.push([el.dataset.id,'covered',q,pt?.className])
       c.click()
     })
     await step()
    }
    await hit('[data-account=my]')
    const section=async (list,where)=>{
     for(const id of Object.keys(list)){
      const q=where==='my'?'.mp-tools [data-flow="'+id+'"]':'.mp-root [data-go="flow-'+id+'"]'
      await hit(q)
      observe('[data-story="'+id+'"] .j-body',(el,f)=>{
       if(el.innerText.trim().length<4||el.scrollWidth>el.clientWidth+2)problems.push([f.dataset.id,id,'content',el.scrollWidth-el.clientWidth])
       if(!el.querySelector('button,input,textarea,select'))problems.push([f.dataset.id,id,'empty'])
       done.push([f.dataset.id,where,id])
      })
      await hit('.j-view [data-dismiss]')
      observe('.mp-root[data-view='+where+']',()=>{})
     }
    }
    await section(actions,'my')
    if(common)for(const [where,list] of Object.entries(common)){
     await hit('.mp-root [data-go="'+where+'"]')
     await section(Object.fromEntries(Object.entries(list).filter(([k])=>k!=='deleteMe')),where)
     await hit('.mp-head [data-qa=back]')
    }
    return {problems,done}
   },{key,actions:routes[key],common:['film','circle','kiosk','tide','campus','studio'].includes(key)?settingLinks:null})
   issues.push(...result.problems.map(x=>[key,w,...x]));tested.push(...result.done.map(x=>[key,w,...x]))
   }catch(e){issues.push([key,w,e.message.slice(0,182)])}
 }
 await p.close()
}
try{await Promise.all([run(390,844,'ios'),run(360,800,'android')])}finally{await b.close()}
writeFileSync('member-routes.json',JSON.stringify({tested,issues},null,1))
console.log(tested.length,issues.length,issues.slice(0,5))
if(issues.length||apps.length!==Object.keys(routes).length)process.exitCode=1
