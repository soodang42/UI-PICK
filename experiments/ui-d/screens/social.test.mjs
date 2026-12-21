import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {fileURLToPath} from 'node:url'
import {readFileSync} from 'node:fs'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const browser=await chromium.launch({channel:'chrome',headless:true})
const site='https://studio.test/',html=readFileSync('preview.html')
const errors=[],network=[]
try{
 const pg=await browser.newPage({viewport:{width:1430,height:977},reducedMotion:'reduce',permissions:['clipboard-read','clipboard-write']})
 pg.on('pageerror',e=>errors.push(e.message))
 await pg.route('**/*',r=>{
  const u=new URL(r.request().url())
  if(u.origin+'/'===site&&u.pathname==='/')return r.fulfill({contentType:'text/html',body:html})
  network.push(u.href.slice(0,100));return r.abort()
 })
 pg.setDefaultTimeout(4000)
 const open=async(key,extra='')=>{
  await pg.goto(site+'?login=1'+extra+'#'+key)
  await pg.locator('.auth-page:visible').first().waitFor()
  await pg.evaluate(()=>document.fonts.ready)
  await pg.evaluate(()=>Promise.all(Array.from(document.images).filter(i=>i.closest('.auth-page')).map(i=>i.decode())))
 }
 const frame=i=>pg.locator('main:not([hidden]) .stage-wrap:not([hidden])').nth(i)
 const click=(i,q)=>frame(i).locator(q).click()
 const act=(i,what)=>click(i,'[data-go="'+what+'"]')
 const show=(i,view)=>frame(i).locator('[data-view="'+view+'"]').waitFor()
 const back=i=>frame(i).locator('[data-qa=back]').last().click()
 const capture=async name=>{await pg.waitForTimeout(250);await pg.screenshot({path:'shots/member/'+name+'.png'})}
 const sign=async(i,method)=>{
  const p=frame(i)
  if(!await p.locator('[data-provider='+method+']').count())await act(i,'more')
  await act(i,method)
  assert.ok(await p.locator('.lg-sheet').isVisible())
  if(['email','phone'].includes(method)){
   await act(i,'continue')
   await p.locator('.lg-code').waitFor()
   await back(i)
   await act(i,'continue')
  }
  await act(i,'continue')
  assert.equal(await p.locator('.auth-page').count(),0)
  await click(i,'[data-account=my]');await show(i,'my')
  assert.ok(await p.locator('.mp-prof small').innerText().then(t=>t.includes(({kakao:'카카오',naver:'네이버',apple:'Apple',google:'Google',phone:'휴대폰',email:'이메일'})[method])))
  await act(i,'settings');await act(i,'logout');await act(i,'cancel')
  await act(i,'logout');await act(i,'confirm')
  await click(i,'[data-account=my]');await act(i,'login')
  assert.equal(await p.locator('[data-recent]').getAttribute('data-provider'),method)
 }
 await open('tide')
 await capture('login-tide')
 await pg.click('[data-share]')
 assert.match(await pg.evaluate(()=>navigator.clipboard.readText()),/\?login=1#tide$/)
 await act(0,'apple');await act(1,'naver');await act(2,'google')
 await capture('login-confirm')
 for(const i of [0,1,2]){await back(i);assert.equal(await frame(i).locator('.lg-sheet').count(),0)}
 for(const [i,method] of [[0,'kakao'],[1,'naver'],[2,'google']])await sign(i,method)
 await pg.reload();await pg.locator('.auth-page:visible').first().waitFor()
 for(const [i,method] of [[0,'kakao'],[1,'naver'],[2,'google']]){
  assert.equal(await frame(i).locator('[data-recent]').getAttribute('data-provider'),method)
  await click(i,'.lg-last button')
  assert.equal(await frame(i).locator('.lg-last').count(),0)
 }
 await sign(0,'apple')
 await open('stage','&os=android')
 await capture('login-stage')
 await sign(0,'email')
 await open('film','&w=360&h=800')
 await capture('login-film')
 await sign(1,'phone')
 await act(0,'guest');await click(0,'[data-account=my]');await act(0,'login');await show(0,'login')
 await act(2,'more');await act(2,'naver');await act(2,'continue');await click(2,'[data-account=my]');await act(2,'privacy');await act(2,'clear');await act(2,'confirm');await show(2,'intro')
 await act(2,'signin');assert.equal(await frame(2).locator('[data-recent]').count(),0)
 await pg.goto(site+'?start=1#film')
 await pg.locator('.start-view').first().waitFor()
 await act(0,'signin');await click(0,'[data-account=my]');assert.equal(await frame(0).locator('.mp-prof b').innerText(),'게스트')
 await act(1,'signin');await show(1,'login');await back(1);await show(1,'intro')
 for(const width of [320,360,375,390,412,850,930,1280]){
  await pg.setViewportSize({width,height:845})
  await open('campus','&os=android&test='+width)
  await pg.locator('.show-login').click()
  assert.equal(await pg.evaluate(()=>document.documentElement.scrollWidth),width,'overflow '+width)
  if(width===390)await capture('login-mobile')
  await pg.locator('.ui-mode button').last().click()
  await pg.locator('.stage-wrap:visible .auth-page').first().waitFor()
 }
 assert.deepEqual(network,[])
 assert.deepEqual(errors,[])
 console.log('4 providers · email and phone demo · guest · confirmation and cancel · recent after reload · logout · clear · share · eight widths passed. No external requests.')
}finally{await browser.close()}
