import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'chrome',headless:true})
const p=await browser.newPage({viewport:{width:1460,height:1020},offline:true,reducedMotion:'reduce'})
p.setDefaultTimeout(3200)
const errors=[]
p.on('pageerror',err=>errors.push(err.message))
let total=0
try{
for(const key of ['rail','basket','mission','campus']){
 await p.goto(pathToFileURL(resolve('preview.html')).href+'?board=1&state='+key+'#'+key)
 await p.waitForSelector('.xpl-nav')
 for(let v=0;v<3;v++){
  const s=p.locator('.phone:visible').nth(v)
  const click=sel=>s.locator(sel).first().click()
  const tab=name=>click('[data-nav-key='+name+']')
  const press=name=>s.getByRole('button',{name,exact:true}).click()
  const search=async (q,expected)=>{
   await tab('search')
   await s.locator('.an-field input').fill(q)
   const match=s.locator('[data-find-result]').filter({hasText:expected}).first()
   await match.click()
   assert.equal(await s.locator('.an-find').count(),0)
  }
  try{
  if(key==='rail'){
   await search('대전','대전역')
   const date=s.locator('.rl-days button').nth(1)
   await date.click()
   await tab('extra1')
   await tab('home')
   if(v!==1)await tab('tool')
   assert.equal(await date.getAttribute('aria-pressed'),'true')
   assert.match(await s.innerText(),/대전/)
   await click('.rl-depart')
   await s.locator('.rl-seating').waitFor()
  }
  if(key==='basket'){
   await tab('tool')
   await s.getByLabel('물건 검색').fill('당근')
   for(const t of ['흙당근 선택','수량 늘리기','유진','바구니에 담기'])await press(t)
   await tab('extra2')
   await tab('extra1')
   await press('흙당근 수정')
   assert.equal(await s.locator('.bt-party button[aria-pressed=true]').innerText(),'유진')
  }
  if(key==='mission'){
   await tab('tool')
   await s.locator('input').fill('방금 추가한 독서')
   await click('[data-mi=save]')
   await search('독서','방금 추가한 독서')
   assert.match(await s.innerText(),/방금 추가한 독서/)
  }
  if(key==='campus'){
   await search(v===0?'ㅌㅇ':v===1?'소희':'토익 듣기','토익 900 도전')
   await click('[data-ca=cam]')
   await click('[data-ca=join]')
   assert.equal(await s.locator('[data-ca=cam]').getAttribute('aria-pressed'),'true')
   assert.match(await s.innerText(),/토익 900 도전/)
  }
  total++
  }catch(e){errors.push([key,v,e.message.slice(0,220),(await s.innerText()).slice(0,200)])}
 }
}
}finally{await browser.close()}
console.log(total,'verified',errors)
if(errors.length||total!==12)process.exitCode=1
