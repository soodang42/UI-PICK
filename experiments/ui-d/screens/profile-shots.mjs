import {chromium} from 'playwright'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {mkdirSync} from 'node:fs'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
mkdirSync('shots/member',{recursive:true})
const b=await chromium.launch({channel:'chrome',headless:true})
try{
 const p=await b.newPage({viewport:{width:1420,height:966},offline:true,reducedMotion:'reduce'})
 const file=pathToFileURL(resolve(process.env.TRIAL?'preview.trial.html':'preview.html')).href
 for(const name of process.argv.slice(2)){
  await p.goto(file+'?board&app='+name);await p.waitForSelector('.phone');await p.evaluate(()=>document.fonts.ready)
  const shot=async(mode)=>{await p.evaluate(()=>Promise.all(Array.from(document.images).map(im=>im.decode().catch(()=>{}))));await p.screenshot({path:'shots/member/'+name+'-'+mode+'.png',clip:{x:0,y:0,width:1206,height:844},animations:'disabled'})}
  const all=async q=>p.evaluate(q=>document.querySelectorAll(q).forEach(el=>el.click()),q)
  await all('.try-app');await p.waitForSelector('.op-launch')
  await shot('splash');await all('[data-go=splash]');await p.waitForSelector('.start-view')
  await shot('start');await all('[data-go=signin]');await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))));await all('.auth-page [data-go=guest]');await p.waitForSelector('.start-view',{state:'detached'})
  await all('[data-account=my]');await p.waitForSelector('.mp-prof')
  await shot('my')
 }
}finally{await b.close()}
