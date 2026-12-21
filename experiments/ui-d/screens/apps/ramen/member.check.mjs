import {controls} from '../../part-controls.mjs'
import {chromium} from 'playwright'
import {readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
const home=new URL('../../preview.html',import.meta.url)
const apps=JSON.parse(readFileSync(new URL('../../manifest.json',import.meta.url))).apps
const keys=['stage','audio','route','press','sail','boulder','ramen']
assert.ok(keys.every(k=>apps.some(a=>a.key===k)))
const probe=(el)=>{
 const body=el.closest('.device-body')
 const view=body.getBoundingClientRect(),r=el.getBoundingClientRect()
 const ok=(x,y)=>el.contains(document.elementFromPoint(x,y))
 const visible=[.25,.5,.75].every(a=>[.25,.5,.75].every(b=>ok(r.left+a*r.width,r.top+b*r.height)))
 const matches=[...body.querySelectorAll('button')].filter(btn=>{
   if(btn===el||btn.closest('[inert]')||!btn.checkVisibility({checkOpacity:true}))return false
   const q=btn.getBoundingClientRect()
   return Math.min(r.right,q.right)-Math.max(r.left,q.left)>1&&Math.min(r.bottom,q.bottom)-Math.max(r.top,q.top)>1
 })
 return [Math.round(r.width),Math.round(r.height),visible,r.bottom<=view.bottom&&r.right<=view.right&&r.left>=view.left&&r.top>=view.top,matches.map(x=>x.ariaLabel||x.textContent)]
}
const b=await chromium.launch({channel:'chrome',headless:true})
const errors=[]
try{
 const run=async(os,w,h)=>{
  const page=await b.newPage({viewport:{width:1620,height:1030},offline:true,reducedMotion:'reduce'})
  page.setDefaultTimeout(3000)
  page.on('pageerror',err=>errors.push(err.message))
  await page.goto(home.href+'?board&os='+os+'&w='+w+'&h='+h)
  for(const key of keys){
   await page.selectOption('#project',key,{force:true})
   await page.waitForFunction(k=>document.querySelector('main').dataset.key===k,key)
   await page.evaluate(async()=>await document.fonts.ready)
   for(const id of apps.find(a=>a.key===key).variants){
    const phone=page.locator('.phone[data-id="'+id+'"]')
    const account=phone.locator('[data-account=my]')
    const main=phone.locator('[data-qa=start]').first()
    const record=phone.locator('[data-my-record]')
    try{
     assert.equal(await record.count(),1)
     const measured=await account.evaluate(probe)
     assert.ok(measured[0]>=32&&measured[1]>=32&&measured[2]&&measured[3]&&!measured[4].length,JSON.stringify(measured))
     await account.click()
     const panel=phone.locator('[data-view=my]')
     assert.equal(await panel.evaluate(e=>e.scrollWidth-e.clientWidth),0)
     const pass=panel.locator('[data-go=record]')
     await pass.click()
     await phone.locator('[data-qa=back]:visible').first().click()
     await panel.waitFor({state:'hidden'})
     assert.equal(await phone.locator('[data-account=my]:visible').count(),1)
     await main.click()
     const back=phone.locator('[data-qa=back]:visible').last()
     await back.click()
     if(key==='audio')await controls(phone).confirm()
     assert.ok((await account.evaluate(probe))[2],'not clickable after returning')
    }catch(err){errors.push([id,w,err.message.slice(0,220)])}
   }
  }
  await page.close()
 }
 await Promise.all([['ios',390,844],['android',360,800],['ios',375,812],['android',412,915]].map(a=>run(...a)))
}finally{await b.close()}
console.log('MY · 84 cases',errors.length,'issues',errors.slice(0,15))
if(errors.length)process.exitCode=1
