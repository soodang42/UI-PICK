import assert from 'node:assert/strict'
import {readFile, writeFile} from 'node:fs/promises'
import {chromium} from 'playwright'

// Run from the repository root after node build.mjs. All HTTP is intercepted.
const html = (await readFile('dist/index.html','utf8')).replace("connect-src 'none'", "connect-src 'self'")
const browser = await chromium.launch({channel: 'chrome', headless: true})
const report = {chrome: browser.version(), transport: 'Playwright local fixtures', results: []}
const origin = 'http://127.0.0.1:18768'
const failures = []
try {
  for (const [device,width] of [['iOS',1440],['Android',390]]) {
    const page = await browser.newPage({viewport:{width,height:940},serviceWorkers:'block',reducedMotion:'reduce'})
    page.setDefaultTimeout(6500)
    page.on('pageerror', e=>failures.push(e.message))
    let mode, release, posted = 0
    await page.route('**/*', async route=>{
      const req=route.request(), url=new URL(req.url())
      if (url.origin!==origin) { failures.push('unexpected origin'); return route.abort() }
      if (url.pathname==='/') return route.fulfill({contentType:'text/html',body:html})
      if (url.pathname==='/api/status') return route.fulfill({json:{
        available:true, model:'mock', token:'mock', remaining_krw:mode==='empty'?0:1000
      }})
      if (url.pathname==='/api/session/finish') return route.fulfill({json:{ok:true}})
      if (url.pathname!=='/api/recommend') { failures.push(url.pathname); return route.abort() }
      posted++
      const data=req.postDataJSON()
      if (mode==='network') return route.abort('internetdisconnected')
      if (mode==='budget') return route.fulfill({status:402,json:{error:'budget_exceeded'}})
      if (mode==='timeout' || mode==='cancel') await new Promise(resolve=>{release=resolve})
      const ranking=data.candidate_ids.slice(0,3).reverse().map(id=>({id,reason:'검증용'}))
      if (mode==='invalid') ranking[0].id='unknown-item'
      const edits=data.task==='edit'?[{target_id:data.allowed_targets[0],property:'size',value:'18'}]:[]
      await route.fulfill({json:{source:'ai',model:'mock',questions:[],ranking,edits,warning:false}}).catch(()=>{})
    })
    const q=s=>page.locator(s)
    const button=name=>page.getByRole('button',{name,exact:true})
    const snapshot=()=>page.evaluate(()=>localStorage.getItem('uipick.v1.projects'))
    const order=()=>q('.lib-item').evaluateAll(items=>items.map(x=>x.dataset.pattern))
    function record(test,ok,message) {
      report.results.push({device,width,test,ok,message})
      console.log(device,test,ok,message)
      if (!ok) failures.push(device+' '+test)
    }
    try {
      await page.goto(origin)
      await q('[data-surface="app"]').first().click()
      await page.getByLabel('사용할 휴대폰').selectOption(device)
      await q('.ip-write textarea').fill('시립 악보 보관소에서 희귀 악보 열람 날짜를 신청하고 예약을 변경하는 앱')
      await button('AI 없이 빠른 초안').click()
      await q('.fl-board').waitFor()
      await q('.u-nav').getByText('디자인 모음',{exact:true}).click()
      await q('.lib-tabs').getByText('프로젝트 맞춤').click()
      await q('[aria-label="기능별 보기"]').selectOption('날짜와 시간')
      await button('AI 추천받기').waitFor()
      const before=await snapshot(), initial=await order()
      assert.ok(initial.length>=3)
      assert.deepEqual(JSON.parse(before)[0].targets,[device])
      mode='empty'
      await button('AI 추천받기').click()
      await button('연결 다시 확인').waitFor()
      const submit=button('동의하고 추천받기')
      const status=await q('.pick-ai-state').innerText()
      record(mode,(await submit.isDisabled()) && posted===0 && /한도/.test(status),status)
      await page.keyboard.press('Escape')
      // Advance the browser clock only. Exercise the real 35s timeout.
      await page.clock.install()
      for (mode of ['invalid','network','budget','timeout']) {
        await button(mode==='invalid'?'AI 추천받기':'다시 시도').click()
        assert.match(await page.getByLabel('AI에 보낼 요청').inputValue(),/날짜/)
        await Promise.all([page.waitForRequest('**/api/recommend'),submit.click()])
        if (mode==='timeout') await page.clock.fastForward(36000)
        await button('다시 시도').waitFor()
        if (mode==='timeout') release()
        const message=await q('.pick-ai-summary p').first().innerText()
        assert.equal(await q('.pick-ai').getAttribute('data-source'),'rules')
        assert.deepEqual(await order(),initial)
        assert.equal(await snapshot(),before)
        const reason={invalid:/확인할 수 없어|답변|목록/,network:/연결/,budget:/한도/,timeout:/시간/}[mode]
        record(mode,reason.test(message)&&/기본 (추천|순서)/.test(message),message)
      }
      mode='retry'
      await button('다시 시도').click()
      await submit.click()
      await q('.pick-ai[data-source=ai]').waitFor()
      await button('기본 순서로').click()
      assert.deepEqual(await order(),initial)
      assert.equal(await snapshot(),before)
      record(mode,true,'재시도 후 기본 순서와 저장값 일치')
      await button('UI PICK 홈').click()
      await q('.home-sample.art-pet').click()
      if (width<600) await button('화면').click()
      if (JSON.parse(await snapshot())[0].device!==device) {
        await q('.ip-os').click()
        const settings=page.getByRole('dialog',{name:'개발 대상과 미리보기',exact:true})
        await settings.locator('.ip-preview').getByRole('button',{name:device,exact:true}).click()
        await settings.getByRole('button',{name:'적용',exact:true}).click()
      }
      assert.equal(JSON.parse(await snapshot())[0].device,device)
      await q('.ed-stage [data-element=request]').click()
      if (width<600) await button('속성').click()
      await q('.se-locks summary').click()
      await page.getByRole('checkbox',{name:'색상 잠금',exact:true}).check()
      if (width<600) await button('화면').click()
      await button('선택 속성 AI 수정').click()
      const dialog=page.getByRole('dialog',{name:'AI로 선택한 속성만 수정',exact:true})
      await dialog.getByLabel('AI 부분 수정 요청').fill('글자 크기 18px로 변경')
      await dialog.getByLabel(/전송할 요청과 범위/).check()
      mode='cancel'
      const locked=await snapshot()
      assert.ok(await page.getByLabel('AI 부분 수정 요청').inputValue())
      await Promise.all([page.waitForRequest('**/api/recommend'),button('변경안 요청').click()])
      await button('요청 취소').click()
      release()
      await dialog.getByText('요청을 취소했어요.').waitFor()
      await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
      assert.equal(await dialog.locator('.se-change').count(),0)
      assert.equal(await page.getByLabel('AI 부분 수정 요청').inputValue(),'글자 크기 18px로 변경')
      assert.equal(await snapshot(),locked)
      await page.keyboard.press('Escape')
      if (width<600) await button('속성').click()
      assert.ok(await page.getByRole('checkbox',{name:'색상 잠금',exact:true}).isChecked())
      record(mode,true,'늦은 응답 폐기, 잠금 및 저장 프로젝트 전체 일치')
    } catch(e) {
      console.error(e.message.slice(0,500), (await q('body').innerText()).slice(-400))
      failures.push(device+' '+e.message.slice(0,170))
    } finally { await page.close() }
  }
} finally { await browser.close() }
assert.deepEqual(failures,[])
await writeFile(new URL('failures.json',import.meta.url),JSON.stringify(report,null,2)+'\n')
