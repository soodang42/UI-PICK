import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {chromium} from 'playwright'

// In-memory page with intercepted traffic. No external requests, no AI credits.
const app=await build({entryPoints:['src/main.tsx'],bundle:true,minify:true,write:false,outfile:'app.js',
 target:'chrome114',format:'iife',jsx:'automatic',loader:{'.woff2':'dataurl','.webp':'empty'}})
const bundle=suffix=>app.outputFiles.find(f=>f.path.endsWith(suffix)).text
const html='<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+
 '<style>'+bundle('.css')+'</style><body><div id="root"></div><script>'+bundle('.js').replace(/<\/script/gi,'<\\/script')+'</script></body>'
const plan={name:'모의 기획',directions:['목록','지도','주문'],bindings:'위치',screens:[{name:'홈',goal:'목록 보기'}]}
const browser=await chromium.launch({channel:'chrome'})
try{
 for(const [test,text,width,height] of [
  ['apply','카페 앱 만들어 줘',1280,920],
  ['skip','파란색 운동 기록 앱',390,844],
  ['custom','포근한 카페 웹사이트',360,680],
  ['direct','친구들과 웹캠을 켜고 공부하는 웹사이트를 만들고 싶어. 집중 시간을 기록하고 달력에서 비교하고 싶어.',390,844],
  ['specified','민트색 깔끔한 운동 기록 앱',1280,850],
  ['auto','운동 앱 알아서 만들어줘',1280,850],
  ['close','쇼핑몰',390,844]
 ]){
  const page=await browser.newPage({viewport:{width,height},isMobile:width<600,hasTouch:width<600,
   reducedMotion:'reduce',serviceWorkers:'block'})
  page.setDefaultTimeout(6000)
  const errors=[],calls=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.route('**/*',route=>{
   const req=route.request(),url=new URL(req.url())
   if(url.origin!=='http://127.0.0.1:19191')return route.abort()
   if(url.pathname==='/')return route.fulfill({contentType:'text/html',body:html})
   if(url.pathname==='/api/status')return route.fulfill({json:{
    available:true,staged:true,independent:true,adaptive:true,explore:true,
    token:'fake',model:'mock',compose:true,compose_max_krw:1,detail_max_krw:10,remaining_krw:1000}})
   if(url.pathname!=='/api/compose')return route.abort()
   calls.push(req.postDataJSON())
   return route.fulfill({json:{mode:'ai',source:'ai',design:plan,remaining_krw:1000}})
  })
  const button=name=>page.getByRole('button',{name,exact:true})
  const input=page.getByLabel('서비스 아이디어',{exact:true})
  const dialog=page.getByRole('dialog',{name:'디자인 방향을 정해 볼까요?'})
  try{
   await page.goto('http://127.0.0.1:19191/')
   await input.fill(text)
   if(test==='custom'){
    await button('아이디어 크게 입력').click()
    await page.getByLabel('아이디어 전체 내용').press('Enter')
   }else if(test==='skip'||test==='close')await button('디자인 시작').click()
   else await input.press('Enter')
   if(['apply','skip','custom','close'].includes(test)){
    await dialog.waitFor()
    if(test==='close'||test==='custom')await page.evaluate(()=>{document.documentElement.dataset.theme='dark'})
    assert.equal(await dialog.evaluate(d=>d.scrollWidth<=d.clientWidth+1),true,test+' overflow')
    assert.equal(calls.length,0)
    assert.equal(await button('선택 반영하기').isDisabled(),true)
    if(test==='apply'){
     await button('민트').click()
     await button('차분하게').click()
     await button('메뉴 둘러보기').click()
    }else if(test==='skip'){
     assert.equal(await dialog.locator('fieldset').count(),1)
     await button('차분하게').click()
    }else if(test==='custom'){
     assert.equal(await dialog.locator('.qb-chips').count(),1)
     await page.getByLabel('대표색 직접 선택').fill('#123456')
     await page.getByLabel('첫 화면 기능 직접 입력').fill('원두 향 비교')
    }
    if(process.env.QUICK_BRIEF_SHOTS)await dialog.screenshot({path:'.local/qa/quick-'+test+'.png'})
    if(test==='close'){
     await page.keyboard.press('Escape')
     await dialog.waitFor({state:'hidden'})
     assert.equal(await input.inputValue(),text)
     assert.equal(calls.length,0)
     console.log(test,'ok')
     continue
    }
    await button(test==='skip'?'AI에게 맡기기':'선택 반영하기').click()
   }
   await button('전체 화면 만들기').waitFor()
   assert.equal(calls.length,1)
   assert.equal(calls[0].phase,'plan')
   const prompt=calls[0].text
   if(test==='apply')assert.match(prompt,/카페 앱 만들어 줘.*#148875.*차분하게.*메뉴 둘러보기/s)
   else if(test==='custom'){
    assert.match(prompt,/#123456.*원두 향 비교/s)
    assert.equal(calls[0].surface,'web')
   }else assert.equal(prompt,text)
   assert.deepEqual(errors,[])
   console.log(test,'ok')
  }finally{await page.close()}
 }
}finally{await browser.close()}
