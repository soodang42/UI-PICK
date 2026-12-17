import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright'

const url=pathToFileURL(process.argv[2]||'dist/index.html').href
const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'})
try{
  for(const width of [1440,390]){
    const page=await browser.newPage({viewport:{width,height:900},hasTouch:width<500,isMobile:width<500,offline:true,reducedMotion:'reduce'})
    const errors=[]
    page.on('pageerror',error=>errors.push(error.message))
    page.setDefaultTimeout(6500)
    const q=s=>page.locator(s)
    const hit=el=>width<500?el.tap():el.click()
    const press=name=>hit(page.getByRole('button',{name,exact:true}))
    const shot=async name=>{
      await page.screenshot({path:'.local/qa/day4-generate-'+width+'-'+name+'.png'})
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),name)
    }
    try{
      await page.goto(url)
      await hit(q('[data-surface="both"]'))
      await page.getByLabel('서비스 아이디어').fill('수영장 예약 서비스\n고객과 관리자 모두\n로그인 필수\n관리자 승인\n검색\n결제 제외')
      await press('기획 다듬기')
      await press('이대로 만들기')
      await q('.fl-board').waitFor()
      await press('앱 편집')
      await press('실행')
      const app=q('.ph-run')
      await app.getByText('고객으로 계속하기').waitFor()
      assert.equal(await q('select[aria-label="화면 전환"] option').count(),1)
      await hit(app.getByText('고객으로 계속하기'))
      await app.getByText('예약',{exact:true}).waitFor()
      assert.doesNotMatch(await app.innerText(),/승인 관리|결제/)
      await shot('home')
      await hit(app.getByText('예약',{exact:true}))
      await hit(app.getByText('예약 제출'))
      await app.getByText('승인 대기',{exact:true}).first().waitFor()
      await page.getByLabel('앱 실행 역할').selectOption('admin')
      await hit(app.getByText('관리자로 계속하기'))
      await hit(app.getByText('승인 관리',{exact:true}))
      await shot('admin')
      await hit(app.getByText('승인하기',{exact:true}))
      await app.getByText('확정',{exact:true}).first().waitFor()
      await press('웹 편집')
      await hit(q('.wb-play'))
      const site=q('.wb-site')
      await hit(site.getByText('고객으로 계속하기'))
      assert.doesNotMatch(await site.innerText(),/관리자 홈|결제|로그인/)
      await shot('web')
      await hit(site.locator('nav').getByText('예약',{exact:true}))
      await hit(site.getByRole('button',{name:'예약 제출'}))
      assert.match(await q('.wb-action-result').innerText(),/확정 전/)
      await page.getByLabel('웹 실행 역할').selectOption('admin')
      await hit(site.getByText('관리자로 계속하기'))
      assert.doesNotMatch(await site.innerText(),/예약 제출|로그인/)
      await hit(site.locator('nav').getByText('승인 관리',{exact:true}))
      await hit(site.getByRole('button',{name:'승인하기'}))
      assert.match(await q('.wb-action-result').innerText(),/승인|확정/)
      await shot('web-admin')
      await page.reload()
      await q('.wb-editor').waitFor()
      assert.deepEqual(errors,[])
    }catch(error){
      console.error(width,errors,await q('body').innerText().then(s=>s.slice(0,500)))
      await shot('failure')
      throw error
    }finally{await page.close()}
  }
  console.log('Day 4 planned app/web role, sign-in, approval and reload passed on desktop and touch.')
}finally{await browser.close()}
