import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright'
import {mkdir} from 'node:fs/promises'

const root='.local/qa'
const url=pathToFileURL(process.argv[2]||'dist/index.html').href
const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'})
await mkdir(root,{recursive:true})
try{
 for(const width of [1280,390,320]){
  const page=await browser.newPage({viewport:{width,height:876},hasTouch:width<500,isMobile:width<500,offline:true,reducedMotion:'reduce'})
  page.setDefaultTimeout(6000)
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  const q=s=>page.locator(s)
  const hit=el=>width<500?el.tap():el.click()
  const press=(name,scope=page)=>hit(scope.getByRole('button',{name,exact:true}))
  const shot=async name=>{
   await page.waitForTimeout(180)
   await page.screenshot({path:root+'/learned-'+width+'-'+name+'.png'})
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),name+' overflow')
   assert.deepEqual(errors,[])
  }
  const make=async (text,both=false,planning=false)=>{
    await page.goto(url)
    await page.evaluate(()=>localStorage.clear())
    await page.reload()
    if(both)await hit(q('[data-surface="both"]'))
    await page.getByLabel('서비스 아이디어').fill(text)
    if(planning){
     await press('기획 다듬기')
     await q('.pl-sequence').waitFor()
     await press('이대로 만들기')
    }else await press('디자인 시작')
    await q('.fl-board').waitFor()
  }
  const quest='플래너인데 게임처럼 내가 미션을 클리어하는 형식으로 하는 성장형 게임 플래너 앱'
  try{
   await make(quest,true,width===390)
   assert.equal(await q('.fl-card').count(),4)
   await shot('quest')
   await press('캐릭터')
   await page.getByLabel('원하는 캐릭터').fill('보라색 토끼에 노란 왕관 씌우고 윙크하게 그려줘')
   assert.match(await q('.av-preview').innerText(),/토끼 · 왕관 · 윙크/)
   await shot('avatar')
   await press('디자인에 적용')
   await press('처음부터 체험')
   const app=q('.ph-run')
   await app.locator('.qs .pick-avatar').waitFor()
   await hit(app.locator('.qs-task').first())
   assert.match(await app.innerText(),/Lv\. 5/)
   await press('미션 추가',app)
   await app.locator('.qs-create input').fill('기획서 정리하기')
   await press('미션 추가하기',app)
   await hit(app.getByText('기획서 정리하기'))
   assert.match(await app.innerText(),/3\/4/)
   await shot('leveled')
   await press('성장',app)
   await hit(app.locator('.qs-badges button').last())
   assert.equal(await app.locator('.qs-badges button').last().getAttribute('aria-pressed'),'true')
   await press('기록',app)
   await app.getByText('기획서 정리하기').waitFor()
   await page.keyboard.press('Escape')
   await press('웹 편집')
   await hit(q('.wb-play'))
   const web=q('.wb-site')
   await web.locator('.qs-task').first().waitFor()
   await hit(web.locator('.qs-head button').first())
   await web.locator('.qs-create input').fill('웹 체험')
   await hit(web.locator('.qs-submit'))
   await web.getByText('웹 체험').waitFor()
   await shot('web')
   await page.reload()
   await web.locator('.qs .pick-avatar').first().waitFor()
   await make('배달의 민족 같은 앱을 만들고 싶어')
   await q('.fl-board .fl-kicker').getByText(/한끼온/).or(q('.fl-board .fl-kicker').filter({hasText:'한끼온'})).first().waitFor()
   await press('이름 추천')
   await press('밥도착')
   await press('이름 적용')
   assert.ok(await q('.fl-board .ph-frame').getByText('밥도착',{exact:true}).count()>=2)
   await shot('renamed')
   await make('Ravelry 같은 앱을 만들어 줘',true)
   await q('.nt-tool[data-kind=craft]').first().waitFor()
   await shot('craft')
   await press('처음부터 체험')
   await press('한 단 완성',app)
   assert.match(await app.locator('.nt-number').innerText(),/24/)
   await shot('counter')
   await make('배달의 민족 같은 앱을 만들고 싶어',false,true)
   await press('처음부터 체험')
   const navigate=async name=>page.getByLabel('체험 화면').selectOption({label:name})
   await navigate('장바구니')
   await press('한 개 더 담기',app)
   await navigate('주문 확인')
   await hit(app.locator('.dl-button'))
   await navigate('배달 현황')
   await shot('order')
   // Emulate the early one-screen record in this test's isolated browser.
   await make(quest)
   await page.evaluate(()=>{
     const key='uipick.v1.projects'
     const [record]=JSON.parse(localStorage.getItem(key))
     record.screens=record.screens.slice(0,1)
     record.journey=[record.screens[0].id]
     record.name=record.idea.slice(0,17)
     record.screens[0].elements=[{id:'old-title',type:'title',label:record.name,action:'none'},{id:'old-copy',type:'detail',label:record.idea,action:'none'}]
     localStorage.setItem(key,JSON.stringify([record]))
   })
   await page.reload()
   await press('미션 화면 만들기')
   await q('.fl-board').waitFor()
   assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('uipick.v1.projects')).map(p=>p.screens.length)),[4,1])
   assert.deepEqual(errors,[])
   console.log('PASS',width,'quest, avatar, XP, web, rename, craft, delivery, old project copy')
  } catch(e){
    console.error(width,errors,(await q('body').innerText()).slice(-450))
    await page.screenshot({path:root+'/learned-fail.png'})
    throw e
  } finally {await page.close()}
 }
}finally{await browser.close()}
