import assert from 'node:assert/strict'
import {chromium} from 'playwright'

// Run after building with node build.mjs. Only the local bundle is loaded.
const url=new URL('../dist/index.html',import.meta.url).href
const projects=()=>JSON.parse(localStorage.getItem('uipick.v1.projects')||'[]')
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
 for(const target of ['iOS','Android','both']){
  const mobile=target!=='both'
  const page=await browser.newPage({offline:true,serviceWorkers:'block',reducedMotion:'reduce',
   viewport:mobile?{width:390,height:844}:{width:1366,height:820},isMobile:mobile,hasTouch:mobile})
  page.setDefaultTimeout(8000)
  const errors=[]
  page.on('pageerror',error=>errors.push(error.message))
  await page.route(/^https?:/,route=>{errors.push(route.request().url());return route.abort()})
  const button=(name,within=page)=>within.getByRole('button',{name,exact:true})
  const input=page.getByLabel('서비스 아이디어')
  const start=button('시안 만들기')
  const os=page.getByLabel('사용할 휴대폰')
  const webControls=page.getByRole('button',{name:/^(웹사이트|웹 편집|앱 \+ 웹|웹)$/})
  try{
   await page.goto(url)
   assert.equal(await os.inputValue(),'both')
   assert.deepEqual(await os.locator('option').evaluateAll(rows=>rows.map(row=>row.value).sort()),['Android','both','iOS'])
   await os.selectOption(target)
   assert.equal(await webControls.count(),0)
   assert.equal(await page.locator('[data-surface=web],[data-surface=both]').count(),0)
   for(const text of ['카페 웹사이트를 만들어 줘','앱과 웹사이트를 같이 만들어 줘','Build a landing page']){
    await input.fill(text)
    assert.match(await page.getByRole('alert').innerText(),/모바일 앱/)
    assert.ok(await start.isDisabled())
    assert.equal(await button('기획 다듬기').count(),0)
    assert.equal(await button('빠른 초안으로 시작').count(),0)
    await input.press('Enter')
    assert.equal(await input.inputValue(),text)
    assert.equal(await page.locator('dialog[open],.u-load,.editor,.wb-editor').count(),0)
    assert.deepEqual(await page.evaluate(projects),[])
   }
   const allowed=['읽은 웹툰을 기록하는 앱','웹캠으로 운동 자세를 확인하는 앱']
   for(const text of allowed){
    await input.fill(text)
    assert.ok(await start.isEnabled(),text)
    assert.equal(await page.getByRole('alert').count(),0)
    assert.equal(await os.inputValue(),target)
   }
   await page.getByLabel('기획 파일 선택').setInputFiles({
    name:'brief.txt',mimeType:'text/plain',buffer:Buffer.from('웹사이트를 만들어 줘')
   })
   await page.getByRole('alert').filter({hasText:'모바일 앱'}).waitFor()
   assert.ok(await start.isDisabled())
   await button('brief.txt 첨부 취소').click()
   assert.ok(await start.isEnabled())
   if(mobile){
    await input.fill(allowed[target==='iOS'?0:1])
    await button('시안 만들기').click()
    await button('없어요, AI에 맡길게요').click()
    await button('이걸로 시작').first().waitFor()
    assert.equal(await webControls.count(),0)
    await button('이걸로 시작').first().click()
   }else{
    await input.fill('')
    await button('운동 기록').click()
    await input.press('Enter')
    await button('없어요, AI에 맡길게요').click()
    await button('이걸로 시작').first().click()
   }
   await page.locator('.editor').waitFor()
   assert.equal(await webControls.count(),0)
   const [app]=await page.evaluate(projects)
   assert.equal(app.surface,'app')
   assert.equal(app.activeSurface,'app')
   assert.equal(app.web,undefined)
   assert.deepEqual(app.targets,mobile?[target]:['iOS','Android'])
   if(mobile)assert.equal(app.idea,allowed[target==='iOS'?0:1])
   if(!mobile){
    // Seed valid older website and mixed projects and mark the website active.
    const layouts={desktop:[1440,3],tablet:[820,2],mobile:[390,1]}
    const web={viewport:'desktop',selectedPage:'legacy',pages:[{id:'legacy',name:'홈',sections:[]}],
     layouts:Object.fromEntries(Object.entries(layouts).map(([key,[width,columns]])=>[key,{width,columns,gap:16,gutter:20}]))}
    const archive=['web','both'].map(surface=>({...app,id:'old-'+surface,name:'old-'+surface,surface,activeSurface:'web',web}))
    await page.evaluate(([app,...old])=>{
     localStorage.setItem('uipick.v1.projects',JSON.stringify([...old,app]))
     localStorage.setItem('uipick.v1.active',JSON.stringify(old[0].id))
     localStorage.setItem('ui-pick.export.'+app.id,JSON.stringify({platform:'React',tool:'Codex',custom:''}))
    },[app,...archive])
    await page.reload()
    await page.locator('.editor').waitFor()
    assert.equal(await webControls.count(),0)
    await page.locator('.ip-os').click()
    await button('Android',page.locator('.ip-preview')).click()
    await button('적용',page.locator('.ip-settings')).click()
    await page.locator('.editor .ph-android').first().waitFor()
    // A blank screen is made from the screen library.
    await button('앱 화면').click()
    await button('화면 추가').first().click()
    await button('직접 만들기').click()
    await page.getByLabel('새 화면 이름').fill('운동 시간 설정')
    await page.getByRole('dialog').locator('button.btn.primary').click()
    await page.waitForFunction(()=>JSON.parse(localStorage.getItem('uipick.v1.projects'))[0].screens
     .some(screen=>screen.name==='운동 시간 설정'))
    const [edited,...saved]=await page.evaluate(projects)
    assert.equal(edited.id,app.id)
    assert.equal(edited.device,'Android')
    assert.equal(edited.screens.length,app.screens.length+1)
    assert.deepEqual(saved,archive)
    await button('내보내기').click()
    await button('개발 지시서 · 백업').click()
    await button('지시서 설정 변경').click()
    const env=page.getByLabel('개발 환경',{exact:true})
    assert.ok(['Flutter','React Native'].includes(await env.inputValue()))
    assert.equal(await env.locator('option').filter({hasText:/^(React|HTML\/CSS\/JavaScript)$/}).count(),0)
    await button('UI PICK 홈').click()
    await button('내 프로젝트').click()
    await page.locator('.home-file-row').waitFor()
    assert.equal(await page.locator('.home-file-row').count(),1)
    await page.getByLabel('프로젝트 JSON 선택').setInputFiles({name:'web.json',mimeType:'application/json',
     buffer:Buffer.from(JSON.stringify({version:2,project:archive[0]}))})
    await page.locator('.u-toast').filter({hasText:'앱 전용'}).waitFor()
    assert.deepEqual(await page.evaluate(projects),[edited,...archive])
   }
   assert.deepEqual(errors,[])
   console.log('PASS mobile-only offline',target)
  }finally{await page.close()}
 }
}finally{await browser.close()}
