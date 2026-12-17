import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright'
import sharp from 'sharp'

const html=pathToFileURL(process.argv[2]||'UI-PICK-Demo.html').href
const viewports=[[1920,1080],[1440,900],[1366,768],[390,844]]
const target='evidence/views'
const problems=[]
await Promise.all([mkdir(target,{recursive:true}),mkdir('.local',{recursive:true})])

async function contactSheet(width,height,files) {
  const cols=width<500?4:3
  const thumbWidth=width<500?300:440
  const thumbHeight=Math.round(thumbWidth*height/width)
  const gutter=12,caption=23
  const layers=[]
  for(const [i,{name,path}] of files.entries()){
    const left=gutter+i%cols*(thumbWidth+gutter)
    const top=gutter+Math.floor(i/cols)*(thumbHeight+caption+gutter)
    const input=await sharp(path).resize({width:thumbWidth,height:thumbHeight,fit:'contain'}).png().toBuffer()
    const label=Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="'+thumbWidth+'" height="'+caption+'"><text x="0" y="15" fill="#222d41" font-size="13" font-family="Arial" font-weight="bold">'+width+' x '+height+' / '+name+'</text></svg>')
    layers.push({input:label,top,left},{input,top:top+caption,left})
  }
  if(!files.length)return
  const spec={width:cols*(thumbWidth+gutter)+gutter,height:Math.ceil(files.length/cols)*(thumbHeight+caption+gutter)+gutter,channels:3,background:'#dfe5ef'}
  await sharp({create:spec}).composite(layers).png().toFile('.local/'+width+'-views.png')
}

