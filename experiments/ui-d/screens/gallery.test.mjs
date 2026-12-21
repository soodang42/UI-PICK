import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {readFileSync} from 'node:fs'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const {apps}=JSON.parse(readFileSync('manifest.json','utf8'))
const url='https://demo.local/'
const file=pathToFileURL(resolve('preview.html')).href
const data=readFileSync('preview.html')
const b=await chromium.launch({channel:'chrome',headless:true})
try{
 const problems=[]
 for(const [width,height] of [[390,844],[320,660],[1440,930],[900,720],[412,915]]){
  const p=await b.newPage({viewport:{width,height},hasTouch:width<600,reducedMotion:'reduce',permissions:['clipboard-read','clipboard-write']})
  p.on('pageerror',e=>problems.push(String(e)))
  await p.route('**/*',r=>r.request().url()===url?r.fulfill({contentType:'text/html',body:data}):r.abort())
  p.setDefaultTimeout(3000)
  await p.goto(url+'#film')
  await p.waitForSelector('.phone')
  await p.evaluate(()=>document.fonts.ready)
  if([390,1440].includes(width))await p.screenshot({path:'shots/interface-'+width+'.png'})
  if((await p.evaluate(()=>document.documentElement.scrollWidth))>width)problems.push('overflow '+width)
  await p.click('[data-browse]')
  await p.locator('.sg-card img').first().waitFor()
  assert.equal(await p.locator('.sg-card img').count(),apps.length)
  if([390,1440].includes(width))await p.screenshot({path:'shots/gallery-'+width+'.png'})
  await p.locator('.studio-gallery input[type=search]').fill('없는앱123')
  await p.locator('.sg-no').waitFor()
  await p.locator('.studio-gallery input[type=search]').fill('미션')
  await p.locator('.sg-card').first().click()
  assert.equal(await p.locator('main').getAttribute('data-key'),'mission')
  await p.click('.ui-mode button:last-child')
  await p.click('[data-share]')
  assert.match(await p.evaluate(()=>navigator.clipboard.readText()),/sj-mission-03$/)
  await p.reload();await p.waitForSelector('.phone[data-id=sj-mission-03]')
  await p.goto(url+'#campus')
  await p.waitForSelector('main[data-key="campus"] .phone:visible')
  await p.click('[data-browse]')
  await p.goto(url+'#sj-rail-03')
  await p.waitForSelector('main[data-key="rail"] .phone[data-id="sj-rail-03"]:visible')
  assert.equal(await p.locator('dialog[open]').count(),0)
  assert.equal(await p.locator('.phone:visible').count(),1)
  await p.goBack()
  await p.waitForSelector('main[data-key="campus"] .phone:visible')
  await p.unrouteAll();await p.goto(file+'#sj-app-01')
  await p.click('.fi-hero')
  await p.click('[data-fi=compare]')
  await p.click('button[title="내 선택 저장"]:visible')
  await p.locator('.ui-mode button:last-child').click()
  await p.locator('.ui-mode button[aria-pressed=false]').filter({hasText:/^A/}).click()
  assert.equal(await p.locator('.phone[data-id=sj-app-01] .fi-top b').innerText(),'기종 비교')
  await p.close()
  console.log(width+'px · gallery, filters, deep links, state OK')
 }
 assert.deepEqual(problems,[])
}finally{await b.close()}
