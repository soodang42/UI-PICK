import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {chromium} from 'playwright'
import {setTimeout as delay} from 'node:timers/promises'
const python=process.env.TEST_PYTHON|| (process.platform==='win32'?'.local/day3env/Scripts/python.exe':'python3')
const base='http://127.0.0.1:18765/'
const server=spawn(python,['-m','server.tests.local_http'],{stdio:'inherit',windowsHide:true})
let browser
try {
  let ready=false
  for(let i=0;i<60;i++){
    await delay(200)
    if(server.exitCode!==null)throw Error('테스트용 서버가 중단됐습니다.')
    if(await fetch(base+'api/status').then(res=>res.ok).catch(()=>false)){ready=true;break}
  }
  assert.ok(ready)
  browser=await chromium.launch({channel:'chrome'})
  const page=await browser.newPage({viewport:{width:1360,height:870},reducedMotion:'reduce'})
  page.setDefaultTimeout(8000)
  const issues=[]
  page.on('pageerror',e=>issues.push(String(e)))
  page.on('request',req=>{if(!req.url().startsWith(base))issues.push('외부 전송 감지')})
  const button=name=>page.getByRole('button',{name,exact:true})
  await page.goto(base)
  await page.locator('[data-surface="web"]').click()
  await page.locator('.ip-write textarea').fill('체육 시설 이용 날짜를 고르는 예약 서비스')
  await button('AI 없이 빠른 초안').click()
  await page.locator('.wb-editor').waitFor()
  await page.locator('.u-nav').getByText('디자인 모음',{exact:true}).click()
  await page.locator('.lib-tabs').getByText('프로젝트 맞춤').click()
  await page.getByLabel('기능별 보기').selectOption('날짜와 시간')
  const saved=()=>page.evaluate(()=>localStorage.getItem('uipick.v1.projects'))
  const initial=await saved()
  for(const [text,expected] of [['없는 후보','rules'],['이번 주 날짜를 선택하고 싶어요.','ai']]){
    await button(expected==='ai'?'다시 시도':'AI 추천받기').click()
    await page.getByLabel('AI에 보낼 요청').fill(text)
    const wait=page.waitForResponse('**/api/recommend')
    await button('동의하고 추천받기').click()
    const reply=await (await wait).json()
    assert.equal(reply.source,expected,JSON.stringify({error:reply.error}))
    await page.locator('.pick-ai[data-source="'+expected+'"]').waitFor()
    assert.equal(await saved(),initial)
  }
  const wait=page.waitForResponse('**/api/session/finish')
  await page.locator('.lib-item > footer button[aria-label$=" 적용"]').first().click()
  assert.equal((await wait).status(),200)
  assert.notEqual(await saved(),initial)
  assert.doesNotMatch(await saved(),/test-secret|dummy-private|x-ui-pick/i)
  const report=await page.evaluate(async()=>{
    const {token}=await (await fetch('/api/status')).json()
    return (await fetch('/api/report',{headers:{'X-UI-Pick':token}})).json()
  })
  assert.equal(report.completed.avg_calls,2)
  assert.equal(report.completed.input_tokens,246)
  assert.equal(report.completed.output_tokens,90)
  assert.deepEqual(issues,[])
  console.log('Chrome ↔ FastAPI ↔ 가상 모델, 저장과 장부 확인',report.completed)
}finally{
  if(browser)await browser.close()
  server.kill()
}
