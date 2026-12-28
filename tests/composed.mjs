// End-to-end generation against the isolated provider transport, never the real endpoint.
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {spawn} from 'node:child_process'
import {mkdir} from 'node:fs/promises'
import {setTimeout as delay} from 'node:timers/promises'
import {pathToFileURL} from 'node:url'

const python=process.env.TEST_PYTHON||(process.platform==='win32'?'.local/day3env/Scripts/python.exe':'python3')
const origin='http://127.0.0.1:18767'
const server=spawn(python,['-B','-m','server.tests.local_http','--compose'],{stdio:'inherit',windowsHide:true})
let browser
try{
 await mkdir('.local/qa',{recursive:true})
 for(let i=0;i<55;i++){
  await delay(200)
  if(server.exitCode!==null)throw Error('fixture unavailable')
  if(await fetch(origin+'/api/status').then(r=>r.ok).catch(()=>false))break
 }
 assert.equal(server.exitCode,null)
 browser=await chromium.launch({channel:'chrome',args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']})
 for(const width of [1370,1240,390,320]){
  const surface='app'
  const page=await browser.newPage({viewport:{width,height:860},reducedMotion:'reduce'})
  page.setDefaultTimeout(6000)
  const errors=[],calls=[]
  const q=s=>page.locator(s)
  const btn=(name,scope=page)=>scope.getByRole('button',{name,exact:true})
  const snap=async k=>{await page.screenshot({path:'.local/qa/compose-'+width+'-'+k+'.png'})
   const overflow=await page.evaluate(()=>[document.documentElement,...document.querySelectorAll('dialog[open],.co-compose,.cg-grid,.cg-try,.cg-window .wb-site,.cg .ph-scroll')].filter(e=>e.scrollWidth>e.clientWidth+3).map(e=>[e.className,e.clientWidth,e.scrollWidth]))
   assert.deepEqual(overflow,[],k+' '+JSON.stringify(overflow))
  }
  page.on('pageerror',e=>errors.push(String(e)))
  page.on('request',r=>{
   if(!r.url().startsWith(origin+'/'))errors.push(r.url().slice(0,60))
   if(r.url()===origin+'/api/compose')calls.push(r.postDataJSON())
  })
  // Exercise backward compatibility with servers providing full three-way drafts.
  await page.route(origin+'/api/status',async route=>{
   const response=await route.fetch()
   await route.fulfill({response,json:{...await response.json(),homeFirst:false}})
  })
  await page.goto(origin)
  const brief='친구랑 캠을 키고 공부하는 열품타 같은 앱을 만들고 싶어'
  await q('.ip-write textarea').fill(brief)
  assert.equal(await q('.ip-mobile-only select').inputValue(),'both')
  assert.equal(await q('.ip-surfaces').count(),0)
  await btn('디자인 시작').click()
  if(await btn('없어요, AI에 맡길게요').isVisible())await btn('없어요, AI에 맡길게요').click()
  const detailed=true
  await q('.co-plan').waitFor()
  await snap('confirm')
  assert.equal(calls.length,1)
  assert.doesNotMatch(await q('.co-plan').innerText(),/비용|예산|약 [0-9.]+원/)
  // This transport returns a joint three-way design. The independent transport
  // and its recovery path have dedicated end-to-end suites.
  await page.getByRole('checkbox',{name:'세 시안을 각각 설계'}).uncheck()
  await btn('전체 화면 만들기').click()
  await q('.co-gallery .cg-grid').waitFor()
  assert.equal(calls.length,detailed?2:1)
  assert.deepEqual(calls[0],{project_id:calls[0].project_id,surface,consent:true,text:brief,...(detailed?{detailed:true,phase:'plan'}:{})})
  assert.equal(await q('.cg-grid article[data-current]').count(),3)
  await snap('compare')
  await q('.cg-hit').first().click()
  const box=q('.cg-try')
  if(detailed){
   await box.getByLabel('오전',{exact:true}).fill('45')
   assert.match(await box.locator('.free-sum').innerText(),/75분/)
  }
  await btn('예시로 체험',box).click()
  await btn('체험 종료',box).click()
  await btn('시작',box).click()
  await btn('일시정지',box).click()
  if(width===1370){
   await btn('캠 켜기',box).click()
   await btn('캠 끄기',box).waitFor()
   await btn('캠 끄기',box).click()
  }
  await snap('live')
  await btn('친구 더 부르기',box).click()
  await btn('집중실로 돌아가기',box).click()
  await btn('이걸로 시작',box).click()
  await q('.ph-edit').first().waitFor()
  await snap('edited')
  await page.reload()
  await q('[data-composed] .co-block[data-kind=camera]').first().waitFor()
  const p=await page.evaluate(()=>JSON.parse(localStorage.getItem('uipick.v1.projects'))[0])
  assert.equal(p.composed.origin,'ai')
  assert.equal(p.name,'나란서재')
  await q('.u-current').click()
  await btn('AI로 새 시안 만들기').click()
  await q('.co-privacy').waitFor()
  assert.equal(await q('.co-compose textarea').inputValue(),brief)
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('uipick.v1.projects')).length),1)
  assert.equal(calls.length,detailed?2:1)
  assert.deepEqual(errors,[])
  await page.close()
  console.log(surface,width,'ok')
 }
 const offline=await browser.newPage()
 await offline.goto(pathToFileURL('dist/index.html').href)
 await offline.locator('.ip-write textarea').fill('친구랑 캠 키고 공부하는 웹')
 assert.equal(await offline.getByRole('button',{name:'디자인 시작',exact:true}).isDisabled(),true)
 await offline.locator('.ip-write textarea').fill('친구랑 캠 키고 공부하는 앱')
 // Offline, the start button composes on the device and opens the comparison popup.
 await offline.getByRole('button',{name:'시안 만들기',exact:true}).click();await offline.getByRole('button',{name:'없어요, AI에 맡길게요'}).click()
 await offline.locator('.co-gallery').waitFor({timeout:5000})
 assert.match(await offline.locator('.co-gallery').innerText(),/기기에서 추천/)
 const failure=await browser.newPage()
 await failure.route('**/api/compose',r=>r.fulfill({json:{error:'missing_camera',design:null,mode:'rules'}}))
 await failure.goto(origin)
 await failure.locator('.ip-write textarea').fill('친구랑 카메라 켜고 공부')
 await failure.getByRole('button',{name:'디자인 시작',exact:true}).click()
 const skip=failure.getByRole('button',{name:'없어요, AI에 맡길게요',exact:true})
 if(await skip.isVisible())await skip.click()

 await failure.getByText(/카메라가 빠졌어요/).waitFor({timeout:5000})
 assert.equal(await failure.locator('.cg-grid').count(),0)
 await failure.getByRole('button',{name:'기본 방식으로 만들기'}).click()
 await failure.locator('.co-gallery').waitFor({timeout:5000})
 assert.match(await failure.locator('.co-gallery').innerText(),/기기에서 추천/)
 console.log('offline and no silent fallback ok')
}finally{if(browser)await browser.close();server.kill()}
