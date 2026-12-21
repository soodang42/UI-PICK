// All network requests are intercepted. No service, budget, credentials or saved profile.
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const out=new URL('../../../.local/mobile-ai/',import.meta.url)
const local=readFileSync(new URL('studio.html',out),'utf8').replace("default-src 'none';","default-src 'none'; connect-src 'self';")
const offline=readFileSync(new URL('../screens/preview.html',import.meta.url),'utf8')
assert.ok(!offline.includes('/api/analyze')&&!offline.includes('AI로 기획하기'))
const host='http://127.0.0.1:8776'
const prompt='친구들이랑 캠을 켜고 공부하는 앱을 만들고 싶어요.'
const plan={source:'ai',summary:'함께 공부할 방을 찾고 집중 시간을 기록합니다.',
 findings:[{kind:'audience',text:'친구와 공부하는 학생'},{kind:'feature',text:'카메라와 마이크 설정'}],
 questions:[{prompt:'어디에서 시작하면 좋을까요?',options:['집중 시간 설정','진행 중인 방'],tip:'답변에 따라 우선순위가 달라져요.'}],
 blueprint:{name:'다정한 책상',accent:'#3460E1',screens:[
  {title:'스터디룸',description:'스터디를 함께할 친구 확인',action:'방 고르기'},
  {title:'입장 준비',description:'장치 상태와 배경 보호',action:'카메라 설정'},
  {title:'집중 기록',description:'이전 활동을 정리',action:'지난 기록 보기'}]}}
const browser=await chromium.launch({channel:'chrome',headless:true})
const issues=[]
async function test(width,mode='ok'){
 const page=await browser.newPage({viewport:{width,height:width<420?710:880},reducedMotion:'reduce',serviceWorkers:'block'})
 page.setDefaultTimeout(5400)
 const actions=[],statuses=[]
 page.on('pageerror',e=>issues.push(e.message))
 await page.route('**/*',async route=>{
  const req=route.request(),url=new URL(req.url())
  if(url.origin!==host){issues.push('Unexpected external traffic');return route.abort()}
  if(url.pathname==='/')return route.fulfill({contentType:'text/html; charset=utf-8',body:local})
  if(url.pathname==='/api/status'){
   statuses.push(req.method())
   return route.fulfill({json:{token:'offline-test',model:'offline-fixture',available:mode!=='disabled',remaining_krw:mode==='disabled'?0:1}})
  }
  if(url.pathname!=='/api/analyze'){issues.push(url.pathname);return route.abort()}
  actions.push([req.method(),req.headers()['x-ui-pick'],req.postDataJSON()])
  if(mode==='network')return route.abort()
  if(mode==='invalid')return route.fulfill({status:422,json:{error:'invalid_input'}})
  if(mode==='fallback')return route.fulfill({json:{source:'rules',fallback_reason:'timeout'}})
  if(mode==='empty')return route.fulfill({json:{...plan,blueprint:{...plan.blueprint,screens:[]}}})
  if(mode==='slow')await new Promise(resolve=>setTimeout(resolve,850))
  return route.fulfill({json:plan})
 })
 const btn=name=>page.getByRole('button',{name,exact:true})
 const fits=async()=>assert.ok(await page.locator('dialog[open] .iv-body').evaluate(el=>el.scrollWidth<=el.clientWidth+1))
 try{
  await page.goto(host+'/#campus')
  await btn('말로 앱 찾기').click()
  const field=page.getByLabel('만들고 싶은 앱')
  await field.fill(prompt)
  await btn('AI로 기획하기').click()
  await fits()
  assert.equal(actions.length+statuses.length,0)
  const confirm=btn('동의하고 한 번 분석하기')
  await confirm.evaluate(el=>{el.click();el.click()})
  if(mode==='slow'){
    await page.waitForTimeout(100)
    await btn('문장 수정').click()
    await page.waitForTimeout(1000)
    assert.equal(await field.inputValue(),prompt)
    assert.equal(await page.locator('.ma-intro').count(),0)
  }else if(mode!=='ok'){
    await page.locator('.ma-note[role=alert]').waitFor()
    await btn('AI 없이 기기에서 찾기').click()
    await page.locator('.iv-options').waitFor()
    assert.equal(await page.locator('.ma-intro').count(),0)
  }else{
    await page.locator('.ma-intro').waitFor()
    assert.equal(await page.locator('.ma-steps details').count(),3)
    await fits()
    await btn('집중 시간 설정').click()
    await btn('이 계획으로 예시 찾기').click()
    await page.locator('.iv-topics button').filter({hasText:'친구와 캠 스터디'}).click()
    await page.locator('.iv-options,.iv-cards').first().waitFor()
    if(await page.locator('.iv-options').count())await page.locator('.iv-options button').first().click()
    await page.locator('.iv-card').first().click()
    await btn('요소 바꾸기').click()
    await btn('개발 지시서').click()
    const md=await page.getByLabel('지시서 내용').inputValue()
    assert.ok([prompt,'AI 기획 제안','다정한 책상','집중 시간 설정','3. 집중 기록','선택한 홈'].every(v=>md.includes(v)))
    assert.ok(!md.includes('offline-test')&&!md.includes('offline-fixture'))
    assert.ok(!await page.evaluate(()=>JSON.stringify(localStorage).includes('다정한 책상')))
    await page.reload()
    await btn('요소 바꾸기').click()
    await btn('개발 지시서').click()
    assert.ok((await page.getByLabel('지시서 내용').inputValue()).includes('다정한 책상'))
  }
  assert.equal(statuses.length,1)
  assert.equal(actions.length,mode==='disabled'?0:1)
  if(actions.length){
    const [method,token,payload]=actions[0]
    assert.equal(method,'POST')
    assert.equal(token,'offline-test')
    assert.match(payload.project_id,/^mobile-[a-f0-9-]+$/)
    assert.deepEqual(payload,{project_id:payload.project_id,consent:true,text:prompt,surface:'app'})
  }
  console.log('PASS simulated',width,mode,actions.length,'POST')
 }finally{await page.close()}
}
try{
 for(const w of [1440,390,320])await test(w)
 for(const mode of ['network','invalid','fallback','empty','disabled','slow'])await test(390,mode)
 assert.deepEqual(issues,[])
}finally{await browser.close()}
