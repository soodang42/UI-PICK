import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {readFile} from 'node:fs/promises'
import {chromium} from 'playwright'

// Exercise the same self-contained file the reviewers receive.
const url=new URL('../docs/mobile/UI-PICK-review-day21.html',import.meta.url).href
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
  for(const width of [390,1440]){
    const page=await browser.newPage({offline:true,viewport:{width,height:900}})
    const errors=[]
    page.on('pageerror',error=>errors.push(error.message))
    page.on('console',message=>{
      if(message.type()==='error')errors.push(message.text())
    })
    await page.route(/^https?:/,route=>{
      errors.push('External request '+route.request().url())
      return route.abort()
    })
    await page.goto(url)
    await page.locator('#reviewer').selectOption('B')
    await page.locator('#begin button').click()
    const frame=page.frameLocator('#screen')
    await frame.locator('.ph-frame[data-screen=home]').waitFor()
    await frame.getByRole('button',{name:'세탁기 기록 남기기',exact:true}).click()
    await frame.locator('.ph-frame[data-screen=co-view-1]').waitFor()
    assert.equal(await page.locator('#screen').getAttribute('sandbox'),'allow-scripts')
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true)
    await page.locator('#next').click()
    const counter=frame.locator('.co-counter')
    const value=counter.locator('b')
    await value.waitFor()
    const initial=Number(await value.innerText())
    await counter.getByRole('button',{name:'늘리기',exact:true}).click()
    assert.equal(Number(await value.innerText()),initial+1)
    await counter.getByRole('button',{name:'줄이기',exact:true}).click()
    assert.equal(Number(await value.innerText()),initial)
    await counter.getByRole('button',{name:'늘리기',exact:true}).click()
    await page.locator('#yes').check()
    await page.locator('#reset-preview').click()
    await value.filter({hasText:new RegExp('^'+initial+'$')}).waitFor()
    assert.equal(await page.locator('#yes').isChecked(),true,'Reset must preserve the survey answer')

    for(let n=3;n<=10;n++){
      await page.locator('#next').click()
      await frame.locator('.ph-frame').waitFor()
      assert.equal(await page.locator('#screen').getAttribute('title'),n+'번째 요청의 앱 직접 체험')
      assert.equal(await frame.getByText(/원문 제외/).count(),0,'Keep the visible labels from the public fixture')
    }
    assert.equal(await page.locator('#next').isDisabled(),true)
    await page.reload()
    await page.locator('#reviewer').selectOption('B')
    await page.locator('#begin button').click()
    assert.equal(await page.locator('#number').textContent(),'1 / 10')
    await page.locator('#next').click()
    assert.equal(await page.locator('#yes').isChecked(),true)
    if(width===1440){
      await page.locator('#prev').click()
      for(let n=1;n<=10;n++){
        await page.locator('#yes').check()
        if(n<10)await page.locator('#next').click()
      }
      const [download]=await Promise.all([page.waitForEvent('download'),page.locator('#download').click()])
      const saved=JSON.parse(await readFile(await download.path(),'utf8'))
      assert.equal(saved.reviewer,'B')
      assert.equal(saved.version,'ui-pick.review/2')
      assert.equal(saved.answers.length,10)
      await page.locator('#back').click()
      await page.locator('summary').first().click()
      const inputs=['A','B','C'].map(reviewer=>({
        name:reviewer+'.json',
        mimeType:'application/json',
        buffer:Buffer.from(JSON.stringify({...saved,reviewer,responseId:randomUUID()}))
      }))
      const stale={...inputs[0],buffer:Buffer.from(JSON.stringify({...saved,version:'ui-pick.review/1'}))}
      const selectFiles=page.locator('#files')
      await selectFiles.setInputFiles([stale,...inputs.slice(1)])
      await page.locator('#error').filter({hasText:'이 검토판'}).waitFor()
      await selectFiles.setInputFiles(inputs)
      await page.getByRole('heading',{name:'10 / 10개 통과 · 목표 달성'}).waitFor()
    }
    assert.deepEqual(errors,[])
    await page.close()
    console.log('PASS interactive review at '+width+'px')
  }
}finally{
  await browser.close()
}
