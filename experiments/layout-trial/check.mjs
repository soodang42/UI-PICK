// node experiments/layout-trial/build.mjs && node experiments/layout-trial/check.mjs
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
const b=await chromium.launch({channel:'chrome'})
try{for(const width of [1300,390]){
 const p=await b.newPage({viewport:{width,height:900},offline:true}),errors=[]
 p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(6000)
 await p.goto(new URL('preview.html',import.meta.url).href)
 for(let i=0;i<3;i++){
  await p.locator('.apps button').nth(i).click()
  const [big,shelf,versus]=[0,1,2].map(n=>p.locator('.lt-v'+n))
  const row=await big.locator('.lt-row b').first().innerText();await big.locator('.lt-row').first().click()
  assert.equal(await big.locator('.lt-caption strong').innerText(),row)
  await shelf.locator('.lt-filters button').nth(1).click();assert.equal(await shelf.locator('section').count(),2)
  await shelf.locator('.lt-like').first().click();assert.equal(await shelf.locator('.lt-like[aria-pressed=true]').count(),1)
  const old=await versus.locator('.lt-pair b').nth(1).innerText();await versus.locator('.lt-pair button').nth(1).click()
  const next=await versus.locator('.lt-pair b').nth(1).innerText();assert.notEqual(next,old)
  assert.equal(await versus.locator('.lt-choose button').nth(1).innerText(),next)
  assert.deepEqual(await p.locator('.lt-phone :is(button,b,strong,small,h1)').evaluateAll(l=>l.filter(e=>e.scrollWidth>e.clientWidth+1&&getComputedStyle(e).display!=='inline').map(e=>e.textContent)),[])
 }
 assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.deepEqual(errors,[]);console.log('PASS',width)
}}finally{await b.close()}
