import {chromium} from 'playwright'
import {readFileSync,writeFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {routeStep} from './home-routes.mjs'
const apps=JSON.parse(readFileSync('manifest.json','utf8')).apps
const b=await chromium.launch({channel:'chrome',headless:true}),issues=[],tested=[],traces=[]
const run=async(w,h,os)=>{
 const p=await b.newPage({offline:true,reducedMotion:'reduce',viewport:{width:1460,height:1030}})
 p.setDefaultTimeout(6200)
 p.on('pageerror',e=>issues.push(e.message.slice(0,110)))
 await p.goto(pathToFileURL(resolve('preview.html')).href+'?board=1&w='+w+'&h='+h+'&os='+os+'&screen=browse#film')
 await p.waitForSelector('.an-frame');await p.evaluate(()=>document.fonts.ready)
 if(await p.locator('[data-nav-preview],[data-scene-id=browse]').count())throw Error('secondary navigation still present')
 const step=(key,name)=>p.evaluate(routeStep,[key,name])
 for(const {key} of apps){
  try{
   await p.selectOption('#project',key,{force:true})
   await p.waitForFunction(k=>document.querySelector('main')?.dataset.key===k,key)
   const home=await step(key,'home')
   if(home.length!==3)throw Error('missing variant')
   const control=await step(key,'start')
   const query=await step(key,'type')
   const mode=await step(key,'open')
   const left=await p.locator('.phone:visible .an-find').count()
   if(left)throw Error('failed to reach target')
   for(let v=0;v<home.length;v++){
    const row=home[v]
    if(row.covered.length||row.overflow.length||row.short.length)issues.push({w,...row})
    tested.push({...row,w,h,os,control:control[v],query:query[v],mode:mode[v]})
   }
  }catch(e){issues.push([key,w,e.message.slice(0,140)])}
 }
 await p.close()
}
try{await Promise.all([run(390,844,'ios'),run(360,800,'android')])}finally{await b.close()}
writeFileSync('nav-report.json',JSON.stringify({tested,issues},null,1))
console.log(tested.length,issues.length,JSON.stringify(issues.slice(0,20)))
if(issues.length||tested.length!==apps.length*6)process.exitCode=1
