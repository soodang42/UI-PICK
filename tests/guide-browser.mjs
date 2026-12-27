// Run after node build.mjs. All remote requests are intercepted.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {chromium} from 'playwright'
import {fileURLToPath} from 'node:url'

const path=new URL('../dist/index.html',import.meta.url)
const html=(await readFile(path,'utf8')).replace("connect-src 'none'","connect-src 'self'")
const prompt='대학생이 쓰는 스터디 카페 빈자리와 좌석 목록을 보여줘. 공부 타이머는 필요 없어. 깔끔한 파란색으로 만들어줘.'
const plan={purpose:'빈자리 확인',subject:'좌석',style:'파란색',audience:'대학생',required:['seats','list'],excluded:['timer'],examples:['창가','일반','집중'],details:[{name:'이용 요금',values:['1,500원','1,200원','2,000원'],badge:false}],unsupported:[]}
const review={best:2,notes:Array.from({length:3},(_,i)=>({slot:i+1,reason:'빈자리 수를 보고 좌석을 선택해요.',promote:'keep'}))}
const browser=await chromium.launch({executablePath:process.env.UIPICK_CHROMIUM,channel:'chrome',headless:true})
// Picking a free seat marks it and names it on the button below.
async function takeSeat(box){
 const name=await box.locator('button[aria-label*="빈자리"][aria-pressed=false]').first().getAttribute('aria-label'),seat=box.locator('button[aria-label="'+name+'"]')
 await seat.click()
 assert.equal(await seat.getAttribute('aria-pressed'),'true')
 assert.ok((await box.locator('.th-do').innerText()).includes(name.split(/ 빈자리|,/)[0]))
}
async function verifyProject(page,mobile){
 const current=()=>JSON.parse(localStorage.getItem('uipick.v1.projects'))[0]
 const home=page.locator('.editor .ed-phone-wrap > .ph-frame[data-screen=home]')
 const label=home.locator('[data-view=tool] [data-edit-label=label]').first()
 await label.waitFor()
 const original=await page.evaluate(current)
 if(mobile)assert.equal(original.device,'Android')
 assert.equal(original.plan.purpose,'좌석 빠르게 확인')
 assert.equal(original.composed.index,3)
 assert.equal(original.composed.design.variants.length,4)
 const cards=original.composed.design.variants
 assert.equal(cards[3].accent,cards[2].accent)
 assert.equal(cards[3].suggestedDock,cards[1].suggestedDock)
 assert.deepEqual(cards[3].pages,cards[0].pages)
 const edited='오늘의 좌석 안내'
 const btn=name=>page.getByRole('button',{name,exact:true}).first()
 await label.click()
 await page.locator(mobile?'nav.ed-mobile':'.ed-right .ed-tabs').getByRole('button',{name:mobile?'레이어':'레이어·속성',exact:true}).click()
 await page.getByLabel('요소 문구',{exact:true}).fill(edited)
 const saved=async value=>page.waitForFunction(text=>JSON.parse(localStorage.getItem('uipick.v1.projects'))[0]
  .screens.find(s=>s.id==='home').elements.find(e=>e.block?.kind==='seats').label===text,value)
 await saved(edited)
 if(!mobile){
  await page.locator('.ed-toolbar [title="실행 취소"]').click()
  await saved('어디에 앉을까요?')
  await page.locator('.ed-toolbar [title="다시 실행"]').click()
  await saved(edited)
 }
 await page.reload()
 await label.waitFor()
 assert.equal(await label.textContent(),edited)
 const reopened=await page.evaluate(current)
 assert.equal(reopened.id,original.id)
 assert.equal(reopened.composed.index,3)
 assert.deepEqual(reopened.composed.design.variants.slice(0,3),cards.slice(0,3))
 if(mobile)return
 await btn('내보내기').click()
 const [download]=await Promise.all([page.waitForEvent('download'),page.locator('.deliver-save button').click()])
 const exported=await readFile(await download.path(),'utf8')
 assert.ok(!exported.includes(prompt))
 const player=await browser.newPage({offline:true})
 player.setDefaultTimeout(6000)
 await player.route('**/*',r=>r.abort())
 await player.setContent(exported)
 await player.locator('[data-view=tool]').first().waitFor({timeout:4500})
 assert.ok((await player.locator('body').innerText()).includes(edited))
 await takeSeat(player.locator('[data-view=tool]').first())
 await player.close()
 await page.getByText('개발 지시서 · 백업',{exact:true}).first().click()
 const backup=async()=>{
  const [download]=await Promise.all([page.waitForEvent('download'),btn('JSON').click()])
  return readFile(await download.path())
 }
 const file=await backup()
 assert.ok(file.toString().includes(edited))
 const source=page.locator('.pick-privacy input').first()
 if(!await source.isVisible())await btn('지시서 설정 변경').click()
 await source.uncheck()
 const trimmed=await backup()
 const redacted=JSON.parse(trimmed).project
 assert.equal(redacted.composed.prompt,undefined)
 assert.ok(!trimmed.toString().includes(prompt))
 assert.equal((await page.evaluate(current)).composed.prompt,prompt)
 await page.locator('.u-nav').getByText('내 프로젝트',{exact:true}).click()
 const input=page.getByLabel('프로젝트 JSON 선택')
 await input.setInputFiles({name:'broken.json',mimeType:'application/json',buffer:Buffer.from('{')})
 await page.locator('.u-toast').filter({hasText:/JSON/}).waitFor()
 assert.equal((await page.evaluate(current)).id,original.id)
 await input.setInputFiles({name:'guide.json',mimeType:'application/json',buffer:file})
 await label.waitFor()
 const restored=await page.evaluate(current)
 assert.notEqual(restored.id,original.id)
 assert.equal(restored.composed.index,3)
 assert.equal(restored.plan.purpose,original.plan.purpose)
 assert.equal(await label.textContent(),edited)
 assert.deepEqual(restored.composed.design,reopened.composed.design)
 await page.locator('.u-nav').getByText('내 프로젝트',{exact:true}).click()
 await input.setInputFiles({name:'public.json',mimeType:'application/json',buffer:trimmed})
 await label.waitFor()
 const shared=await page.evaluate(current)
 assert.notEqual(shared.id,restored.id)
 assert.equal(shared.composed.index,3)
 assert.equal(shared.composed.prompt,undefined)
 assert.equal(await label.textContent(),edited)
}
async function run(mode, bridge=''){
 if(bridge&&!/^http:\/\/127\.0\.0\.1:\d+$/.test(bridge))throw Error('Expected local test server')
 if(bridge){
  const marker=await fetch(bridge+'/day20-mock-only',{redirect:'error',signal:AbortSignal.timeout(5000)})
  if(!marker.ok||(await marker.json()).transport!=='day20-httpx-mock')throw Error('Mock server required')
 }
 const offline=mode==='offline'
 const local=offline||mode==='budget'
 const withReview=['ok','review','invalid-review'].includes(mode)
 const expected=local?0:withReview?2:1
 const page=await browser.newPage({viewport:offline?{width:390,height:844}:{width:1360,height:940},serviceWorkers:'block',reducedMotion:'reduce'})
 const button=name=>page.getByRole('button',{name,exact:true})
 const calls=[],errors=[]
 page.setDefaultTimeout(6000)
 page.on('pageerror',e=>errors.push(e.message))
 await page.route('**/*',route=>{
  const req=route.request(),url=new URL(req.url())
  if(bridge){
   if(url.origin!==bridge||!['/', '/api/status','/api/guide'].includes(url.pathname)){
    errors.push('unexpected '+url.pathname)
    return route.abort()
   }
   if(url.pathname==='/api/guide')calls.push(req.postDataJSON())
   return route.continue()
  }
  if(offline&&url.href===path.href)return route.continue()
  if(!offline&&url.origin==='https://studio.test'){
   if(url.pathname==='/')return route.fulfill({contentType:'text/html; charset=utf-8',body:html})
   if(url.pathname==='/api/status')return route.fulfill({json:{available:true,remaining_krw:mode==='budget'?0:1200,guide_max_krw:20,model:'mock',token:'test'}})
   if(url.pathname==='/api/guide'){
    const data=req.postDataJSON()
    calls.push(data)
    if(mode==='invalid-'+data.phase)return route.fulfill({json:{source:'ai',guide:data.phase==='review'?{best:88,notes:[]}:{...plan,excluded:['seats']}}})
    if(data.phase===mode)return route.fulfill({status:503,json:{error:'test'}})
    return route.fulfill({json:{source:'ai',guide:data.phase==='review'?review:plan,cost_krw:1,remaining_krw:1199}})
   }
  }
  errors.push('unexpected '+url.pathname)
  return route.abort()
 })
 const capture=step=>page.screenshot({path:fileURLToPath(new URL('../dist/'+(bridge?'bridge-':'')+mode+'-'+step+'.png',import.meta.url))})
 try{
  await page.goto(bridge?bridge+'/':offline?path.href:'https://studio.test/')
  if(offline)await page.getByLabel('사용할 휴대폰').selectOption('Android')
  await page.getByLabel('서비스 아이디어',{exact:true}).fill(prompt)
  await button(offline?'시안 만들기':'디자인 시작').click()
  if(offline){
   await page.locator('.cg-option').nth(2).waitFor()
   await button('기획 수정').click()
  }else{
   if(await button('없어요, AI에 맡길게요').isVisible())await button('없어요, AI에 맡길게요').click()
   const start=button(mode==='budget'?'이어서 진행':'AI로 요청 분석');await start.waitFor()
   assert.equal(await page.getByRole('button',{name:/AI 없이/}).count(),0,'AI reads the request unless it cannot')
   assert.equal(calls.length,0)
   if(mode==='budget'){
    await page.getByText('지금은 AI를 쓸 수 없어요.',{exact:true}).waitFor()
    await start.click();await page.getByText(/기본 방식으로 정리했어요/).waitFor()
   }else await button('AI로 요청 분석').and(page.locator(':enabled')).evaluate(b=>{b.click();b.click()})
  }
  await page.getByLabel('앱 목적').fill('좌석 빠르게 확인')
  await page.getByLabel('필수 기능 추가').selectOption('search')
  if(withReview)await page.getByLabel('AI 검수와 추천 1회 추가').check()
  await page.getByText('자세히 고치기',{exact:true}).click()
  if(expected&&!['interpret','invalid-interpret'].includes(mode))await page.getByLabel('이용 요금 예시 1').fill('1,800원')
  await page.getByLabel('보여 줄 정보 추가').selectOption('거리')
  await page.getByLabel('거리 예시 1').fill('250m')
  if(mode==='invalid-interpret')await page.getByText('이렇게 이해했어요',{exact:true}).waitFor()
  if(mode==='ok'||offline)await capture('plan')
  await button('3개 시안 만들기').click()
  const cards=page.locator('.cg-option')
  await cards.nth(2).waitFor()
  assert.equal(await cards.count(),3)
  assert.equal(await cards.locator('[data-view=tool]').count(),3)
  assert.equal(calls.length,expected)
  if(calls.length===2){
   assert.equal(calls[1].cards.length,3)
   assert.ok(calls[1].cards.every(c=>c.home[0]==='seats'&&c.tools.includes('search')&&!c.tools.includes('timer')))
   assert.equal(calls[1].plan.purpose,'좌석 빠르게 확인')
   assert.deepEqual(calls[1].plan.details.map(d=>d.name),['이용 요금','거리'])
  }
  if(mode==='ok'||offline)await capture('gallery')
  const summary=await page.locator('.gs-recommend').innerText()
  assert.ok(summary.includes(mode==='ok'?'AI 추천 · 2번':'추천 ·'),summary)
  await button('추천안 체험').click()
  const live=page.locator('.cg-try [data-view=tool]')
  await takeSeat(live)
  await button('전체 시안').click()
  await button('시안 조합하기').click()
  await page.locator('.gs-mix input').fill('1번 배치, 2번 하단 메뉴, 3번 색상')
  assert.deepEqual(await page.locator('.gs-mix select').evaluateAll(nodes=>nodes.map(n=>n.value)),['0','1','2'])
  if(mode==='ok'||offline)await capture('mix')
  await button('이 조합으로 시작').click()
  await page.locator('.editor [data-view=tool]').first().waitFor({state:'attached'})
  if(mode==='ok'||offline)await verifyProject(page,offline)
  assert.equal(calls.length,expected)
  assert.deepEqual(errors,[])
  console.log(mode,'ok',calls.map(c=>c.phase))
 }catch(e){
  await capture('error')
  console.error(mode,errors,(await page.locator('body').innerText()).slice(-420))
  throw e
 }finally{await page.close()}
}
try{
 if(process.argv[2]==='--mock-bridge'){
  if(!process.argv[3])throw Error('Use tests/guide-bridge.py')
  await run('ok',process.argv[3])
 }else for(const mode of ['ok','offline','review','interpret','budget','invalid-interpret','invalid-review','no-review'])await run(mode)}finally{await browser.close()}