async function inspect(browser,width,height){
  const mobile=width===390
  const ctx=await browser.newContext({viewport:{width,height},deviceScaleFactor:1,isMobile:mobile,hasTouch:mobile,offline:true,locale:'ko-KR'})
  const page=await ctx.newPage()
  const files=[]
  let current='home'
  const report=msg=>problems.push(width+' x '+height+' / '+current+' · '+msg)
  page.setDefaultTimeout(6500)
  page.on('pageerror',e=>report('page error '+e.message.slice(0,250)))
  page.on('console',m=>{if(m.type()==='error')report('console error '+m.text().slice(0,250))})
  page.on('request',r=>{if(/^https?:/i.test(r.url()))report('attempted network access '+r.url().slice(0,100))})
  page.on('requestfailed',r=>{if(r.failure()?.errorText!=='net::ERR_ABORTED')report('resource failed '+r.url().slice(0,100))})
  const tap=loc=>mobile?loc.tap():loc.click()
  const name=(selector,label)=>page.locator(selector).getByRole('button',{name:label,exact:true})
  const panel=label=>tap(name('.ed-mobile',label))
  const navigate=label=>tap(name('.u-nav',label))
  const leftPanel=()=>tap(page.locator('.ed-mobile').getByRole('button',{name:/^(UI 추가|추천 UI)$/}))
  const themeButtons=()=>page.locator('.ins-themes button').evaluateAll(nodes=>nodes.map(b=>b.getAttribute('aria-label')))
  async function capture(screen,selector){
    current=screen
    await page.locator(selector).first().waitFor({state:'visible'})
    if(!mobile)await page.mouse.move(0,0)
    const details=await page.evaluate(async()=>{
      window.scrollTo(0,0)
      await document.fonts.ready
      await Promise.all([...document.images].map(img=>img.decode().catch(()=>{})))
      const finite=document.getAnimations().filter(a=>a.playState==='running'&&Number.isFinite(a.effect?.getComputedTiming().endTime))
      await Promise.race([Promise.all(finite.map(a=>a.finished.catch(()=>{}))),new Promise(r=>setTimeout(r,750))])
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
      const missing=[...document.images].filter(img=>!img.complete||!img.naturalWidth).map(img=>img.alt||img.src.slice(0,45))
      const body=Math.max(document.body.scrollWidth,document.documentElement.scrollWidth)
      return {missing,overflow:body-document.documentElement.clientWidth,viewport:window.innerWidth}
    })
    if(details.viewport!==width)report('viewport measured '+details.viewport+'px')
    if(details.overflow>1)report('horizontal overflow '+details.overflow+'px')
    if(details.missing.length)report('broken images '+details.missing.join(', '))
    const path=target+'/'+width+'x'+height+'-'+screen+'.png'
    await page.screenshot({path,animations:'disabled',caret:'hide'})
    const meta=await sharp(path).metadata()
    if(meta.width!==width||meta.height!==height)report('unexpected screenshot dimensions '+meta.width+'x'+meta.height)
    files.push({name:screen,path})
  }
  try {
    await page.goto(html,{waitUntil:'load'})
    assert.equal(await page.evaluate(()=>navigator.onLine),false)
    assert.equal(new URL(page.url()).protocol,'file:')
    await capture('home','.home-hero')
    await tap(page.locator('.home-sample.art-pet'))
    await capture('editor','.editor .ed-center')
    if(mobile){
      await leftPanel()
      await capture('mobile-left','.editor[data-panel="left"] .ed-left')
      await panel('속성')
      await capture('mobile-right','.editor[data-panel="right"] .ed-right')
      await panel('화면')
      await tap(page.locator('.ed-stage [data-element="hero"]'))
      await panel('추천 UI')
      const choices=page.locator('.ed-left .sub-choice')
      await choices.first().waitFor({state:'visible'})
      const alternatives=await choices.evaluateAll(nodes=>nodes.map(b=>b.dataset.alt))
      for(const type of ['pro-postcard','pro-cover','pro-studio'])assert.ok(alternatives.includes(type),type)
      await tap(name('.ed-left','모든 UI 보기'))
      await page.locator('.ed-left .pick-search').waitFor({state:'visible'})
      await panel('화면')
    }
    await tap(page.locator('.u-util [title="다크 모드"]'))
    await capture('editor-dark','html[data-theme="dark"] .ed-center')
    await tap(page.locator('.u-util [title="라이트 모드"]'))
    if(mobile)await panel('속성')
    await tap(name('.ed-right .ed-tabs','앱 스타일'))
    const sets=page.locator('.ins-sets button')
    assert.equal(await sets.count(),2)
    await tap(sets.first())
    const basic=await themeButtons()
    assert.equal(basic.length,12)
    await tap(sets.last())
    const themed=await themeButtons()
    assert.equal(themed.length,12)
    assert.equal(new Set([...basic,...themed]).size,24)
    await tap(page.locator('.ins-title').getByRole('button',{name:/^스타일 (비교|둘러보기)$/}))
    await page.locator('.st-page').waitFor()
    assert.equal(await page.locator('.st-option').count(),24)
    await tap(name('.st-page','편집기로'))
    await tap(name(mobile?'.ed-mobile':'.ed-right .ed-tabs','출시 점검'))
    await capture('launch','.ed-right .rl')
    await navigate('UI 라이브러리')
    await capture('library','.lib-shell')
    await tap(page.locator('.u-current'))
    await tap(name('.u-menu','기획 및 운영 규칙'))
    await capture('plan','.pkp')
    await tap(page.locator('.pkp').getByRole('button',{name:/^(디자인 선택|스타일 둘러보기)$/}))
    await capture('styles','.st-page')
    const styleNames=()=>page.locator('.st-option .st-txt small').allTextContents()
    assert.deepEqual(await styleNames(),[...basic,...themed])
    await tap(page.locator('.st-filters button').filter({hasText:'기본'}))
    assert.deepEqual(await styleNames(),basic)
    await tap(page.locator('.st-filters button').filter({hasText:'테마'}))
    assert.deepEqual(await styleNames(),themed)
    await navigate('가상 테스트')
    await capture('simulator','.sim-workspace')
    await tap(page.locator('.u-export'))
    await capture('handoff','.pick-export')
    assert.equal(files.length,mobile?11:9)
  }catch(error){
    report(error.message)
  }finally{
    await ctx.close()
    await contactSheet(width,height,files)
    console.log(width+' x '+height+' · '+files.length+' PNGs · .local/'+width+'-views.png')
  }
}

const browser=await chromium.launch({headless:true,channel:process.env.CHROME_CHANNEL||'chrome'})
try {
  console.log('Offline file:// · Chrome '+browser.version())
  await Promise.all(viewports.map(([w,h])=>inspect(browser,w,h)))
  assert.deepEqual(problems,[])
  console.log('PASS · 38 screenshots, 4 contact sheets, no horizontal overflow, broken images, network requests or console/page errors')
}finally{
  await browser.close()
}
