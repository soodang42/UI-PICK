import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright'
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-gpu']})
try{
 for(const width of [1440,390]){
  const page=await browser.newPage({viewport:{width,height:950},offline:true,reducedMotion:'reduce'})
  const errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(12000)
  await page.goto(pathToFileURL('dist/index.html').href)
  await page.locator('.home-sample.art-pet').click()
  const state=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('uipick.v1.projects'))[0])
  const panel=async name=>{if(width<600)await page.locator('.ed-mobile').getByRole('button',{name,exact:true}).click()}
  const select=async()=>{await panel('화면');await page.locator('.ed-stage [data-element=request]').click();await panel('속성')}
  await select()
  const initial=await state(),old=initial.screens[0].elements.find(e=>e.id==='request')
  await page.locator('.se-locks summary').click()
  await page.getByRole('checkbox',{name:'위치 잠금',exact:true}).check()
  await page.getByRole('checkbox',{name:'색상 잠금',exact:true}).check()
  await page.getByRole('spinbutton',{name:'X',exact:true}).fill('30')
  assert.equal((await state()).screens[0].elements.find(e=>e.id==='request').style?.x,old.style?.x)
  await page.getByRole('button',{name:'분홍 배경',exact:true}).click()
  assert.equal((await state()).screens[0].elements.find(e=>e.id==='request').style?.bg,old.style?.bg)
  const fill=()=>page.locator('.ed-stage [data-element=request] .ph-button').evaluate(e=>getComputedStyle(e).backgroundColor)
  const before=await fill()
  await page.locator('.ins-title [title="선택 해제"]').click()
  await page.getByRole('button',{name:'#8857ec',exact:true}).click()
  assert.equal((await state()).design.accent,'#8857ec')
  assert.equal(await fill(),before,'Global theme must preserve inherited locked color')
  await select()
  await page.locator('.se-locks summary').click()
  await page.getByRole('checkbox',{name:'위치 잠금',exact:true}).uncheck()
  await page.getByRole('combobox',{name:'배치 적용 범위',exact:true}).selectOption('device')
  await page.getByRole('spinbutton',{name:'X',exact:true}).fill('18')
  const ios=await state(),element=ios.screens[0].elements.find(e=>e.id==='request')
  assert.equal(element.platformStyle.iOS.x,18)
  assert.equal(element.style?.x,old.style?.x)
  await panel('화면')
  await page.locator('.ip-os').click()
  const settings=page.getByRole('dialog',{name:'개발 대상과 미리보기',exact:true})
  await settings.locator('.ip-preview').getByRole('button',{name:'Android',exact:true}).click()
  await settings.getByRole('button',{name:'적용',exact:true}).click()
  assert.equal((await state()).device,'Android')
  assert.equal(await page.locator('.ed-stage [data-element=request]').evaluate(e=>e.style.left),'')
  await page.locator('.ed-toolbar [title="실행 취소"]').click()
  assert.equal((await state()).device,'iOS')
  assert.equal(await page.locator('.ed-stage [data-element=request]').evaluate(e=>e.style.left),'18px')
  if(width<600)await page.locator('.ed-mobile button').first().click()
  await page.locator('.ed-tabs').getByRole('button',{name:'배치 순서',exact:true}).click()
  const choices=page.locator('.ed-layer input:not(:disabled)')
  await choices.nth(0).check();await choices.nth(1).check()
  await page.getByRole('button',{name:'그룹화',exact:true}).click()
  await choices.nth(0).check();await choices.nth(1).check()
  const grouped=(await state()).screens
  await page.getByRole('button',{name:'선택한 그룹 복제',exact:true}).click()
  assert.equal((await state()).screens[0].elements.length,grouped[0].elements.length+2)
  await panel('화면')
  await page.locator('.ed-toolbar [title="실행 취소"]').click()
  assert.deepEqual((await state()).screens,grouped)
  // Open the same stored document as a web project to exercise the real commit boundary.
  await page.evaluate(()=>{
   const key='uipick.v1.projects',p=JSON.parse(localStorage.getItem(key))[0]
   p.surface='both';p.activeSurface='web'
   p.web={viewport:'desktop',selectedPage:'web-home',layouts:{desktop:{width:1440,columns:3,gap:24,gutter:72},tablet:{width:820,columns:2,gap:20,gutter:32},mobile:{width:390,columns:1,gap:16,gutter:20}},pages:[{id:'web-home',name:'웹 확인',roles:['a'],sections:[{id:'web-button',kind:'pattern',title:'연결 버튼',body:'',pattern:{id:'web-ui',type:'primary-button',label:'연결 버튼',action:'demo'}}]}]}
   localStorage.setItem(key,JSON.stringify([p]))
  })
  await page.reload()
  if(width<600)await page.getByRole('button',{name:'디자인 속성',exact:true}).click()
  await page.locator('.se-locks summary').click()
  await page.getByRole('checkbox',{name:'글꼴 잠금',exact:true}).check()
  await page.getByRole('checkbox',{name:'여백 잠금',exact:true}).check()
  await page.locator('.wb-fine summary').click()
  await page.getByRole('combobox',{name:'UI 글꼴',exact:true}).selectOption('Arial')
  await page.getByRole('spinbutton',{name:'UI 여백',exact:true}).fill('25')
  const web=(await state()).web.pages[0].sections[0].pattern
  assert.equal(web.style?.font,undefined);assert.equal(web.style?.pad,undefined)
  await page.getByRole('spinbutton',{name:'UI 여백',exact:true}).blur()
  await page.getByRole('checkbox',{name:'글꼴 잠금',exact:true}).locator('..').click()
  assert.equal(await page.getByRole('checkbox',{name:'글꼴 잠금',exact:true}).isChecked(),false)
  await page.getByRole('combobox',{name:'UI 글꼴',exact:true}).selectOption('Arial')
  assert.equal((await state()).web.pages[0].sections[0].pattern.style.font,'Arial')
  await page.reload()
  assert.equal((await state()).web.pages[0].sections[0].pattern.locks.spacing,true)
  assert.equal((await state()).web.pages[0].sections[0].pattern.style.font,'Arial')
  assert.deepEqual(errors,[])
  console.log(width+'px: real editor locks, inherited colors, OS layout isolation, web editing and reload passed')
  await page.close()
 }
}catch(error){
 const page=browser.contexts().at(-1)?.pages().at(-1)
 if(page){
  await page.screenshot({path:'.local/qa/day6-editor-failure.png',fullPage:true,timeout:5000}).catch(()=>{})
  console.log(JSON.stringify(await page.evaluate(()=>{const p=JSON.parse(localStorage.getItem('uipick.v1.projects'))?.[0];return {web:p?.web?.pages[0]?.sections[0],history:p?.history?.slice(-5)}})))
 }
 throw error
}finally{await browser.close()}
