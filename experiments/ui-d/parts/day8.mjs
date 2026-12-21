// Exercise replacements in the same slot. This tests the offline host, not the team router.
import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {chromium} from 'playwright'

process.chdir(fileURLToPath(new URL('.',import.meta.url)))
mkdirSync('captures',{recursive:true})
const browser=await chromium.launch({channel:'chrome'})
try{
 const page=await browser.newPage({offline:true,hasTouch:true,reducedMotion:'reduce'})
 page.setDefaultTimeout(4000)
 const errors=[],checks=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
 await page.goto(new URL('preview.html',import.meta.url).href)
 const card=page.locator('.lab-card').first()
 const find=s=>card.locator(s)
 const options=find('.lab-options button')
 const events=async()=>JSON.parse(await card.getAttribute('data-events'))
 const select=(label,value)=>page.getByLabel(label,{exact:true}).selectOption(String(value))
 const swap=i=>find('.lab-heading select').selectOption(String(i))
 const historyLayer=show=>page.waitForFunction(show=>!!history.state?.layer===show,show)
 const back=async()=>{await historyLayer(true);await page.evaluate(()=>history.back())}
 const closed=async selector=>{
   await card.getByRole('dialog').waitFor({state:'hidden'})
   await historyLayer(false)
   await page.waitForFunction(s=>document.activeElement===document.querySelector('.lab-card '+s),selector)
 }
 async function start(family,scene=0){
   await page.locator('.lab-segment button').nth(scene).click()
   await select('전체 기능',family)
   await page.locator('.lab-reset').click()
   await find('[data-part="sh-'+family+'-01"]').waitFor({state:'attached'})
 }
 const double=el=>el.evaluate(b=>{b.click();b.click()})
 const checkEnd=async()=>{
   await find('.lab-details summary').tap()
   await find('.lab-scroll').evaluate(el=>{el.scrollTop=el.scrollHeight})
   await find('.lab-details button').tap()
   assert.equal(await find('.lab-details').getAttribute('open'),null)
 }
 const team='서울 청소년 오케스트라와 무용단의 한여름 합동 공연팀'
 for(const [k,width] of [360,375,390,412].entries()){
   const os=k===0||k===3?1:0
   await page.setViewportSize({width:1440,height:1300})
   await select('기기 폭',k)
   await select('운영체제',os)
   await page.locator('.lab-tones button').nth(k%3).click()
   const record=async(family,action)=>{
     const id=await find('[data-part]').getAttribute('data-part')
     assert.ok(id.startsWith('sh-'+family+'-'))
     assert.deepEqual(await page.locator('.lab-card').evaluateAll(cards=>cards.slice(1).map(c=>c.dataset.events)),['[]','[]'])
     checks.push({width,os:os?'Android':'iOS',id,action})
   }
   await start('nav')
   await options.last().tap()
   await find('.up-nav nav button').nth(1).tap()
   for(const i of [1,2,0]){
     await swap(i)
     if(i)await find('.up-trigger').tap()
     assert.match(await find('[aria-current="page"]').innerText(),/탐색/)
     if(i){await back();await closed('.up-trigger')}
     assert.equal(await find('.lab-scroll h3').innerText(),'탐색')
     assert.equal(await find('.lab-options button[aria-pressed=true] b').innerText(),'Luma X6')
     assert.deepEqual(await events(),['navigate · explore'])
     await checkEnd()
     await record('nav','explore + id-2')
   }
   await start('dialog')
   await options.last().tap()
   const expected=[]
   for(const i of [0,1,2]){
     await swap(i)
     for(const method of ['cancel','back','confirm']){
       await find('.lab-launch').tap()
       await historyLayer(true)
       const dialog=card.getByRole('dialog')
       assert.match(await dialog.innerText(),/Luma X6/)
       if(method==='cancel')await dialog.getByText('취소',{exact:true}).tap()
       if(method==='back')await back()
       if(method==='confirm')await double(find('.up-decide .up-action'))
       await closed('.lab-launch')
       expected.push(method==='confirm'?'confirm':'cancel')
       assert.deepEqual(await events(),expected)
       await record('dialog',method+' + focus')
     }
   }
   for(const scene of [0,1]){
     await start('table',scene)
     const name=scene?team:'Luma X6'
     for(const i of [0,1,2]){
       await swap(i)
       const selected='.up-choose[aria-pressed=true]'
       if(i)assert.equal(await find(selected).textContent(),name)
       if(!i&&!scene)await find('.up-grid thead button').nth(1).tap()
       const cells=find('tbody tr')
       const target=i===2?find('.up-list strong').last():i===1?cells.first().locator('td').last():
         (scene?cells.last():cells.first()).locator('td').first()
       await target.tap()
       await historyLayer(true)
       const detail=find('.lab-detail')
       assert.equal(await detail.locator('article').getAttribute('data-row'),'id-2')
       assert.equal(await detail.locator('h3').textContent(),name)
       assert.deepEqual(await detail.locator('dd').allTextContents(),scene?['15:30','미정','60분']:['9,000원','610g','120 필름'])
       if(k===2+scene&&i===0){
         await page.waitForTimeout(350) // Let Chrome's touch highlight fade for the screenshot.
         await find('.lab-phone').screenshot({path:'captures/day8-'+(scene?'stage':'camera')+'.png',animations:'disabled'})
       }
       if(i===0)await detail.locator('.up-action').tap()
       if(i===1)await back()
       if(i===2)await page.keyboard.press('Escape')
       await closed(selected)
       assert.equal(await find(selected).textContent(),name)
       assert.deepEqual(await events(),Array(i+1).fill('select · id-2'))
       await record('table',(scene?'stage':'camera')+' detail + return')
     }
   }
   await start('button',1)
   await options.last().tap()
   for(const i of [0,1,2]){
     await swap(i)
     const action=find('.up-action')
     await double(action)
     assert.ok(await action.isDisabled())
     await find('.lab-result.done').waitFor()
     assert.ok((await find('.lab-result.done').textContent()).includes(team+' · 15:30'))
     assert.deepEqual(await events(),Array(i+1).fill('activate'))
     await checkEnd()
     await record('button','double input + id-2')
   }
   console.log('PASS swaps, actions, focus and details',width)
 }
 assert.deepEqual(errors,[])
 const counts=Object.fromEntries(['button','nav','dialog','table'].map(f=>[f,checks.filter(c=>c.id.startsWith('sh-'+f+'-')).length]))
 writeFileSync('captures/day8.json',JSON.stringify({version:1,surface:'app',host:'offline preview',devices:'simulated',counts,checks},null,2)+'\n')
}finally{await browser.close()}
