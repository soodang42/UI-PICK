import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright'

const browser=await chromium.launch({channel:'chrome'})
const url=pathToFileURL(process.argv[2]||'dist/index.html').href
try{
 for(const width of [1366,390,320]){
  const mobile=width<540
  const page=await browser.newPage({viewport:{width,height:mobile?844:820},offline:true,isMobile:mobile,hasTouch:mobile,reducedMotion:'reduce'})
  const issues=[]
  page.setDefaultTimeout(7000)
  page.on('pageerror',e=>issues.push(e.message))
  const btn=(name,within=page)=>within.getByRole('button',{name,exact:true})
  const hit=el=>mobile?el.tap():el.click()
  const q=sel=>page.locator(sel)
  const shot=async name=>{
   await page.screenshot({path:'.local/qa/first-'+width+'-'+name+'.png',animations:'disabled'})
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),name)
  }
  try{
   await page.goto(url)
   assert.equal(await page.getByLabel('사용할 휴대폰').inputValue(),'both')
   await hit(btn('운동 기록'))
   await hit(btn('디자인 시작'))
   await q('.fl-grid').waitFor()
   assert.ok(await q('.fl-optional').isHidden())
   assert.equal(await q('.sk-menu').count(),0)
   assert.ok(await q('.fl-tools .fl-looks, .fl-tools .fl-edit').evaluateAll(buttons=>buttons.every(el=>el.scrollHeight<40&&el.scrollWidth<=el.clientWidth+1)))
   await shot('overview')
   await hit(btn('홈 화면 편집'))
   await q('.ph-edit[data-screen=app-feed]').waitFor()
   await hit(btn('실행',q('.ed-switch')))
   await q('.editor[data-preview=true]').waitFor()
   assert.ok(!await q('.ed-left').isVisible())
   await hit(btn('편집',q('.ed-switch')))
   await hit(btn('앱 화면'))
   await hit(q('.fl-card .fl-looks').first())
   await q('.sk-variants').waitFor()
   if(mobile){
    for(const v of [2,0,1]){
     await hit(q('.sk-mobile-options button').nth(v))
     const el=q('.sk-card.chosen')
     assert.equal(await el.getAttribute('data-v'),String(v))
     const rect=await el.boundingBox()
     assert.ok(rect.x>=0&&rect.x+rect.width<=width)
    }
   }
   await shot('variants')
   await hit(q('.sk-apply'))
   await q('.ph-edit[data-screen=app-splash]').waitFor()
   await hit(btn('내보내기'))
   await btn('지시서 복사').waitFor()
   assert.ok(await q('#pick-settings').isHidden())
   await shot('export')
   await hit(btn('UI PICK 홈'))
   await hit(q('[data-surface=web]'))
   await page.getByLabel('서비스 아이디어').fill('도시 여행 기록을 모아 보는 웹사이트')
   await hit(btn('디자인 시작'))
   await q('.wb-site').waitFor()
   assert.equal(await q('.wb-site').getAttribute('data-viewport'),mobile?'mobile':'desktop')
   await hit(q('[data-type=hero] [data-wb-field=title]').first())
   await page.waitForFunction(()=>document.activeElement instanceof HTMLInputElement)
   await page.keyboard.insertText('나의 여행')
   await q('[data-type=hero] [data-wb-field=title]').filter({hasText:'나의 여행'}).first().waitFor()
   await shot('web')
   assert.deepEqual(issues,[])
   console.log('PASS first use',width,'default targets, quick edit, preview, variant, export, responsive website')
  }finally{await page.close()}
 }
 for(const path of ['app','web','compare']){
  const page=await browser.newPage({viewport:{width:1280,height:800},offline:true,reducedMotion:'reduce'})
  page.setDefaultTimeout(10000)
  const q=sel=>page.locator(sel)
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  try{
   await page.goto(url)
   if(path==='web')await q('[data-surface=web]').click()
   await q('.u-nav').getByText('디자인 모음',{exact:true}).click()
   assert.equal(await q('.lib-shell').getAttribute('data-surface'),path==='web'?'web':'app')
   if(path==='compare'){
    await q('.lib-compare').click()
    await page.getByRole('button',{name:'이 디자인으로 취소 버튼 추가'}).nth(1).click()
   }else await q('.lib-item[data-pattern=modal] > footer button[aria-label$=" 적용"]').click()
   if(path==='web')await q('.wb-pattern[data-ui=modal]').waitFor()
   else{
    await q('.ed-switch').getByRole('button',{name:'실행',exact:true}).click()
    await q('.ed-stage [data-element] button').first().click()
    await q('.ed-stage .ov-cover').waitFor()
   }
   await page.reload()
   await q(path==='web'?'.wb-pattern[data-ui=modal]':'.ed-stage [data-element]').first().waitFor()
   assert.deepEqual(errors,[])
   console.log('PASS starting in design library',path)
  }finally{await page.close()}
 }
}finally{await browser.close()}
