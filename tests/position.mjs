import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const b=await chromium.launch({channel:'chrome'})
try{
const page=await b.newPage({viewport:{width:1440,height:900},offline:true})
page.setDefaultTimeout(4600)
const errors=[]
page.on('pageerror',e=>errors.push(e.message))
await page.goto(pathToFileURL('UI-PICK-Demo.html').href)
await page.locator('.home-sample.art-pet').click()
const req=page.locator('.ph-edit [data-element=request]')
const el=async()=>page.evaluate(()=>JSON.parse(localStorage.getItem('uipick.v1.projects'))[0].screens[0].elements.find(e=>e.id==='request'))
const drag=async dx=>{
 const rect=await req.boundingBox()
 const x=rect.x+100,y=rect.y+20
 await page.mouse.move(x,y);await page.mouse.down()
 await page.mouse.move(x,y+dx,{steps:10});await page.mouse.up();await page.waitForTimeout(205)
}
await drag(57)
const first=(await el()).style.y
assert(first>42&&first<75,first)
await page.getByRole('button',{name:'아래로 10px'}).click()
assert.equal((await el()).style.y,first+10)
await page.getByLabel('Y',{exact:true}).fill('280')
await page.keyboard.press('Enter')
await page.waitForTimeout(420)
const checks=await req.evaluate(n=>{
 const z=n.closest('.ph-scroll'),r=n.getBoundingClientRect(),a=z.getBoundingClientRect()
 const following=n.nextElementSibling.getBoundingClientRect()
 return {visible:r.top>=a.top&&r.bottom<=a.bottom+1,scroll:z.scrollTop,noOverlap:r.bottom<=following.top+1}
})
console.log(checks)
assert(checks.visible&&checks.scroll>100&&checks.noOverlap)
await page.screenshot({path:'evidence/position.png'})
await page.reload()
await page.locator('.editor').waitFor()
assert.equal((await el()).style.y,280)
await req.scrollIntoViewIfNeeded()
await req.click()
await page.getByRole('button',{name:'원위치',exact:true}).click()
assert.equal((await el()).style.y,0)
await page.keyboard.press('Control+z')
assert.equal((await el()).style.y,280)
assert.deepEqual(errors,[])
console.log('PASS default drag, +10, 280px, following content, reload, reset, undo')
}finally{await b.close()}
