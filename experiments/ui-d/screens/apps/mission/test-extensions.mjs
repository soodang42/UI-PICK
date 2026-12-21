// Exercise journeys by clicking contextual controls inside live app flows.
// node apps/mission/test-extensions.mjs [app keys...]
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const manifest=JSON.parse(readFileSync(new URL('../../manifest.json',import.meta.url),'utf8'))
const names='post ramen vinyl mission bouquet car cardcase choir cinema circle court crew ferry garage kiosk laundry lens locker loop lost'.split(' ')
const apps=manifest.apps.filter(a=>names.includes(a.key)&&(!process.argv[2]||process.argv.slice(2).includes(a.key)))
const b=await chromium.launch({channel:'chrome',headless:true})
const issues=[],tested=[]
const run=async v=>{
 const p=await b.newPage({offline:true,reducedMotion:'reduce',viewport:{width:1500,height:1040}})
 p.setDefaultTimeout(4800)
 p.on('pageerror',e=>issues.push(e.message))
 try{
 for(const {key,variants} of apps){
   const id=variants[v],visited=new Set()
   const src=readFileSync(new URL('../'+key+'/'+(key==='vinyl'?'Record':'index')+'.tsx',import.meta.url),'utf8')
   const required=[...src.matchAll(/FlowLink to="([^"]+)" label="([^"]+)"/g)].map(m=>m[2])
   if(key==='circle')required.push('영상 통화')
   try{
    await p.goto(new URL('../../preview.html',import.meta.url).href+'?os='+(v===1?'android':'ios')+'&w='+[390,360,375][v]+'&h='+[844,800,812][v]+'&id='+id+'#'+id)
    const host=p.locator('.phone[data-id="'+id+'"]')
    await host.waitFor()
    const inspect=async()=>{
     const all=host.locator('[data-flow]:visible')
     const controls=await all.evaluateAll(list=>list.map(x=>[x.dataset.flow,x.getAttribute('aria-label')||x.innerText.trim()]))
     for(const [idx,[target,label]] of controls.entries()){
       if(!required.includes(label)||visited.has(label))continue
       const action=all.nth(idx)
       const width=await action.evaluate(x=>[x.clientWidth,x.scrollWidth])
       assert(width[1]<=width[0]+3,'overflow '+label+' '+width)
       await action.click()
       const story=host.locator('[data-story="'+target+'"]')
       await story.waitFor()
       assert((await story.innerText()).trim().length>8)
       await story.locator('[data-dismiss]').click()
       assert(await action.isVisible(),'return '+label)
       visited.add(label)
     }
    }
    // Wrap locator actions while keeping the existing interaction assertions.
    const wrap=loc=>new Proxy(loc,{get(target,prop){
      if(prop==='click')return async(...args)=>{await target.click(...args);await inspect()}
      if(['locator','filter','first','last','nth','getByRole','getByLabel'].includes(prop))
       return (...args)=>wrap(target[prop](...args))
      const x=target[prop];return typeof x==='function'?x.bind(target):x
    }})
    const button=name=>host.getByRole('button',{name,exact:true})
    if(key==='garage'&&v===1){await button('주차 구역').click();await inspect();await host.locator('[data-qa=back]').first().click()}
    if(key==='cinema'&&v===1){await host.locator('.mvr-row').first().click();await inspect();await host.locator('[data-qa=back]').first().click()}
    if(key==='circle'){
      await host.locator('[data-qa=start]').click()
      if(v===1)await button('1:1 대화').click()
      await button('사진 첨부').click();await button('초록 정원').click();await button('보내기').click()
      assert.equal(await host.locator('.cq-post img.cq-pic').count(),1)
      await p.reload();await host.waitFor()
    }
    const {verify}=await import('../'+key+'/flows.mjs')
    await verify(wrap(host),v)
    const missing=required.filter(s=>!visited.has(s))
    assert(!missing.length,'unvisited '+missing.join(' / '))
    tested.push({id,count:visited.size})
   }catch(e){issues.push([id,e.message.slice(0,245),[...visited]])}
 }
 }finally{await p.close()}
}
try{await Promise.all([0,1,2].map(run))}finally{await b.close()}
console.log('tested',tested.length,'screens',tested.reduce((n,x)=>n+x.count,0),'links',JSON.stringify(issues))
if(issues.length||tested.length!==apps.length*3)process.exitCode=1
