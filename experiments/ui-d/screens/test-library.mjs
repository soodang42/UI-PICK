import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
import sharp from 'sharp'
const b=await chromium.launch({channel:'chrome',headless:true})
const issues=[]
try{
for(const width of [1440,375]){
 const p=await b.newPage({viewport:{width,height:960},offline:true})
 p.on('pageerror',e=>issues.push(e.message));p.setDefaultTimeout(3800)
 await p.goto(pathToFileURL(resolve('learning-kit/index.html')).href)
 await p.locator('.entry').first().waitFor()
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true)
 await p.selectOption('#app','circle');await p.fill('#q','채팅방')
 await p.locator('.entry').filter({hasText:'채팅방'}).first().click()
 await p.check('#show')
 assert.ok(await p.locator('#bounds i').count()>0)
 await p.evaluate(()=>document.querySelector('#hero').decode())
 await sharp(await p.screenshot()).resize(Math.min(width,790)).png().toFile('shots/kit-'+width+'.png')
 await p.locator('.step').first().click()
 await p.click('#close');await p.click('#reset');await p.click('#more')
 assert.equal(await p.locator('.entry').count(),72)
 await p.selectOption('#app','film');await p.click('.entry')
 await p.locator('.step').first().click()
 await p.keyboard.press('Escape')
 await p.close()
}
}finally{await b.close()}
assert.deepEqual(issues,[])
console.log('Offline kit 1440/375 OK')
