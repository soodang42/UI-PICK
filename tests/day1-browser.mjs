import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {readFile} from 'node:fs/promises'

const url=process.argv[2]||pathToFileURL('dist/index.html').href
const browser=await chromium.launch({channel:'chrome'})
try {
  for(const surface of ['app','web','both']){
    const page=await browser.newPage({viewport:{width:1440,height:900},offline:url.startsWith('file:'),reducedMotion:'reduce'})
    const issues=[]
    page.on('pageerror',error=>issues.push(error.message))
    page.on('request',req=>{if(/^https?:/.test(req.url())&&new URL(req.url()).origin!==new URL(url).origin)issues.push(req.url())})
    page.setDefaultTimeout(6000)
    const q=s=>page.locator(s)
    const button=name=>page.getByRole('button',{name,exact:true})
    const click=async name=>button(name).click()
    const state=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('uipick.v1.projects'))[0])
    const saved=async (expression,arg)=>page.waitForFunction(expression,arg)
    const screenShot=name=>page.screenshot({path:'.local/qa/day1-'+surface+'-'+name+'.png'})
    try {
      await page.goto(url)
      await q('[data-surface="'+surface+'"]').click()
      await q('.ip-write textarea').fill('프로젝트 이름: 모아\n유용한 글을 모으고 주제별로 분류합니다.\n- 주제별 탐색\n- 글 저장\n- 검색')
      await click(url.startsWith('file:')?'디자인 시작':'AI 없이 빠른 초안')
      if(surface!=='web'){
        await q('.fl-board').waitFor()
        await click(surface==='both'?'앱 편집':'디자인 편집')
        await q('.ip-os').click()
        await q('.ip-preview').getByRole('button',{name:'Android',exact:true}).click()
        await q('.ip-settings .primary').click()
        await q('.editor .ph-android').first().waitFor()
        const current=await state()
        assert.deepEqual(current.targets,['iOS','Android'])
        assert.equal(current.device,'Android')
        assert.equal(current.appViews.Android.screenId,current.selectedScreen)
        const selector=q('select[aria-label="화면 전환"]')
        const next=await selector.locator('option').evaluateAll((options,id)=>options.find(o=>o.value!==id)?.value,current.selectedScreen)
        assert.ok(next)
        await selector.selectOption(next)
        await saved(id=>JSON.parse(localStorage.getItem('uipick.v1.projects'))[0].selectedScreen===id,next)
        assert.equal((await state()).appViews.iOS.screenId,current.selectedScreen)
        await screenShot('editor')
        if(surface==='both')await click('웹 편집')
      }
      if(surface!=='app'){
        await q('.wb-editor').waitFor()
        await screenShot('web')
        await q('.u-current').click()
        await click('기획 원문과 첨부')
        const body=await page.getByLabel('기획 원문',{exact:true}).inputValue()
        await q('dialog input[type=file]').setInputFiles({name:'수정.txt',mimeType:'text/plain',buffer:Buffer.from('레이아웃 변경')})
        await click('수정.txt 첨부 취소')
        assert.equal(await page.getByLabel('기획 원문',{exact:true}).inputValue(),body)
        await click('기획 자료 저장')
        await q('dialog').waitFor({state:'hidden'})
        assert.equal((await state()).idea,body)
        await q('.wb-layout summary').click()
        for(const [label,width,gap] of [['PC',1366,28],['태블릿',768,21],['모바일',412,9]]){
          await click(label)
          await page.getByLabel('화면 너비',{exact:true}).fill(String(width))
          await page.getByLabel('간격',{exact:true}).fill(String(gap))
        }
        await page.getByLabel('섹션 제목',{exact:true}).fill('모아')
        await click('섹션 잠금')
        await button('섹션 잠금 해제').waitFor()
        const before=await state()
        assert.equal(before.web.pages[0].sections[0].locked,true)
        assert.deepEqual(Object.values(before.web.layouts).map(x=>[x.width,x.gap]),[[1366,28],[768,21],[412,9]])
        await q('.wb-play').click()
        await q('.wb-site-cta').first().click()
        await q('.wb-site').getByText('홈으로',{exact:true}).first().waitFor()
        await q('.wb-play').click()
        assert.deepEqual(await state(),before,'Runtime navigation must be transient')
        if(surface==='both'){
          await click('앱 편집');await q('.editor .ph-android').first().waitFor()
          await click('웹 편집')
        }
      }
      const original=await state()
      assert.equal(original.surface,surface)
      assert.equal(original.schemaVersion,2)
      assert.ok(original.requirements.length)
      assert.ok(original.graph.length)
      await page.reload()
      await q(surface==='app'?'.editor':'.wb-editor').waitFor()
      assert.deepEqual(await state(),original,'State after refresh')
      await click('내보내기')
      const file=await Promise.all([page.waitForEvent('download'),click('JSON')]).then(([d])=>d)
      const json=await readFile(await file.path(),'utf8')
      const exported=JSON.parse(json)
      assert.equal(exported.version,2)
      assert.deepEqual(exported.project,original)
      await q('.u-current').click()
      await q('.u-menu').getByText('내 프로젝트',{exact:true}).click()
      await q('input[type=file]').setInputFiles({name:'project.json',mimeType:'application/json',buffer:Buffer.from(json)})
      await q(surface==='app'?'.editor':'.wb-editor').waitFor()
      const restored=await state()
      assert.notEqual(restored.id,original.id)
      assert.deepEqual({...restored,id:original.id,updated:original.updated},original,'Export/import round trip')
      assert.deepEqual(issues,[])
      console.log('PASS',surface,'independent layout, links, locks, persisted state, JSON round trip')
    }catch(error){
      await screenShot('error')
      console.error(surface,issues)
      throw error
    }finally{await page.close()}
  }
}finally{await browser.close()}
