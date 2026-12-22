// Checks normal user actions in an offline copy, with no direct state writes.
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const url=new URL('../dist/index.html',import.meta.url)
const browser=await chromium.launch({channel:'chrome'})
try{
 const context=await browser.newContext({viewport:{width:1580,height:955},offline:true,serviceWorkers:'block'})
 const page=await context.newPage()
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.setDefaultTimeout(5500)
 await page.goto(url.href)
 await page.getByLabel('서비스 아이디어',{exact:true}).fill('내가 좋아하는 소스를 비교하는 앱, 간장과 고추장과 된장의 맛을 비교하고 일기로 남겨줘')
 await page.getByRole('button',{name:'기기에서 시안 비교'}).click()
 const card=page.locator('.cg-option').filter({has:page.locator('[data-collection=spread]')}).first()
 await card.getByRole('button',{name:'이걸로 시작'}).click()
 const el=page.locator('.ed-center .ed-phone-wrap .ph-el:has(.co-options[data-collection])').first()
 const buttons=el.locator('.co-options button')
 const boxes=async()=>buttons.evaluateAll(items=>items.map(b=>{
  const {top,left,right,bottom}=b.getBoundingClientRect()
  return {top,left,right,bottom,overflow:b.scrollWidth>b.clientWidth+2||b.scrollHeight>b.clientHeight+2}
 }))
 await el.waitFor()
 await page.evaluate(()=>document.fonts.ready)
 const first=await boxes()
 assert.equal(first.length,3)
 assert.ok(first[0].right<=first[1].left&&first[1].bottom<=first[2].top)
 await el.click()
 const input=page.getByLabel('카드 1',{exact:true}).first()
 const title='천천히 숙성한 국산 메주로 만든 집간장'
 await input.fill(title)
 await input.blur()
 await el.locator('[data-collection]:not([data-collection=spread])').waitFor()
 assert.ok((await buttons.first().textContent()).includes(title))
 const rows=await boxes()
 assert.ok(rows[0].bottom<=rows[1].top&&rows[1].bottom<=rows[2].top)
 assert.ok([...first,...rows].every(r=>!r.overflow))
 await input.fill('진간장')
 await input.blur()
 await el.locator('[data-collection=spread]').waitFor()
 assert.ok((await buttons.first().textContent()).includes('진간장'))
 assert.deepEqual(errors,[])
 console.log('PASS: comparison deck → editor → long title stacked → short title side by side')
}finally{await browser.close()}
