// node tests/mobile-compare.mjs mid
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {readFile} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {briefs} from './fixtures/mobile-fold.mjs'

const tag=process.argv[2]
assert.match(tag,/^[a-zA-Z0-9_-]+$/)
const dir=new URL('../.local/perception/',import.meta.url)
const file=new URL('UI-PICK-'+tag+'.html',dir)
const browser=await chromium.launch({channel:'chrome'})
const page=await browser.newPage({offline:true,viewport:{width:1280,height:820}})
const errors=[]
page.setDefaultTimeout(4500)
page.on('pageerror',e=>errors.push(e.message))
page.on('request',r=>{if(!r.url().startsWith('data:')&&r.url()!==file.href)errors.push(r.url().slice(0,120))})
const capture=async name=>{
 await page.evaluate(async()=>{
  await Promise.all([...document.images].map(e=>e.decode()))
  if(document.documentElement.scrollWidth>window.innerWidth)throw new Error('Horizontal page overflow')
 })
 await page.screenshot({path:fileURLToPath(new URL('compare-'+name+'.png',dir))})
}
try{
 await page.goto(file.href)
 await capture('desktop')
 const compare=async (i,n)=>{
  assert.equal(await page.locator('#brief').textContent(),briefs[i].brief)
  for(const [index,version] of ['baseline',tag].entries()){
   const img=page.locator('.pair img').nth(index)
   const geometry=await img.evaluate(async el=>{
    await el.decode()
    const f=el.closest('.crop').getBoundingClientRect(),r=el.getBoundingClientRect()
    return [Math.round((f.left-r.left)/f.width),Math.round((f.top-r.top)/f.height),el.naturalWidth,el.naturalHeight]
   })
   assert.deepEqual(geometry,[n%3,Math.floor(n/3),1080,2280])
   const bytes=await readFile(new URL(version+'/probe-'+briefs[i].id+'.png',dir))
   assert.ok((await img.getAttribute('src'))==='data:image/png;base64,'+bytes.toString('base64'))
  }
 }
 for(let i=0;i<15;i++){
  await page.locator('#menu button').nth(i).click()
  const n=i%9
  await page.locator('#numbers button').nth(n).click()
  await compare(i,n)
 }
 await page.locator('#view button').last().click()
 assert.equal(await page.locator('.sheet img').count(),18)
 await page.locator('.sheet .crop').nth(2).hover()
 assert.equal(await page.locator('.match').count(),2)
 await capture('grid')
 for(const [width,height] of [[1280,820],[1366,768],[1024,740],[1920,1080]]){
  await page.setViewportSize({width,height})
  const box=await page.locator('.pair').boundingBox()
  assert.ok(box.y+box.height<=height,'Overview extends past the viewport at '+width+'px')
 }
 await page.setViewportSize({width:1280,height:820})
 await page.locator('#count button').first().click()
 assert.equal(await page.locator('.sheet img').count(),6)
 await page.locator('.sheet .crop').nth(2).click()
 await page.locator('#side button').last().click()
 await page.keyboard.press('ArrowRight')
 assert.equal(await page.locator('#zoomId').textContent(),'1 / 3')
 await page.keyboard.press('Escape')
 await page.locator('#view button').first().click()
 await compare(14,0)
 await page.setViewportSize({width:390,height:820})
 await page.selectOption('#selector','4')
 await page.locator('#count button').last().click()
 await page.locator('#numbers button').nth(3).click()
 await compare(4,3)
 await capture('mobile')
 await page.locator('.sheet .crop').last().click()
 await capture('zoom')
 await page.locator('#side button').first().click()
 await page.locator('#forward').click()
 await page.locator('#close').click()
 await page.locator('#numbers button[aria-pressed=true]').filter({hasText:'5'}).waitFor()
 await compare(4,4)
 await page.setViewportSize({width:320,height:568})
 await capture('small')
 await page.locator('#view button').last().click()
 await capture('small-grid')
 await page.locator('.sheet .crop').first().click()
 await capture('small-zoom')
 assert.deepEqual(errors,[])
 console.log('Passed offline capture comparison, keyboard, zoom and viewport checks')
}finally{await browser.close()}
