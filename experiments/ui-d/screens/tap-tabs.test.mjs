import {chromium} from 'playwright'
import {readFileSync,writeFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
const apps=JSON.parse(readFileSync('manifest.json','utf8')).apps
const b=await chromium.launch({channel:'chrome',headless:true}),issues=[],tested=[]
try{
 const p=await b.newPage({offline:true,reducedMotion:'reduce',viewport:{width:1460,height:1030}})
 p.setDefaultTimeout(5000)
 p.on('pageerror',e=>issues.push(e.message.slice(0,120)))
 await p.goto(pathToFileURL(resolve('preview.html')).href+'?board=1&w=390&h=844&os=ios#film')
 await p.waitForSelector('.an-frame');await p.evaluate(()=>document.fonts.ready)
 for(let n=0;n<5;n++){
   await p.reload(); await p.waitForSelector('.an-frame'); await p.evaluate(()=>document.fonts.ready)
   for(const {key} of apps){
   await p.selectOption('#project',key,{force:true})
   await p.waitForFunction(k=>document.querySelector('main')?.dataset.key===k,key)
   const rows=await p.evaluate(async n=>{
    const frames=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
    await frames()
    const shots=[...document.querySelectorAll('.phone')].filter(el=>el.offsetWidth>0)
    const inspect=s=>[s.innerText.trim().replace(/\s+/g,' '),[...s.querySelectorAll('input')].map(x=>x.value).join(' '),[...s.querySelectorAll('[aria-current=page],[aria-pressed=true]')].map(x=>x.textContent).join(' ')].join('|')
    const cases=shots.map(s=>{
      const control=[...s.querySelectorAll('nav:not(.cl-tools) button')].filter(el=>el.offsetWidth)[n]
      if(!control)return null
      const label=control.getAttribute('aria-label')||control.textContent.trim()
      const info={id:s.dataset.id,label,key:control.dataset.navKey,active:control.getAttribute('aria-current')==='page'||control.getAttribute('aria-pressed')==='true',n}
      const snapshot=inspect(s)
      const r=control.getBoundingClientRect()
      info.uncovered=control.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2))
      control.click()
      return {s,info,snapshot}
    }).filter(Boolean)
    await frames()
    return cases.map(({s,info,snapshot})=>({...info,changed:inspect(s)!==snapshot,content:!!s.innerText.trim()}))
   },n)
   for(const r of rows){
     tested.push({app:key,...r})
     if(!r.content||!r.uncovered||(!r.changed&&!r.active&&r.key!=='home'))issues.push({app:key,...r})
   }
 }
 }
}finally{await b.close()}
writeFileSync('tap-tabs.json',JSON.stringify({tested,issues},null,1))
console.log(tested.length,issues.length,issues.map(x=>[x.app,x.id,x.label]))
const expected=JSON.parse(readFileSync('nav-report.json','utf8')).tested.filter(x=>x.w===390).reduce((a,x)=>a+x.tabs.length,0)
if(issues.length||expected!==tested.length)process.exitCode=1
