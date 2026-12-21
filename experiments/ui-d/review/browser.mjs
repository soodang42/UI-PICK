import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {panel,here} from './check.mjs'
import {pathToFileURL} from 'node:url'
import {join} from 'node:path'
import {readFileSync,mkdirSync} from 'node:fs'

// Synthetic visual fixtures exist in memory only. They never enter the rating folder.
const sample='data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="390" height="790"><rect width="390" height="790" rx="33" fill="#1b433e"/><circle cx="195" cy="242" r="100" fill="#ccdaca"/><text x="195" y="473" text-anchor="middle" fill="white" font-size="40">화면 시험</text></svg>')
const apps=['첫 앱','두 번째 앱'].map((title,i)=>({title,prompt:'기기에서 실제로 도움 되는 시안을 골라 보세요.',variants:[1,2,3].map(j=>'sj-test'+i+'-0'+j)}))
const test=panel({apps,bridges:[],sh:new Map()},()=>sample,false)
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND']})
try{
  for(const width of [1366,768,360]){
    const ctx=await browser.newContext({offline:true,viewport:{width,height:900},acceptDownloads:true})
    const page=await ctx.newPage()
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push('네트워크 요청')})
    await page.goto(pathToFileURL(join(here,'review.html')).href)
    const actual=await page.locator('.card').count()
    if(actual){
      assert(await page.locator('.card img').evaluateAll(images=>images.every(i=>i.naturalWidth>0)))
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
      if(process.argv.includes('--capture')){
        mkdirSync(join(here,'local'),{recursive:true})
        await page.screenshot({path:join(here,'local','review-'+width+'.png'),fullPage:true})
      }
    }
    await page.goto('about:blank')
    await page.setContent(test.html)
    assert.equal(await page.locator('.card').count(),3)
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    await page.locator('.preview').first().click()
    assert(await page.locator('#view').isVisible())
    await page.locator('#close').click()
    await page.locator('.pick').first().click()
    await page.locator('textarea').first().fill('시험용, 실제 평가 아님')
    assert.equal(await page.locator('#count').innerText(),'1 / 6')
    await page.locator('#next').click()
    assert.equal(await page.locator('h1').innerText(),'두 번째 앱')
    await page.locator('#prev').click()
    await page.locator('#who').selectOption('r2')
    assert.equal(await page.locator('#count').innerText(),'0 / 6')
    await page.locator('#who').selectOption('r1')
    assert.equal(await page.locator('#count').innerText(),'1 / 6')
    const download=page.waitForEvent('download')
    await page.locator('#export').click()
    const file=await download
    assert.equal(file.suggestedFilename(),'home-r1.json')
    const data=JSON.parse(readFileSync(await file.path(),'utf8'))
    assert.equal(Object.values(data.votes).filter(v=>v.grade===2).length,1)
    await page.locator('textarea').first().fill('')
    page.once('dialog',d=>d.accept())
    await page.locator('#file').setInputFiles(await file.path())
    await page.waitForFunction(()=>document.getElementById('count').textContent==='1 / 6',{},{timeout:3000})
    assert.deepEqual(errors,[])
    await ctx.close()
    console.log(width+'px · 실제 첫 묶음 '+actual+'안 · 별도 모의 입력으로 평가·확대·이동·저장·복원 확인')
  }
}finally{await browser.close()}
