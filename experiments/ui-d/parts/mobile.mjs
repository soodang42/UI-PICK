import {chromium} from 'playwright'
import {fileURLToPath} from 'node:url'
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const browser=await chromium.launch({channel:'chrome'})
const errors=[],checked=[]
try{
 const page=await browser.newPage({isMobile:true,hasTouch:true,offline:true,viewport:{width:360,height:800},reducedMotion:'reduce'})
 page.on('pageerror',e=>errors.push(e.message))
 page.setDefaultTimeout(4000)
 await page.goto(new URL('preview.html',import.meta.url).href)
 const choose=(name,value)=>page.getByLabel(name,{exact:true}).selectOption(value)
 const all=JSON.parse(readFileSync('extensions/index.json')).items
 const groups=['button','nav','dialog','table',...new Set(all.map(x=>x.family))]
 for(const [j,name] of groups.entries()){
   const k=j%4
   await page.setViewportSize({width:[360,375,390,412][k],height:[800,812,844,915][k]})
   await choose('기기 폭',String(k))
   await choose('운영체제',String(j%2))
   await choose('전체 기능',name)
   const n=all.filter(a=>a.family===name).length||3
   for(let v=0;v<n;v++){
     const i=v%3
     await page.locator('.lab-picker button').nth(i).tap()
     const card=page.locator('.lab-card:visible')
     if(v>=3)await card.locator('.lab-heading select').selectOption(String(v))
     const id='sh-'+name+'-0'+(v+1)
     assert.equal(await card.locator('[data-part]').getAttribute('data-part'),id)
     const metrics=await card.evaluate(c=>{
       const s=c.querySelector('.lab-scroll')
       const part=c.querySelector('[data-part]')
       return [document.documentElement.scrollWidth-innerWidth,s.scrollWidth-s.clientWidth,part.scrollWidth-part.clientWidth]
     })
     checked.push(id)
     if(metrics.some(n=>n>1))errors.push({id,metrics})
     if(name==='button'){
       await card.locator('.up-action').tap()
       assert.deepEqual(JSON.parse(await card.getAttribute('data-events')),['activate'])
     }
     if(name==='dialog'){
       await card.locator('.lab-launch').tap()
       await card.getByRole('button',{name:'취소',exact:true}).tap()
       assert.deepEqual(JSON.parse(await card.getAttribute('data-events')),['cancel'])
     }
     if(name==='nav'){
       if(i>0)await card.locator('.up-trigger').tap()
       await card.locator('nav button').nth(1).tap()
       assert.deepEqual(JSON.parse(await card.getAttribute('data-events')),['navigate · explore'])
     }
     if(name==='table'){
       await card.locator('.up-choose').last().tap()
       assert.deepEqual(JSON.parse(await card.getAttribute('data-events')),['select · id-2'])
       await card.locator('.lab-detail [data-row="id-2"]').waitFor()
       await card.locator('.lab-detail .up-action').tap()
       await card.locator('.lab-detail').waitFor({state:'hidden'})
     }
   }
 }
 console.log('Narrow preview',checked.length,'issues',JSON.stringify(errors))
 assert.deepEqual(errors,[])
 writeFileSync('captures/mobile.json',JSON.stringify({version:1,surface:'app',status:'simulated',checked,errors},null,2)+'\n')
}finally{await browser.close()}
