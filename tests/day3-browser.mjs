import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright'

// No API credentials or running server required. Intercept *every* HTTP request.
const file=process.argv[2]||'dist/index.html'
const url=file.startsWith('file:')?new URL(file):pathToFileURL(file)
const html=(await readFile(url,'utf8')).replace("connect-src 'none'","connect-src 'self'")
const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'})
try{
  for(const width of [1280,390,320]){
    const offline=width===320,web=width===1280
    const page=await browser.newPage({viewport:{width,height:810},offline,reducedMotion:'reduce',
      isMobile:width<600,hasTouch:width<600,serviceWorkers:'block'})
    page.setDefaultTimeout(5000)
    const issues=[],posts=[],finishes=[]
    page.on('pageerror',error=>issues.push(error.message))
    const token='only-for-this-request'
    let response='ai',available=true,release,waitStarted,checks=0
    await page.route('**/*',async route=>{
      const req=route.request()
      if(req.url().startsWith('file:'))return route.continue()
      const path=new URL(req.url()).pathname
      if(path==='/')return route.fulfill({contentType:'text/html',body:html})
      const settings={model:'gemini-local-mock',warning:false,remaining_krw:5000}
      if(path==='/api/status'){
        checks++
        return route.fulfill({json:{...settings,available,token}})
      }
      if(path==='/api/session/finish'){
        finishes.push({data:req.postDataJSON(),token:req.headers()['x-ui-pick'],method:req.method()})
        return route.fulfill({json:{ok:true}})
      }
      if(path!=='/api/recommend'){issues.push(req.url());return route.abort()}
      const data=req.postDataJSON()
      posts.push({data,token:req.headers()['x-ui-pick']})
      const ranking=data.candidate_ids.slice().reverse().slice(0,3).map((id,i)=>({id,reason:'검증한 추천 이유 '+(i+1)}))
      const source=response==='wait'||response==='invalid'?'ai':response
      if(response==='invalid')ranking[0].id='not-registered'
      if(response==='wait')await new Promise(resolve=>{release=resolve;waitStarted()})
      return route.fulfill({json:{...settings,source,ranking,questions:[],fallback_reason:source==='rules'?'timeout':null}})
    })
    const q=s=>page.locator(s)
    const button=name=>page.getByRole('button',{name,exact:true})
    const snapshot=()=>page.evaluate(()=>localStorage.getItem('uipick.v1.projects'))
    const order=()=>q('.lib-item').evaluateAll(nodes=>nodes.map(el=>el.dataset.pattern))
    const state=source=>q('.pick-ai[data-source="'+source+'"]').waitFor()
    const hide=()=>page.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pagehide')))
    const library=async()=>{
      await q('.u-nav').getByText('디자인 모음',{exact:true}).click()
      await q('.lib-tabs').getByText('프로젝트 맞춤').click()
      await state('rules')
    }
    const apply=()=>q('.lib-item > footer button[aria-label$=" 적용"]').first().click()
    const expectFinish=async(completed,action)=>{
      const count=finishes.length,project_id=posts.at(-1).data.project_id
      await Promise.all([page.waitForResponse('**/api/session/finish'),action()])
      await hide()
      await page.waitForTimeout(50)
      assert.equal(finishes.length,count+1)
      assert.deepEqual(finishes.at(-1),{token,data:{project_id,completed},method:'POST'})
    }
    const shot=async name=>{
      await page.screenshot({path:'.local/qa/day3-'+width+'-'+name+'.png'})
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
    }
    try{
      await page.goto(offline?url.href:'http://127.0.0.1:8777/')
      if(web)await q('[data-surface="web"]').click()
      await q('.ip-write textarea').fill('프로젝트 이름: 비공개자료\n나만의 일정 관리와 예약 서비스')
      await button(offline?'디자인 시작':'AI 없이 빠른 초안').click()
      await q(web?'.wb-editor':'.fl-board').waitFor()
      await library()
      assert.ok((await q('.pick-ai').innerText()).includes('기본 추천(규칙)'))
      assert.deepEqual([checks,posts.length],[0,0])
      if(offline){
        assert.equal(await button('AI 추천받기').count(),0)
        await shot('offline')
        assert.deepEqual(issues,[])
        continue
      }
      await button('AI 추천받기').waitFor()
      const goals=q('[aria-label="AI로 비교할 동작"]')
      await goals.selectOption('결정 확인')
      await button('AI 추천받기').click()
      assert.match(await page.getByLabel('AI에 보낼 요청').inputValue(),/결정 확인/)
      await page.keyboard.press('Escape')
      await hide()
      assert.equal(posts.length,0)
      await q('[aria-label="기능별 보기"]').selectOption('날짜와 시간')
      const saved=await snapshot(),before=await order()
      await shot('rules')
      const submit=button('동의하고 추천받기')
      available=false
      await button('AI 추천받기').click()
      await button('연결 다시 확인').waitFor()
      assert.ok(await submit.isDisabled())
      available=true
      await button('연결 다시 확인').click()
      await q('.pick-ai-state').getByText(/local-mock/).waitFor()
      assert.match(await q('.pick-ai-state').innerText(),/사용 예정.*공개/s)
      const text=page.getByLabel('AI에 보낼 요청')
      assert.doesNotMatch(await text.inputValue(),/비공개자료|나만의/)
      await shot('consent')
      await text.fill('   ')
      assert.ok(await submit.isDisabled())
      await text.fill('큰 글씨로 날짜를 고를 수 있게')
      assert.equal(posts.length,0)
      await submit.click()
      await state('ai')
      const first=posts[0],ids=first.data.candidate_ids
      assert.equal(first.token,token)
      assert.deepEqual(first.data,{task:'recommend',project_id:JSON.parse(saved)[0].id,surface:web?'web':'app',
        role:'customer',text:'큰 글씨로 날짜를 고를 수 있게',candidate_ids:ids,consent:true})
      assert.ok(ids.length>=3&&ids.length<=5&&ids.every(id=>before.includes(id)))
      assert.deepEqual(await order(),[...ids].reverse().slice(0,3))
      assert.equal(await snapshot(),saved)
      assert.match(await q('.lib-card-reason').first().innerText(),/검증한 추천 이유 1/)
      await shot('ai')
      await q('.lib-title button').first().click()
      assert.match(await q('.lib-detail').innerText(),/검증한 추천 이유 1/)
      await page.keyboard.press('Escape')
      await button('기본 순서로').click()
      assert.deepEqual(await order(),before)
      async function repeat(mode,name='다시 시도'){
        response=mode
        const ready=mode==='wait'?new Promise(resolve=>waitStarted=resolve):null
        await button(name).click()
        await submit.click()
        if(ready)await ready
      }
      await repeat('rules','AI 추천받기')
      await button('다시 시도').waitFor()
      assert.deepEqual(await order(),before)
      await repeat('invalid')
      await button('다시 시도').waitFor()
      assert.deepEqual(await order(),before)
      await repeat('hybrid')
      await state('hybrid')
      await repeat('wait','다시 추천')
      await button('취소').click()
      release()
      await button('다시 시도').waitFor()
      await repeat('wait')
      await q('[aria-label="주요 이용자"]').selectOption('admin')
      release()
      await button('AI 추천받기').waitFor()
      await page.waitForTimeout(100)
      await state('rules')
      assert.equal(await snapshot(),saved)
      assert.equal(finishes.length,0,'status, filters and retries must not close a session')
      await repeat('hybrid','AI 추천받기')
      await state('hybrid')
      await expectFinish(true,apply)
      assert.notEqual(await snapshot(),saved)

      // Switching projects during a request ends only the old session.
      await library()
      await repeat('wait','AI 추천받기')
      await button('UI PICK 홈').click()
      await expectFinish(false,()=>q('.home-sample.art-pet').click())
      release()
      await library()
      // A popup only becomes part of the app once a trigger is selected.
      await goals.selectOption('결정 확인')
      await repeat('ai','AI 추천받기')
      await state('ai')
      await apply()
      const link=q('.ed-link-option').last()
      await link.waitFor()
      assert.equal(finishes.length,2)
      await page.keyboard.press('Escape')
      await library()
      await goals.selectOption('결정 확인')
      await repeat('ai','AI 추천받기')
      await state('ai')
      await apply()
      await link.waitFor()
      assert.equal(finishes.length,2)
      await expectFinish(true,()=>link.click())
      await library()
      await goals.selectOption('날짜 선택')
      await repeat('ai','AI 추천받기')
      await state('ai')
      assert.notEqual(posts.at(-1).data.project_id,first.data.project_id)
      // A failed write must not be reported as a completed project.
      const previous=await snapshot()
      await page.evaluate(()=>{
        const write=Storage.prototype.setItem
        Storage.prototype.setItem=function(key,value){
          if(key==='uipick.v1.projects')throw new DOMException('Quota exceeded','QuotaExceededError')
          return write.call(this,key,value)
        }
      })
      await apply()
      await q('.editor').waitFor()
      assert.equal(await snapshot(),previous)
      assert.equal(finishes.length,3)
      await expectFinish(false,hide)
      assert.ok(!await page.evaluate(t=>JSON.stringify(localStorage).includes(t)||JSON.stringify(sessionStorage).includes(t),token))
      assert.deepEqual(issues,[])
    }catch(error){
      await page.screenshot({path:'.local/qa/day3-fail.png'})
      console.error(width,issues)
      throw error
    }finally{await page.close()}
  }
  console.log('Day 3 Chrome passed: offline, app, web, consent, ranking, fallback, cancellation, save, quota and session tracking (mock API only).')
}finally{await browser.close()}
