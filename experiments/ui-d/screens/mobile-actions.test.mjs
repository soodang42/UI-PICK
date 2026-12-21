import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'

const file=process.argv[2]?pathToFileURL(resolve(process.argv[2])):new URL('./preview.html',import.meta.url)
const browser=await chromium.launch({channel:'chrome',headless:true})
const errors=[]
let checked=0
try{
 for(const [os,w,h] of [['ios',375,812],['android',360,740],['ios',390,844],['android',320,640]]){
  for(const id of ['sj-kiosk-01','sj-kiosk-02','sj-kiosk-03','sj-cinema-02']){
   const page=await browser.newPage({viewport:{width:1440,height:980},offline:true,reducedMotion:'reduce'})
   page.setDefaultTimeout(5800)
   page.on('pageerror',e=>errors.push([id,w,e.message]))
   page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push([id,w,'external request'])})
   try{
    await page.goto(file+'?os='+os+'&id='+id+'&w='+w+'&h='+h+'#'+id)
    const phone=page.locator('.phone[data-id="'+id+'"]')
    await phone.waitFor()
    await page.evaluate(()=>document.fonts.ready)
    const click=name=>phone.getByRole('button',{name,exact:true}).click()
    if(id.includes('kiosk')){
     const sold=phone.getByRole('button',{name:/말차 라떼.*품절/})
     await sold.click()
     await click('메뉴로 돌아가기')
     await sold.click()
     await click('유자 에이드 보기')
     assert.equal(await phone.locator('.kcf-focus h2').textContent(),'유자 에이드')
    }else{
     await click('작품 소개')
     assert.ok(await phone.locator('.mvr-sub:focus').count(),'작품 소개로 초점 이동')
     const movie=phone.locator('.mvr-row').last()
     const title=await movie.textContent()
     await movie.click()
     await phone.getByText('줄거리',{exact:true}).waitFor()
     assert.equal(await phone.locator('.mvr-main h1').textContent(),title)
    }
    checked++
   }catch(e){errors.push([id,w,e.message.slice(0,220)])}
   finally{await page.close()}
  }
 }
}finally{await browser.close()}
console.log({checked,issues:errors.length})
assert.deepEqual(errors,[])
