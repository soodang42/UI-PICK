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
 for(const [test,text,width,height,missing] of [
  ['apply','카페 앱 만들어 줘',1280,920,['color','mood','focus','art']],
  ['skip','파란색 운동 기록 앱',390,844,['mood','art']],
  ['custom','포근한 카페 웹사이트',360,680,['color','focus','art']],
  ['detail','친구들과 웹캠을 켜고 공부하는 웹사이트를 만들고 싶어.\n집중 시간을 기록하고 달력에서 비교하고 싶어. 여러 명이 같이 할 수 있는 공간도 필요해.',390,844,['color','mood','art']],
  ['specified','민트색 깔끔한 운동 기록 앱. 수채화 일러스트를 넣어 줘.',1280,850],
  ['reference','토스처럼 지도에서 카페를 검색하는 앱. 이미지 없이.',390,844,['color']],
  ['photo','사진을 찍어 물건을 찾는 앱. 색은 #a58ed2. 애플 음악 앱 참고.',390,844,['art']],
  ['first','분리수거 앱. 차콜로 차분하게, 실사 사진 위주.',375,780,['focus']],
  ['mood','홈에서 일정을 정리하는 앱. 파랑, 실제 사진을 넣어 줘.',375,780,['mood']],
  ['automated','외출 기록을 알아서 정리해 주는 앱',360,600,['color','mood','art']],
  ['noquestions','질문없이 바로 만들어 줘. 야생화 도감 앱',390,844],
  ['typed','작은 동네를 위한 커뮤니티',320,640,['color','mood','focus','art']],
  ['auto','운동 앱 알아서 만들어줘',1280,850],
  ['delegated','도감 앱. 나머지는 AI에 맡길게요.',390,844],
  ['objectColour','유리 조각의 색과 모양을 기록하는 맑고 세련된 앱',390,844,['color','art']],
  ['multi','소리를 녹음하고 잘라 친구에게 선물하고 싶어',390,844,['color','mood','focus','art']],
  ['decided','첫 화면은 녹음, 이후 편집하고 공유하는 앱. 대표색은 네이비. 포근한 일러스트.',390,844],
  ['close','쇼핑몰',390,844,['color','mood','focus','art']]
 ]){
  const page=await browser.newPage({viewport:{width,height},isMobile:width<600,hasTouch:width<600,
   reducedMotion:'reduce',serviceWorkers:'block'})
  page.setDefaultTimeout(6000)
  const errors=[],calls=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.route('**/*',route=>{
   const req=route.request(),url=new URL(req.url())
   if(url.origin!=='http://127.0.0.1:19191'){errors.push('unexpected external request');return route.abort()}
   if(url.pathname==='/')return route.fulfill({contentType:'text/html',body:html})
   if(url.pathname==='/api/status')return route.fulfill({json:{
    available:true,staged:true,independent:true,adaptive:true,explore:true,
    token:'fake',model:'mock',compose:true,compose_max_krw:1,detail_max_krw:10,remaining_krw:1000}})
   if(url.pathname!=='/api/compose'){
    if(req.method()!=='GET')errors.push('unexpected submission')
    return route.abort()
   }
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
   if(missing){
    await dialog.waitFor()
    if(test==='close'||test==='custom')await page.evaluate(()=>{document.documentElement.dataset.theme='dark'})
    assert.equal(await dialog.evaluate(d=>d.scrollWidth<=d.clientWidth+1),true,test+' overflow')
    assert.equal(await dialog.locator('.qb-chips button').evaluateAll(nodes=>
      nodes.every(b=>b.scrollWidth<=b.clientWidth+1&&b.scrollHeight<=b.clientHeight+1)),true,test+' clipped chip')
    assert.deepEqual(await dialog.locator('.qb-entry input').evaluateAll(fields=>fields.map(x=>x.id.slice(3))),missing,test)
    assert.equal(await button('없어요, AI에 맡길게요').evaluate(b=>{
     const r=b.getBoundingClientRect()
     return r.top>=0&&r.bottom<=innerHeight&&b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))
    }),true,test+' hidden skip')
    assert.equal(calls.length,0)
    assert.equal(await button('선택 반영하기').isDisabled(),true)
    if(test==='apply'){
     await button('민트').click()
     await button('차분하게').click()
     await button('메뉴 둘러보기').click()
     await button('실사 사진').click()
    }else if(test==='skip'){
     await button('차분하게').click()
    }else if(test==='custom'){
     await page.getByLabel('대표색 직접 선택').fill('#123456')
     await page.getByLabel('첫 화면 기능 직접 입력').fill('원두 향 비교')
    }else if(test==='typed'){
     await button('민트').click()
     await page.getByLabel('대표색 직접 입력').fill('진한 청록')
     assert.equal(await button('민트').getAttribute('aria-pressed'),'false')
     await page.getByLabel('참고 디자인이나 분위기 직접 입력').fill('조용한 미술관')
     await page.getByLabel('첫 화면 기능 직접 입력').fill('동네 소식 듣기')
     await page.getByLabel('이미지 스타일 직접 입력').fill('점묘화')
    }else if(test==='photo'){
     await button('일러스트').click()
     await button('일러스트').click()
     assert.equal(await button('선택 반영하기').isDisabled(),true)
     await button('이미지 없이').click()
    }
    assert.equal(calls.length,0)
    assert.deepEqual(errors,[])
    if(process.env.QUICK_BRIEF_SHOTS)await dialog.screenshot({path:'.local/qa/quick-'+test+'.png'})
    if(test==='close'){
     await page.keyboard.press('Escape')
     await dialog.waitFor({state:'hidden'})
     assert.equal(await input.inputValue(),text)
     assert.equal(calls.length,0)
     console.log(test,'ok')
     continue
    }
    if(test==='typed')await page.getByLabel('이미지 스타일 직접 입력').press('Enter')
    else await button(['apply','photo','custom'].includes(test)?'선택 반영하기':'없어요, AI에 맡길게요').click()
   }
   await button('전체 화면 만들기').waitFor()
   assert.equal(calls.length,1)
   assert.equal(calls[0].phase,'plan')
   const prompt=calls[0].text
   if(test==='apply')assert.match(prompt,/카페 앱 만들어 줘.*#148875.*차분하게.*메뉴 둘러보기.*실사 사진/s)
   else if(test==='typed')assert.match(prompt,/진한 청록.*조용한 미술관.*동네 소식 듣기.*점묘화/s)
   else if(test==='photo'){
    assert.ok(prompt.startsWith(text+'\n\n'))
    assert.equal(prompt.slice(text.length+2).split('\n').length,1)
    assert.match(prompt,/이미지 없이/)
   }
   else if(test==='custom'){
    assert.match(prompt,/#123456.*원두 향 비교/s)
    assert.equal(calls[0].surface,'web')
   }else assert.equal(prompt,text)
   assert.deepEqual(errors,[])
   console.log(test,'ok')
  }finally{await page.close()}
 }
}finally{await browser.close()}
