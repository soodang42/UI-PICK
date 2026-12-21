import {chromium} from 'playwright'
import {readFileSync,mkdirSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const file=readFileSync(process.argv.includes('--trial')?'preview.trial.html':'preview.html')
const b=await chromium.launch({channel:'chrome',headless:true})
try{
 const page=await b.newPage({viewport:{width:1456,height:970},reducedMotion:'reduce'})
 page.setDefaultTimeout(5000)
 const issues=[]
 page.on('pageerror',e=>issues.push(e.message))
 await page.route('**/*',r=>r.request().url().startsWith('https://preview.test/')?r.fulfill({body:file,contentType:'text/html'}):r.abort())
 await page.goto('https://preview.test/?start=1#tide')
 await page.waitForSelector('.start-view')
 assert.equal(await page.locator('.start-view').count(),3)
 const shot=name=>page.screenshot({path:'shots/member/'+name+'.png',animations:'disabled'})
 const pick=i=>page.locator('.phone').nth(i)
 await page.evaluate(()=>document.fonts.ready)
 await shot('tide-compare')
 await page.getByRole('button',{name:'황금 호박',exact:true}).filter({visible:true}).click()
 await pick(2).locator('.start-view input').fill('28')
 await pick(0).locator('.start-view [data-go=signin]').click()
 await pick(1).locator('.start-view [data-go=signin]').click()
 await pick(2).locator('.start-view [data-go=signin]').click()
 for(let i=0;i<3;i++)if(await pick(i).locator('.auth-page').count())await pick(i).locator('.auth-page [data-go=guest]').click()
 await page.waitForSelector('.start-view',{state:'detached'})
 assert.match(await pick(1).innerText(),/황금 호박/)
 assert.equal(await pick(2).locator('.ti-light input').inputValue(),'28')
 await page.locator('.open-compare').click()
 await page.locator('.op-launch').first().waitFor()
 assert.equal(await page.locator('.op-launch').count(),3)
 await page.locator('.start-view').first().waitFor()
 for(const w of [900,1440,390]){
  await page.setViewportSize({width:w,height:w>1000?970:844})
  await page.goto('https://preview.test/?os=android&start=1#tide')
  await page.waitForSelector('.start-view:visible')
  assert.equal(await page.locator('.start-view:visible').count(),w<850?1:3)
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),w)
 }
 await page.goto('https://preview.test/?os=ios#sj-tide-03')
 await page.locator('.phone[data-id=sj-tide-03] .oa-window').waitFor()
 await shot('mobile-tide')
 assert.deepEqual(issues,[])
 console.log('비교 링크 · 스플래시 자동 전환 · 3안 재실행 · 홈에 색과 빛 전달 · Android 화면 3종 · iOS C안 직접 진입 통과')
}finally{await b.close()}
